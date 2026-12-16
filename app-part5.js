/* ============================================================
   APP PART 5 — Provider Access & Paket
   ============================================================ */

/* ============================================================
   Definisi Provider & Paket (sesuai aturan yang ditetapkan)
   ============================================================ */
const PROVIDERS = [
  {
    key: 'openai',
    name: 'OpenAI',
    icon: 'O',
    iconClass: 'openai',
    models: 6,
    modelList: 'GPT-5.4 Pro, o3 Pro, o3, GPT-5.4, GPT-5.4 Codex, GPT-5.4 Mini',
    desc: 'Akses ke model flagship OpenAI termasuk GPT-5.4 Pro',
    price: 0,
    tokens: 10,
    badge: 'GRATIS',
    canBuy: false
  },
  {
    key: 'anthropic',
    name: 'Anthropic Claude',
    icon: 'A',
    iconClass: 'anthropic',
    models: 3,
    modelList: 'Claude Opus 4.6, Sonnet 4.6, Opus 4.5',
    desc: 'Semua model Claude, akses penuh 1 model Pro + 2 model biasa',
    price: 50000,
    tokens: 1000000,
    badge: '1 JUTA TOKEN',
    canBuy: true
  },
  {
    key: 'google',
    name: 'Google Gemini',
    icon: 'G',
    iconClass: 'google',
    models: 9,
    modelList: 'Gemini 4 Pro/Beta/Hydrogen/Carbon/Neon, 3.5/3.1/3 Pro, 2.5 Deep Think',
    desc: 'Semua model Gemini termasuk seri terbaru Gemini 4',
    price: 70000,
    tokens: 2000000,
    badge: 'PREMIUM · 2 JUTA',
    canBuy: true
  },
  {
    key: 'deepseek',
    name: 'DeepSeek',
    icon: 'D',
    iconClass: 'deepseek',
    models: 1,
    modelList: 'DeepSeek R1',
    desc: 'Reasoning powerful, akses mingguan',
    price: 5000,
    tokens: 150,
    badge: 'MINGGUAN',
    canBuy: true
  },
  {
    key: 'xai',
    name: 'xAI Grok',
    icon: 'X',
    iconClass: 'xai',
    models: 1,
    modelList: 'Grok 4',
    desc: 'Grok 4 dari xAI untuk percakapan cepat',
    price: 20000,
    tokens: 309,
    badge: '309 TOKEN',
    canBuy: true
  },
  {
    key: 'perplexity',
    name: 'Perplexity Sonar',
    icon: 'P',
    iconClass: 'perplexity',
    models: 1,
    modelList: 'Sonar Reasoning Pro',
    desc: 'Pencarian realtime, unlimited selama aktif',
    price: 250000,
    tokens: 5000000,
    badge: 'UNLIMITED · 5 JUTA',
    canBuy: true
  }
];

/* ============================================================
   State Akses Provider User
   ============================================================ */
let providerAccess = {
  openai: true,
  anthropic: false,
  google: false,
  deepseek: false,
  xai: false,
  perplexity: false
};

/* ============================================================
   Render Provider List di User Panel
   ============================================================ */
function renderProviders() {
  const list = document.getElementById('providerList');
  if (!list) return;

  list.innerHTML = PROVIDERS.map(p => {
    const unlocked = providerAccess[p.key];
    const priceFormatted = p.price === 0
      ? 'GRATIS'
      : 'Rp' + p.price.toLocaleString('id-ID');
    const tokensText = p.tokens > 0
      ? `+${p.tokens.toLocaleString('id-ID')} token`
      : '';

    return `
      <div class="provider-card ${unlocked ? 'unlocked' : ''}">
        <div class="pc-header">
          <div class="pc-icon ${p.iconClass}">${p.icon}</div>
          <div class="pc-title">
            <div class="pc-name">${p.name}</div>
            <div class="pc-models">${p.models} model · ${p.modelList.split(',')[0]}${p.models > 1 ? ', dll' : ''}</div>
          </div>
        </div>
        <div class="pc-desc">${p.desc}</div>
        <div class="pc-footer">
          <div class="pc-price">
            <div class="pc-price-amount">${priceFormatted}</div>
            <div class="pc-price-tokens">${tokensText}</div>
          </div>
          ${unlocked
            ? `<button class="pc-buy-btn" disabled>✓ AKTIF</button>`
            : `<button class="pc-buy-btn" onclick="buyProvider('${p.key}')">Beli</button>`
          }
        </div>
      </div>`;
  }).join('');
}

