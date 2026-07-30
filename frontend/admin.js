document.addEventListener('DOMContentLoaded', () => {
  const ADMIN_EMAIL = 'tourismexploretheunknown@gmail.com';

  const loginScreen = document.getElementById('admin-login-screen');
  const dashboard = document.getElementById('admin-dashboard');
  const pinForm = document.getElementById('admin-pin-form');
  const pinInput = document.getElementById('admin-pin-input');
  const pinStatus = document.getElementById('admin-pin-status');
  const logoutBtn = document.getElementById('admin-logout-btn');

  const tabButtons = Array.from(document.querySelectorAll('.admin-tab-btn'));
  const tabPanels = Array.from(document.querySelectorAll('.admin-tab-panel'));

  const adminEmailValue = document.getElementById('admin-email-value');
  const adminCreatedValue = document.getElementById('admin-created-value');
  const adminLastLoginValue = document.getElementById('admin-last-login-value');

  const signupTableBody = document.querySelector('#admin-signup-table tbody');
  const signinTableBody = document.querySelector('#admin-signin-table tbody');

  if (!pinForm || !pinInput || !pinStatus || !loginScreen || !dashboard || !logoutBtn) return;

  pinForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const pin = String(pinInput.value || '').trim();
    if (!pin) {
      setStatus('Please enter admin PIN.', 'error');
      return;
    }

    setStatus('Verifying...', '');
    const ok = await verifyPin(pin);
    if (!ok) {
      setStatus('Invalid PIN.', 'error');
      return;
    }

    sessionStorage.setItem('adminPin', pin);
    setStatus('Access granted.', 'success');
    await loadDashboard(pin);
    showDashboard();
  });

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem('adminPin');
    showLogin();
    pinForm.reset();
    setStatus('Logged out.', '');
  });

  tabButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const target = button.getAttribute('data-tab-target');
      if (!target) return;
      setActiveTab(target);
    });
  });

  const existingPin = sessionStorage.getItem('adminPin');
  if (existingPin) {
    verifyPin(existingPin).then(async (ok) => {
      if (!ok) {
        sessionStorage.removeItem('adminPin');
        return;
      }
      await loadDashboard(existingPin);
      showDashboard();
      setStatus('Access granted.', 'success');
    });
  }

  function showDashboard() {
    loginScreen.classList.add('is-hidden');
    dashboard.classList.remove('is-hidden');
  }

  function showLogin() {
    dashboard.classList.add('is-hidden');
    loginScreen.classList.remove('is-hidden');
  }

  function setStatus(message, tone) {
    pinStatus.textContent = message;
    pinStatus.classList.remove('is-success', 'is-error');
    if (tone === 'success') pinStatus.classList.add('is-success');
    if (tone === 'error') pinStatus.classList.add('is-error');
  }

  function setActiveTab(targetId) {
    tabButtons.forEach((btn) => {
      const isActive = btn.getAttribute('data-tab-target') === targetId;
      btn.classList.toggle('is-active', isActive);
    });

    tabPanels.forEach((panel) => {
      panel.classList.toggle('is-hidden', panel.id !== targetId);
    });
  }

  async function loadDashboard(pin) {
    const [usersPayload, auditPayload] = await Promise.all([
      fetchAdminUsers(pin),
      fetchAdminAuditLog(pin)
    ]);

    const users = Array.isArray(usersPayload.users) ? usersPayload.users : [];
    const logs = Array.isArray(auditPayload.logs) ? auditPayload.logs : [];

    renderAdminLoginData(users, logs, ADMIN_EMAIL);
    renderSignUpData(users, ADMIN_EMAIL);
    renderSignInData(users, logs);
  }

  function renderAdminLoginData(users, logs, adminEmail) {
    const normalizedAdminEmail = String(adminEmail || '').trim().toLowerCase();
    const adminUser = users.find((user) => String(user.email || '').trim().toLowerCase() === normalizedAdminEmail) || null;

    const adminLogins = logs
      .filter((log) => String(log.action || '').toLowerCase() === 'admin_verify')
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    adminEmailValue.textContent = adminUser?.email || normalizedAdminEmail || '-';
    adminCreatedValue.textContent = adminUser?.createdAt ? formatDate(adminUser.createdAt) : '-';
    adminLastLoginValue.textContent = adminLogins[0]?.createdAt ? formatDate(adminLogins[0].createdAt) : '-';
  }

  function renderSignUpData(users, adminEmail) {
    if (!signupTableBody) return;
    const normalizedAdminEmail = String(adminEmail || '').trim().toLowerCase();
    const rows = users
      .filter((user) => String(user.email || '').trim().toLowerCase() !== normalizedAdminEmail)
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    if (!rows.length) {
      signupTableBody.innerHTML = '<tr><td colspan="4">No signup records yet.</td></tr>';
      return;
    }

    signupTableBody.innerHTML = rows.map((user) => `
      <tr>
        <td>${escapeHtml(user.name || '-')}</td>
        <td>${escapeHtml(user.email || '-')}</td>
        <td>********</td>
        <td>${formatDate(user.createdAt)}</td>
      </tr>
    `).join('');
  }

  function renderSignInData(users, logs) {
    if (!signinTableBody) return;

    const usersByEmail = new Map(
      users.map((user) => [String(user.email || '').trim().toLowerCase(), user])
    );

    const signInLogs = logs
      .filter((log) => {
        const action = String(log.action || '').toLowerCase();
        return action === 'login' || action === 'google_login';
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    if (!signInLogs.length) {
      signinTableBody.innerHTML = '<tr><td colspan="4">No sign-in records yet.</td></tr>';
      return;
    }

    signinTableBody.innerHTML = signInLogs.map((log) => {
      const email = String(log.targetEmail || '-').trim();
      const user = usersByEmail.get(email.toLowerCase());
      const name = user?.name || '-';
      return `
        <tr>
          <td>${escapeHtml(name)}</td>
          <td>${escapeHtml(email || '-')}</td>
          <td>********</td>
          <td>${formatDate(log.createdAt)}</td>
        </tr>
      `;
    }).join('');
  }

  async function verifyPin(pin) {
    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      });
      return response.ok;
    } catch (_error) {
      return false;
    }
  }

  async function fetchAdminUsers(pin) {
    try {
      const response = await fetch('/api/admin/users', {
        headers: { 'x-admin-pin': pin }
      });
      if (!response.ok) return { users: [] };
      return await response.json();
    } catch (_error) {
      return { users: [] };
    }
  }

  async function fetchAdminAuditLog(pin) {
    try {
      const response = await fetch('/api/admin/audit-log', {
        headers: { 'x-admin-pin': pin }
      });
      if (!response.ok) return { logs: [] };
      return await response.json();
    } catch (_error) {
      return { logs: [] };
    }
  }

  function formatDate(value) {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString();
  }

  function escapeHtml(text) {
    return String(text || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
});