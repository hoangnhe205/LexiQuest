const MENU_ID = 'lexiquest-capture-word';
const DEFAULT_API_BASE = 'https://lexiquest-1.onrender.com';
const STORAGE_KEYS = {
  syncCode: 'lexiquest_sync_code',
  apiBaseUrl: 'lexiquest_api_base',
  history: 'lexiquest_history',
};
const MAX_HISTORY_ITEMS = 15;
const SYNC_CODE_REGEX = /^[A-Z0-9]{6}$/;

let badgeClearTimer = null;

function registerContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: '⚔️ Bắt từ vào LexiQuest',
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  registerContextMenu();
});

function normalizeWord(raw) {
  const collapsed = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  const stripped = collapsed
    .replace(/^[^\p{L}\p{N}]+/gu, '')
    .replace(/[^\p{L}\p{N}]+$/gu, '')
    .trim();
  return (stripped || collapsed).slice(0, 80);
}

function flashBadge(text, bgColor) {
  if (badgeClearTimer) {
    clearTimeout(badgeClearTimer);
  }
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color: bgColor });
  badgeClearTimer = setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
    badgeClearTimer = null;
  }, 3000);
}

async function ensureContentScriptAndSend(tabId, message) {
  if (!tabId || tabId < 0) return null;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
  } catch {
    // Tab hệ thống (chrome://, Web Store) không cho phép chèn script -> bỏ qua an toàn
  }

  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(response || null);
      });
    } catch {
      resolve(null);
    }
  });
}

async function saveCaptureHistory(entry) {
  const stored = await chrome.storage.local.get([STORAGE_KEYS.history]);
  const current = Array.isArray(stored[STORAGE_KEYS.history])
    ? stored[STORAGE_KEYS.history]
    : [];
  const filtered = current.filter(
    (item) =>
      String(item.word || '').toLowerCase() !==
      String(entry.word || '').toLowerCase()
  );
  const updated = [entry, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  await chrome.storage.local.set({ [STORAGE_KEYS.history]: updated });
  return updated;
}

async function submitCapturedWord(payload) {
  const settings = await chrome.storage.local.get([
    STORAGE_KEYS.syncCode,
    STORAGE_KEYS.apiBaseUrl,
  ]);
  const syncCode = String(settings[STORAGE_KEYS.syncCode] || '')
    .trim()
    .toUpperCase();
  const apiBaseUrl = String(
    settings[STORAGE_KEYS.apiBaseUrl] || DEFAULT_API_BASE
  )
    .trim()
    .replace(/\/+$/, '');

  if (!SYNC_CODE_REGEX.test(syncCode)) {
    flashBadge('!', '#ef4444');
    return {
      ok: false,
      code: 'MISSING_SYNC_CODE',
      error:
        'Chưa cài Mã Đồng Bộ 6 ký tự! Hãy bấm biểu tượng LexiQuest trên thanh trình duyệt để nhập mã.',
    };
  }

  const cleanWord = normalizeWord(payload.word);
  if (!cleanWord) {
    flashBadge('!', '#ef4444');
    return {
      ok: false,
      code: 'INVALID_WORD',
      error: 'Đoạn bôi đen không chứa từ vựng hợp lệ (1–80 ký tự).',
    };
  }

  const body = {
    syncCode,
    word: cleanWord,
    contextSentence: String(payload.contextSentence || '')
      .trim()
      .slice(0, 240),
    sourceUrl: String(payload.sourceUrl || '').trim().slice(0, 1000),
    sourceTitle: String(payload.sourceTitle || '').trim().slice(0, 300),
    meaningHint: String(payload.meaningHint || '').trim().slice(0, 300),
  };

  try {
    const response = await fetch(`${apiBaseUrl}/api/captured-words`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      flashBadge('!', '#ef4444');
      return {
        ok: false,
        code: 'API_ERROR',
        error: data.error || `Máy chủ trả lỗi HTTP ${response.status}.`,
      };
    }

    const savedItem = data.item || body;
    await saveCaptureHistory({
      id: savedItem.id || `${Date.now()}`,
      word: savedItem.word || cleanWord,
      contextSentence: body.contextSentence,
      sourceTitle: body.sourceTitle,
      sourceUrl: body.sourceUrl,
      deduplicated: Boolean(data.deduplicated),
      capturedAt: new Date().toISOString(),
    });

    flashBadge('OK', '#10b981');
    return {
      ok: true,
      word: savedItem.word || cleanWord,
      deduplicated: Boolean(data.deduplicated),
    };
  } catch {
    flashBadge('!', '#ef4444');
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: `Không kết nối được ${apiBaseUrl}. Kiểm tra mạng hoặc đổi Server trong Popup.`,
    };
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;

  const tabId = tab && typeof tab.id === 'number' ? tab.id : null;
  const extracted = await ensureContentScriptAndSend(tabId, {
    type: 'LEXIQUEST_EXTRACT_SELECTION',
    fallbackText: info.selectionText || '',
  });

  const rawWord =
    (extracted && extracted.selectionText) || info.selectionText || '';
  const contextSentence =
    (extracted && extracted.contextSentence) ||
    String(info.selectionText || '').trim().slice(0, 240);
  const sourceUrl =
    (extracted && extracted.sourceUrl) || (tab && tab.url) || info.pageUrl || '';
  const sourceTitle =
    (extracted && extracted.sourceTitle) || (tab && tab.title) || '';

  const result = await submitCapturedWord({
    word: rawWord,
    contextSentence,
    sourceUrl,
    sourceTitle,
  });

  if (tabId) {
    await ensureContentScriptAndSend(tabId, {
      type: 'LEXIQUEST_SHOW_TOAST',
      ok: result.ok,
      title: result.ok
        ? result.deduplicated
          ? `⚔️ Từ "${result.word}" đã có trong kho chờ!`
          : `⚔️ Đã bắt "${result.word}" vào LexiQuest!`
        : '⚠️ Chưa bắt được từ vựng',
      detail: result.ok
        ? contextSentence
          ? `"${contextSentence}"`
          : 'Mở Thị Trấn → 🌐 Từ Bắt Trên Web để luyện ngay!'
        : result.error,
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === 'LEXIQUEST_MANUAL_CAPTURE') {
    submitCapturedWord(message.payload || {})
      .then((res) => sendResponse(res))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'Lỗi không xác định.',
        })
      );
    return true;
  }
  return false;
});
