document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  const loginStatus = document.getElementById("login-status");
  const loginRememberMeInput = document.getElementById("login-remember-me");
  const googleAuthWrap = document.getElementById("google-auth-wrap");
  const googleSignInButton = document.getElementById("google-signin-button");
  const googleAuthStatus = document.getElementById("google-auth-status");
  const googleAuthUnavailable = document.getElementById("google-auth-unavailable");
  const passwordToggles = document.querySelectorAll(".password-toggle");
  const redirectTarget = getSafePostAuthRedirect();
  const fallbackRedirect = "index.html";

  if (!loginForm) return;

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

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = String(document.getElementById("login-email")?.value || "").trim();
    const password = String(document.getElementById("login-password")?.value || "");
    const rememberMe = Boolean(loginRememberMeInput?.checked);
    const submitBtn = loginForm.querySelector('button[type="submit"]');

    setStatus(loginStatus, "Signing in...");
    setLoadingState(submitBtn, true, "Signing In...");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const body = await response.json();
      if (!response.ok) {
        setStatus(loginStatus, body?.error || "Login failed.", "error");
        return;
      }
      setStatus(loginStatus, `Signed in as ${body.user?.name || "User"}.`, "success");
      maybeRedirectAfterAuth(resolvePostAuthRedirect(body?.user, redirectTarget, fallbackRedirect), loginStatus);
    } catch (_error) {
      setStatus(loginStatus, "Server unavailable.", "error");
    } finally {
      setLoadingState(submitBtn, false, "Sign In");
    }
  });

  initGoogleSignIn({
    googleAuthWrap,
    googleSignInButton,
    googleAuthStatus,
    googleAuthUnavailable,
    rememberMeInput: loginRememberMeInput,
    statusEl: loginStatus,
    redirectTarget: redirectTarget || fallbackRedirect,
  });
});

async function initGoogleSignIn({
  googleAuthWrap,
  googleSignInButton,
  googleAuthStatus,
  googleAuthUnavailable,
  rememberMeInput,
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
          const rememberMe = Boolean(rememberMeInput?.checked);
          const googleResponse = await fetch("/api/auth/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential, rememberMe }),
          });
          const googleBody = await googleResponse.json();
          if (!googleResponse.ok) {
            setStatus(googleAuthStatus, googleBody?.error || "Google sign-in failed.", "error");
            return;
          }

          setStatus(googleAuthStatus, `Signed in as ${googleBody.user?.name || "User"}.`, "success");
          setStatus(statusEl, `Signed in as ${googleBody.user?.name || "User"}.`, "success");
          maybeRedirectAfterAuth(
            resolvePostAuthRedirect(googleBody?.user, redirectTarget, "index.html"),
            googleAuthStatus || statusEl
          );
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

function resolvePostAuthRedirect(user, requestedTarget, fallbackTarget) {
  if (Boolean(user?.isAdmin)) return "admin.html";
  return requestedTarget || fallbackTarget;
}
