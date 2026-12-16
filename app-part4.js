/* ============================================================
   APP PART 4 — AI Models & Chat AI
   ============================================================ */

/* ============================================================
   Daftar Model AI
   ID pakai strip sesuai hasil verifikasi playground
   ============================================================ */
const AI_MODELS = [
  // ===== OpenAI =====
  { id: 'gpt-5.4-pro',    name: 'GPT-5.4 Pro',           provider: 'OpenAI',     icon: 'openai' },
  { id: 'o3-pro',         name: 'OpenAI o3 Pro',         provider: 'OpenAI',     icon: 'openai' },
  { id: 'o3',             name: 'OpenAI o3',             provider: 'OpenAI',     icon: 'openai' },
  { id: 'gpt-5.4',        name: 'GPT-5.4',               provider: 'OpenAI',     icon: 'openai' },
  { id: 'gpt-5.4-codex',  name: 'GPT-5.4 Codex',         provider: 'OpenAI',     icon: 'openai' },
  { id: 'gpt-5.4-mini',   name: 'GPT-5.4 Mini',          provider: 'OpenAI',     icon: 'openai' },

  // ===== Anthropic =====
  { id: 'claude-opus-4-6',   name: 'Claude Opus 4.6',    provider: 'Anthropic',  icon: 'anthropic' },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6',  provider: 'Anthropic',  icon: 'anthropic' },
  { id: 'claude-opus-4-5',   name: 'Claude Opus 4.5',    provider: 'Anthropic',  icon: 'anthropic' },

  // ===== Google =====
  { id: 'gemini-4-beta',         name: 'Gemini 4 Beta',         provider: 'Google', icon: 'google' },
  { id: 'gemini-4-hydrogen',     name: 'Gemini 4 Hydrogen',     provider: 'Google', icon: 'google' },
  { id: 'gemini-4-carbon',       name: 'Gemini 4 Carbon',       provider: 'Google', icon: 'google' },
  { id: 'gemini-4-neon',         name: 'Gemini 4 Neon',         provider: 'Google', icon: 'google' },
  { id: 'gemini-4-pro',          name: 'Gemini 4 Pro',          provider: 'Google', icon: 'google' },
  { id: 'gemini-3.5-pro',        name: 'Gemini 3.5 Pro',        provider: 'Google', icon: 'google' },
  { id: 'gemini-3.1-pro',        name: 'Gemini 3.1 Pro',        provider: 'Google', icon: 'google' },
  { id: 'gemini-3-pro',          name: 'Gemini 3 Pro',          provider: 'Google', icon: 'google' },
  { id: 'gemini-2.5-deep-think', name: 'Gemini 2.5 Deep Think', provider: 'Google', icon: 'google' },

  // ===== DeepSeek =====
  { id: 'deepseek-r1',    name: 'DeepSeek R1',           provider: 'DeepSeek',   icon: 'deepseek' },

  // ===== xAI =====
  { id: 'grok-4',         name: 'Grok 4',                provider: 'xAI',        icon: 'xai' },

  // ===== Sonar =====
  { id: 'sonar-reasoning-pro', name: 'Sonar Reasoning Pro', provider: 'Sonar',   icon: 'google' }
];

/* Mapping provider → key di providerAccess */
const PROVIDER_KEY_MAP = {
  'OpenAI':    'openai',
  'Anthropic': 'anthropic',
  'Google':    'google',
  'DeepSeek':  'deepseek',
  'xAI':       'xai',
  'Sonar':     'perplexity'
};

let activeModel = null;

/* ============================================================
   Buka View Models
   ============================================================ */
function openModelsView() {
  loginView.style.display = 'none';
  registerView.style.display = 'none';
  forgotView.style.display = 'none';
  adminView.classList.remove('active');
  userView.classList.remove('active');
  document.getElementById('topupView').classList.remove('active');
  document.getElementById('chatView').classList.remove('active');
  document.getElementById('modelsView').classList.add('active');

  const av = document.getElementById('modelsAvatar');
  if (typeof renderAvatarElement === 'function') {
    renderAvatarElement(av, currentUser.email, avatarDataURL, false);
  }

  // Load model aktif dari localStorage
  const saved = localStorage.getItem('promair_active_model');
  if (saved) {
    try { activeModel = JSON.parse(saved); } catch {}
  }
  if (!activeModel) {
    activeModel = AI_MODELS.find(m => m.id === 'gemini-4-beta') || AI_MODELS[0];
  }

  renderModelsList();
  if (typeof closeDrawer === 'function') closeDrawer();
}

