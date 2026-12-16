/* ============================================================
   APP PART 2 — Drawer, Avatar, Admin User List
   ============================================================ */

/* ============================================================
   Drawer DOM
   ============================================================ */
const drawer        = document.getElementById('drawer');
const drawerOverlay = document.getElementById('drawerOverlay');
const drawerClose   = document.getElementById('drawerClose');
const drawerBody    = document.getElementById('drawerBody');
const drawerAvatar  = document.getElementById('drawerAvatar');
const drawerUserName = document.getElementById('drawerUserName');
const drawerUserRole = document.getElementById('drawerUserRole');
const avatarWrap    = document.getElementById('avatarWrap');
const avatarFileInput = document.getElementById('avatarFileInput');
const avatarModal   = document.getElementById('avatarModal');
const avatarPreview = document.getElementById('avatarPreview');
const cancelAvatar  = document.getElementById('cancelAvatar');
const confirmAvatar = document.getElementById('confirmAvatar');

/* ============================================================
   Drawer Open / Close
   ============================================================ */
function openDrawer() {
  drawer.classList.add('active');
  drawerOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  drawer.classList.remove('active');
  drawerOverlay.classList.remove('active');
  document.body.style.overflow = '';
}

hamburgerBtn.addEventListener('click', () => {
  if (!currentUser) { emailInput.focus(); return; }
  openDrawer();
});
drawerClose.addEventListener('click', closeDrawer);
drawerOverlay.addEventListener('click', closeDrawer);

/* ============================================================
   Avatar Rendering
   ============================================================ */
function renderAvatarElement(el, email, photoURL, isAdmin) {
  if (!el) return;
  el.innerHTML = '';
  if (photoURL) {
    const img = document.createElement('img');
    img.src = photoURL;
    img.alt = 'Avatar';
    img.onerror = () => {
      el.innerHTML = '';
      el.textContent = (email || '?')[0].toUpperCase();
    };
    el.appendChild(img);
  } else {
    el.textContent = (email || '?')[0].toUpperCase();
  }
  if (isAdmin !== undefined) {
    el.classList.toggle('admin', isAdmin);
  }
}

function renderAllAvatars() {
  if (!currentUser) return;
  const isAdmin = userRole === 'admin';
  renderAvatarElement(drawerAvatar, currentUser.email, avatarDataURL, isAdmin);
  renderAvatarElement(adminWelcomeAvatar, currentUser.email, avatarDataURL, true);
  renderAvatarElement(userWelcomeAvatar, currentUser.email, avatarDataURL, false);
}

/* ============================================================
   Avatar Upload Flow
   ============================================================ */
avatarWrap.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!currentUser) return;
  avatarFileInput.value = '';
  avatarFileInput.click();
});

avatarFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    alert('Ukuran foto maksimal 2MB');
    return;
  }

  if (!file.type.startsWith('image/')) {
    alert('File harus berupa gambar');
    return;
  }

  const reader = new FileReader();
  reader.onload = (ev) => {
    pendingAvatar = ev.target.result;
    avatarPreview.innerHTML = '';
    const img = document.createElement('img');
    img.src = pendingAvatar;
    avatarPreview.appendChild(img);
    avatarModal.classList.add('active');
  };
  reader.readAsDataURL(file);
});

cancelAvatar.addEventListener('click', () => {
  pendingAvatar = null;
  avatarModal.classList.remove('active');
});

confirmAvatar.addEventListener('click', async () => {
  if (!pendingAvatar) return;
  avatarDataURL = pendingAvatar;
  pendingAvatar = null;
  avatarModal.classList.remove('active');

  try {
    localStorage.setItem('promair_avatar_' + currentUser.uid, avatarDataURL);
  } catch (e) {
    console.warn('LocalStorage gagal', e);
  }

  await saveAvatarToFirestore(avatarDataURL);
  renderAllAvatars();

  if (userRole === 'admin') loadUserList();
  showToast('Foto profil disimpan');
});

/* ============================================================
   Firestore Avatar Sync
   ============================================================ */
