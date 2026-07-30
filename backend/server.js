const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  loadEnvFile(envPath);
} else {
  const localEnvPath = path.join(__dirname, ".env");
  if (fs.existsSync(localEnvPath)) loadEnvFile(localEnvPath);
}

const app = express();
const PORT = process.env.PORT || 3000;
let adminPin = process.env.ADMIN_PIN || "1234";
const adminEmail = String(process.env.ADMIN_EMAIL || "tourismexploretheunknown@gmail.com").trim().toLowerCase();
const googleClientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
const frontendDir = path.join(__dirname, "..", "frontend");
const notFoundPagePath = path.join(frontendDir, "404.html");
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_POLICY_SUFFIX = `at least ${PASSWORD_MIN_LENGTH} characters, one uppercase letter, one number, and one special character.`;
const PASSWORD_POLICY_ERROR = `Password must include ${PASSWORD_POLICY_SUFFIX}`;
const NEW_PASSWORD_POLICY_ERROR = `New password must include ${PASSWORD_POLICY_SUFFIX}`;

const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
const profileUploadsDir = path.join(__dirname, "uploads", "profiles");
if (!fs.existsSync(profileUploadsDir)) fs.mkdirSync(profileUploadsDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, "app.db"));
db.exec(`
  CREATE TABLE IF NOT EXISTS saved_trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    destination TEXT NOT NULL,
    destination_key TEXT,
    duration INTEGER NOT NULL,
    travelers INTEGER NOT NULL,
    activity_preference TEXT,
    budget TEXT,
    trip_data TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    profile_image_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS auth_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS blocked_emails (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    blocked_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    target_email TEXT,
    details TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
ensureSavedTripsUserColumn();
ensureUsersProfileImageColumn();
ensureUsersGoogleSubColumn();

app.use(express.json({ limit: "8mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(frontendDir));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.disable("x-powered-by");
app.use(securityHeaders);

const authLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 10 });
const contactLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 12 });
const adminLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 30 });

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "explore-the-unknown-api" });
});

app.post("/api/auth/signup", authLimiter, (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }
    if (isEmailBlocked(email)) {
      return res.status(403).json({ error: "This email has been disabled by admin." });
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ error: PASSWORD_POLICY_ERROR });
    }

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      return res.status(409).json({ error: "Email already registered." });
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);
    let userResult;
    try {
      userResult = db
        .prepare("INSERT INTO users (name, email, password_hash, password_salt) VALUES (?, ?, ?, ?)")
        .run(name, email, passwordHash, salt);
    } catch (error) {
      if (isUniqueUsersEmailError(error)) {
        return res.status(409).json({ error: "Email already registered." });
      }
      throw error;
    }

    const userId = Number(userResult.lastInsertRowid);
    const token = createSessionForUser(userId);
    setAuthCookie(res, token);
    logAdminAction("signup", email, "New account created");

    res.status(201).json({ user: { id: userId, name, email, profileImageUrl: null, isAdmin: isAdminEmail(email) } });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/login", authLimiter, (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const rememberMe = Boolean(req.body?.rememberMe);
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }
    if (isEmailBlocked(email)) {
      return res.status(403).json({ error: "This account has been disabled by admin." });
    }

    const user = db
      .prepare("SELECT id, name, email, profile_image_url AS profileImageUrl, password_hash AS passwordHash, password_salt AS passwordSalt FROM users WHERE email = ?")
      .get(email);
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const attemptedHash = hashPassword(password, user.passwordSalt);
    if (attemptedHash !== user.passwordHash) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const token = createSessionForUser(user.id);
    setAuthCookie(res, token, { rememberMe });
    logAdminAction("login", email, "Password login successful");
    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profileImageUrl: user.profileImageUrl || null,
        isAdmin: isAdminEmail(user.email),
      },
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/google-config", (_req, res) => {
  const enabled = Boolean(googleClientId);
  res.json({
    enabled,
    clientId: enabled ? googleClientId : null,
  });
});

app.post("/api/auth/google", authLimiter, async (req, res, next) => {
  try {
    if (!googleClientId) {
      return res.status(503).json({ error: "Google sign-in is not configured on server." });
    }

    const credential = String(req.body?.credential || "").trim();
    const rememberMe = Boolean(req.body?.rememberMe);
    if (!credential) {
      return res.status(400).json({ error: "Google credential is required." });
    }

    const googleUser = await verifyGoogleIdToken(credential, googleClientId);
    if (!googleUser?.email) {
      return res.status(401).json({ error: "Google authentication failed." });
    }

    const email = String(googleUser.email).trim().toLowerCase();
    if (isEmailBlocked(email)) {
      return res.status(403).json({ error: "This account has been disabled by admin." });
    }

    const displayName = String(googleUser.name || "").trim() || email.split("@")[0] || "Explorer";
    const profileImageUrl = String(googleUser.picture || "").trim() || null;
    const googleSub = String(googleUser.sub || "").trim() || null;

    let user = db
      .prepare(
        "SELECT id, name, email, profile_image_url AS profileImageUrl, google_sub AS googleSub FROM users WHERE email = ?"
      )
      .get(email);

    if (!user) {
      const salt = crypto.randomBytes(16).toString("hex");
      const generatedPassword = crypto.randomBytes(32).toString("hex");
      const passwordHash = hashPassword(generatedPassword, salt);

      let userResult;
      try {
        userResult = db
          .prepare(
            "INSERT INTO users (name, email, password_hash, password_salt, profile_image_url, google_sub) VALUES (?, ?, ?, ?, ?, ?)"
          )
          .run(displayName, email, passwordHash, salt, profileImageUrl, googleSub);
      } catch (error) {
        if (isUniqueUsersEmailError(error)) {
          user = db
            .prepare(
              "SELECT id, name, email, profile_image_url AS profileImageUrl, google_sub AS googleSub FROM users WHERE email = ?"
            )
            .get(email);
        } else {
          throw error;
        }
      }

      if (!user && userResult) {
        user = {
          id: Number(userResult.lastInsertRowid),
          name: displayName,
          email,
          profileImageUrl,
          googleSub,
        };
      }
    }

    if (!user) {
      return res.status(500).json({ error: "Could not complete Google sign-in." });
    }

    const shouldUpdateProfileImage = !user.profileImageUrl && profileImageUrl;
    const shouldUpdateGoogleSub = googleSub && user.googleSub !== googleSub;
    if (shouldUpdateProfileImage || shouldUpdateGoogleSub) {
      db.prepare(
        "UPDATE users SET profile_image_url = COALESCE(?, profile_image_url), google_sub = COALESCE(?, google_sub) WHERE id = ?"
      ).run(profileImageUrl, googleSub, user.id);
    }

    const token = createSessionForUser(user.id);
    setAuthCookie(res, token, { rememberMe });
    logAdminAction("google_login", email, "Google login successful");
    res.json({
      user: {
        id: user.id,
        name: user.name || displayName,
        email: user.email,
        profileImageUrl: shouldUpdateProfileImage ? profileImageUrl : (user.profileImageUrl || null),
        isAdmin: isAdminEmail(user.email),
      },
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ error: error.message || "Google authentication failed." });
    }
    next(error);
  }
});

app.get("/api/auth/me", (req, res, next) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Not authenticated." });
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/auth/profile", authLimiter, (req, res, next) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Not authenticated." });

    const nameInput = String(req.body?.name || "").trim();
    const clearProfileImage = Boolean(req.body?.clearProfileImage);
    const imageDataUrl = typeof req.body?.profileImageDataUrl === "string"
      ? req.body.profileImageDataUrl.trim()
      : "";
    let profileImageUrl = user.profileImageUrl || null;

    if (nameInput && nameInput.length < 2) {
      return res.status(400).json({ error: "Name must be at least 2 characters." });
    }

    if (clearProfileImage) {
      removeStoredProfileImage(user.profileImageUrl);
      profileImageUrl = null;
    } else if (imageDataUrl) {
      let savedPath;
      try {
        savedPath = saveProfileImageFromDataUrl(imageDataUrl, user.id);
      } catch (error) {
        return res.status(400).json({ error: error?.message || "Invalid image file." });
      }
      removeStoredProfileImage(user.profileImageUrl);
      profileImageUrl = savedPath;
    }

    const nextName = nameInput || user.name;
    db.prepare("UPDATE users SET name = ?, profile_image_url = ? WHERE id = ?").run(nextName, profileImageUrl, user.id);

    res.json({
      user: {
        id: user.id,
        name: nextName,
        email: user.email,
        profileImageUrl: profileImageUrl || null,
        isAdmin: isAdminEmail(user.email),
      },
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/change-password", authLimiter, (req, res, next) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Not authenticated." });

    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current and new password are required." });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({ error: NEW_PASSWORD_POLICY_ERROR });
    }

    const row = db
      .prepare("SELECT password_hash AS passwordHash, password_salt AS passwordSalt FROM users WHERE id = ?")
      .get(user.id);
    if (!row) return res.status(404).json({ error: "User not found." });

    const currentHash = hashPassword(currentPassword, row.passwordSalt);
    if (currentHash !== row.passwordHash) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }

    const nextHash = hashPassword(newPassword, row.passwordSalt);
    if (nextHash === row.passwordHash) {
      return res.status(400).json({ error: "New password must be different from current password." });
    }

    const newSalt = crypto.randomBytes(16).toString("hex");
    const newHash = hashPassword(newPassword, newSalt);
    db.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?").run(newHash, newSalt, user.id);

    res.json({ ok: true, message: "Password changed successfully." });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", authLimiter, (req, res, next) => {
  try {
    const token = getAuthTokenFromRequest(req);
    if (token) {
      db.prepare("DELETE FROM auth_sessions WHERE token = ?").run(token);
    }
    clearAuthCookie(res);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.get("/api/my/trips", (req, res, next) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: "Not authenticated." });

  try {
    const rows = db
      .prepare(
        `SELECT id, destination, destination_key AS destinationKey, duration, travelers,
                activity_preference AS activityPreference, budget, trip_data AS tripData, created_at AS createdAt
         FROM saved_trips
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 100`
      )
      .all(user.id);

    res.json({
      trips: rows.map((row) => ({
        ...row,
        tripData: safeJsonParse(row.tripData),
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/verify", adminLimiter, (req, res) => {
  const pin = String(req.body?.pin || "");
  if (pin && pin === adminPin) {
    logAdminAction("admin_verify", adminEmail || null, "Admin PIN verification success");
    return res.json({ ok: true });
  }
  return res.status(401).json({ ok: false, error: "Invalid PIN" });
});

app.post("/api/admin/change-pin", adminLimiter, (req, res) => {
  const currentPin = String(req.body?.currentPin || "");
  const newPin = String(req.body?.newPin || "").trim();

  if (!currentPin || currentPin !== adminPin) {
    return res.status(401).json({ ok: false, error: "Current PIN is invalid." });
  }
  if (!/^\d{4,8}$/.test(newPin)) {
    return res.status(400).json({ ok: false, error: "New PIN must be 4-8 digits." });
  }
  if (newPin === adminPin) {
    return res.status(400).json({ ok: false, error: "New PIN must be different." });
  }

  try {
    upsertEnvValue("ADMIN_PIN", newPin);
    adminPin = newPin;
    logAdminAction("change_pin", null, "Admin PIN updated");
    res.json({ ok: true, message: "Admin PIN updated." });
  } catch (error) {
    res.status(500).json({ ok: false, error: "Could not update ADMIN_PIN." });
  }
});

app.post("/api/trips", (req, res, next) => {
  try {
    const trip = req.body?.trip;
    const user = getAuthenticatedUser(req);
    if (!trip || !trip.destination || !trip.duration || !trip.travelers) {
      return res.status(400).json({ error: "Invalid trip payload." });
    }

    const stmt = db.prepare(
      `INSERT INTO saved_trips (
          destination, destination_key, duration, travelers, activity_preference, budget, trip_data, user_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const result = stmt.run(
      String(trip.destination),
      trip.destinationKey ? String(trip.destinationKey) : null,
      Number(trip.duration),
      Number(trip.travelers),
      trip.activityPreference ? String(trip.activityPreference) : null,
      trip.budget ? String(trip.budget) : null,
      JSON.stringify(trip),
      user ? user.id : null
    );

    res.status(201).json({ id: result.lastInsertRowid });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/my/trips/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const user = getAuthenticatedUser(req);
    if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid trip id." });
    if (!user) return res.status(401).json({ error: "Not authenticated." });

    const result = db.prepare("DELETE FROM saved_trips WHERE id = ? AND user_id = ?").run(id, user.id);
    if (!result.changes) return res.status(404).json({ error: "Trip not found." });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.post("/api/contact", contactLimiter, (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body || {};
    if (!name || !email || !message) {
      return res.status(400).json({ error: "Name, email, and message are required." });
    }

    const stmt = db.prepare(
      `INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)`
    );
    const result = stmt.run(
      String(name).trim(),
      String(email).trim(),
      subject ? String(subject).trim() : null,
      String(message).trim()
    );

    res.status(201).json({ message: "Message received.", id: result.lastInsertRowid });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/trips", adminLimiter, (req, res, next) => {
  if (!isAdminAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const rows = db
      .prepare(
        `SELECT id, destination, destination_key AS destinationKey, duration, travelers,
                activity_preference AS activityPreference, budget, trip_data AS tripData, created_at AS createdAt
         FROM saved_trips
         ORDER BY id DESC
         LIMIT 100`
      )
      .all();

    res.json({
      trips: rows.map((row) => ({
        ...row,
        tripData: safeJsonParse(row.tripData),
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/contact-messages", adminLimiter, (req, res, next) => {
  if (!isAdminAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const rows = db
      .prepare(
        `SELECT id, name, email, subject, message, created_at AS createdAt
         FROM contact_messages
         ORDER BY id DESC
         LIMIT 50`
      )
      .all();

    res.json({ messages: rows });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/users", adminLimiter, (req, res, next) => {
  if (!isAdminAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const users = db
      .prepare(
        `SELECT id, name, email, profile_image_url AS profileImageUrl, created_at AS createdAt
         FROM users
         ORDER BY id DESC
         LIMIT 200`
      )
      .all();

    const blockedEmails = db
      .prepare(
        `SELECT email, blocked_at AS blockedAt
         FROM blocked_emails
         ORDER BY id DESC
         LIMIT 200`
      )
      .all();

    res.json({ users, blockedEmails });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/audit-log", adminLimiter, (req, res, next) => {
  if (!isAdminAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const rows = db
      .prepare(
        `SELECT id, action, target_email AS targetEmail, details, created_at AS createdAt
         FROM admin_audit_log
         ORDER BY id DESC
         LIMIT 300`
      )
      .all();
    res.json({ logs: rows });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/delete-user", adminLimiter, (req, res, next) => {
  if (!isAdminAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "Email is required." });

    blockEmail(email);
    const user = db
      .prepare("SELECT id, profile_image_url AS profileImageUrl FROM users WHERE email = ?")
      .get(email);

    if (user) {
      removeStoredProfileImage(user.profileImageUrl);
      db.prepare("DELETE FROM auth_sessions WHERE user_id = ?").run(user.id);
      db.prepare("DELETE FROM saved_trips WHERE user_id = ?").run(user.id);
      db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
      logAdminAction("delete_user", email, "User existed and was removed");
    } else {
      logAdminAction("block_email", email, "Email blocked (no active user found)");
    }

    return res.json({ ok: true, message: "User email blocked and account removed if it existed." });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/unblock-email", adminLimiter, (req, res, next) => {
  if (!isAdminAuthorized(req)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "Email is required." });

    const result = db.prepare("DELETE FROM blocked_emails WHERE email = ?").run(email);
    if (!result.changes) {
      return res.status(404).json({ error: "Email is not blocked." });
    }
    logAdminAction("unblock_email", email, "Email removed from blocked list");
    return res.json({ ok: true, message: "Email unblocked successfully." });
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  const safePath = req.path === "/" ? "index.html" : req.path.replace(/^\//, "");
  const filePath = path.resolve(frontendDir, safePath);
  const rootPath = path.resolve(frontendDir);
  if (!filePath.startsWith(rootPath + path.sep) && filePath !== rootPath) {
    return res.status(404).sendFile(notFoundPagePath);
  }
  res.sendFile(filePath, (err) => {
    if (err) {
      res.status(404).sendFile(notFoundPagePath);
    }
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

function safeJsonParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function isAdminAuthorized(req) {
  const pin = String(req.headers["x-admin-pin"] || "");
  return Boolean(pin) && pin === adminPin;
}

function isAdminEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  return Boolean(normalized) && normalized === adminEmail;
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");
}

function isUniqueUsersEmailError(error) {
  const msg = String(error?.message || "");
  return msg.includes("UNIQUE constraint failed: users.email");
}

function isStrongPassword(password) {
  const value = String(password || "");
  if (value.length < PASSWORD_MIN_LENGTH) return false;
  if (!/[A-Z]/.test(value)) return false;
  if (!/\d/.test(value)) return false;
  if (!/[^A-Za-z0-9]/.test(value)) return false;
  return true;
}

function isEmailBlocked(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return false;
  const row = db.prepare("SELECT id FROM blocked_emails WHERE email = ?").get(normalized);
  return Boolean(row);
}

function blockEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return;
  db.prepare("INSERT OR IGNORE INTO blocked_emails (email) VALUES (?)").run(normalized);
}

function logAdminAction(action, targetEmail = null, details = null) {
  db.prepare(
    "INSERT INTO admin_audit_log (action, target_email, details) VALUES (?, ?, ?)"
  ).run(String(action || ""), targetEmail ? String(targetEmail) : null, details ? String(details) : null);
}

function createSessionForUser(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO auth_sessions (user_id, token) VALUES (?, ?)").run(userId, token);
  return token;
}

function getAuthTokenFromRequest(req) {
  const cookieHeader = String(req.headers.cookie || "");
  const cookies = cookieHeader.split(";").map((p) => p.trim());
  const authCookie = cookies.find((c) => c.startsWith("auth_token="));
  if (!authCookie) return null;
  return decodeURIComponent(authCookie.split("=")[1] || "");
}

function getAuthenticatedUser(req) {
  const token = getAuthTokenFromRequest(req);
  if (!token) return null;

  const session = db
    .prepare("SELECT user_id AS userId FROM auth_sessions WHERE token = ?")
    .get(token);
  if (!session) return null;

  const user = db
    .prepare("SELECT id, name, email, profile_image_url AS profileImageUrl, created_at AS createdAt FROM users WHERE id = ?")
    .get(session.userId);
  if (!user) return null;
  return {
    ...user,
    isAdmin: isAdminEmail(user.email),
  };
}

function setAuthCookie(res, token, options = {}) {
  const isProd = process.env.NODE_ENV === "production";
  const rememberMe = options.rememberMe !== false;
  const maxAgeSeconds = rememberMe ? 30 * 24 * 60 * 60 : 12 * 60 * 60;
  const cookie = [
    `auth_token=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    isProd ? "Secure" : null,
    `Max-Age=${maxAgeSeconds}`,
  ]
    .filter(Boolean)
    .join("; ");

  res.setHeader("Set-Cookie", cookie);
}

function clearAuthCookie(res) {
  res.setHeader("Set-Cookie", "auth_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
}

function upsertEnvValue(key, value) {
  const line = `${key}=\"${value}\"`;
  let envContent = "";
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, "utf8");
  }

  const pattern = new RegExp(`^${escapeRegExp(key)}=.*$`, "m");
  if (pattern.test(envContent)) {
    envContent = envContent.replace(pattern, line);
  } else {
    envContent = `${envContent.trimEnd()}\n${line}\n`;
  }

  fs.writeFileSync(envPath, envContent, "utf8");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  return function rateLimiter(req, res, next) {
    const now = Date.now();
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    const key = `${String(ip)}:${req.path}`;
    const entry = hits.get(key);

    if (!entry || now > entry.expiresAt) {
      hits.set(key, { count: 1, expiresAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      const retryAfter = Math.ceil((entry.expiresAt - now) / 1000);
      res.setHeader("Retry-After", String(Math.max(retryAfter, 1)));
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }

    entry.count += 1;
    hits.set(key, entry);
    next();
  };
}

function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  next();
}

function ensureSavedTripsUserColumn() {
  const columns = db.prepare("PRAGMA table_info(saved_trips)").all();
  const hasUserId = columns.some((col) => col.name === "user_id");
  if (!hasUserId) {
    db.exec("ALTER TABLE saved_trips ADD COLUMN user_id INTEGER");
  }
}

function ensureUsersProfileImageColumn() {
  const columns = db.prepare("PRAGMA table_info(users)").all();
  const hasProfileImage = columns.some((col) => col.name === "profile_image_url");
  if (!hasProfileImage) {
    db.exec("ALTER TABLE users ADD COLUMN profile_image_url TEXT");
  }
}

function ensureUsersGoogleSubColumn() {
  const columns = db.prepare("PRAGMA table_info(users)").all();
  const hasGoogleSub = columns.some((col) => col.name === "google_sub");
  if (!hasGoogleSub) {
    db.exec("ALTER TABLE users ADD COLUMN google_sub TEXT");
  }
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL");
}

async function verifyGoogleIdToken(idToken, expectedAudience) {
  const token = String(idToken || "").trim();
  if (!token) {
    const err = new Error("Missing Google ID token.");
    err.statusCode = 400;
    throw err;
  }

  const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`;
  let response;
  try {
    response = await fetch(verifyUrl);
  } catch {
    const err = new Error("Unable to reach Google token verification service.");
    err.statusCode = 503;
    throw err;
  }

  if (!response.ok) {
    const err = new Error("Invalid Google token.");
    err.statusCode = 401;
    throw err;
  }

  const payload = await response.json();
  const aud = String(payload?.aud || "");
  const email = String(payload?.email || "").trim().toLowerCase();
  const emailVerified = String(payload?.email_verified || "").toLowerCase() === "true";
  const exp = Number(payload?.exp || 0);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!aud || aud !== expectedAudience) {
    const err = new Error("Google token audience mismatch.");
    err.statusCode = 401;
    throw err;
  }
  if (!email || !emailVerified) {
    const err = new Error("Google account email is not verified.");
    err.statusCode = 401;
    throw err;
  }
  if (!exp || exp <= nowSec) {
    const err = new Error("Google token has expired.");
    err.statusCode = 401;
    throw err;
  }

  return {
    sub: String(payload?.sub || "").trim(),
    email,
    name: String(payload?.name || "").trim(),
    picture: String(payload?.picture || "").trim(),
  };
}

function saveProfileImageFromDataUrl(dataUrl, userId) {
  const match = String(dataUrl).match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error("Invalid image data.");
  }

  const mimeType = match[1].toLowerCase();
  const base64 = match[2];
  const extMap = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const ext = extMap[mimeType];
  if (!ext) {
    throw new Error("Unsupported image type.");
  }

  const buffer = Buffer.from(base64, "base64");
  const maxBytes = 2 * 1024 * 1024; // 2 MB
  if (!buffer.length || buffer.length > maxBytes) {
    throw new Error("Image must be less than 2 MB.");
  }

  const filename = `user-${userId}-${Date.now()}.${ext}`;
  const fullPath = path.join(profileUploadsDir, filename);
  fs.writeFileSync(fullPath, buffer);
  return `uploads/profiles/${filename}`;
}

function removeStoredProfileImage(value) {
  const relative = String(value || "").replace(/\\/g, "/");
  if (!relative.startsWith("uploads/profiles/")) return;
  const filename = path.basename(relative);
  const fullPath = path.join(profileUploadsDir, filename);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = String(line || "").trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex <= 0) continue;

    const key = trimmed.slice(0, equalsIndex).trim();
    if (!key || process.env[key] !== undefined) continue;

    let value = trimmed.slice(equalsIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
