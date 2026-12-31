import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isAllowedCorsOrigin,
  isAllowedCorsOriginForPath,
} from '../../server/corsConfig';
import { apiUrl } from '../apiConfig';
import {
  DEFAULT_DESKTOP_API_BASE_URL,
  HERO_SAVE_BUNDLE_FORMAT,
  HERO_SAVE_BUNDLE_SCHEMA_VERSION,
  applyHeroSaveBundle,
  buildDesktopSaveFilename,
  exportHeroSaveBundle,
  isTauriDesktop,
  parseAndValidateHeroSaveBundle,
  resolveApiUrl,
  toggleFullscreen,
} from '../desktopRuntime';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const ROOT_DIR = path.resolve(process.cwd());

describe('Batch 34 — desktopRuntime (Tauri v2 Detection & API Routing)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. isTauriDesktop detects __TAURI_INTERNALS__ and __TAURI__ safely', () => {
    expect(isTauriDesktop(null)).toBe(false);
    expect(isTauriDesktop({})).toBe(false);
    expect(isTauriDesktop({ __TAURI_INTERNALS__: undefined })).toBe(false);
    expect(isTauriDesktop({ __TAURI_INTERNALS__: {} })).toBe(true);
    expect(isTauriDesktop({ __TAURI__: { core: {} } })).toBe(true);

    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    expect(isTauriDesktop()).toBe(true);
  });

  it('2. resolveApiUrl keeps relative /api/... path on standard Web', () => {
    expect(resolveApiUrl('/api/battle/explain-mistake', { isTauri: false })).toBe(
      '/api/battle/explain-mistake'
    );
    expect(resolveApiUrl('api/audio/tts', { isTauri: false })).toBe(
      '/api/audio/tts'
    );
    expect(apiUrl('/api/classroom/sessions', '')).toBe('/api/classroom/sessions');
  });

  it('3. resolveApiUrl applies VITE_API_BASE_URL override cleanly without double slashes', () => {
    expect(
      resolveApiUrl('/api/doc-dungeon/share', {
        apiBaseUrl: 'https://staging.lexiquest.app///',
        isTauri: false,
      })
    ).toBe('https://staging.lexiquest.app/api/doc-dungeon/share');
    expect(
      resolveApiUrl('//api/captured-words/K7M9P2', {
        apiBaseUrl: 'https://lexiquest-1.onrender.com/',
        isTauri: true,
      })
    ).toBe('https://lexiquest-1.onrender.com/api/captured-words/K7M9P2');
  });

  it('4. resolveApiUrl falls back to Render backend automatically in simulated Tauri Desktop', () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    expect(resolveApiUrl('/api/cloud-save/K7M9P2')).toBe(
      `${DEFAULT_DESKTOP_API_BASE_URL}/api/cloud-save/K7M9P2`
    );
    expect(apiUrl('/api/battle/explain-mistake')).toBe(
      `${DEFAULT_DESKTOP_API_BASE_URL}/api/battle/explain-mistake`
    );
    expect(resolveApiUrl('//api/guilds/me?syncCode=ABC123', { isTauri: true })).toBe(
      `${DEFAULT_DESKTOP_API_BASE_URL}/api/guilds/me?syncCode=ABC123`
    );
  });

  it('5. resolveApiUrl leaves absolute http/https URLs unchanged', () => {
    const abs = 'https://api.dictionaryapi.dev/api/v2/entries/en/resilient';
    expect(
      resolveApiUrl(abs, {
        apiBaseUrl: 'https://lexiquest-1.onrender.com',
        isTauri: true,
      })
    ).toBe(abs);
    expect(resolveApiUrl('http://localhost:3000/health', { isTauri: true })).toBe(
      'http://localhost:3000/health'
    );
  });

  it('6. toggleFullscreen handles enter, exit, and rejected requests safely', async () => {
    let activeEl: object | null = null;
    const reqFs = vi.fn().mockImplementation(async () => {
      activeEl = {};
    });
    const exitFs = vi.fn().mockImplementation(async () => {
      activeEl = null;
    });

    vi.stubGlobal('document', {
      get fullscreenElement() {
        return activeEl;
      },
      documentElement: { requestFullscreen: reqFs },
      exitFullscreen: exitFs,
    });

    expect(await toggleFullscreen()).toBe(true);
    expect(reqFs).toHaveBeenCalledTimes(1);

    expect(await toggleFullscreen()).toBe(false);
    expect(exitFs).toHaveBeenCalledTimes(1);

    reqFs.mockRejectedValueOnce(new Error('Permission denied'));
    expect(await toggleFullscreen()).toBe(false);
  });
});