async function saveAvatarToFirestore(dataURL) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') return;
  if (!idToken || !currentUser) return;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${currentUser.uid}?updateMask.fieldPaths=photoURL`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${idToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          photoURL: { stringValue: dataURL }
        }
      })
    });

    if (!res.ok) {
      console.warn('Gagal simpan foto:', await res.text());
    }
  } catch (e) {
    console.warn('Network error:', e);
  }
}

async function fetchAvatarFromFirestore(uid, token) {
  try {
    const cached = localStorage.getItem('promair_avatar_' + uid);
    if (cached) return cached;
  } catch {}

  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') return null;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${uid}`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (!res.ok) return null;
    const data = await res.json();
    return data.fields?.photoURL?.stringValue || null;
  } catch { return null; }
}

/* ============================================================
   Toggle Helper
   ============================================================ */
function makeToggle(id, defaultOn, onChange) {
  const el = document.getElementById(id);
  if (!el) return;
  if (defaultOn) el.classList.add('on');
  el.addEventListener('click', () => {
    el.classList.toggle('on');
    onChange?.(el.classList.contains('on'));
  });
}

/* ============================================================
   Drawer Builder
   ============================================================ */
function buildDrawer() {
  const isAdmin = userRole === 'admin';

  drawerUserName.textContent = currentUser.email;
  drawerUserRole.textContent = isAdmin ? 'Administrator' : 'Pengguna';
  drawerUserRole.className = 'u-role ' + (isAdmin ? 'admin' : 'user');

  renderAllAvatars();

  const commonNav = isAdmin ? [
    { icon: 'ic-chart',  label: 'Dashboard',       sub: 'Ringkasan sistem',  action: 'dashboard' },
    { icon: 'ic-users',  label: 'Manajemen User',  sub: 'Kelola pengguna',   action: 'users' },
    { icon: 'ic-card',   label: 'Transaksi',       sub: 'Riwayat pembayaran', action: 'trx' },
    { icon: 'ic-report', label: 'Laporan',         sub: 'Statistik & analitik', action: 'report' }
  ] : [
    { icon: 'ic-chat',    label: 'Chat AI',   sub: 'Ngobrol dengan AI',   action: 'chat' },
    { icon: 'ic-gear',    label: 'AI Models', sub: 'Pilih model AI',      action: 'models' },
    { icon: 'ic-cart',    label: 'Beli Token', sub: 'Top up token AI',    action: 'plans' },
    { icon: 'ic-history', label: 'Riwayat',   sub: 'Pembelian & chat',    action: 'history' }
  ];

  const commonFeatures = [
    { icon: 'ic-bell', label: 'Notifikasi', sub: notifCount > 0 ? `${notifCount} belum dibaca` : 'Tidak ada baru', action: 'notif', badge: notifCount > 0 ? String(notifCount) : null },
    { icon: 'ic-user', label: 'Profil Saya', sub: 'Edit nama, foto, password', action: 'profile' },
    { icon: 'ic-help', label: 'Bantuan & FAQ', sub: 'Pusat bantuan', action: 'help' }
  ];

  const settingsSubmenu = [
    { label: 'Preferensi Notifikasi', action: 'set-notif' },
    { label: 'Bahasa',                action: 'set-lang' },
    { label: 'Keamanan & 2FA',       action: 'set-security' },
    { label: 'Integrasi API Key',    action: 'set-apikey' }
  ];

  const toggles = [
    { id: 'toggleDark',  label: 'Mode Gelap',       sub: 'Tema gelap aktif',            defaultOn: true,  icon: 'ic-moon' },
    { id: 'toggleSound', label: 'Suara Notifikasi', sub: 'Bunyi saat notif masuk',      defaultOn: true,  icon: 'ic-sound' },
    { id: 'toggleAuto',  label: 'Auto Logout',      sub: 'Keluar otomatis 30 menit',    defaultOn: false, icon: 'ic-clock' }
  ];

  const adminExtra = isAdmin ? [
    { icon: 'ic-shield', label: 'Kelola Role & Izin', sub: 'Atur hak akses admin', action: 'roles' },
    { icon: 'ic-db',     label: 'Backup Database',   sub: 'Export Firestore',      action: 'backup' },
    { icon: 'ic-syslog', label: 'System Log',         sub: 'Audit & error log',     action: 'syslog' }
  ] : [];

  let html = '';

  html += `<div class="drawer-section-title">Navigasi</div>`;
  commonNav.forEach(it => {
    html += `
      <button class="drawer-item" data-action="${it.action}">
        <span class="di-icon"><svg class="ic"><use href="#${it.icon}"/></svg></span>
        <span class="di-text">
          <span class="di-label">${it.label}</span>
          <span class="di-sub">${it.sub}</span>
        </span>
      </button>`;
  });

  if (adminExtra.length) {
    html += `<div class="drawer-section-title">Admin</div>`;
    adminExtra.forEach(it => {
      html += `
        <button class="drawer-item" data-action="${it.action}">
          <span class="di-icon"><svg class="ic"><use href="#${it.icon}"/></svg></span>
          <span class="di-text">
            <span class="di-label">${it.label}</span>
            <span class="di-sub">${it.sub}</span>
          </span>
        </button>`;
    });
  }

  html += `<div class="drawer-section-title">Akun</div>`;
  commonFeatures.forEach(it => {
    html += `
      <button class="drawer-item" data-action="${it.action}">
        <span class="di-icon"><svg class="ic"><use href="#${it.icon}"/></svg></span>
        <span class="di-text">
          <span class="di-label">${it.label}</span>
          <span class="di-sub">${it.sub}</span>
        </span>
        ${it.badge ? `<span class="di-badge">${it.badge}</span>` : ''}
      </button>`;
  });

  html += `<div class="drawer-section-title">Pengaturan</div>`;
  html += `
    <button class="drawer-item has-sub" id="settingsToggle">
      <span class="di-icon"><svg class="ic"><use href="#ic-gear"/></svg></span>
      <span class="di-text">
        <span class="di-label">Pengaturan</span>
        <span class="di-sub">Preferensi & keamanan</span>
      </span>
      <span class="di-arrow">▸</span>
    </button>
    <div class="submenu" id="settingsSubmenu">
      ${settingsSubmenu.map(s => `<button class="submenu-item" data-action="${s.action}">${s.label}</button>`).join('')}
    </div>
  `;

  toggles.forEach(t => {
    html += `
      <div class="drawer-item" style="cursor:default;">
        <span class="di-icon"><svg class="ic"><use href="#${t.icon}"/></svg></span>
        <span class="di-text">
          <span class="di-label">${t.label}</span>
          <span class="di-sub">${t.sub}</span>
        </span>
        <div class="toggle-switch ${t.defaultOn ? 'on' : ''}" id="${t.id}"></div>
      </div>`;
  });

  html += `<div class="drawer-divider"></div>`;
  html += `
    <button class="drawer-item danger" data-action="logout">
      <span class="di-icon"><svg class="ic"><use href="#ic-logout"/></svg></span>
      <span class="di-text">
        <span class="di-label">Logout</span>
        <span class="di-sub">Keluar dari akun</span>
      </span>
    </button>`;

  drawerBody.innerHTML = html;

  makeToggle('toggleDark', true, (on) => {
    document.documentElement.style.setProperty('--bg', on ? '#0f0f13' : '#f5f5f7');
    document.documentElement.style.setProperty('--surface', on ? '#1a1a22' : '#ffffff');
    document.documentElement.style.setProperty('--surface-2', on ? '#24242e' : '#f0f0f5');
    document.documentElement.style.setProperty('--border', on ? '#2e2e3a' : '#e0e0e8');
    document.documentElement.style.setProperty('--text', on ? '#f0f0f5' : '#1a1a22');
    document.documentElement.style.setProperty('--text-dim', on ? '#8a8a9a' : '#6a6a7a');
  });
  makeToggle('toggleSound', true);
  makeToggle('toggleAuto', false);

  const settingsToggle = document.getElementById('settingsToggle');
  const settingsSubmenuEl = document.getElementById('settingsSubmenu');
  settingsToggle.addEventListener('click', () => {
    settingsToggle.classList.toggle('open');
    settingsSubmenuEl.classList.toggle('open');
  });

  drawerBody.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('click', () => handleDrawerAction(el.dataset.action));
  });
}

