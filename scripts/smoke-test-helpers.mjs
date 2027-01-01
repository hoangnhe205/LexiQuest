const EXTERNAL_OR_INLINE_URL = /^(?:https?:)?\/\/|^data:|^blob:/i;

function extractAttr(tag, attrName) {
  const regex = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    'i'
  );
  const match = tag.match(regex);
  if (!match) return null;
  return (match[1] ?? match[2] ?? match[3] ?? '').trim();
}

function hasBooleanOrValuedAttr(tag, attrName) {
  const regex = new RegExp(`\\b${attrName}(?:\\s*=|\\s|>|\\/)`, 'i');
  return regex.test(tag);
}

export function normalizeAssetRef(ref) {
  if (typeof ref !== 'string') return '';
  return ref
    .trim()
    .split(/[?#]/)[0]
    .replace(/^\.\//, '')
    .replace(/^\/+/, '');
}

function isBrokenPath(rawRef) {
  if (rawRef === null) return false;
  const trimmed = rawRef.trim();
  if (!trimmed) return true;
  if (
    trimmed === 'undefined' ||
    trimmed === 'null' ||
    trimmed.includes('..') ||
    trimmed.includes('\\')
  ) {
    return true;
  }
  return false;
}

export function parseDistIndexHtml(html) {
  const safeHtml = typeof html === 'string' ? html : '';
  const hasRootElement = /id\s*=\s*(?:"root"|'root')/i.test(safeHtml);

  const scriptTags = safeHtml.match(/<script\b[^>]*>/gi) ?? [];
  const linkTags = safeHtml.match(/<link\b[^>]*>/gi) ?? [];

  const scriptSrcs = [];
  const brokenPaths = [];
  let inlineScriptCount = 0;

  for (const tag of scriptTags) {
    if (hasBooleanOrValuedAttr(tag, 'src')) {
      const src = extractAttr(tag, 'src');
      if (isBrokenPath(src)) {
        brokenPaths.push(`<script src="${src ?? ''}">`);
      } else if (src && !EXTERNAL_OR_INLINE_URL.test(src)) {
        scriptSrcs.push(src);
      }
    } else {
      inlineScriptCount += 1;
    }
  }

  const modulePreloadHrefs = [];
  const stylesheetHrefs = [];

  for (const tag of linkTags) {
    const rel = (extractAttr(tag, 'rel') ?? '').toLowerCase();
    const relTokens = rel.split(/\s+/).filter(Boolean);

    if (relTokens.includes('modulepreload')) {
      const href = extractAttr(tag, 'href');
      if (href === null || isBrokenPath(href)) {
        brokenPaths.push(`<link rel="modulepreload" href="${href ?? ''}">`);
      } else if (!EXTERNAL_OR_INLINE_URL.test(href)) {
        modulePreloadHrefs.push(href);
      }
    } else if (relTokens.includes('stylesheet')) {
      const href = extractAttr(tag, 'href');
      if (href === null || isBrokenPath(href)) {
        brokenPaths.push(`<link rel="stylesheet" href="${href ?? ''}">`);
      } else if (!EXTERNAL_OR_INLINE_URL.test(href)) {
        stylesheetHrefs.push(href);
      }
    }
  }

  const localAssetRefs = [
    ...scriptSrcs,
    ...modulePreloadHrefs,
    ...stylesheetHrefs,
  ].map((ref) => ({
    raw: ref,
    normalized: normalizeAssetRef(ref),
  }));

  return {
    hasRootElement,
    scriptCount: scriptTags.length,
    inlineScriptCount,
    modulePreloadCount: modulePreloadHrefs.length,
    startupTagCount: scriptTags.length + modulePreloadHrefs.length,
    stylesheetCount: stylesheetHrefs.length,
    scriptSrcs,
    modulePreloadHrefs,
    stylesheetHrefs,
    localAssetRefs,
    brokenPaths,
  };
}

export function validateDistIndexHtml(html, options = {}) {
  const { maxStartupTags = 10, maxScriptTags = 7, existingFiles } = options;
  const errors = [];

  if (typeof html !== 'string' || html.trim().length === 0) {
    return {
      ok: false,
      errors: ['dist/index.html rỗng hoặc không đọc được.'],
      stats: parseDistIndexHtml(''),
    };
  }

  const stats = parseDistIndexHtml(html);

  if (!stats.hasRootElement) {
    errors.push('Thiếu phần tử mount #root trong dist/index.html.');
  }

  if (stats.scriptSrcs.length === 0) {
    errors.push('Không tìm thấy thẻ <script src="..."> khởi chạy ứng dụng.');
  }

  if (stats.brokenPaths.length > 0) {
    errors.push(
      `Phát hiện đường dẫn rỗng hoặc hỏng: ${stats.brokenPaths.join(', ')}`
    );
  }

  if (stats.scriptCount > maxScriptTags) {
    errors.push(
      `Số lượng thẻ <script> khởi động vượt ngân sách (${stats.scriptCount} > ${maxScriptTags}).`
    );
  }

  if (stats.startupTagCount > maxStartupTags) {
    errors.push(
      `Số lượng thẻ script/modulepreload khởi động quá lớn (${stats.startupTagCount} > ${maxStartupTags}).`
    );
  }

  if (existingFiles) {
    const hasFile =
      typeof existingFiles === 'function'
        ? existingFiles
        : (relPath) => existingFiles.has(relPath);

    for (const ref of stats.localAssetRefs) {
      if (!ref.normalized || !hasFile(ref.normalized)) {
        errors.push(`Thiếu tệp asset được tham chiếu: ${ref.raw}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    stats,
  };
}
