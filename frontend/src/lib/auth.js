// Sesi login, route guard, penanganan 401, dan logout.
import { apiFetch } from './api.js';

// Nama key di localStorage
const TOKEN_KEY = 'token';
const ROLE_KEY = 'userRole';
const USERNAME_KEY = 'username';

// Key sessionStorage untuk pesan yang dibawa ke halaman berikutnya
const FLASH_KEY = 'flashMessage';

// ===== Sesi =====

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getRole() {
  return localStorage.getItem(ROLE_KEY);
}

export function getUsername() {
  return localStorage.getItem(USERNAME_KEY);
}

export function isLoggedIn() {
  return Boolean(getToken());
}

// Dipanggil setelah login berhasil
export function saveSession(token, role, username) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
  localStorage.setItem(USERNAME_KEY, username);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(USERNAME_KEY);
}

// ===== Pesan antarhalaman (flash) =====

export function setFlash(message, type = 'info') {
  sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message, type }));
}

// Ambil pesan sekali saja, lalu hapus
export function takeFlash() {
  const raw = sessionStorage.getItem(FLASH_KEY);
  sessionStorage.removeItem(FLASH_KEY);
  return raw ? JSON.parse(raw) : null;
}

// Pindah halaman sambil membawa pesan
export function redirectTo(page, message, type = 'info') {
  if (message) setFlash(message, type);
  window.location.href = page;
}

// ===== Penanganan 401 terpusat =====
// Dipanggil oleh apiFetch saat backend membalas 401 (kecuali request login).
export function handleUnauthorized() {
  // userRole masih ada berarti tadinya login, jadi sesinya yang berakhir
  const message = getRole()
    ? 'Sesi Anda telah berakhir. Silakan login kembali.'
    : 'Permintaan ditolak (401). Silakan login terlebih dahulu.';

  clearSession();
  redirectTo('/login.html', message, 'error');
}

// [Status Publikasi] Creator Studio terbuka untuk creator dan admin
export function canOpenStudio() {
  return ['creator', 'admin'].includes(getRole());
}

// ===== Route guard Creator Studio =====
// Mengembalikan true jika boleh masuk. Jika tidak, langsung dialihkan ke login.
export function requireStudioAccess() {
  if (!isLoggedIn()) {
    redirectTo('/login.html', 'Silakan login dengan akun creator atau admin untuk membuka Creator Studio.', 'error');
    return false;
  }

  if (!canOpenStudio()) {
    redirectTo(
      '/login.html',
      'Akses ditolak. Creator Studio hanya untuk akun creator atau admin. Silakan login dengan akun yang sesuai.',
      'error',
    );
    return false;
  }

  return true;
}

// ===== Logout =====
export async function logout() {
  try {
    // skipAuthRedirect: kalau token sudah tidak valid, tidak perlu dialihkan oleh handler 401
    await apiFetch('/auth/logout', { method: 'POST', skipAuthRedirect: true });
  } catch {
    // Abaikan error: sesi di browser tetap dihapus di finally
  } finally {
    clearSession();
  }
}