/* ============================================================
   Drawer Actions
   ============================================================ */
function handleDrawerAction(action) {
  closeDrawer();
  switch (action) {
    case 'dashboard': alert('Dashboard admin'); break;
    case 'users': showAdminPanel(); break;
    case 'trx': alert('Transaksi'); break;
    case 'report': alert('Laporan'); break;
    case 'chat':
      if (typeof openChat === 'function') openChat();
      break;
    case 'models':
      if (typeof openModelsView === 'function') openModelsView();
      break;
    case 'plans':
      if (typeof openTopupFor === 'function') openTopupFor(100, 30000);
      break;
    case 'history': alert('Riwayat pembelian'); break;
    case 'notif':
      notifCount = 0;
      renderNotifDot();
      showToast('Notifikasi sudah dibaca');
      break;
    case 'profile':
      avatarFileInput.value = '';
      avatarFileInput.click();
      break;
    case 'help': alert('Bantuan & FAQ'); break;
    case 'roles': alert('Kelola role & izin'); break;
    case 'backup': alert('Backup database'); break;
    case 'syslog': alert('System log'); break;
    case 'set-notif': alert('Preferensi notifikasi'); break;
    case 'set-lang': alert('Ganti bahasa'); break;
    case 'set-security': alert('Keamanan & 2FA'); break;
    case 'set-apikey': alert('API Key'); break;
    case 'logout':
      doLogout();
      break;
  }
}

