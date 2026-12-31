import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Ubah path relatif menjadi path absolut
const page = (file) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  plugins: [tailwindcss()],

  server: {
    port: 5173,
    // Gagal jika port 5173 dipakai, supaya origin selalu cocok dengan CORS backend
    strictPort: true,
  },

  // Multi-halaman: setiap file HTML didaftarkan sebagai entry build
  build: {
    rollupOptions: {
      input: {
        main: page('./index.html'),
        login: page('./login.html'),
        register: page('./register.html'),
        creatorStudio: page('./creator-studio.html'),
      },
    },
  },
});
