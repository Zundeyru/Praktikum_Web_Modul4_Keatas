import { defineConfig, devices } from '@playwright/test';

// Uji alur Modul 6 di browser sungguhan.
// Backend (port 8000) dan frontend (port 5173) dipakai jika sudah berjalan, kalau belum dijalankan otomatis.
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1, // berurutan: langkah-langkah saling bergantung
  timeout: 120_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    // Saat BACKEND_MATI=1 backend sengaja tidak dijalankan (uji "Tidak dapat terhubung ke server")
    !process.env.BACKEND_MATI && {
      command: 'php artisan serve --host=127.0.0.1 --port=8000',
      cwd: '..',
      url: 'http://127.0.0.1:8000/api/media?limit=1',
      reuseExistingServer: true,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
    },
  ].filter(Boolean),
});
