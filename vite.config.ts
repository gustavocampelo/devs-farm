import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  if (command === 'build' && env.VITE_MOCK_BACKEND === 'true') {
    throw new Error(
      'O backend mock é permitido somente no servidor de desenvolvimento.',
    );
  }
  const repository = env.GITHUB_REPOSITORY?.split('/')[1] ?? 'devs-farm';
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'farm-release',
        apply: 'build',
        transformIndexHtml: () => [
          {
            tag: 'meta',
            attrs: { name: 'farm-release', content: String(Date.now()) },
            injectTo: 'head',
          },
        ],
      },
      VitePWA({
        includeManifestIcons: false,
        registerType: 'autoUpdate',
        injectRegister: false,
        manifest: {
          name: 'Devs Farm',
          short_name: 'Devs Farm',
          lang: 'pt-BR',
          start_url: './',
          scope: './',
          display: 'standalone',
          theme_color: '#183e35',
          background_color: '#a8cf69',
          icons: [192, 512].flatMap((size) =>
            [false, true].map((mask) => ({
              src: 'assets/icon-' + (mask ? 'maskable-' : '') + size + '.png',
              sizes: size + 'x' + size,
              type: 'image/png',
              purpose: mask ? 'maskable' : 'any',
            })),
          ),
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          dontCacheBustURLsMatching: /-[a-zA-Z0-9_]{8}[.](js|css)$/,
          globPatterns: [
            '**/*.{js,css,html,webmanifest}',
            'licencas.txt',
            'valley/*.{gif,png,webp}',
            'assets/{font.xml,font.png,barn.png,fence.png,pet-*.png,icon-*.png}',
          ],
          maximumFileSizeToCacheInBytes: 5000000,
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [
            /\/(privacidade\.html|licencas\.txt)$/,
            /\/auth\/v1\//,
          ],
        },
      }),
    ],
    base: command === 'serve' ? '/' : (env.VITE_BASE_PATH ?? `/${repository}/`),
    build: {
      sourcemap: false,
      // Phaser é uma dependência indivisível do motor de renderização.
      chunkSizeWarningLimit: 1600,
    },
  };
});
