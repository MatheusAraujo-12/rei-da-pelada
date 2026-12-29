import { defineConfig, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import base from './vite.config.mjs';

// Isolated preview: AgendaScreen uses an in-memory repository, never Firebase.
export default mergeConfig(base, defineConfig({
  resolve: { alias: [{find:"../../services/api/matchApi",replacement:fileURLToPath(new URL('./src/preview/matchPreviewApi.js',import.meta.url))},{find:"../../../services/api/matchApi",replacement:fileURLToPath(new URL('./src/preview/matchPreviewApi.js',import.meta.url))},{find:"../../../services/api/playerApi",replacement:fileURLToPath(new URL('./src/preview/matchPreviewApi.js',import.meta.url))},{find:"../../services/api/authApi",replacement:fileURLToPath(new URL("./src/preview/authPreviewApi.js",import.meta.url))},{find:'./dashboardRepository',replacement:fileURLToPath(new URL('./src/preview/dashboardPreviewRepository.js',import.meta.url))},{ find: /^(?:\.\/|\.\.\/club\/)clubRepository$/, replacement: fileURLToPath(new URL('./src/preview/clubPreviewRepository.js', import.meta.url)) }, { find: /^(?:\.\/|\.\.\/agenda\/)agendaRepository$/, replacement: fileURLToPath(new URL('./src/preview/agendaPreviewRepository.js', import.meta.url)) }] },
  build: { outDir: 'dist-design-preview', rollupOptions: { input: 'design-preview.html' } },
}));
