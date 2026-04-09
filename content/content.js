// adhd_clipper — content script (claude.ai)

const SECTIONS = [
  { id: 'concept',      name: '개념' },
  { id: 'terms',        name: '관련 용어' },
  { id: 'diagram',      name: '전체 다이어그램' },
  { id: 'diagram-desc', name: '다이어그램 설명' },
  { id: 'reference',    name: '레퍼런스' },
];

const TEMPLATE_ID = 'concept-study';
const STORAGE_KEY = 'adhd_clipper_sessions';
const LAST_SECTION_KEY = 'adhd_clipper_last_section';

let floatingBar = null;
let selectedText = '';
let selectedRange = null;

// ── Floating Bar 생성 ──────────────────────────────────────────────

function createFloatingBar() {
  const bar = document.createElement('div');
  bar.id = 'adhd-clipper-bar';

  const select = document.createElement('select');
  select.id = 'adhd-clipper-select';
  SECTIONS.forEach(({ id, name }) => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = name;
    select.appendChild(opt);
  });

  const btn = document.createElement('button');
  btn.id = 'adhd-clipper-save';
  btn.textContent = '📌 저장';

  bar.appendChild(select);
  bar.appendChild(btn);
  document.body.appendChild(bar);

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    saveRemark(select.value);
  });

  // 바깥 클릭 시 닫기
  document.addEventListener('mousedown', onOutsideClick);

  return bar;
}

function onOutsideClick(e) {
  if (floatingBar && !floatingBar.contains(e.target)) {
    hideBar();
  }
}

function showBar(x, y) {
  if (!floatingBar) floatingBar = createFloatingBar();

  // 마지막 사용 섹션 복원
  chrome.storage.local.get(LAST_SECTION_KEY, (data) => {
    const last = data[LAST_SECTION_KEY];
    if (last) {
      const select = floatingBar.querySelector('#adhd-clipper-select');
      select.value = last;
    }
  });

  floatingBar.style.display = 'flex';

  // 화면 밖으로 나가지 않도록 위치 조정
  const barW = 220;
  const barH = 40;
  const left = Math.min(x, window.innerWidth - barW - 8);
  const top = Math.max(y - barH - 8, 8);

  floatingBar.style.left = `${left + window.scrollX}px`;
  floatingBar.style.top = `${top + window.scrollY}px`;
}

function hideBar() {
  if (floatingBar) floatingBar.style.display = 'none';
  document.removeEventListener('mousedown', onOutsideClick);
}

// ── 텍스트 선택 감지 ───────────────────────────────────────────────

document.addEventListener('mouseup', (e) => {
  // bar 내부 클릭이면 무시
  if (floatingBar && floatingBar.contains(e.target)) return;

  const selection = window.getSelection();
  const text = selection?.toString().trim();

  if (text && text.length > 0) {
    selectedText = text;
    selectedRange = selection.getRangeAt(0).cloneRange();
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    showBar(rect.left + rect.width / 2, rect.top);
  } else {
    hideBar();
  }
});

// ── 저장 ──────────────────────────────────────────────────────────

function getSessionKey() {
  // URL에서 conversation id 추출 (claude.ai/chat/<id>)
  return window.location.href.split('?')[0];
}

function saveRemark(sectionId) {
  if (!selectedText) return;

  const sectionName = SECTIONS.find(s => s.id === sectionId)?.name ?? sectionId;
  const sessionKey = getSessionKey();

  const remark = {
    id: crypto.randomUUID(),
    text: selectedText,
    sectionId,
    sectionName,
    createdAt: new Date().toISOString(),
  };

  chrome.storage.local.get([STORAGE_KEY, LAST_SECTION_KEY], (data) => {
    const sessions = data[STORAGE_KEY] ?? {};

    if (!sessions[sessionKey]) {
      sessions[sessionKey] = {
        title: document.title || sessionKey,
        url: sessionKey,
        createdAt: new Date().toISOString(),
        remarks: [],
      };
    }

    sessions[sessionKey].remarks.push(remark);

    const count = sessions[sessionKey].remarks.length;
    chrome.storage.local.set({
      [STORAGE_KEY]: sessions,
      [LAST_SECTION_KEY]: sectionId,
    }, () => {
      // 아이콘 badge에 저장된 remark 수 표시
      chrome.runtime.sendMessage({ type: 'UPDATE_BADGE', count });
      showToast(`📌 "${sectionName}" 저장 (총 ${count}개)`);
      hideBar();
      window.getSelection()?.removeAllRanges();
      selectedText = '';
    });
  });
}

// ── Toast ─────────────────────────────────────────────────────────

function showToast(message) {
  const existing = document.getElementById('adhd-clipper-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'adhd-clipper-toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  // force reflow for animation
  toast.getBoundingClientRect();
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 1800);
}
