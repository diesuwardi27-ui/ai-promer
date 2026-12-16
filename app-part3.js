/* ============================================================
   APP PART 3 — Top Up, QRIS (KiPay), Admin Token Management
   ============================================================ */

const BACKEND_URL = 'https://promair-backend-production.up.railway.app';

let selectedTopup = null;
let selectedMethod = 'qris';
let currentTrx = null;
let qrPollingTimer = null;
let qrCountdownTimer = null;

/* ============================================================
   Pilih Paket Top Up
   ============================================================ */
function pickTopupPlan(el) {
  document.querySelectorAll('#topupView .plan-card').forEach(c =>
    c.classList.remove('selected'));
  el.classList.add('selected');
  selectedTopup = {
    amount: Number(el.dataset.amount),
    price: Number(el.dataset.price),
    label: `${el.dataset.amount} Token`
  };
}

/* ============================================================
   Pilih Metode Bayar
   ============================================================ */
function pickPayMethod(el) {
  if (el.classList.contains('coming-soon')) {
    showToast('Metode ini segera hadir');
    return;
  }
  document.querySelectorAll('.pay-method').forEach(b =>
    b.classList.remove('active'));
  el.classList.add('active');
  selectedMethod = el.dataset.method;
}

/* ============================================================
   Buka Topup View dengan paket terpilih (dari user panel)
   ============================================================ */
