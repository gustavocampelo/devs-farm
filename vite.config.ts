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
    plugins: [react(), tailwindcss()],
    base: command === 'serve' ? '/' : (env.VITE_BASE_PATH ?? `/${repository}/`),
    build: {
      sourcemap: false,
      // Phaser é uma dependência indivisível do motor de renderização.
      chunkSizeWarningLimit: 1600,
    },
  };
});