/* ============================================================
   Admin: Load User List (dengan tombol Edit Token)
   ============================================================ */
async function loadUserList() {
  const list = document.getElementById('userList');
  if (!list) return;

  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    list.innerHTML = `
      <div class="user-row">
        <div class="u-avatar">D</div>
        <div class="u-info"><div class="u-email">demo@example.com</div><div class="u-meta">Role: user</div></div>
        <div class="u-tokens">180</div>
        <button class="u-edit-btn" onclick="openSetTokenModal('demo1', 'demo@example.com', 180)">
          <svg class="ic"><use href="#ic-edit"/></svg> Edit
        </button>
      </div>
      <div class="user-row">
        <div class="u-avatar">U</div>
        <div class="u-info"><div class="u-email">user2@example.com</div><div class="u-meta">Role: user</div></div>
        <div class="u-tokens">100</div>
        <button class="u-edit-btn" onclick="openSetTokenModal('demo2', 'user2@example.com', 100)">
          <svg class="ic"><use href="#ic-edit"/></svg> Edit
        </button>
      </div>`;
    document.getElementById('adminUsers').textContent = '2';
    document.getElementById('adminTokens').textContent = '280';
    return;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users?pageSize=20`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${idToken}` } });
    if (!res.ok) throw new Error('Gagal ambil data');
    const data = await res.json();
    const docs = data.documents || [];

    if (docs.length === 0) {
      list.innerHTML = `<div class="user-row"><div class="u-info"><div class="u-meta">Belum ada user</div></div></div>`;
      document.getElementById('adminUsers').textContent = '0';
      document.getElementById('adminTokens').textContent = '0';
      return;
    }

    let totalTokens = 0;
    list.innerHTML = docs.map(doc => {
      const uid = doc.name.split('/').pop();
      const f = doc.fields || {};
      const email = f.email?.stringValue || '(no email)';
      const role = f.role?.stringValue || 'user';
      const tokens = Number(f.tokens?.integerValue || f.tokens?.doubleValue) || 0;
      const photoURL = f.photoURL?.stringValue || null;
      totalTokens += tokens;

      const avatarHTML = photoURL
        ? `<div class="u-avatar"><img src="${photoURL}" alt=""></div>`
        : `<div class="u-avatar">${email[0].toUpperCase()}</div>`;

      return `
        <div class="user-row">
          ${avatarHTML}
          <div class="u-info">
            <div class="u-email">${email}</div>
            <div class="u-meta">Role: ${role}</div>
          </div>
          <div class="u-tokens">${tokens.toLocaleString('id-ID')}</div>
          <button class="u-edit-btn" onclick="openSetTokenModal('${uid}', '${email}', ${tokens})">
            <svg class="ic"><use href="#ic-edit"/></svg>
          </button>
        </div>`;
    }).join('');

    document.getElementById('adminUsers').textContent = docs.length;
    document.getElementById('adminTokens').textContent = totalTokens.toLocaleString('id-ID');

  } catch (e) {
    list.innerHTML = `<div class="user-row"><div class="u-info"><div class="u-meta">Gagal memuat: ${e.message}</div></div></div>`;
  }
}