function openTopupFor(amount, price) {
  loginView.style.display = 'none';
  registerView.style.display = 'none';
  forgotView.style.display = 'none';
  adminView.classList.remove('active');
  userView.classList.remove('active');
  document.getElementById('chatView').classList.remove('active');
  document.getElementById('modelsView').classList.remove('active');
  document.getElementById('topupView').classList.add('active');

  document.getElementById('topupCurrentTokens').textContent =
    document.getElementById('userTokens').textContent;

  const av = document.getElementById('topupAvatar');
  if (typeof renderAvatarElement === 'function') {
    renderAvatarElement(av, currentUser.email, avatarDataURL, false);
  }

  loadTopupHistory();

  // Prefill paket
  setTimeout(() => {
    const card = document.querySelector(`#topupView .plan-card[data-amount="${amount}"]`);
    if (card) {
      document.querySelectorAll('#topupView .plan-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedTopup = { amount, price, label: `${amount} Token` };
    }
  }, 50);

  if (typeof closeDrawer === 'function') closeDrawer();
}

/* ============================================================
   Submit Top Up → Modal Konfirmasi
   ============================================================ */
document.getElementById('submitTopup').addEventListener('click', () => {
  if (!selectedTopup) {
    showToast('Pilih paket dulu');
    return;
  }

  if (selectedMethod !== 'qris') {
    showToast('Saat ini hanya QRIS yang tersedia');
    return;
  }

  document.getElementById('tsPlan').textContent = selectedTopup.label;
  document.getElementById('tsTokens').textContent = selectedTopup.amount.toLocaleString('id-ID') + ' Token';
  document.getElementById('tsMethod').textContent = 'QRIS';
  document.getElementById('tsPrice').textContent =
    'Rp' + selectedTopup.price.toLocaleString('id-ID');

  document.getElementById('topupModal').classList.add('active');
});

document.getElementById('cancelTopup').addEventListener('click', () => {
  document.getElementById('topupModal').classList.remove('active');
});

/* ============================================================
   Konfirmasi → Buat Transaksi KiPay
   ============================================================ */
document.getElementById('confirmTopup').addEventListener('click', async () => {
  if (!selectedTopup) return;

  const btn = document.getElementById('confirmTopup');
  btn.disabled = true;
  btn.textContent = 'Memproses...';

  try {
    const trx = await createKiPayTransaction(
      selectedTopup.price,
      `Top up ${selectedTopup.amount} token`
    );

    currentTrx = {
      ...trx,
      tokenAmount: selectedTopup.amount,
      providerKey: selectedTopup.providerKey || null
    };

    await saveTopupRequest({
      amount: selectedTopup.amount,
      price: trx.amount,
      method: 'qris',
      status: 'pending',
      trx_id: trx.trx_id,
      qr_url: trx.qr_url,
      qr_payload: trx.qr_payload,
      expires_at: trx.expires_at
    });

    document.getElementById('topupModal').classList.remove('active');
    openQrisModal(trx);

  } catch (e) {
    showToast('Gagal: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Konfirmasi';
  }
});

/* ============================================================
   Buat Transaksi KiPay via Backend Proxy
   ============================================================ */
async function createKiPayTransaction(amount, note) {
  const res = await fetch(`${BACKEND_URL}/api/create-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, note })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal buat transaksi');
  }
  return await res.json();
}

/* ============================================================
   Buka Modal QRIS
   ============================================================ */
function openQrisModal(trx) {
  const modal = document.getElementById('qrisModal');
  const img = document.getElementById('qrImage');
  const loading = document.getElementById('qrLoading');

  img.style.display = 'none';
  loading.style.display = 'flex';
  loading.innerHTML = '<div class="spinner"></div><span>Memuat QR...</span>';

  document.getElementById('qrAmount').textContent =
    'Rp' + trx.amount.toLocaleString('id-ID');
  document.getElementById('qrTrxId').textContent = trx.trx_id;
  document.getElementById('qrMerchant').textContent = trx.merchant_name || 'Promair';

  const expires = new Date(trx.expires_at);
  document.getElementById('qrExpires').textContent =
    expires.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  img.onload = () => {
    loading.style.display = 'none';
    img.style.display = 'block';
  };
  img.onerror = () => {
    loading.innerHTML = '<span style="color:var(--danger)">QR gagal dimuat</span>';
  };
  img.src = `${BACKEND_URL}/api/qr/${trx.trx_id}`;

  updateQrStatus('pending', 'Menunggu pembayaran...');
  modal.classList.add('active');

  startQrPolling(trx.trx_id);
  startQrCountdown(new Date(trx.expires_at));

  const simBtn = document.getElementById('simulatePay');
  if (trx.mode === 'sandbox') {
    simBtn.style.display = 'block';
    simBtn.onclick = async () => {
      updateQrStatus('paid', 'Pembayaran berhasil!');
      stopQrPolling();
      stopQrCountdown();
      await handlePaymentSuccess({ trx_id: trx.trx_id });
      setTimeout(closeQrisAndRefresh, 1800);
    };
  } else {
    simBtn.style.display = 'none';
  }
}

/* ============================================================
   Update Status Badge QR
   ============================================================ */
function updateQrStatus(status, text) {
  const el = document.getElementById('qrStatus');
  const txt = document.getElementById('qrStatusText');
  el.className = 'qr-status ' + status;
  txt.textContent = text;
}

/* ============================================================
   Polling Status Pembayaran
   ============================================================ */
function startQrPolling(trxId) {
  stopQrPolling();
  qrPollingTimer = setInterval(async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/check-payment/${trxId}`);
      if (!res.ok) return;
      const data = await res.json();

      if (data.status === 'paid' || data.status === 'success' || data.matched_at) {
        updateQrStatus('paid', 'Pembayaran berhasil!');
        stopQrPolling();
        stopQrCountdown();
        await handlePaymentSuccess(data);
        setTimeout(closeQrisAndRefresh, 2000);
      } else if (data.status === 'expired' || data.status === 'cancelled') {
        updateQrStatus('expired', 'Pembayaran kadaluarsa');
        stopQrPolling();
        stopQrCountdown();
      }
    } catch (e) {
      console.warn('Polling error:', e);
    }
  }, 3000);
}

function stopQrPolling() {
  if (qrPollingTimer) {
    clearInterval(qrPollingTimer);
    qrPollingTimer = null;
  }
}

/* ============================================================
   Countdown Timer
   ============================================================ */
