export interface LocalAssetRef {
  raw: string;
  normalized: string;
}

export interface ParsedDistIndexHtml {
  hasRootElement: boolean;
  scriptCount: number;
  inlineScriptCount: number;
  modulePreloadCount: number;
  startupTagCount: number;
  stylesheetCount: number;
  scriptSrcs: string[];
  modulePreloadHrefs: string[];
  stylesheetHrefs: string[];
  localAssetRefs: LocalAssetRef[];
  brokenPaths: string[];
}

export interface ValidateDistIndexOptions {
  maxStartupTags?: number;
  existingFiles?: Set<string> | ((relPath: string) => boolean);
}

export interface ValidateDistIndexResult {
  ok: boolean;
  errors: string[];
  stats: ParsedDistIndexHtml;
}

export function normalizeAssetRef(ref: string): string;
export function parseDistIndexHtml(html: string): ParsedDistIndexHtml;
export function validateDistIndexHtml(
  html: string,
  options?: ValidateDistIndexOptions
): ValidateDistIndexResult;