/* ============================================================
   Beli Provider → Isi Topup Modal
   ============================================================ */
function buyProvider(providerKey) {
  const provider = PROVIDERS.find(p => p.key === providerKey);
  if (!provider) return;

  if (provider.price === 0) {
    showToast('Provider ini gratis untuk semua user');
    return;
  }

  if (providerAccess[providerKey]) {
    showToast('Provider ini sudah aktif');
    return;
  }

  if (!confirm(`Beli akses ${provider.name}?\n\nHarga: Rp${provider.price.toLocaleString('id-ID')}\nToken didapat: ${provider.tokens.toLocaleString('id-ID')}\n\nLanjut ke pembayaran QRIS?`)) {
    return;
  }

  // Set selectedTopup dengan paket provider
  selectedTopup = {
    amount: provider.tokens,
    price: provider.price,
    label: `${provider.name} · ${provider.tokens.toLocaleString('id-ID')} token`,
    providerKey: provider.key
  };
  selectedMethod = 'qris';

  // Update modal konfirmasi
  document.getElementById('tsPlan').textContent = provider.name;
  document.getElementById('tsTokens').textContent = provider.tokens.toLocaleString('id-ID') + ' Token';
  document.getElementById('tsMethod').textContent = 'QRIS';
  document.getElementById('tsPrice').textContent = 'Rp' + provider.price.toLocaleString('id-ID');

  // Buka modal konfirmasi
  document.getElementById('topupModal').classList.add('active');
  if (typeof closeDrawer === 'function') closeDrawer();
}

/* ============================================================
   Fetch Provider Access dari Firestore
   ============================================================ */
async function fetchProviderAccess(uid, token) {
  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const saved = JSON.parse(localStorage.getItem('promair_access_' + uid) || '{}');
    return {
      openai: true,
      anthropic: !!saved.anthropic,
      google: !!saved.google,
      deepseek: !!saved.deepseek,
      xai: !!saved.xai,
      perplexity: !!saved.perplexity
    };
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${uid}`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (!res.ok) return { openai: true };
    const data = await res.json();
    const f = data.fields || {};
    const pa = f.providerAccess?.mapValue?.fields || {};
    return {
      openai: true,
      anthropic: pa.anthropic?.booleanValue || false,
      google: pa.google?.booleanValue || false,
      deepseek: pa.deepseek?.booleanValue || false,
      xai: pa.xai?.booleanValue || false,
      perplexity: pa.perplexity?.booleanValue || false
    };
  } catch {
    return { openai: true };
  }
}

/* ============================================================
   Grant Provider Access ke User setelah Topup Sukses
   ============================================================ */
async function grantProviderAccess(providerKey) {
  providerAccess[providerKey] = true;

  if (FIREBASE_CONFIG.projectId === 'YOUR_PROJECT_ID') {
    const saved = JSON.parse(localStorage.getItem('promair_access_' + currentUser.uid) || '{}');
    saved[providerKey] = true;
    localStorage.setItem('promair_access_' + currentUser.uid, JSON.stringify(saved));
    return;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${currentUser.uid}?updateMask.fieldPaths=providerAccess.${providerKey}`;
    await fetch(url, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${idToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          providerAccess: {
            mapValue: {
              fields: {
                [providerKey]: { booleanValue: true }
              }
            }
          }
        }
      })
    });
  } catch (e) {
    console.warn('Gagal simpan provider access:', e);
  }
}

/* ============================================================
   Helper: Cek Akses Model (dipakai di chat / model list)
   ============================================================ */
function hasProviderAccess(providerName) {
  const key = PROVIDER_KEY_MAP[providerName];
  if (key === 'openai') return true;
  return providerAccess && providerAccess[key] === true;
}

/* ============================================================
   Render Ulang Provider setelah Grant
   ============================================================ */
function refreshProvidersIfVisible() {
  const pv = document.getElementById('userView');
  if (pv && pv.classList.contains('active')) {
    renderProviders();
  }
}