const STORAGE_KEYS = {
  syncCode: 'lexiquest_sync_code',
  apiBaseUrl: 'lexiquest_api_base',
  history: 'lexiquest_history',
};
const PROD_URL = 'https://lexiquest-1.onrender.com';
const SYNC_CODE_REGEX = /^[A-Z0-9]{6}$/;

const syncInput = document.getElementById('sync-code-input');
const serverSelect = document.getElementById('server-select');
const syncBadge = document.getElementById('sync-badge');
const settingsForm = document.getElementById('settings-form');
const manualForm = document.getElementById('manual-capture-form');
const manualWordInput = document.getElementById('manual-word-input');
const manualContextInput = document.getElementById('manual-context-input');
const manualSubmitBtn = document.getElementById('manual-submit-btn');
const statusBox = document.getElementById('status-box');
const historyList = document.getElementById('history-list');
const historyCount = document.getElementById('history-count');
const openGameBtn = document.getElementById('open-game-btn');

function setStatus(ok, message) {
  statusBox.textContent = message;
  statusBox.className = `status-box ${ok ? 'status-ok' : 'status-err'}`;
}

function updateSyncBadge(code) {
  if (SYNC_CODE_REGEX.test(code)) {
    syncBadge.textContent = `ĐÃ GHÉP: ${code}`;
    syncBadge.className = 'badge badge-ok';
  } else {
    syncBadge.textContent = 'CHƯA LƯU';
    syncBadge.className = 'badge badge-warn';
  }
}

function renderHistory(items) {
  const recentTen = Array.isArray(items) ? items.slice(0, 10) : [];
  historyCount.textContent = `${recentTen.length}/10`;
  historyList.innerHTML = '';

  if (recentTen.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'empty-note';
    emptyLi.textContent =
      'Bôi đen từ tiếng Anh trên trang web và bấm chuột phải chọn "⚔️ Bắt từ vào LexiQuest"!';
    historyList.appendChild(emptyLi);
    return;
  }

  for (const entry of recentTen) {
    const li = document.createElement('li');
    li.className = 'history-item';

    const top = document.createElement('div');
    top.className = 'history-top';

    const wordSpan = document.createElement('span');
    wordSpan.className = 'history-word';
    wordSpan.textContent = entry.word || '';

    const metaSpan = document.createElement('span');
    metaSpan.className = 'history-meta';
    if (entry.capturedAt) {
      const d = new Date(entry.capturedAt);
      metaSpan.textContent = Number.isNaN(d.getTime())
        ? ''
        : d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }

    top.appendChild(wordSpan);
    top.appendChild(metaSpan);
    li.appendChild(top);

    if (entry.contextSentence) {
      const ctx = document.createElement('div');
      ctx.className = 'history-context';
      ctx.textContent = `"${entry.contextSentence}"`;
      li.appendChild(ctx);
    }

    historyList.appendChild(li);
  }
}

async function loadPopupState() {
  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.syncCode,
    STORAGE_KEYS.apiBaseUrl,
    STORAGE_KEYS.history,
  ]);

  const savedCode = String(stored[STORAGE_KEYS.syncCode] || '')
    .trim()
    .toUpperCase();
  const savedServer = stored[STORAGE_KEYS.apiBaseUrl] || PROD_URL;

  syncInput.value = savedCode;
  serverSelect.value =
    savedServer === 'http://localhost:3000' ? 'http://localhost:3000' : PROD_URL;
  updateSyncBadge(savedCode);
  renderHistory(stored[STORAGE_KEYS.history] || []);
}

syncInput.addEventListener('input', () => {
  syncInput.value = syncInput.value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
});

serverSelect.addEventListener('change', async () => {
  await chrome.storage.local.set({
    [STORAGE_KEYS.apiBaseUrl]: serverSelect.value,
  });
  setStatus(true, `Đã chuyển máy chủ sang ${serverSelect.value}`);
});

settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = syncInput.value.trim().toUpperCase();
  if (!SYNC_CODE_REGEX.test(code)) {
    setStatus(false, 'Mã Đồng Bộ phải gồm đúng 6 ký tự chữ in hoa hoặc số.');
    return;
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.syncCode]: code,
    [STORAGE_KEYS.apiBaseUrl]: serverSelect.value,
  });
  updateSyncBadge(code);
  setStatus(true, `Đã lưu mã đồng bộ ${code}! Sẵn sàng bắt từ trên web.`);
});

manualForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const word = manualWordInput.value.trim();
  const contextSentence = manualContextInput.value.trim();
  if (!word) return;

  manualSubmitBtn.disabled = true;
  chrome.runtime.sendMessage(
    {
      type: 'LEXIQUEST_MANUAL_CAPTURE',
      payload: {
        word,
        contextSentence,
        sourceTitle: 'LexiQuest Popup Quick Catch',
      },
    },
    async (res) => {
      manualSubmitBtn.disabled = false;
      if (chrome.runtime.lastError || !res || !res.ok) {
        setStatus(
          false,
          (res && res.error) || 'Không thể gửi từ lên máy chủ LexiQuest.'
        );
        return;
      }

      manualWordInput.value = '';
      manualContextInput.value = '';
      setStatus(
        true,
        res.deduplicated
          ? `Từ "${res.word}" đã nằm sẵn trong danh sách chờ!`
          : `⚔️ Đã bắt từ "${res.word}" vào kho LexiQuest!`
      );
      const updated = await chrome.storage.local.get([STORAGE_KEYS.history]);
      renderHistory(updated[STORAGE_KEYS.history] || []);
    }
  );
});

openGameBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: PROD_URL });
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEYS.history]) {
    renderHistory(changes[STORAGE_KEYS.history].newValue || []);
  }
});

loadPopupState();
