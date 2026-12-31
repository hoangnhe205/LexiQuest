(() => {
  if (window.__LEXIQUEST_WEB_CATCHER_READY__) {
    return;
  }
  window.__LEXIQUEST_WEB_CATCHER_READY__ = true;

  const MAX_CONTEXT_LENGTH = 240;

  function clampSentenceAroundWord(sentence, targetWord) {
    const clean = String(sentence || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length <= MAX_CONTEXT_LENGTH) {
      return clean;
    }

    const lowerSentence = clean.toLowerCase();
    const lowerTarget = String(targetWord || '')
      .trim()
      .toLowerCase();
    const idx = lowerTarget ? lowerSentence.indexOf(lowerTarget) : -1;

    if (idx === -1) {
      return `${clean.slice(0, MAX_CONTEXT_LENGTH - 3).trim()}...`;
    }

    const halfWindow = Math.floor(
      (MAX_CONTEXT_LENGTH - lowerTarget.length - 6) / 2
    );
    const start = Math.max(0, idx - Math.max(20, halfWindow));
    const end = Math.min(
      clean.length,
      start + MAX_CONTEXT_LENGTH - (start > 0 ? 3 : 0) - 3
    );
    const prefix = start > 0 ? '...' : '';
    const suffix = end < clean.length ? '...' : '';
    return `${prefix}${clean.slice(start, end).trim()}${suffix}`.slice(
      0,
      MAX_CONTEXT_LENGTH
    );
  }

  function extractContextFromSelection(fallbackText) {
    const selection = window.getSelection();
    const selectedText = String(
      (selection && selection.toString()) || fallbackText || ''
    )
      .replace(/\s+/g, ' ')
      .trim();

    if (!selection || selection.rangeCount === 0 || !selectedText) {
      return {
        selectionText: selectedText,
        contextSentence: selectedText.slice(0, MAX_CONTEXT_LENGTH),
        sourceUrl: window.location.href,
        sourceTitle: document.title || '',
      };
    }

    const range = selection.getRangeAt(0);
    let container = range.commonAncestorContainer;
    if (container && container.nodeType === Node.TEXT_NODE) {
      container = container.parentElement;
    }

    // Leo lên thẻ khối gần nhất (p, li, td, article, div...) để lấy đủ cả câu ngữ cảnh
    let blockEl = container;
    let steps = 0;
    while (
      blockEl &&
      blockEl.parentElement &&
      steps < 4 &&
      ['SPAN', 'A', 'STRONG', 'EM', 'B', 'I', 'CODE', 'MARK', 'FONT'].includes(
        blockEl.tagName
      )
    ) {
      blockEl = blockEl.parentElement;
      steps += 1;
    }

    const rawBlockText = String(
      (blockEl && blockEl.textContent) || selectedText
    )
      .replace(/\s+/g, ' ')
      .trim();

    const sentences = rawBlockText
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const matchedSentence =
      sentences.find((s) =>
        s.toLowerCase().includes(selectedText.toLowerCase())
      ) || rawBlockText;

    return {
      selectionText: selectedText,
      contextSentence: clampSentenceAroundWord(matchedSentence, selectedText),
      sourceUrl: window.location.href,
      sourceTitle: document.title || '',
    };
  }

  let toastTimer = null;

  function showPixelToast({ ok, title, detail }) {
    let host = document.getElementById('lexiquest-pixel-toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'lexiquest-pixel-toast-host';
      host.style.position = 'fixed';
      host.style.right = '16px';
      host.style.bottom = '16px';
      host.style.zIndex = '2147483647';
      host.style.pointerEvents = 'none';
      document.documentElement.appendChild(host);
    }

    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const accent = ok ? '#f59e0b' : '#f43f5e';
    const badgeBg = ok ? '#10b981' : '#f43f5e';

    shadow.innerHTML = `
      <style>
        .toast {
          max-width: 340px;
          background: #0b0f19;
          color: #f8fafc;
          border: 2px solid ${accent};
          box-shadow: 4px 4px 0 #000000, 0 10px 24px rgba(0, 0, 0, 0.65);
          padding: 10px 12px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
          line-height: 1.45;
          animation: popIn 140ms ease-out;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 4px;
        }
        .title {
          font-weight: 700;
          color: ${ok ? '#fbbf24' : '#fda4af'};
        }
        .tag {
          font-size: 10px;
          font-weight: 800;
          padding: 1px 5px;
          background: ${badgeBg};
          color: #0b0f19;
          flex-shrink: 0;
        }
        .detail {
          color: #cbd5e1;
          font-size: 11px;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
          word-break: break-word;
        }
        @keyframes popIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      </style>
      <div class="toast" role="status">
        <div class="header">
          <span class="title"></span>
          <span class="tag">${ok ? 'LEXIQUEST' : 'SYNC CODE'}</span>
        </div>
        <div class="detail"></div>
      </div>
    `;

    const titleEl = shadow.querySelector('.title');
    const detailEl = shadow.querySelector('.detail');
    if (titleEl) titleEl.textContent = title || '';
    if (detailEl) detailEl.textContent = detail || '';

    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(() => {
      if (host && host.parentNode) {
        host.parentNode.removeChild(host);
      }
      toastTimer = null;
    }, 3600);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return false;

    if (message.type === 'LEXIQUEST_EXTRACT_SELECTION') {
      sendResponse(extractContextFromSelection(message.fallbackText || ''));
      return false;
    }

    if (message.type === 'LEXIQUEST_SHOW_TOAST') {
      showPixelToast({
        ok: Boolean(message.ok),
        title: message.title || '',
        detail: message.detail || '',
      });
      sendResponse({ shown: true });
      return false;
    }

    return false;
  });
})();