describe('Batch 34 — Hero Save Bundle Export / Validate / Restore', () => {
  it('7. exportHeroSaveBundle collects LexiQuest keys and excludes sensitive/temp keys', () => {
    const storage = createMemoryStorage({
      lexiquest_save_v2: JSON.stringify({ level: 12, gold: 450 }),
      lexiquest_custom_packs_v1: JSON.stringify([{ id: 'custom-1' }]),
      lexiquest_audio_mixer_v1: JSON.stringify({ bgmVolume: 0.4, sfxVolume: 0.8 }),
      lexiquest_chunk_reload_at: '1700000000',
      lexiquest_auth_token: 'secret-should-skip',
      unrelated_key: 'ignore-me',
    });

    const bundle = exportHeroSaveBundle(storage);
    expect(bundle.format).toBe(HERO_SAVE_BUNDLE_FORMAT);
    expect(bundle.schemaVersion).toBe(HERO_SAVE_BUNDLE_SCHEMA_VERSION);
    expect(typeof bundle.exportedAt).toBe('string');
    expect(Object.keys(bundle.payload).sort()).toEqual([
      'lexiquest_audio_mixer_v1',
      'lexiquest_custom_packs_v1',
      'lexiquest_save_v2',
    ]);
  });

  it('8. buildDesktopSaveFilename formats YYYYMMDD cleanly', () => {
    const name = buildDesktopSaveFilename(new Date(2026, 11, 31));
    expect(name).toBe('lexiquest-save-20261231.json');
  });

  it('9. parseAndValidateHeroSaveBundle accepts valid exported bundles and round-trips via applyHeroSaveBundle', () => {
    const source = createMemoryStorage({
      lexiquest_save_v2: JSON.stringify({ level: 7, clearedNodeIds: ['m1'] }),
      lexiquest_audio_mixer_v1: JSON.stringify({
        bgmVolume: 0.25,
        sfxVolume: 0.9,
        voiceVolume: 1,
        muted: false,
      }),
    });
    const raw = JSON.stringify(exportHeroSaveBundle(source));

    const result = parseAndValidateHeroSaveBundle(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.keyCount).toBe(2);
    const target = createMemoryStorage();
    const applied = applyHeroSaveBundle(result.bundle, target);
    expect(applied).toBe(2);
    expect(target.getItem('lexiquest_save_v2')).toBe(
      source.getItem('lexiquest_save_v2')
    );
    expect(target.getItem('lexiquest_audio_mixer_v1')).toBe(
      source.getItem('lexiquest_audio_mixer_v1')
    );
  });

  it('10. parseAndValidateHeroSaveBundle rejects malformed JSON and empty strings', () => {
    expect(parseAndValidateHeroSaveBundle('').ok).toBe(false);
    expect(parseAndValidateHeroSaveBundle('{broken-json').ok).toBe(false);
    expect(parseAndValidateHeroSaveBundle('[]').ok).toBe(false);
  });

  it('11. parseAndValidateHeroSaveBundle rejects wrong format, wrong schemaVersion, or missing/empty payload', () => {
    const wrongFormat = JSON.stringify({
      format: 'other-game',
      schemaVersion: 1,
      payload: { lexiquest_save_v2: '{}' },
    });
    expect(parseAndValidateHeroSaveBundle(wrongFormat).ok).toBe(false);

    const wrongVersion = JSON.stringify({
      format: 'lexiquest-save',
      schemaVersion: 99,
      payload: { lexiquest_save_v2: '{}' },
    });
    expect(parseAndValidateHeroSaveBundle(wrongVersion).ok).toBe(false);

    const missingPayload = JSON.stringify({
      format: 'lexiquest-save',
      schemaVersion: 1,
    });
    expect(parseAndValidateHeroSaveBundle(missingPayload).ok).toBe(false);

    const emptyPayload = JSON.stringify({
      format: 'lexiquest-save',
      schemaVersion: 1,
      payload: {},
    });
    expect(parseAndValidateHeroSaveBundle(emptyPayload).ok).toBe(false);

    const arrayPayload = JSON.stringify({
      format: 'lexiquest-save',
      schemaVersion: 1,
      payload: [],
    });
    expect(parseAndValidateHeroSaveBundle(arrayPayload).ok).toBe(false);
  });

  it('12. parseAndValidateHeroSaveBundle rejects disallowed keys and corrupted lexiquest_save_v2', () => {
    const badKey = JSON.stringify({
      format: 'lexiquest-save',
      schemaVersion: 1,
      payload: { evil_key: '123' },
    });
    expect(parseAndValidateHeroSaveBundle(badKey).ok).toBe(false);

    const protoKey =
      '{"format":"lexiquest-save","schemaVersion":1,"payload":{"__proto__":{"polluted":true}}}';
    expect(parseAndValidateHeroSaveBundle(protoKey).ok).toBe(false);

    const badHeroJson = JSON.stringify({
      format: 'lexiquest-save',
      schemaVersion: 1,
      payload: { lexiquest_save_v2: '{not-valid-hero' },
    });
    expect(parseAndValidateHeroSaveBundle(badHeroJson).ok).toBe(false);
  });
});

