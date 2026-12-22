import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'LARNAPE_');
  const apiPort = Number(env.LARNAPE_PORT ?? 3717);
  const devPort = Number(env.LARNAPE_DEV_PORT ?? 5717);

  return {
    root: 'client',
    plugins: [react(), tailwindcss()],
    server: {
      // Only this machine can reach the dev server.
      host: '127.0.0.1',
      port: devPort,
      strictPort: true,
      proxy: { '/api': `http://127.0.0.1:${apiPort}` },
    },
    preview: { host: '127.0.0.1' },
    build: {
      outDir: '../dist/client',
      emptyOutDir: true,
      // Small fonts must stay files: the Content-Security-Policy refuses data: fonts.
      assetsInlineLimit: 0,
      // The app is served from this PC, so ~870 kB loads instantly.
      // Splitting by route is planned for Phase 7 (performance); until then the
      // default 500 kB warning would show on every launch of iniciar-larnape.cmd.
      chunkSizeWarningLimit: 1000,
    },
  };
});
