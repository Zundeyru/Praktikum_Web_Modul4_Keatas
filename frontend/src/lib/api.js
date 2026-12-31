// Satu pintu untuk semua request ke REST API FlipPlay.
import { getToken, handleUnauthorized } from './auth.js';

// Base URL dari frontend/.env, contoh: http://127.0.0.1:8000/api
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Error yang membawa status HTTP dan error validasi per field
export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = server tidak bisa dihubungi
    this.errors = errors; // contoh: { title: ['Judul wajib diisi.'] }
  }
}

/**
 * Kirim request ke API.
 * @param {string} endpoint  contoh: '/media' atau '/creator/media/5'
 * @param {object} options   opsi fetch biasa, ditambah:
 *   - body: objek biasa (dikirim sebagai JSON) atau FormData
 *   - skipAuthRedirect: true agar 401 TIDAK memicu logout otomatis (dipakai untuk login)
 */
export async function apiFetch(endpoint, options = {}) {
  const { body, headers = {}, skipAuthRedirect = false, ...fetchOptions } = options;

  const finalHeaders = { Accept: 'application/json', ...headers };

  // Lampirkan token jika ada
  const token = getToken();
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  // FormData: JANGAN atur Content-Type, browser yang menambahkan boundary multipart
  let finalBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers: finalHeaders,
      body: finalBody,
    });
  } catch {
    // fetch hanya gagal di sini jika server mati / jaringan putus / diblok CORS
    throw new ApiError('Tidak dapat terhubung ke server. Pastikan backend sudah berjalan.', 0);
  }

  // Respons kosong atau bukan JSON tidak membuat halaman crash
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new ApiError(
      data?.message || `Terjadi kesalahan pada server (${response.status}).`,
      response.status,
      data?.errors || {},
    );

    // Penanganan 401 terpusat: hapus sesi lalu arahkan ke login
    if (response.status === 401 && !skipAuthRedirect) {
      handleUnauthorized();
    }

    throw error;
  }

  return data;
}