describe('Batch 34 — CORS, Tauri v2 Config, Icons & Release Workflow', () => {
  it('13. CORS allows Tauri v2 origins while keeping chrome-extension and untrusted origin rules intact', () => {
    expect(isAllowedCorsOrigin('http://tauri.localhost')).toBe(true);
    expect(isAllowedCorsOrigin('https://tauri.localhost')).toBe(true);
    expect(isAllowedCorsOrigin('tauri://localhost')).toBe(true);
    expect(isAllowedCorsOrigin('https://evil-domain.example')).toBe(false);
    expect(
      isAllowedCorsOriginForPath(
        'chrome-extension://abcdefghijklmnopabcdefghijklmnop',
        '/api/captured-words'
      )
    ).toBe(true);
    expect(
      isAllowedCorsOriginForPath(
        'chrome-extension://abcdefghijklmnopabcdefghijklmnop',
        '/api/cloud-save/ABC123'
      )
    ).toBe(false);
  });

  it('14. src-tauri/tauri.conf.json is valid JSON with frontendDist ../dist and all referenced icons exist with valid PNG/ICO headers', () => {
    const confPath = path.join(ROOT_DIR, 'src-tauri', 'tauri.conf.json');
    expect(fs.existsSync(confPath)).toBe(true);

    const conf = JSON.parse(fs.readFileSync(confPath, 'utf8'));
    expect(conf.productName).toBe('LexiQuest');
    expect(conf.version).toBe('3.0.0');
    expect(conf.identifier).toBe('io.github.hoangnhe205.lexiquest');
    expect(conf.build.frontendDist).toBe('../dist');
    expect(conf.build.beforeBuildCommand).toBe('npm run build:desktop');
    expect(conf.bundle.targets).toContain('nsis');
    expect(conf.bundle.targets).toContain('msi');

    const iconList: string[] = conf.bundle.icon;
    expect(iconList).toContain('icons/32x32.png');
    expect(iconList).toContain('icons/128x128.png');
    expect(iconList).toContain('icons/icon.ico');
    expect(iconList).toContain('icons/icon.png');

    for (const relIcon of iconList) {
      const fullIconPath = path.join(ROOT_DIR, 'src-tauri', relIcon);
      expect(fs.existsSync(fullIconPath)).toBe(true);
      const buf = fs.readFileSync(fullIconPath);
      expect(buf.length).toBeGreaterThan(64);
      if (relIcon.endsWith('.png')) {
        // PNG magic bytes: 89 50 4E 47
        expect(buf[0]).toBe(0x89);
        expect(buf[1]).toBe(0x50);
        expect(buf[2]).toBe(0x4e);
        expect(buf[3]).toBe(0x47);
      } else if (relIcon.endsWith('.ico')) {
        // ICO magic header: 00 00 01 00 and >= 1 image entry
        expect(buf.readUInt16LE(0)).toBe(0);
        expect(buf.readUInt16LE(2)).toBe(1);
        expect(buf.readUInt16LE(4)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('15. src-tauri/Cargo.toml, capabilities/default.json, and release-desktop.yml are properly configured', () => {
    const cargo = fs.readFileSync(
      path.join(ROOT_DIR, 'src-tauri', 'Cargo.toml'),
      'utf8'
    );
    expect(cargo).toContain('edition = "2021"');
    expect(cargo).toContain('tauri = { version = "2"');
    expect(cargo).toContain('tauri-build = { version = "2"');
    expect(cargo).toContain('opt-level = "s"');
    expect(cargo).toContain('lto = true');
    expect(cargo).toContain('strip = true');

    const cap = JSON.parse(
      fs.readFileSync(
        path.join(ROOT_DIR, 'src-tauri', 'capabilities', 'default.json'),
        'utf8'
      )
    );
    expect(cap.permissions).toContain('core:default');
    expect(cap.permissions).toContain('core:window:allow-set-fullscreen');
    expect(cap.permissions).toContain('core:window:allow-is-fullscreen');

    const workflow = fs.readFileSync(
      path.join(ROOT_DIR, '.github', 'workflows', 'release-desktop.yml'),
      'utf8'
    );
    expect(workflow).toContain('windows-latest');
    expect(workflow).toContain('workflow_dispatch');
    expect(workflow).toContain('publish_release');
    expect(workflow).toContain('dtolnay/rust-toolchain@stable');
    expect(workflow).toContain('swatinem/rust-cache@v2');
    expect(workflow).toContain('tauri-apps/tauri-action@v0');
    expect(workflow).toContain('VITE_API_BASE_URL: https://lexiquest-1.onrender.com');
    expect(workflow).toContain('actions/upload-artifact@v4');
  });
});
