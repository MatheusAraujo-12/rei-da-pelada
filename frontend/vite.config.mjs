import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// A branch deploy must not quietly inherit production Firebase configuration.
if (process.env.NETLIFY === 'true' && ['branch-deploy','deploy-preview'].includes(process.env.CONTEXT)) {
  const project = process.env.VITE_FIREBASE_PROJECT_ID || process.env.REACT_APP_FIREBASE_PROJECT_ID;
  if (!project || project === 'sample-firebase-ai-app-198c0') {
    throw new Error('Configure um projeto Firebase exclusivo de homologação nas variáveis do Netlify antes de publicar a prévia.');
  }
}
export default defineConfig({
  envPrefix: ['VITE_', 'REACT_APP_'],
  plugins: [
    react({
      include: '**/*.{js,jsx}',
    }),
  ],
  esbuild: {
    loader: 'jsx',
    include: /src[\\/].*\.js$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
  },
});

