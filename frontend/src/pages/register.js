// Halaman register: POST /api/auth/register. Respons 201 TANPA token, jadi lanjut ke login.
import { apiFetch } from '../lib/api.js';
import { redirectTo } from '../lib/auth.js';
import { clearAlert, clearFieldErrors, errorMessage, renderFooter, renderHeader, setButtonLoading, showAlert, showFieldErrors } from '../lib/ui.js';

renderHeader('register');
renderFooter();

const form = document.getElementById('register-form');
const button = document.getElementById('register-button');
const formAlert = document.getElementById('form-alert');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return; // cegah klik ganda

  clearFieldErrors(form);
  clearAlert(formAlert);
  setButtonLoading(button, true, 'Mendaftarkan...');

  try {
    const result = await apiFetch('/auth/register', {
      method: 'POST',
      body: {
        username: form.username.value.trim(),
        email: form.email.value.trim(),
        password: form.password.value,
        password_confirmation: form.password_confirmation.value,
      },
    });

    redirectTo('/login.html', `${result.message} Silakan login dengan akun Anda.`, 'success');
  } catch (error) {
    if (error.status === 422) {
      showFieldErrors(form, error.errors);
    }
    showAlert(formAlert, errorMessage(error), 'error');
  } finally {
    setButtonLoading(button, false);
  }
});
