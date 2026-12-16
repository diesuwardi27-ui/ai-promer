/* ============================================================
   APP PART 1 — Core, State, Auth, UI Helper
   ============================================================ */

/* ============================================================
   Firebase Config
   ============================================================ */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCnbofx0qtmbhFVz1bjLv8QR3kbKd74IAI",
  projectId: "ai-promer"
};
/* ============================================================
   Global State
   ============================================================ */
let currentUser = null;
let idToken = null;
let userRole = null;
let notifCount = 3;
let avatarDataURL = null;
let pendingAvatar = null;

/* ============================================================
   DOM References
   ============================================================ */
const loginView     = document.getElementById('loginView');
const registerView  = document.getElementById('registerView');
const forgotView    = document.getElementById('forgotView');
const adminView     = document.getElementById('adminView');
const userView      = document.getElementById('userView');
const emailInput    = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const loginBtn      = document.getElementById('loginBtn');
const errorMsg      = document.getElementById('errorMsg');
const hamburgerBtn  = document.getElementById('hamburgerBtn');
const notifDot      = document.getElementById('notifDot');
const roleBadge     = document.getElementById('roleBadge');
const adminWelcomeAvatar = document.getElementById('adminWelcomeAvatar');
const userWelcomeAvatar  = document.getElementById('userWelcomeAvatar');

/* ============================================================
   Auth View Switcher
   ============================================================ */
function showAuthView(which) {
  loginView.style.display    = which === 'login'    ? 'flex' : 'none';
  registerView.style.display = which === 'register' ? 'flex' : 'none';
  forgotView.style.display   = which === 'forgot'   ? 'flex' : 'none';
  adminView.classList.remove('active');
  userView.classList.remove('active');
  document.getElementById('topupView').classList.remove('active');
  document.getElementById('chatView').classList.remove('active');
  document.getElementById('modelsView').classList.remove('active');
}

/* ============================================================
   Toast
   ============================================================ */
function showToast(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.cssText = `
    position: fixed; bottom: 30px; left: 50%;
    transform: translateX(-50%);
    background: var(--surface-2); color: var(--text);
    padding: 12px 20px; border-radius: 20px;
    font-size: 13px; font-weight: 600; z-index: 3000;
    border: 1px solid var(--border);
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    animation: toastIn 0.3s ease;
  `;
  document.body.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity 0.3s, transform 0.3s';
    t.style.opacity = '0';
    t.style.transform = 'translateX(-50%) translateY(20px)';
    setTimeout(() => t.remove(), 300);
  }, 1800);
}

/* ============================================================
   Notif dot
   ============================================================ */
function renderNotifDot() {
  notifDot.classList.toggle('show', notifCount > 0);
}

/* ============================================================
   Firebase Auth REST — Login
   ============================================================ */
async function signInWithEmail(email, password) {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_CONFIG.apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Login gagal');
  return data;
}

/* ============================================================
   Firebase Auth REST — Register
   ============================================================ */
async function signUpWithEmail(email, password) {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_CONFIG.apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Registrasi gagal');
  return data;
}

/* ============================================================
   Firebase Auth REST — Forgot Password
   ============================================================ */
async function sendPasswordReset(email) {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_CONFIG.apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestType: 'PASSWORD_RESET', email })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Gagal kirim link');
  return data;
}

/* ============================================================
   Firestore — Fetch role
   ============================================================ */
async function fetchUserRole(uid, token) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    return currentUser.email.includes('admin') ? 'admin' : 'user';
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${uid}`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (!res.ok) return 'user';
    const data = await res.json();
    return data.fields?.role?.stringValue === 'admin' ? 'admin' : 'user';
  } catch { return 'user'; }
}

/* ============================================================
   Firestore — Fetch token (default 5 untuk user baru)
   ============================================================ */
async function fetchUserTokens(uid, token) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const users = JSON.parse(localStorage.getItem('promair_demo_users') || '{}');
    if (users[uid] === undefined) {
      users[uid] = 5;
      localStorage.setItem('promair_demo_users', JSON.stringify(users));
    }
    return users[uid];
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${uid}`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (!res.ok) return 0;
    const data = await res.json();

    const raw = data.fields?.tokens?.integerValue ?? data.fields?.tokens?.doubleValue;
    if (raw === undefined || raw === null) {
      await setUserTokens(uid, 5);
      return 5;
    }
    return Number(raw) || 0;
  } catch { return 0; }
}

/* ============================================================
   Buat dokumen user di Firestore (5 token default)
   ============================================================ */