/* ============================================================
   Render Daftar Model (hanya yang provider-nya kebuka)
   ============================================================ */
function renderModelsList() {
  const list = document.getElementById('modelList');
  if (!list) return;

  const activeName = document.getElementById('activeModelName');
  const activeProvider = document.getElementById('activeModelProvider');

  if (activeModel) {
    activeName.textContent = activeModel.name;
    activeProvider.textContent = activeModel.provider;
  }

  const available = AI_MODELS.filter(m => {
    const key = PROVIDER_KEY_MAP[m.provider];
    if (key === 'openai') return true;               // OpenAI selalu terbuka
    return providerAccess && providerAccess[key] === true;
  });

  if (available.length === 0) {
    list.innerHTML = `<div class="user-row"><div class="u-info"><div class="u-meta">Belum ada akses model. Beli paket dulu.</div></div></div>`;
    return;
  }

  list.innerHTML = available.map(m => {
    const isActive = activeModel && activeModel.id === m.id;
    const initial = m.name[0].toUpperCase();
    return `
      <div class="model-card ${isActive ? 'active' : ''}" onclick="selectModel('${m.id}')">
        <div class="mc-icon ${m.icon}">${initial}</div>
        <div class="mc-info">
          <div class="mc-name">${m.name}</div>
          <div class="mc-provider">${m.provider}</div>
        </div>
        <div class="mc-check">
          <svg class="ic"><use href="#ic-check"/></svg>
        </div>
      </div>`;
  }).join('');
}

/* ============================================================
   Pilih Model
   ============================================================ */
function selectModel(id) {
  const model = AI_MODELS.find(m => m.id === id);
  if (!model) return;

  const key = PROVIDER_KEY_MAP[model.provider];
  if (key !== 'openai' && (!providerAccess || !providerAccess[key])) {
    showToast('Beli paket ' + model.provider + ' dulu untuk akses model ini');
    return;
  }

  activeModel = model;
  localStorage.setItem('promair_active_model', JSON.stringify(model));
  renderModelsList();

  document.getElementById('activeModelName').textContent = model.name;
  document.getElementById('activeModelProvider').textContent = model.provider;

  showToast('Model aktif: ' + model.name);
}

/* ============================================================
   CHAT VIEW — Buka & Init
   ============================================================ */
let chatMessages = [];
let chatInFlight = false;
let chatAbortCtrl = null;

function openChat() {
  loginView.style.display = 'none';
  registerView.style.display = 'none';
  forgotView.style.display = 'none';
  adminView.classList.remove('active');
  userView.classList.remove('active');
  document.getElementById('topupView').classList.remove('active');
  document.getElementById('modelsView').classList.remove('active');
  document.getElementById('chatView').classList.add('active');

  // Sinkron token
  const t = document.getElementById('userTokens').textContent || '0';
  document.getElementById('chatTokens').textContent = t;

  // Tampilkan model aktif
  const activeLabel = document.getElementById('chatActiveModel');
  if (activeLabel) {
    activeLabel.textContent = activeModel ? `${activeModel.name} · ${activeModel.provider}` : 'Belum ada model';
  }

  if (Number(t) < 1) {
    addErrorMessage('⚠️ Token habis. Top up dulu untuk lanjut chat.');
  }

  setTimeout(() => document.getElementById('chatInput').focus(), 200);
  if (typeof closeDrawer === 'function') closeDrawer();
}

/* ============================================================
   Auto-resize Textarea
   ============================================================ */
const chatInput = document.getElementById('chatInput');
chatInput.addEventListener('input', () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 100) + 'px';
  document.getElementById('chatSend').disabled = chatInput.value.trim() === '';
});

/* ============================================================
   Enter = Kirim (Shift+Enter = Newline)
   ============================================================ */
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChat();
  }
});

document.getElementById('chatSend').addEventListener('click', sendChat);

