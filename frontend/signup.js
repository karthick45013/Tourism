const AUTH_PASSWORD_MIN_LENGTH = 8;
const PASSWORD_STRENGTH_HELP_TEXT = `Use at least ${AUTH_PASSWORD_MIN_LENGTH} characters for a stronger password.`;

document.addEventListener("DOMContentLoaded", () => {
  const signupForm = document.getElementById("signup-form");
  const signupStatus = document.getElementById("signup-status");
  const googleAuthWrap = document.getElementById("google-auth-wrap");
  const googleSignInButton = document.getElementById("google-signin-button");
  const googleAuthStatus = document.getElementById("google-auth-status");
  const googleAuthUnavailable = document.getElementById("google-auth-unavailable");
  const signupPasswordInput = document.getElementById("signup-password");
  const signupConfirmPasswordInput = document.getElementById("signup-confirm-password");
  const signupPasswordHint = document.getElementById("signup-password-hint");
  const signupPasswordMeter = document.getElementById("signup-password-meter");
  const signupMatchHint = document.getElementById("signup-match-hint");
  const signupPasswordRules = document.getElementById("signup-password-rules");
  const passwordToggles = document.querySelectorAll(".password-toggle");
  const redirectTarget = getSafePostAuthRedirect();
  const fallbackRedirect = "index.html";

  if (!signupForm) return;

  passwordToggles.forEach((toggleBtn) => {
    toggleBtn.addEventListener("click", () => {
      const targetId = toggleBtn.getAttribute("data-target");
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const nextType = input.type === "password" ? "text" : "password";
      input.type = nextType;
      const isVisible = nextType === "text";
      toggleBtn.textContent = isVisible ? "Hide" : "Show";
      toggleBtn.setAttribute("aria-label", isVisible ? "Hide password" : "Show password");
    });
  });

  attachPasswordFeedback({
    passwordInput: signupPasswordInput,
    confirmInput: signupConfirmPasswordInput,
    hintEl: signupPasswordHint,
    meterEl: signupPasswordMeter,
    matchHintEl: signupMatchHint,
    rulesEl: signupPasswordRules,
  });

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = String(document.getElementById("signup-name")?.value || "").trim();
    const email = String(document.getElementById("signup-email")?.value || "").trim();
    const password = String(signupPasswordInput?.value || "");
    const confirmPassword = String(signupConfirmPasswordInput?.value || "");
    const submitBtn = signupForm.querySelector('button[type="submit"]');

    if (password !== confirmPassword) {
      setStatus(signupStatus, "Passwords do not match.", "error");
      return;
    }
    if (!isStrongPasswordClient(password)) {
      setStatus(
        signupStatus,
        `Use a stronger password (${AUTH_PASSWORD_MIN_LENGTH}+ chars, uppercase, number, special).`,
        "error"
      );
      return;
    }

    setStatus(signupStatus, "Creating account...");
    setLoadingState(submitBtn, true, "Creating...");
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const body = await response.json();
      if (!response.ok) {
        setStatus(signupStatus, body?.error || "Could not create account.", "error");
        return;
      }
      setStatus(signupStatus, `Account created. Welcome, ${body.user?.name || "Explorer"}.`, "success");
      maybeRedirectAfterAuth(redirectTarget || fallbackRedirect, signupStatus);
    } catch (_error) {
      setStatus(signupStatus, "Server unavailable.", "error");
    } finally {
      setLoadingState(submitBtn, false, "Create Account");
    }
  });

  initGoogleSignUp({
    googleAuthWrap,
    googleSignInButton,
    googleAuthStatus,
    googleAuthUnavailable,
    statusEl: signupStatus,
    redirectTarget: redirectTarget || fallbackRedirect,
  });
});

async function initGoogleSignUp({
  googleAuthWrap,
  googleSignInButton,
  googleAuthStatus,
  googleAuthUnavailable,
  statusEl,
  redirectTarget,
}) {
  if (!googleAuthWrap || !googleSignInButton) return;
  googleAuthWrap.classList.remove("is-hidden");
  renderGoogleLogoFallback(googleSignInButton);
  try {
    const response = await fetch("/api/auth/google-config");
    const body = await response.json();
    if (!response.ok || !body?.enabled || !body?.clientId) {
      renderGoogleLogoFallback(googleSignInButton);
      showUnavailable(googleAuthUnavailable, "Google sign-in is not configured yet.");
      return;
    }

    await waitForGoogleIdentity();
    if (!window.google?.accounts?.id) {
      renderGoogleLogoFallback(googleSignInButton);
      setStatus(googleAuthStatus, "Google sign-in is unavailable right now.", "error");
      showUnavailable(googleAuthUnavailable, "Google script could not load. Refresh this page.");
      return;
    }

    hideUnavailable(googleAuthUnavailable);
    window.google.accounts.id.initialize({
      client_id: String(body.clientId),
      callback: async (payload) => {
        const credential = String(payload?.credential || "").trim();
        if (!credential) {
          setStatus(googleAuthStatus, "Google response is missing credential.", "error");
          return;
        }

        setStatus(googleAuthStatus, "Signing in with Google...");
        try {
          const googleResponse = await fetch("/api/auth/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential, rememberMe: true }),
          });
          const googleBody = await googleResponse.json();
          if (!googleResponse.ok) {
            setStatus(googleAuthStatus, googleBody?.error || "Google sign-in failed.", "error");
            return;
          }

          setStatus(googleAuthStatus, `Signed in as ${googleBody.user?.name || "User"}.`, "success");
          setStatus(statusEl, `Signed in as ${googleBody.user?.name || "User"}.`, "success");
          maybeRedirectAfterAuth(redirectTarget, googleAuthStatus || statusEl);
        } catch (_error) {
          setStatus(googleAuthStatus, "Server unavailable.", "error");
        }
      },
    });

    window.google.accounts.id.renderButton(googleSignInButton, {
      type: "icon",
      theme: "outline",
      size: "large",
      shape: "circle",
    });
  } catch (_error) {
    renderGoogleLogoFallback(googleSignInButton);
    showUnavailable(googleAuthUnavailable, "Could not connect to server for Google sign-in.");
  }
}

