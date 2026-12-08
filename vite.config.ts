import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './', // 相對路徑：放在任何網址底下（GitHub Pages 子路徑、Netlify）都能開
  server: { port: 5191, strictPort: true },
  build: { chunkSizeWarningLimit: 1600 },
});