/* ============================================================
   Kirim Pesan ke AI
   ============================================================ */
async function sendChat() {
  if (chatInFlight) {
    if (chatAbortCtrl) chatAbortCtrl.abort();
    return;
  }

  const text = chatInput.value.trim();
  if (!text) return;

  const tokenNow = Number(document.getElementById('chatTokens').textContent) || 0;
  if (tokenNow < 1) {
    addErrorMessage('⚠️ Token habis. Klik "Beli Token" di menu untuk top up.');
    return;
  }

  chatInput.value = '';
  chatInput.style.height = 'auto';
  document.getElementById('chatSend').disabled = true;

  addMessage('user', text);
  chatMessages.push({ role: 'user', content: text });

  const aiEl = addMessage('ai', '', true);

  chatInFlight = true;
  chatAbortCtrl = new AbortController();
  updateSendButton(true);

  try {
    await streamAIResponse(aiEl, chatAbortCtrl.signal);
    await decrementToken();
  } catch (e) {
    if (e.name === 'AbortError') {
      if (!aiEl.textContent.trim()) aiEl.remove();
    } else {
      aiEl.textContent = '❌ ' + e.message;
      aiEl.classList.remove('typing');
    }
  } finally {
    chatInFlight = false;
    chatAbortCtrl = null;
    updateSendButton(false);
    chatInput.focus();
  }
}

/* ============================================================
   Stream AI Response (pakai backend proxy /api/chat)
   ============================================================ */
async function streamAIResponse(targetEl, signal) {
  const modelId = activeModel?.id || 'gemini-4-beta';

  const res = await fetch(`${BACKEND_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: chatMessages,
      stream: true,
      model: modelId
    }),
    signal
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal terhubung ke AI');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') continue;

      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content || '';
        if (delta) {
          fullContent += delta;
          targetEl.textContent = fullContent;
          scrollChatBottom();
        }
      } catch {}
    }
  }

  targetEl.classList.remove('typing');

  if (!fullContent) {
    targetEl.textContent = '(Kosong)';
  } else {
    chatMessages.push({ role: 'assistant', content: fullContent });
  }
}

/* ============================================================
   Kurangi Token 1x
   ============================================================ */
async function decrementToken() {
  const el = document.getElementById('chatTokens');
  const userTokensEl = document.getElementById('userTokens');

  let cur = Number(el.textContent) || 0;
  if (cur < 1) return;
  cur -= 1;

  el.textContent = cur;
  if (userTokensEl) userTokensEl.textContent = cur;

  if (FIREBASE_CONFIG.projectId !== 'YOUR_PROJECT_ID') {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/users/${currentUser.uid}?updateMask.fieldPaths=tokens`;
      await fetch(url, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fields: { tokens: { integerValue: String(cur) } }
        })
      });
    } catch (e) {
      console.warn('Gagal sync token:', e);
    }
  }
}

/* ============================================================
   Helpers
   ============================================================ */
function addMessage(role, text, typing = false) {
  const list = document.getElementById('chatMessages');
  const empty = list.querySelector('.chat-empty');
  if (empty) empty.remove();

  const el = document.createElement('div');
  el.className = 'msg ' + role + (typing ? ' typing' : '');
  el.textContent = text;
  list.appendChild(el);
  scrollChatBottom();
  return el;
}

function addErrorMessage(text) {
  const list = document.getElementById('chatMessages');
  const empty = list.querySelector('.chat-empty');
  if (empty) empty.remove();

  const el = document.createElement('div');
  el.className = 'msg error';
  el.textContent = text;
  list.appendChild(el);
  scrollChatBottom();
}

function scrollChatBottom() {
  const list = document.getElementById('chatMessages');
  list.scrollTop = list.scrollHeight;
}

function updateSendButton(loading) {
  const btn = document.getElementById('chatSend');
  if (loading) {
    btn.classList.add('stop');
    btn.innerHTML = '<svg class="ic"><use href="#ic-stop"/></svg>';
    btn.disabled = false;
  } else {
    btn.classList.remove('stop');
    btn.innerHTML = '<svg class="ic"><use href="#ic-send"/></svg>';
    btn.disabled = chatInput.value.trim() === '';
  }
}