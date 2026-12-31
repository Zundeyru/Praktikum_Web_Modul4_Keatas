// Halaman login: POST /api/auth/login, lalu simpan token, userRole, username.
import { apiFetch } from '../lib/api.js';
import { getUsername, getRole, isLoggedIn, redirectTo, saveSession } from '../lib/auth.js';
import { clearAlert, clearFieldErrors, errorMessage, renderFooter, renderHeader, setButtonLoading, showAlert, showFieldErrors, showFlash } from '../lib/ui.js';

renderHeader('login');
renderFooter();
showFlash(document.getElementById('page-alert'));

const form = document.getElementById('login-form');
const button = document.getElementById('login-button');
const formAlert = document.getElementById('form-alert');

// Pengguna yang masih login TIDAK dilempar balik (mencegah redirect berulang).
// Cukup beri tahu bahwa login ulang akan mengganti akun.
if (isLoggedIn()) {
  const info = document.getElementById('session-info');
  info.textContent = `Anda masih login sebagai ${getUsername()} (${getRole()}). Login lagi untuk berganti akun.`;
  info.hidden = false;
}

// Tombol akun demo: isi email & password otomatis (memudahkan demo)
document.querySelectorAll('.demo-account').forEach((demoButton) => {
  demoButton.addEventListener('click', () => {
    form.email.value = demoButton.dataset.email;
    form.password.value = 'password123';
    button.focus();
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return; // cegah klik ganda

  clearFieldErrors(form);
  clearAlert(formAlert);
  setButtonLoading(button, true, 'Memeriksa...');

  try {
    // skipAuthRedirect: 401 di sini berarti email/password salah, bukan sesi habis
    const result = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email: form.email.value.trim(), password: form.password.value },
      skipAuthRedirect: true,
    });

    // Respons login: { message, user: {...}, token } (tidak dibungkus "data")
    saveSession(result.token, result.user.role, result.user.username);
    redirectTo('/index.html', `Login berhasil. Selamat datang, ${result.user.username}!`, 'success');
  } catch (error) {
    if (error.status === 422) {
      showFieldErrors(form, error.errors);
    }
    showAlert(formAlert, errorMessage(error), 'error');
  } finally {
    setButtonLoading(button, false);
  }
});
