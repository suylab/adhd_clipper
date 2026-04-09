// adhd_clipper — popup.js

const STORAGE_KEY = 'adhd_clipper_sessions';
const SETTINGS_KEY = 'adhd_clipper_settings';

let currentSessionKey = null;
let currentSession = null;

// ── Init ──────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await loadCurrentSession();
  bindEvents();
});

// ── Settings ──────────────────────────────────────────────────────

async function loadSettings() {
  const data = await storageGet(SETTINGS_KEY);
  const s = data[SETTINGS_KEY] ?? {};
  document.getElementById('cf-url').value = s.url ?? '';
  document.getElementById('cf-email').value = s.email ?? '';
  document.getElementById('cf-token').value = s.token ?? '';
  document.getElementById('cf-space').value = s.spaceKey ?? '';
}

document.getElementById('btn-save-settings').addEventListener('click', async () => {
  const settings = {
    url: document.getElementById('cf-url').value.trim().replace(/\/$/, ''),
    email: document.getElementById('cf-email').value.trim(),
    token: document.getElementById('cf-token').value.trim(),
    spaceKey: document.getElementById('cf-space').value.trim(),
  };
  await storageSet({ [SETTINGS_KEY]: settings });
  showMsg(document.getElementById('settings-msg'), '✓ 저장됨', '#a6e3a1');
});

document.getElementById('btn-settings').addEventListener('click', () => {
  document.getElementById('settings-panel').classList.toggle('hidden');
});

// ── Session / Remark List ─────────────────────────────────────────

async function loadCurrentSession() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith('https://claude.ai/')) {
    document.getElementById('session-title').textContent = 'claude.ai 탭을 열어주세요';
    showEmpty();
    return;
  }

  currentSessionKey = tab.url.split('?')[0];
  const data = await storageGet(STORAGE_KEY);
  const sessions = data[STORAGE_KEY] ?? {};
  currentSession = sessions[currentSessionKey] ?? null;

  renderRemarks();
}

function renderRemarks() {
  const list = document.getElementById('remark-list');
  const emptyState = document.getElementById('empty-state');
  const actions = document.getElementById('actions');
  const titleEl = document.getElementById('session-title');

  list.innerHTML = '';

  if (!currentSession || currentSession.remarks.length === 0) {
    showEmpty();
    return;
  }

  titleEl.textContent = currentSession.title || currentSessionKey;
  emptyState.classList.add('hidden');
  actions.classList.remove('hidden');

  currentSession.remarks.forEach((remark) => {
    const li = document.createElement('li');
    li.className = 'remark-item';

    const section = document.createElement('span');
    section.className = 'remark-section';
    section.textContent = remark.sectionName;

    const text = document.createElement('span');
    text.className = 'remark-text';
    text.textContent = remark.text;

    const del = document.createElement('button');
    del.className = 'remark-delete';
    del.textContent = '✕';
    del.title = '삭제';
    del.addEventListener('click', () => deleteRemark(remark.id));

    li.appendChild(section);
    li.appendChild(text);
    li.appendChild(del);
    list.appendChild(li);
  });
}

function showEmpty() {
  document.getElementById('empty-state').classList.remove('hidden');
  document.getElementById('actions').classList.add('hidden');
  document.getElementById('remark-list').innerHTML = '';
  if (currentSessionKey) {
    document.getElementById('session-title').textContent = currentSessionKey;
  }
}

async function deleteRemark(remarkId) {
  const data = await storageGet(STORAGE_KEY);
  const sessions = data[STORAGE_KEY] ?? {};

  if (!sessions[currentSessionKey]) return;
  sessions[currentSessionKey].remarks = sessions[currentSessionKey].remarks.filter(
    (r) => r.id !== remarkId
  );

  await storageSet({ [STORAGE_KEY]: sessions });
  currentSession = sessions[currentSessionKey];
  renderRemarks();
}

// ── Export ────────────────────────────────────────────────────────

function bindEvents() {
  document.getElementById('btn-export').addEventListener('click', exportToConfluence);
}

async function exportToConfluence() {
  const data = await storageGet(SETTINGS_KEY);
  const s = data[SETTINGS_KEY] ?? {};

  if (!s.url || !s.email || !s.token || !s.spaceKey) {
    showMsg(document.getElementById('status-msg'), '⚙️ 설정을 먼저 완료해주세요', '#f38ba8');
    document.getElementById('settings-panel').classList.remove('hidden');
    return;
  }

  if (!currentSession || currentSession.remarks.length === 0) return;

  const btn = document.getElementById('btn-export');
  btn.disabled = true;
  btn.textContent = '📤 내보내는 중...';

  try {
    const html = buildConfluenceHTML(currentSession);
    const pageTitle = `[adhd_clipper] ${currentSession.title || new Date().toLocaleDateString('ko-KR')}`;

    const res = await fetch(`${s.url}/wiki/rest/api/content`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Basic ' + btoa(`${s.email}:${s.token}`),
      },
      body: JSON.stringify({
        type: 'page',
        title: pageTitle,
        space: { key: s.spaceKey },
        body: {
          storage: {
            value: html,
            representation: 'storage',
          },
        },
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? `HTTP ${res.status}`);
    }

    const page = await res.json();
    showMsg(document.getElementById('status-msg'), '✓ Confluence 페이지 생성 완료!', '#a6e3a1');
    btn.textContent = '✓ 완료';

    // 3초 후 버튼 복원
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = '📤 Confluence로 Export';
    }, 3000);

  } catch (e) {
    showMsg(document.getElementById('status-msg'), `❌ ${e.message}`, '#f38ba8');
    btn.disabled = false;
    btn.textContent = '📤 Confluence로 Export';
  }
}

// ── HTML Builder ──────────────────────────────────────────────────

const SECTION_ORDER = ['concept', 'terms', 'diagram', 'diagram-desc', 'reference'];
const SECTION_NAMES = {
  'concept':      '개념',
  'terms':        '관련 용어',
  'diagram':      '전체 다이어그램',
  'diagram-desc': '다이어그램 설명',
  'reference':    '레퍼런스',
};

function buildConfluenceHTML(session) {
  // 섹션별로 remarks 그룹화
  const grouped = {};
  SECTION_ORDER.forEach((id) => { grouped[id] = []; });

  session.remarks.forEach((r) => {
    if (grouped[r.sectionId] !== undefined) {
      grouped[r.sectionId].push(r);
    }
  });

  const sourceUrl = session.url;
  let html = `<p><em>Source: <a href="${escapeHTML(sourceUrl)}">${escapeHTML(sourceUrl)}</a></em></p>`;

  SECTION_ORDER.forEach((sectionId) => {
    const remarks = grouped[sectionId];
    if (remarks.length === 0) return;

    html += `<h2>${escapeHTML(SECTION_NAMES[sectionId])}</h2>`;
    remarks.forEach((r) => {
      html += `<blockquote><p>${escapeHTML(r.text)}</p></blockquote>`;
    });
  });

  return html;
}

function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Helpers ───────────────────────────────────────────────────────

function storageGet(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}

function storageSet(obj) {
  return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
}

function showMsg(el, msg, color = '#cdd6f4') {
  el.textContent = msg;
  el.style.color = color;
  setTimeout(() => { el.textContent = ''; }, 4000);
}