function startQrCountdown(expiresDate) {
  stopQrCountdown();
  const update = () => {
    const now = new Date();
    const diff = expiresDate - now;
    if (diff <= 0) {
      document.getElementById('qrCountdown').textContent = '00:00';
      stopQrCountdown();
      updateQrStatus('expired', 'Waktu habis');
      return;
    }
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    document.getElementById('qrCountdown').textContent =
      `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  update();
  qrCountdownTimer = setInterval(update, 1000);
}

function stopQrCountdown() {
  if (qrCountdownTimer) {
    clearInterval(qrCountdownTimer);
    qrCountdownTimer = null;
  }
}

/* ============================================================
   Handle Pembayaran Sukses
   ============================================================ */
async function handlePaymentSuccess(data) {
  if (!currentTrx) return;

  try {
    await updateTopupStatusByTrxId(currentTrx.trx_id, 'approved');
    await addUserTokens(currentUser.uid, currentTrx.tokenAmount);

    if (currentTrx.providerKey && typeof grantProviderAccess === 'function') {
      await grantProviderAccess(currentTrx.providerKey);
      if (typeof renderProviders === 'function') renderProviders();
    }

    showToast(`✅ Pembayaran berhasil! +${currentTrx.tokenAmount.toLocaleString('id-ID')} token`);
  } catch (e) {
    console.error('Gagal update:', e);
  }
}

/* ============================================================
   Update Status Topup by trx_id
   ============================================================ */
async function updateTopupStatusByTrxId(trxId, status) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const list = JSON.parse(localStorage.getItem('promair_topups') || '[]');
    const idx = list.findIndex(t => t.trx_id === trxId);
    if (idx >= 0) {
      list[idx].status = status;
      localStorage.setItem('promair_topups', JSON.stringify(list));
    }
    return;
  }

  const searchUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents:runQuery`;
  const searchRes = await fetch(searchUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'topups' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'trx_id' },
            op: 'EQUAL',
            value: { stringValue: trxId }
          }
        },
        limit: 1
      }
    })
  });

  const results = await searchRes.json();
  const docName = results[0]?.document?.name;
  if (!docName) return;

  const docId = docName.split('/').pop();
  const updateUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/topups/${docId}?updateMask.fieldPaths=status`;

  await fetch(updateUrl, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: { status: { stringValue: status } }
    })
  });
}

/* ============================================================
   Simpan Topup Request ke Firestore
   ============================================================ */
async function saveTopupRequest(data) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const list = JSON.parse(localStorage.getItem('promair_topups') || '[]');
    list.unshift({
      id: 'demo-' + Date.now(),
      uid: currentUser.uid,
      email: currentUser.email,
      ...data,
      createdAt: new Date().toISOString()
    });
    localStorage.setItem('promair_topups', JSON.stringify(list));
    return;
  }

  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/topups`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: {
        uid: { stringValue: currentUser.uid },
        email: { stringValue: currentUser.email },
        amount: { integerValue: String(data.amount) },
        price: { integerValue: String(data.price) },
        method: { stringValue: data.method },
        status: { stringValue: data.status },
        trx_id: { stringValue: data.trx_id || '' },
        qr_url: { stringValue: data.qr_url || '' },
        qr_payload: { stringValue: data.qr_payload || '' },
        expires_at: { stringValue: data.expires_at || '' },
        createdAt: { timestampValue: new Date().toISOString() }
      }
    })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error('Gagal simpan top up: ' + err);
  }
}

/* ============================================================
   Tambah Token ke User
   ============================================================ */
async function addUserTokens(uid, amount) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const users = JSON.parse(localStorage.getItem('promair_demo_users') || '{}');
    users[uid] = (users[uid] || 0) + amount;
    localStorage.setItem('promair_demo_users', JSON.stringify(users));
    return;
  }

  const tokenNow = await fetchUserTokens(uid, idToken);
  const newTotal = tokenNow + amount;

  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=tokens`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: { tokens: { integerValue: String(newTotal) } }
    })
  });

  if (!res.ok) throw new Error('Gagal tambah token');
}

/* ============================================================
   Set Token User (untuk admin)
   ============================================================ */
async function setUserTokens(uid, value) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const users = JSON.parse(localStorage.getItem('promair_demo_users') || '{}');
    users[uid] = value;
    localStorage.setItem('promair_demo_users', JSON.stringify(users));
    return;
  }

  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=tokens`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: { tokens: { integerValue: String(value) } }
    })
  });

  if (!res.ok) throw new Error('Gagal set token');
}