async function createUserDocument(uid, email, token) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const users = JSON.parse(localStorage.getItem('promair_demo_users') || '{}');
    users[uid] = 5;
    localStorage.setItem('promair_demo_users', JSON.stringify(users));
    return;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users?documentId=${uid}`;
    await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          email: { stringValue: email },
          role: { stringValue: 'user' },
          tokens: { integerValue: '5' },
          photoURL: { stringValue: '' },
          createdAt: { timestampValue: new Date().toISOString() }
        }
      })
    });
  } catch (e) {
    console.warn('Gagal buat dokumen user:', e);
  }
}

/* ============================================================
   LOGIN FLOW
   ============================================================ */
loginBtn.addEventListener('click', async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    errorMsg.textContent = 'Isi email dan password';
    return;
  }
  if (FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') {
    errorMsg.textContent = 'Konfigurasi Firebase belum diisi';
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = 'Loading...';
  errorMsg.textContent = '';
  errorMsg.classList.remove('success');

  try {
    const result = await signInWithEmail(email, password);
    currentUser = { uid: result.localId, email: result.email };
    idToken = result.idToken;
    userRole = await fetchUserRole(result.localId, result.idToken);
    avatarDataURL = await fetchAvatarFromFirestore(result.localId, result.idToken);

    // Provider access (kalau ada)
    if (typeof fetchProviderAccess === 'function') {
      providerAccess = await fetchProviderAccess(result.localId, result.idToken);
    }

    if (userRole === 'admin') await showAdminPanel();
    else await showUserPanel();

    buildDrawer();
    renderNotifDot();

  } catch (err) {
    const msg = err.message;
    if (msg.includes('EMAIL_NOT_FOUND')) errorMsg.textContent = 'Email tidak terdaftar';
    else if (msg.includes('INVALID_PASSWORD')) errorMsg.textContent = 'Password salah';
    else if (msg.includes('USER_DISABLED')) errorMsg.textContent = 'Akun dinonaktifkan';
    else if (msg.includes('TOO_MANY_ATTEMPTS')) errorMsg.textContent = 'Terlalu banyak percobaan';
    else errorMsg.textContent = 'Login gagal: ' + msg;
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Login';
  }
});

/* ============================================================
   REGISTER FLOW
   ============================================================ */
const regEmail     = document.getElementById('regEmail');
const regPassword  = document.getElementById('regPassword');
const regPassword2 = document.getElementById('regPassword2');
const registerBtn  = document.getElementById('registerBtn');
const regError     = document.getElementById('regError');

registerBtn.addEventListener('click', async () => {
  const email = regEmail.value.trim();
  const pw1 = regPassword.value;
  const pw2 = regPassword2.value;

  if (!email || !pw1 || !pw2) {
    regError.textContent = 'Lengkapi semua field';
    regError.classList.remove('success');
    return;
  }
  if (pw1.length < 6) {
    regError.textContent = 'Password minimal 6 karakter';
    regError.classList.remove('success');
    return;
  }
  if (pw1 !== pw2) {
    regError.textContent = 'Password tidak cocok';
    regError.classList.remove('success');
    return;
  }
  if (FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') {
    regError.textContent = 'Konfigurasi Firebase belum diisi';
    return;
  }

  registerBtn.disabled = true;
  registerBtn.textContent = 'Mendaftar...';
  regError.textContent = '';

  try {
    const result = await signUpWithEmail(email, pw1);
    currentUser = { uid: result.localId, email: result.email };
    idToken = result.idToken;

    await createUserDocument(result.localId, result.email, result.idToken);

    showToast('Akun berhasil dibuat! +5 token gratis');

    regEmail.value = '';
    regPassword.value = '';
    regPassword2.value = '';

    userRole = 'user';
    avatarDataURL = null;

    if (typeof fetchProviderAccess === 'function') {
      providerAccess = await fetchProviderAccess(result.localId, result.idToken);
    }

    await showUserPanel();
    buildDrawer();
    renderNotifDot();

  } catch (err) {
    const msg = err.message;
    if (msg.includes('EMAIL_EXISTS')) regError.textContent = 'Email sudah terdaftar';
    else if (msg.includes('WEAK_PASSWORD')) regError.textContent = 'Password terlalu lemah';
    else if (msg.includes('INVALID_EMAIL')) regError.textContent = 'Format email tidak valid';
    else regError.textContent = 'Gagal daftar: ' + msg;
  } finally {
    registerBtn.disabled = false;
    registerBtn.textContent = 'Daftar';
  }
});

/* ============================================================
   FORGOT PASSWORD FLOW
   ============================================================ */
const forgotEmail = document.getElementById('forgotEmail');
const forgotBtn   = document.getElementById('forgotBtn');
const forgotMsg   = document.getElementById('forgotMsg');

forgotBtn.addEventListener('click', async () => {
  const email = forgotEmail.value.trim();

  if (!email) {
    forgotMsg.textContent = 'Isi email Anda';
    forgotMsg.classList.remove('success');
    return;
  }
  if (FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') {
    forgotMsg.textContent = 'Konfigurasi Firebase belum diisi';
    return;
  }

  forgotBtn.disabled = true;
  forgotBtn.textContent = 'Mengirim...';
  forgotMsg.textContent = '';

  try {
    await sendPasswordReset(email);
    forgotMsg.textContent = '✅ Link reset dikirim! Cek inbox email Anda.';
    forgotMsg.classList.add('success');
    forgotEmail.value = '';
  } catch (err) {
    const msg = err.message;
    if (msg.includes('EMAIL_NOT_FOUND')) forgotMsg.textContent = 'Email tidak terdaftar';
    else if (msg.includes('INVALID_EMAIL')) forgotMsg.textContent = 'Format email tidak valid';
    else forgotMsg.textContent = 'Gagal kirim: ' + msg;
    forgotMsg.classList.remove('success');
  } finally {
    forgotBtn.disabled = false;
    forgotBtn.textContent = 'Kirim Link Reset';
  }
});

/* ============================================================
   Auth view navigation
   ============================================================ */
document.getElementById('goRegister').addEventListener('click', () => showAuthView('register'));
document.getElementById('goForgot').addEventListener('click', () => showAuthView('forgot'));
document.getElementById('backToLogin1').addEventListener('click', () => showAuthView('login'));
document.getElementById('backToLogin2').addEventListener('click', () => showAuthView('login'));

/* ============================================================
   Password visibility toggle
   ============================================================ */
function bindPwToggle(btnId, inputId) {
  const btn = document.getElementById(btnId);
  const inp = document.getElementById(inputId);
  if (!btn || !inp) return;
  btn.addEventListener('click', () => {
    const isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    const use = btn.querySelector('use');
    use.setAttribute('href', isPw ? '#ic-eyeoff' : '#ic-eye');
  });
}
bindPwToggle('pwToggle1', 'passwordInput');
bindPwToggle('pwToggle2', 'regPassword');

/* ============================================================
   Show panels
   ============================================================ */
async function showAdminPanel() {
  loginView.style.display = 'none';
  registerView.style.display = 'none';
  forgotView.style.display = 'none';
  userView.classList.remove('active');
  document.getElementById('topupView').classList.remove('active');
  document.getElementById('chatView').classList.remove('active');
  document.getElementById('modelsView').classList.remove('active');
  adminView.classList.add('active');

  roleBadge.textContent = 'ADMIN';
  roleBadge.className = 'role-badge admin';
  roleBadge.style.display = 'inline-block';

  document.getElementById('adminEmail').textContent = currentUser.email;
  await loadUserList();
  if (typeof loadTopupPending === 'function') await loadTopupPending();
}

async function showUserPanel() {
  loginView.style.display = 'none';
  registerView.style.display = 'none';
  forgotView.style.display = 'none';
  adminView.classList.remove('active');
  document.getElementById('topupView').classList.remove('active');
  document.getElementById('chatView').classList.remove('active');
  document.getElementById('modelsView').classList.remove('active');
  userView.classList.add('active');

  roleBadge.textContent = 'USER';
  roleBadge.className = 'role-badge user';
  roleBadge.style.display = 'inline-block';

  document.getElementById('userEmail').textContent = currentUser.email;
  const tokens = await fetchUserTokens(currentUser.uid, idToken);
  document.getElementById('userTokens').textContent = tokens;

  // Badge GRATIS untuk token <= 5
  const badge = document.getElementById('tokenBadge');
  if (badge) badge.style.display = tokens <= 5 ? 'inline-block' : 'none';

  // Sub text
  const sub = document.querySelector('#userView .token-card .t-sub');
  if (sub) {
    sub.textContent = tokens <= 5
      ? 'Token gratis · Top up untuk lebih banyak'
      : 'Gunakan token untuk chat AI';
  }

  if (typeof renderProviders === 'function') renderProviders();
}

/* ============================================================
   Logout
   ============================================================ */
function doLogout() {
  currentUser = null;
  idToken = null;
  userRole = null;
  avatarDataURL = null;
  pendingAvatar = null;

  adminView.classList.remove('active');
  userView.classList.remove('active');
  document.getElementById('topupView').classList.remove('active');
  document.getElementById('chatView').classList.remove('active');
  document.getElementById('modelsView').classList.remove('active');
  loginView.style.display = 'flex';

  passwordInput.value = '';
  errorMsg.textContent = '';
  errorMsg.classList.remove('success');
  roleBadge.style.display = 'none';
  notifDot.classList.remove('show');

  const db = document.getElementById('drawerBody');
  if (db) db.innerHTML = '';
}

/* ============================================================
   Plan selection (dipakai di userView kartu paket)
   ============================================================ */
function selectPlan(name, price) {
  alert(`Paket dipilih:\n${name}\nHarga: Rp${price.toLocaleString('id-ID')}`);
}

/* ============================================================
   Enter = Login
   ============================================================ */
passwordInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loginBtn.click();
});

/* ============================================================
   Toast keyframe
   ============================================================ */
(function injectToastStyle() {
  const style = document.createElement('style');
  style.textContent = `@keyframes toastIn {
    from { opacity: 0; transform: translateX(-50%) translateY(20px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }`;
  document.head.appendChild(style);
})();