// Uji 14 langkah alur Modul 6 + pengujian tambahan, di browser sungguhan.
// Jalankan: npx playwright test   (backend :8000 dan frontend :5173 harus bisa dijalankan)
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const API = 'http://127.0.0.1:8000/api';
const COVER = fileURLToPath(new URL('./fixtures/cover.png', import.meta.url));
const SHOTS = fileURLToPath(new URL('./screenshots/', import.meta.url));

const shot = (page, name) => page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true });
const storage = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
const isApi = (path, method) => (res) =>
  res.url().startsWith(`${API}${path}`) && (!method || res.request().method() === method);

// Login lewat form dan tunggu dialihkan ke halaman utama
async function loginViaForm(page, email, password = 'password123') {
  await page.goto('/login.html');
  await page.fill('#email', email);
  await page.fill('#password', password);
  const [response] = await Promise.all([
    page.waitForResponse(isApi('/auth/login')),
    page.click('#login-button'),
  ]);
  await page.waitForURL('**/index.html');
  return response;
}

// Login lewat API (untuk persiapan / pembersihan)
async function apiLogin(request, email) {
  const res = await request.post(`${API}/auth/login`, { data: { email, password: 'password123' } });
  return (await res.json()).token;
}

// Halaman tidak boleh crash: kumpulkan error JavaScript
function trackPageErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test('Alur 14 langkah Modul 6', async ({ page, request }) => {
  const pageErrors = trackPageErrors(page);
  const runId = Date.now();
  const newUser = { username: `demo_${runId}`, email: `demo_${runId}@flipplay.test`, password: 'password123' };
  let created; // media dari langkah 8

  await test.step('1. Register akun baru lalu login → role user', async () => {
    await page.goto('/register.html');
    await page.fill('#username', newUser.username);
    await page.fill('#email', newUser.email);
    await page.fill('#password', newUser.password);
    await page.fill('#password_confirmation', newUser.password);
    await shot(page, '01a-register-diisi');

    // Baca body respons register sebelum halaman pindah ke login
    let registerBody;
    await page.route(`${API}/auth/register`, async (route) => {
      const response = await route.fetch();
      registerBody = await response.json();
      await route.fulfill({ response });
    });

    const [res] = await Promise.all([page.waitForResponse(isApi('/auth/register')), page.click('#register-button')]);
    expect(res.status()).toBe(201);
    await page.waitForURL('**/login.html');
    await page.unroute(`${API}/auth/register`);
    expect(registerBody.data.role).toBe('user');
    expect(registerBody.token).toBeUndefined(); // register tidak memberi token
    expect(await storage(page, 'token')).toBeNull();

    await page.waitForURL('**/login.html');
    await expect(page.locator('#page-alert')).toContainText('Registrasi berhasil');
    await shot(page, '01b-login-pesan-registrasi');

    const loginRes = await loginViaForm(page, newUser.email);
    expect(loginRes.status()).toBe(200);
    expect(await storage(page, 'userRole')).toBe('user');
    expect(await storage(page, 'username')).toBe(newUser.username);
  });

  await test.step('2. Token ada di localStorage, katalog dari API tampil', async () => {
    expect(await storage(page, 'token')).toMatch(/^eyJ/);
    const apiData = (await (await request.get(`${API}/media`)).json()).data;
    await expect(page.getByTestId('media-card')).toHaveCount(apiData.length);
    await expect(page.locator('#page-alert')).toContainText('Login berhasil');
    await shot(page, '02-katalog-user');
  });

  await test.step('3. Menu Creator Studio tidak ada untuk user', async () => {
    await expect(page.getByTestId('nav-creator')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Creator Studio' })).toHaveCount(0);
    await page.locator('#app-header').screenshot({ path: `${SHOTS}03-header-user.png` });
  });

  await test.step('4. Buka /creator-studio.html sebagai user → dialihkan ke login', async () => {
    await page.goto('/creator-studio.html');
    await page.waitForURL('**/login.html');
    await expect(page.locator('#page-alert')).toContainText('Creator Studio hanya untuk akun creator');
    await shot(page, '04-user-ditolak-creator-studio');
  });

  await test.step('5. Login sebagai creator → role creator', async () => {
    const res = await loginViaForm(page, 'creator@flipplay.id');
    expect(res.status()).toBe(200);
    expect(await storage(page, 'userRole')).toBe('creator');
    await shot(page, '05-login-creator');
  });

  await test.step('6. Menu Creator Studio tampil dan bisa dibuka', async () => {
    await expect(page.getByTestId('nav-creator')).toBeVisible();
    await Promise.all([page.waitForURL('**/creator-studio.html'), page.getByTestId('nav-creator').click()]);
    await expect(page.locator('#studio-page')).toBeVisible();
    await expect(page.getByTestId('studio-item').first()).toBeVisible();
    await shot(page, '06-creator-studio');
  });

  await test.step('7. Submit data tidak valid → 422, error di bawah tiap field', async () => {
    const before = await page.getByTestId('studio-item').count();
    await page.selectOption('#type', 'light_novel');
    await page.fill('#rating', '15');

    const [res] = await Promise.all([page.waitForResponse(isApi('/creator/media', 'POST')), page.click('#submit-button')]);
    expect(res.status()).toBe(422);

    const errorFor = (f) => page.locator(`[data-error-for="${f}"]`);
    await expect(errorFor('title')).toHaveText('Judul wajib diisi.');
    await expect(errorFor('release_year')).toHaveText('Tahun rilis wajib diisi.');
    await expect(errorFor('rating')).toHaveText('Rating harus angka 0 sampai 10.');
    await expect(errorFor('author')).toBeVisible();
    await expect(errorFor('chapters')).toBeVisible();
    await expect(errorFor('volumes')).toBeVisible();
    await expect(page.locator('#form-alert')).toContainText('Data belum valid');

    // Data tidak tersimpan
    await expect(page.getByTestId('studio-item')).toHaveCount(before);
    await shot(page, '07-validasi-422');
  });

  await test.step('8. Tambah konten + cover → multipart/form-data, 201', async () => {
    await page.selectOption('#type', 'anime');
    await page.fill('#title', `Anime Demo ${runId}`);
    await page.fill('#release_year', '2025');
    await page.fill('#rating', '8.7');
    await page.fill('#genres', 'Action, Fantasy');
    await page.fill('#episodes', '12');
    await page.fill('#studio', 'Studio Demo');
    await page.setInputFiles('#cover', COVER);
    await expect(page.locator('#cover-preview')).toBeVisible(); // pratinjau sebelum diunggah
    await shot(page, '08a-form-dan-pratinjau-cover');

    const [req, res] = await Promise.all([
      page.waitForRequest((r) => r.url() === `${API}/creator/media` && r.method() === 'POST'),
      page.waitForResponse(isApi('/creator/media', 'POST')),
      page.click('#submit-button'),
    ]);
    expect(req.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    expect(res.status()).toBe(201);
    created = (await res.json()).data;
    expect(created.cover_url).toContain('/storage/covers/');
    expect(created.genres).toEqual(['Action', 'Fantasy']);

    // Error lama dibersihkan, daftar diperbarui tanpa reload
    await expect(page.locator('[data-error-for="title"]')).toBeHidden();
    const item = page.locator(`[data-testid="studio-item"][data-media-id="${created.id}"]`);
    await expect(item).toBeVisible();
    await expect(item.getByTestId('studio-cover')).toHaveAttribute('src', created.cover_url);
    await shot(page, '08b-konten-ditambahkan');

    // Konten baru = draft, dipublikasikan dulu supaya tampil di katalog (langkah 9)
    await expect(item.getByTestId('studio-status')).toHaveText('Draft');
    await item.getByTestId('status-button').click();
    await expect(item.getByTestId('studio-status')).toHaveText('Published');
  });

  await test.step('9. Halaman utama: konten baru tampil paling depan beserta cover', async () => {
    await page.goto('/index.html');
    const first = page.getByTestId('media-card').first();
    await expect(first).toHaveAttribute('data-media-id', String(created.id));
    await expect(first.getByTestId('media-title')).toHaveText(created.title);
    const img = first.locator('img');
    await expect(img).toHaveAttribute('src', created.cover_url);
    await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    await shot(page, '09-katalog-konten-baru');
  });

  await test.step('10. Buka cover_url langsung → 200, gambar', async () => {
    const res = await page.goto(created.cover_url);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/^image\//);
    await shot(page, '10-cover-url');
  });

  await test.step('11. Edit lalu hapus konten dari langkah 8 → 200, daftar diperbarui', async () => {
    await page.goto('/creator-studio.html');
    const item = page.locator(`[data-testid="studio-item"][data-media-id="${created.id}"]`);
    await item.getByTestId('edit-button').click();
    await expect(page.locator('#type')).toBeDisabled(); // jenis tidak bisa diubah
    await expect(page.locator('#cover-preview-img')).toHaveAttribute('src', created.cover_url);
    await page.fill('#title', `${created.title} (Edit)`);
    await page.fill('#rating', '9.0');
    await shot(page, '11a-form-edit');

    const [req, res] = await Promise.all([
      page.waitForRequest((r) => r.url() === `${API}/creator/media/${created.id}`),
      page.waitForResponse(isApi(`/creator/media/${created.id}`)),
      page.click('#submit-button'),
    ]);
    expect(req.method()).toBe('POST');
    expect(req.postData()).toContain('name="_method"\r\n\r\nPATCH');
    expect(res.status()).toBe(200);
    const updated = (await res.json()).data;
    expect(updated.cover_path).toBe(created.cover_path); // tanpa file baru, cover lama tetap
    await expect(item.getByTestId('studio-title')).toHaveText(`${created.title} (Edit)`);
    await shot(page, '11b-setelah-edit');

    page.once('dialog', (dialog) => dialog.accept()); // konfirmasi hapus
    const [delRes] = await Promise.all([
      page.waitForResponse(isApi(`/creator/media/${created.id}`, 'DELETE')),
      item.getByTestId('delete-button').click(),
    ]);
    expect(delRes.status()).toBe(200);
    await expect(item).toHaveCount(0);
    await shot(page, '11c-setelah-hapus');
  });

  await test.step('12. Hapus token saja tanpa refresh, submit → 401, pesan sesi berakhir', async () => {
    await page.evaluate(() => localStorage.removeItem('token'));
    expect(await storage(page, 'userRole')).toBe('creator');

    await page.selectOption('#type', 'anime');
    await page.fill('#title', `Tidak Tersimpan ${runId}`);
    await page.fill('#release_year', '2025');
    await page.fill('#rating', '8');
    await page.fill('#episodes', '12');
    await page.fill('#studio', 'Studio Demo');

    const [res] = await Promise.all([page.waitForResponse(isApi('/creator/media', 'POST')), page.click('#submit-button')]);
    expect(res.status()).toBe(401);
    await page.waitForURL('**/login.html');
    await expect(page.locator('#page-alert')).toHaveText('Sesi Anda telah berakhir. Silakan login kembali.');
    expect(await storage(page, 'userRole')).toBeNull();
    await shot(page, '12-sesi-berakhir');
  });

  let oldToken;
  await test.step('13. Login kembali lalu logout → 200, token & role terhapus', async () => {
    await loginViaForm(page, 'creator@flipplay.id');
    oldToken = await storage(page, 'token');

    const [res] = await Promise.all([page.waitForResponse(isApi('/auth/logout')), page.getByTestId('logout-button').click()]);
    expect(res.status()).toBe(200);
    await expect(page.locator('#page-alert')).toContainText('Anda berhasil logout.');
    expect(await storage(page, 'token')).toBeNull();
    expect(await storage(page, 'userRole')).toBeNull();
    expect(await storage(page, 'username')).toBeNull();
    await expect(page.getByTestId('nav-creator')).toHaveCount(0);
    await shot(page, '13-setelah-logout');
  });

  await test.step('14. Setelah logout, "Tambah ke koleksi" → request terkirim, 401, pesan tampil', async () => {
    const [req, res] = await Promise.all([
      page.waitForRequest((r) => r.url() === `${API}/collection` && r.method() === 'POST'),
      page.waitForResponse(isApi('/collection', 'POST')),
      page.getByTestId('add-collection').first().click(),
    ]);
    expect(req.headers()['authorization']).toBeUndefined();
    expect(res.status()).toBe(401);
    await page.waitForURL('**/login.html');
    await expect(page.locator('#page-alert')).toHaveText('Permintaan ditolak (401). Silakan login terlebih dahulu.');
    await shot(page, '14a-tamu-ditolak-401');

    // Token lama (sudah di-blacklist saat logout) dipakai lagi
    const status = await page.evaluate(async ([url, token]) => {
      const r = await fetch(`${url}/auth/me`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
      return r.status;
    }, [API, oldToken]);
    expect(status).toBe(401);
  });

  // Data uji dari langkah 12 tidak boleh ada (401 sebelum tersimpan)
  const token = await apiLogin(request, 'creator@flipplay.id');
  const mine = (await (await request.get(`${API}/creator/media`, { headers: { Authorization: `Bearer ${token}` } })).json()).data;
  expect(mine.some((m) => m.title.includes(String(runId)))).toBe(false);

  expect(pageErrors).toEqual([]);
});

test.describe('Pengujian tambahan', () => {
  test('Password salah → 401, tetap di login', async ({ page }) => {
    const pageErrors = trackPageErrors(page);
    await page.goto('/login.html');
    await page.fill('#email', 'habibi@flipplay.id');
    await page.fill('#password', 'salah12345');
    const [res] = await Promise.all([page.waitForResponse(isApi('/auth/login')), page.click('#login-button')]);
    expect(res.status()).toBe(401);
    await expect(page.locator('#form-alert')).toHaveText('Email atau password salah');
    await expect(page).toHaveURL(/login\.html$/);
    expect(await storage(page, 'token')).toBeNull();
    await expect(page.locator('#login-button')).toBeEnabled();
    await shot(page, 'x1-password-salah');
    expect(pageErrors).toEqual([]);
  });

  test('Klik submit dua kali → hanya satu request', async ({ page, request }) => {
    // Login: dblclick tombol
    let loginCount = 0;
    page.on('request', (r) => { if (r.url() === `${API}/auth/login`) loginCount++; });
    await page.goto('/login.html');
    await page.fill('#email', 'creator@flipplay.id');
    await page.fill('#password', 'password123');
    await page.locator('#login-button').dblclick();
    await page.waitForURL('**/index.html');
    expect(loginCount).toBe(1);

    // Creator Studio: dblclick simpan
    let createCount = 0;
    page.on('request', (r) => { if (r.url() === `${API}/creator/media` && r.method() === 'POST') createCount++; });
    await page.goto('/creator-studio.html');
    const title = `Klik Ganda ${Date.now()}`;
    await page.selectOption('#type', 'manga');
    await page.fill('#title', title);
    await page.fill('#release_year', '2024');
    await page.fill('#rating', '7.5');
    await page.fill('#author', 'Penulis Demo');
    await page.fill('#chapters', '10');
    await page.check('#is_ongoing');
    const [res] = await Promise.all([page.waitForResponse(isApi('/creator/media', 'POST')), page.locator('#submit-button').dblclick()]);
    expect(res.status()).toBe(201);
    const media = (await res.json()).data;
    expect(media.details.status).toBe('Ongoing'); // is_ongoing dikirim sebagai 1
    await expect(page.locator('#submit-button')).toBeEnabled();
    expect(createCount).toBe(1);
    await shot(page, 'x2-klik-ganda');

    // Bersihkan data uji
    const token = await apiLogin(request, 'creator@flipplay.id');
    const del = await request.delete(`${API}/creator/media/${media.id}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(del.status()).toBe(200);
  });

  test('userRole diubah manual menjadi creator → 403 tanpa crash', async ({ page }) => {
    const pageErrors = trackPageErrors(page);
    await loginViaForm(page, 'habibi@flipplay.id');
    await page.evaluate(() => localStorage.setItem('userRole', 'creator'));

    // Guard di browser bisa dikelabui, tetapi backend tetap menolak
    const [listRes] = await Promise.all([page.waitForResponse(isApi('/creator/media', 'GET')), page.goto('/creator-studio.html')]);
    expect(listRes.status()).toBe(403);
    await expect(page.locator('#media-list [data-state="error"]')).toContainText('Forbidden. Role user tidak memiliki akses');

    await page.fill('#title', 'Coba Curang');
    const [postRes] = await Promise.all([page.waitForResponse(isApi('/creator/media', 'POST')), page.click('#submit-button')]);
    expect(postRes.status()).toBe(403);
    await expect(page.locator('#form-alert')).toContainText('Forbidden');
    await expect(page).toHaveURL(/creator-studio\.html$/); // tidak crash, tidak logout
    await shot(page, 'x3-role-dimanipulasi-403');
    expect(pageErrors).toEqual([]);
  });

  test('Token rusak → 401, kembali ke login', async ({ page }) => {
    await page.goto('/index.html');
    await page.evaluate(() => {
      localStorage.setItem('token', 'token.rusak.123');
      localStorage.setItem('userRole', 'user');
      localStorage.setItem('username', 'palsu');
    });
    await page.reload();
    const [res] = await Promise.all([page.waitForResponse(isApi('/collection', 'POST')), page.getByTestId('add-collection').first().click()]);
    expect(res.status()).toBe(401);
    await page.waitForURL('**/login.html');
    await expect(page.locator('#page-alert')).toHaveText('Sesi Anda telah berakhir. Silakan login kembali.');
    expect(await storage(page, 'token')).toBeNull();
    await shot(page, 'x4-token-rusak');
  });

  // Dijalankan terpisah setelah php artisan serve DIHENTIKAN:  BACKEND_MATI=1 npx playwright test -g "Backend mati"
  test('Backend mati → "Tidak dapat terhubung ke server"', async ({ page }) => {
    test.skip(!process.env.BACKEND_MATI, 'Hanya dijalankan saat backend benar-benar dimatikan (BACKEND_MATI=1)');
    const pageErrors = trackPageErrors(page);

    await page.goto('/index.html');
    await expect(page.locator('#catalog [data-state="error"]')).toContainText('Tidak dapat terhubung ke server');
    await shot(page, 'x5a-backend-mati-katalog');

    await page.goto('/login.html');
    await page.fill('#email', 'habibi@flipplay.id');
    await page.fill('#password', 'password123');
    await page.click('#login-button');
    await expect(page.locator('#form-alert')).toContainText('Tidak dapat terhubung ke server');
    await expect(page.locator('#login-button')).toBeEnabled();
    await shot(page, 'x5b-backend-mati-login');
    expect(pageErrors).toEqual([]);
  });
});