/* ============================================================
   Load Riwayat Top Up User
   ============================================================ */
async function loadTopupHistory() {
  const list = document.getElementById('topupHistory');
  if (!list) return;

  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const all = JSON.parse(localStorage.getItem('promair_topups') || '[]');
    const mine = all.filter(t => t.uid === currentUser.uid);
    renderTopupHistory(list, mine);
    return;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/topups?pageSize=50`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${idToken}` } });
    if (!res.ok) throw new Error('Gagal ambil data');
    const data = await res.json();
    const docs = data.documents || [];

    const mine = docs
      .map(d => {
        const f = d.fields || {};
        return {
          id: d.name.split('/').pop(),
          uid: f.uid?.stringValue,
          amount: Number(f.amount?.integerValue || 0),
          price: Number(f.price?.integerValue || 0),
          method: f.method?.stringValue,
          status: f.status?.stringValue,
          createdAt: f.createdAt?.timestampValue
        };
      })
      .filter(t => t.uid === currentUser.uid);

    renderTopupHistory(list, mine);
  } catch (e) {
    list.innerHTML = `<div class="user-row"><div class="u-info"><div class="u-meta">Gagal: ${e.message}</div></div></div>`;
  }
}

function renderTopupHistory(list, items) {
  if (items.length === 0) {
    list.innerHTML = `<div class="user-row"><div class="u-info"><div class="u-meta">Belum ada transaksi</div></div></div>`;
    return;
  }

  const statusLabel = { pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' };
  list.innerHTML = items.map(t => {
    const date = t.createdAt
      ? new Date(t.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
      : '—';
    return `
      <div class="user-row">
        <div class="u-info">
          <div class="u-email">${t.amount} Token · Rp${t.price.toLocaleString('id-ID')}</div>
          <div class="u-meta">${date} · ${t.method?.toUpperCase()}</div>
        </div>
        <div class="ta-status ${t.status}">${statusLabel[t.status] || t.status}</div>
      </div>`;
  }).join('');
}

/* ============================================================
   Tutup Modal QRIS & Refresh UI
   ============================================================ */
function closeQrisAndRefresh() {
  stopQrPolling();
  stopQrCountdown();
  document.getElementById('qrisModal').classList.remove('active');
  currentTrx = null;

  selectedTopup = null;
  document.querySelectorAll('#topupView .plan-card').forEach(c =>
    c.classList.remove('selected'));

  loadTopupHistory();
  refreshUserTokens();
}

document.getElementById('closeQr').addEventListener('click', () => {
  if (currentTrx && confirm('Tutup? Pembayaran akan tetap berjalan di background.')) {
    closeQrisAndRefresh();
  }
});

async function refreshUserTokens() {
  const t = await fetchUserTokens(currentUser.uid, idToken);
  const el = document.getElementById('userTokens');
  if (el) el.textContent = t;
  const t2 = document.getElementById('topupCurrentTokens');
  if (t2) t2.textContent = t;
  const t3 = document.getElementById('chatTokens');
  if (t3) t3.textContent = t;
}

/* ============================================================
   ADMIN: Load Top Up Pending
   ============================================================ */
async function loadTopupPending() {
  const list = document.getElementById('topupPendingList');
  if (!list) return;

  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const all = JSON.parse(localStorage.getItem('promair_topups') || '[]');
    renderTopupPending(list, all);
    return;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/topups?pageSize=50`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${idToken}` } });
    if (!res.ok) throw new Error('Gagal ambil data');
    const data = await res.json();
    const docs = (data.documents || []).map(d => {
      const f = d.fields || {};
      return {
        id: d.name.split('/').pop()
