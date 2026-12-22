import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './', // 相對路徑：放在任何網址底下（GitHub Pages 子路徑、Netlify）都能開
  server: { port: 5191, strictPort: true },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        // 3D 引擎、介面套件、校園本身分成三個檔同時下載；改校園內容重新部署時，前兩個檔不用重抓
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 2 },
            { name: 'ui', test: /node_modules/, priority: 1 },
          ],
        },
      },
    },
  },
});
