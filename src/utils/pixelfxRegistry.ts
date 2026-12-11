import type { FxModule } from './pixelfxAdapter';

/**
 * Đúng 32 hiệu ứng cốt lõi từ `patch-gg/pixelfx` được đăng ký nạp lười (lazy dynamic import)
 * để tách hoàn toàn khỏi bundle chính.
 */
export const PIXELFX_IDS = [
  // Nhóm Vũ khí (14)
  'melee/sword-slash',
  'melee/double-slash',
  'melee/heavy-cleave',
  'melee/claw-swipe',
  'melee/dagger-flurry',
  'melee/hammer-smash',
  'melee/scythe-reap',
  'moves/dash-strike',
  'moves/ground-pound',
  'moves/earth-stomp',
  'moves/arrow-shot',
  'projectiles/arrow',
  'arcane/arcane-orb',
  'arcane/arcane-beam',
  // Nhóm Nguyên tố & Chức Nghiệp & Huyền Thoại (10)
  'arcane/magic-circle-cast',
  'arcane/arcane-missiles',
  'fire/fireball-throw',
  'fire/fire-tornado',
  'fire/fire-breath',
  'ice/frost-nova',
  'ice/blizzard-vortex',
  'lightning/chain-lightning',
  'holy/holy-smite',
  'shadow/dark-explosion',
  // Nhóm Hỗ trợ, Va chạm & Gacha (8)
  'holy/halo',
  'holy/blessing',
  'holy/divine-shield',
  'holy/healing-ring',
  'impacts/hit-flash',
  'impacts/critical-hit',
  'pickups/chest-open',
  'ui/confetti',
] as const;

export type PixelFxId = (typeof PIXELFX_IDS)[number];

export const PIXELFX_ID_SET: ReadonlySet<string> = new Set<string>(PIXELFX_IDS);

type FxLoader = () => Promise<unknown>;

const PIXELFX_LOADERS: Record<PixelFxId, FxLoader> = {
  // Nhóm Vũ khí (14)
  'melee/sword-slash': () => import('../lib/pixelfx/fx/melee/sword-slash.js'),
  'melee/double-slash': () => import('../lib/pixelfx/fx/melee/double-slash.js'),
  'melee/heavy-cleave': () => import('../lib/pixelfx/fx/melee/heavy-cleave.js'),
  'melee/claw-swipe': () => import('../lib/pixelfx/fx/melee/claw-swipe.js'),
  'melee/dagger-flurry': () => import('../lib/pixelfx/fx/melee/dagger-flurry.js'),
  'melee/hammer-smash': () => import('../lib/pixelfx/fx/melee/hammer-smash.js'),
  'melee/scythe-reap': () => import('../lib/pixelfx/fx/melee/scythe-reap.js'),
  'moves/dash-strike': () => import('../lib/pixelfx/fx/moves/dash-strike.js'),
  'moves/ground-pound': () => import('../lib/pixelfx/fx/moves/ground-pound.js'),
  'moves/earth-stomp': () => import('../lib/pixelfx/fx/moves/earth-stomp.js'),
  'moves/arrow-shot': () => import('../lib/pixelfx/fx/moves/arrow-shot.js'),
  'projectiles/arrow': () => import('../lib/pixelfx/fx/projectiles/arrow.js'),
  'arcane/arcane-orb': () => import('../lib/pixelfx/fx/arcane/arcane-orb.js'),
  'arcane/arcane-beam': () => import('../lib/pixelfx/fx/arcane/arcane-beam.js'),

  // Nhóm Nguyên tố & Chức Nghiệp & Huyền Thoại (10)
  'arcane/magic-circle-cast': () =>
    import('../lib/pixelfx/fx/arcane/magic-circle-cast.js'),
  'arcane/arcane-missiles': () =>
    import('../lib/pixelfx/fx/arcane/arcane-missiles.js'),
  'fire/fireball-throw': () =>
    import('../lib/pixelfx/fx/moves/fireball-throw.js'),
  'fire/fire-tornado': () => import('../lib/pixelfx/fx/fire/fire-tornado.js'),
  'fire/fire-breath': () => import('../lib/pixelfx/fx/fire/fire-breath.js'),
  'ice/frost-nova': () => import('../lib/pixelfx/fx/ice/frost-nova.js'),
  'ice/blizzard-vortex': () => import('../lib/pixelfx/fx/ice/blizzard-vortex.js'),
  'lightning/chain-lightning': () =>
    import('../lib/pixelfx/fx/lightning/chain-lightning.js'),
  'holy/holy-smite': () => import('../lib/pixelfx/fx/moves/holy-smite.js'),
  'shadow/dark-explosion': () =>
    import('../lib/pixelfx/fx/shadow/dark-explosion.js'),

  // Nhóm Hỗ trợ, Va chạm & Gacha (8)
  'holy/halo': () => import('../lib/pixelfx/fx/holy/halo.js'),
  'holy/blessing': () => import('../lib/pixelfx/fx/holy/blessing.js'),
  'holy/divine-shield': () => import('../lib/pixelfx/fx/holy/divine-shield.js'),
  'holy/healing-ring': () => import('../lib/pixelfx/fx/holy/heal-aoe.js'),
  'impacts/hit-flash': () => import('../lib/pixelfx/fx/impacts/hit-flash.js'),
  'impacts/critical-hit': () => import('../lib/pixelfx/fx/impacts/crit-hit.js'),
  'pickups/chest-open': () => import('../lib/pixelfx/fx/pickups/chest-open.js'),
  'ui/confetti': () => import('../lib/pixelfx/fx/ui/confetti.js'),
};

const moduleCache = new Map<PixelFxId, FxModule>();
const inflightLoads = new Map<PixelFxId, Promise<FxModule | null>>();

export function isRegisteredPixelFxId(id: string): id is PixelFxId {
  return PIXELFX_ID_SET.has(id);
}

export function getCachedPixelFxModule(id: PixelFxId): FxModule | null {
  return moduleCache.get(id) ?? null;
}

export async function loadPixelFxModule(
  id: PixelFxId
): Promise<FxModule | null> {
  const cached = moduleCache.get(id);
  if (cached) return cached;

  const inflight = inflightLoads.get(id);
  if (inflight) return inflight;

  const loader = PIXELFX_LOADERS[id];
  if (!loader) return null;

  const promise = loader()
    .then((raw) => {
      const mod = raw as FxModule;
      moduleCache.set(id, mod);
      inflightLoads.delete(id);
      return mod;
    })
    .catch(() => {
      inflightLoads.delete(id);
      return null;
    });

  inflightLoads.set(id, promise);
  return promise;
}

export async function preloadPixelFxModules(
  ids: readonly PixelFxId[]
): Promise<void> {
  const unique = Array.from(new Set(ids));
  await Promise.all(unique.map((id) => loadPixelFxModule(id)));
}

export function clearPixelFxCache(): void {
  moduleCache.clear();
  inflightLoads.clear();
}
