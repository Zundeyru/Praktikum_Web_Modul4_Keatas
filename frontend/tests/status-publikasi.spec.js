// Uji status publikasi di browser: draft -> published -> draft, oleh creator dan admin.
import { test, expect } from '@playwright/test';

const API = 'http://127.0.0.1:8000/api';

async function login(page, email) {
  await page.goto('/login.html');
  await page.fill('#email', email);
  await page.fill('#password', 'password123');
  await page.click('#login-button');
  await page.waitForURL('**/index.html');
}

async function catalogHas(page, title) {
  await page.goto('/index.html');
  await expect(page.getByTestId('media-card').first()).toBeVisible();
  return (await page.getByTestId('media-title').allTextContents()).includes(title);
}

test('Status publikasi dikelola creator dan admin', async ({ page, request }) => {
  const title = `Status Demo ${Date.now()}`;
  const item = page.getByTestId('studio-item').filter({ hasText: title });
  const status = item.getByTestId('studio-status');
  let id;

  try {
    await test.step('Konten baru dari form berstatus draft dan tidak tampil di katalog', async () => {
      await login(page, 'creator@flipplay.id');
      await page.goto('/creator-studio.html');
      await page.fill('#title', title);
      await page.fill('#release_year', '2025');
      await page.fill('#rating', '8');
      await page.fill('#episodes', '12');
      await page.fill('#studio', 'Studio Demo');
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url() === `${API}/creator/media` && r.request().method() === 'POST'),
        page.click('#submit-button'),
      ]);
      expect(res.status()).toBe(201);
      id = (await res.json()).data.id;
      await expect(status).toHaveText('Draft');
      await expect(page.locator('#list-count')).toContainText(/[1-9]\d* draft/);
      expect(await catalogHas(page, title)).toBe(false);
    });

    await test.step('Creator mempublikasikan: tampil di katalog', async () => {
      await page.goto('/creator-studio.html');
      await item.getByTestId('status-button').click();
      await expect(status).toHaveText('Published');
      await expect(item.getByTestId('status-button')).toHaveText('Jadikan draft');
      expect(await catalogHas(page, title)).toBe(true);
    });

    await test.step('Admin melihat semua konten tanpa form, lalu menjadikannya draft', async () => {
      await login(page, 'admin@flipplay.id');
      await page.getByTestId('nav-creator').click();
      await expect(item).toContainText('oleh creator');
      await expect(page.locator('#form-section')).toBeHidden();
      await expect(page.getByTestId('edit-button')).toHaveCount(0);
      await expect(page.getByTestId('delete-button')).toHaveCount(0);
      await item.getByTestId('status-button').click();
      await expect(status).toHaveText('Draft');
      expect(await catalogHas(page, title)).toBe(false);
    });
  } finally {
    if (id) {
      const { token } = await (await request.post(`${API}/auth/login`, { data: { email: 'creator@flipplay.id', password: 'password123' } })).json();
      await request.delete(`${API}/creator/media/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    }
  }
});
