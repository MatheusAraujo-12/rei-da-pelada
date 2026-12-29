import { defineConfig, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import base from './vite.config.mjs';

// Isolated preview: AgendaScreen uses an in-memory repository, never Firebase.
export default mergeConfig(base, defineConfig({
  resolve: { alias: [{ find: /^(?:\.\/|\.\.\/club\/)clubRepository$/, replacement: fileURLToPath(new URL('./src/preview/clubPreviewRepository.js', import.meta.url)) }, { find: './agendaRepository', replacement: fileURLToPath(new URL('./src/preview/agendaPreviewRepository.js', import.meta.url)) }] },
  build: { outDir: 'dist-design-preview', rollupOptions: { input: 'design-preview.html' } },
}));
