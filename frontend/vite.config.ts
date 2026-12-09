import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: false,
  resolve: {
    alias: {
      '#music-runtime': fileURLToPath(new URL(
        mode === 'browser' ? './src/api/runtimeBrowser.ts'
          : mode === 'demo' ? './src/api/runtimeDemo.ts' : './src/api/runtime.ts',
        import.meta.url,
      )),
    },
  },
  plugins: [tailwindcss()],
  build: {
    outDir: mode === 'browser' ? 'dist-browser'
      : mode === 'demo' ? 'dist-demo' : '../holochain_music/ui/react',
    emptyOutDir: true,
    sourcemap: false,
    manifest: "assets-manifest.json",
  },
}));
