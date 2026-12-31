import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const buildTarget = (process.env.BUILD_TARGET || 'web').toLowerCase();
  const hasRelativeBaseFlag = process.argv.some(
    (arg) => arg === '--base=./' || arg === '--base=.'
  );
  const isPackagedTarget =
    buildTarget === 'itch' || buildTarget === 'desktop' || hasRelativeBaseFlag;

  return {
    base: isPackagedTarget ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      ...(!isPackagedTarget
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              manifest: {
                name: 'LexiQuest — RPG Pixel Học Từ Vựng',
                short_name: 'LexiQuest',
                description:
                  'Ứng dụng trò chơi nhập vai đồ họa Pixel học tiếng Anh (Nghe – Đọc – Viết) kèm Lò Rèn, Khảm Ngọc, Flashcard Blitz & chấm viết AI.',
                theme_color: '#121624',
                background_color: '#121624',
                display: 'standalone',
                orientation: 'portrait-primary',
                start_url: '/',
                scope: '/',
                lang: 'vi',
                categories: ['education', 'games'],
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                  {
                    src: '/icon.svg',
                    sizes: 'any',
                    type: 'image/svg+xml',
                    purpose: 'any',
                  },
                ],
              },
              workbox: {
                cleanupOutdatedCaches: true,
                clientsClaim: true,
                skipWaiting: true,
                globPatterns: [
                  '**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,woff,woff2}',
                ],
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
                navigateFallback: '/index.html',
                navigateFallbackDenylist: [/^\/api\//, /^\/api-docs/, /^\/health$/],
                runtimeCaching: [
                  {
                    urlPattern: ({url}) => url.pathname.startsWith('/api/'),
                    handler: 'NetworkOnly',
                  },
                  {
                    urlPattern: ({url}) => url.pathname.startsWith('/api-docs'),
                    handler: 'NetworkOnly',
                  },
                  {
                    urlPattern: ({url}) => url.pathname === '/health',
                    handler: 'NetworkOnly',
                  },
                ],
              },
            }),
          ]
        : []),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      modulePreload: {
        resolveDependencies: (_filename, deps, {hostType}) => {
          if (hostType !== 'html') {
            return deps;
          }
          const corePriority = [
            'rolldown-runtime',
            'react-vendor',
            'gameData',
            'supabase-vendor',
          ];
          const scoreDep = (dep: string): number => {
            const idx = corePriority.findIndex((prefix) =>
              dep.includes(prefix)
            );
            return idx === -1 ? corePriority.length : idx;
          };
          return [...deps]
            .sort((a, b) => scoreDep(a) - scoreDep(b))
            .slice(0, 6);
        },
      },
      rollupOptions: {
        output: {
          codeSplitting: {
            minSize: 20_000,
            groups: [
              {
                name: 'react-vendor',
                priority: 30,
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler|lucide-react)[\\/]/,
              },
              {
                name: 'supabase-vendor',
                priority: 25,
                test: /[\\/]node_modules[\\/]@supabase[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