function renderGoogleLogoFallback(container) {
  if (!container) return;
  container.innerHTML = `
    <button type="button" class="google-logo-fallback" aria-label="Google sign-in unavailable" aria-disabled="true" tabindex="-1">
      <span class="google-logo-fallback-icon" aria-hidden="true"></span>
    </button>
  `;
}

function setStatus(el, message, tone = "") {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("is-success", "is-error");
  if (tone === "success") el.classList.add("is-success");
  if (tone === "error") el.classList.add("is-error");
}

function setLoadingState(button, loading, loadingText) {
  if (!button) return;
  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
    return;
  }
  button.disabled = false;
  button.textContent = button.dataset.originalText || button.textContent;
}

function showUnavailable(el, message) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("is-hidden");
}

function hideUnavailable(el) {
  if (!el) return;
  el.textContent = "";
  el.classList.add("is-hidden");
}

function waitForGoogleIdentity(timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        reject(new Error("Google Identity script load timeout"));
        return;
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

function getPasswordStrength(password) {
  let score = 0;
  if (!password) return { score, label: "Empty" };
  if (password.length >= AUTH_PASSWORD_MIN_LENGTH) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ["Very Weak", "Weak", "Medium", "Strong", "Very Strong"];
  return { score, label: labels[score] };
}

function isStrongPasswordClient(password) {
  const value = String(password || "");
  if (value.length < AUTH_PASSWORD_MIN_LENGTH) return false;
  if (!/[A-Z]/.test(value)) return false;
  if (!/\d/.test(value)) return false;
  if (!/[^A-Za-z0-9]/.test(value)) return false;
  return true;
}

function updatePasswordRuleList(rulesEl, password) {
  rulesEl.classList.toggle("is-visible", Boolean(password));
  const checks = {
    length: password.length >= AUTH_PASSWORD_MIN_LENGTH,
    uppercase: /[A-Z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  rulesEl.querySelectorAll("li[data-rule]").forEach((item) => {
    const key = item.getAttribute("data-rule");
    const met = Boolean(key && checks[key]);
    item.classList.toggle("is-met", met);
  });
}

function attachPasswordFeedback({ passwordInput, confirmInput, hintEl, meterEl, matchHintEl, rulesEl }) {
  if (!passwordInput || !confirmInput) return;

  const update = () => {
    const password = String(passwordInput.value || "");
    const confirm = String(confirmInput.value || "");
    const { score, label } = getPasswordStrength(password);

    if (hintEl) {
      hintEl.textContent = password ? `Strength: ${label}.` : PASSWORD_STRENGTH_HELP_TEXT;
      hintEl.classList.remove("is-error", "is-success");
    }

    if (meterEl) {
      const widthMap = [0, 25, 50, 75, 100];
      const colorMap = ["#d0d7d9", "#ef4444", "#f59e0b", "#22c55e", "#0f766e"];
      meterEl.style.width = `${widthMap[score]}%`;
      meterEl.style.backgroundColor = colorMap[score];
    }

    if (matchHintEl) {
      matchHintEl.classList.remove("is-error", "is-success");
      if (!confirm) {
        matchHintEl.textContent = "";
      } else if (password === confirm) {
        matchHintEl.textContent = "Passwords match.";
        matchHintEl.classList.add("is-success");
      } else {
        matchHintEl.textContent = "Passwords do not match.";
        matchHintEl.classList.add("is-error");
      }
    }

    if (rulesEl) updatePasswordRuleList(rulesEl, password);
  };

  passwordInput.addEventListener("input", update);
  confirmInput.addEventListener("input", update);
  update();
}

function getSafePostAuthRedirect() {
  const params = new URLSearchParams(window.location.search);
  const next = String(params.get("next") || "").trim();
  if (!next) return null;
  if (next.startsWith("http://") || next.startsWith("https://") || next.startsWith("//")) return null;
  const clean = next.replace(/^\//, "");
  const page = clean.split("?")[0].split("#")[0];
  if (!page || page === "signin.html" || page === "signup.html") return null;
  if (!/^[a-zA-Z0-9._-]+\.html$/.test(page)) return null;
  return clean;
}

function maybeRedirectAfterAuth(target, statusEl) {
  if (!target) return;
  setStatus(statusEl, `${statusEl?.textContent || ""} Redirecting...`, "success");
  setTimeout(() => {
    window.location.href = target;
  }, 700);
}
