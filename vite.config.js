import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works on any GitHub Pages path
export default defineConfig({
  plugins: [react()],
  base: './',
  // Vite 8 defaults to Safari 16.4+; keep supporting older iPhones as before
  build: { target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'] },
});
