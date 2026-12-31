// Creator Studio: daftar, tambah, edit, hapus, dan status publikasi media (/api/creator/media).
// Admin hanya melihat semua konten dan mengatur status publikasinya.
import { apiFetch } from '../lib/api.js';
import { getRole, requireStudioAccess } from '../lib/auth.js';
import {
  clearAlert, clearFieldErrors, coverPoster, el, errorMessage, renderFooter, renderHeader, setButtonLoading,
  showAlert, showFieldErrors, showFlash, showLoading, toast,
} from '../lib/ui.js';

// Field khusus tiap jenis media. Hanya field ini yang dikirim sesuai jenis yang dipilih.
const TYPE_FIELDS = {
  anime: ['episodes', 'minutes_per_episode', 'studio'],
  drama: ['episodes', 'minutes_per_episode', 'country'],
  manga: ['author', 'chapters'],
  light_novel: ['author', 'chapters', 'volumes'],
};

// Field yang boleh kosong saat tambah konten
const OPTIONAL_FIELDS = ['minutes_per_episode'];

const studioPage = document.getElementById('studio-page');
const pageAlert = document.getElementById('page-alert');
const form = document.getElementById('media-form');
const formTitle = document.getElementById('form-title');
const formAlert = document.getElementById('form-alert');
const submitButton = document.getElementById('submit-button');
const cancelEditButton = document.getElementById('cancel-edit');
const typeHint = document.getElementById('type-hint');
const coverPreview = document.getElementById('cover-preview');
const coverPreviewImg = document.getElementById('cover-preview-img');
const coverPreviewCaption = document.getElementById('cover-preview-caption');
const mediaList = document.getElementById('media-list');
const listCount = document.getElementById('list-count');
const draftHint = document.getElementById('draft-hint');

// [Status Publikasi] Hanya untuk tampilan. Hak akses sebenarnya tetap diperiksa backend.
const isAdmin = getRole() === 'admin';

// null = mode tambah, angka = id media yang sedang diedit
let editingId = null;
let editingType = null;
let previewUrl = null;

// ===== Route guard: dijalankan SEBELUM isi halaman ditampilkan =====
if (requireStudioAccess()) {
  renderHeader('creator');
  renderFooter();
  if (isAdmin) setupAdminView();
  studioPage.hidden = false;
  showFlash(pageAlert);
  updateTypeFields();
  loadMyMedia();
}

// Admin tidak menambah atau mengedit konten, jadi form disembunyikan
function setupAdminView() {
  document.getElementById('form-section').hidden = true;
  document.getElementById('studio-grid').classList.remove('lg:grid-cols-[minmax(0,26rem)_1fr]');
  document.getElementById('studio-title').textContent = 'Kelola publikasi konten';
  document.getElementById('list-title').textContent = 'Semua konten';
}

// ===== Tampilkan field sesuai jenis media =====
function currentType() {
  return editingId ? editingType : form.type.value;
}

function updateTypeFields() {
  const type = currentType();
  form.querySelectorAll('[data-types]').forEach((box) => {
    box.hidden = !box.dataset.types.split(' ').includes(type);
  });
}

form.type.addEventListener('change', updateTypeFields);

// ===== Pratinjau cover =====
function showCoverPreview(src, caption) {
  coverPreviewImg.src = src;
  coverPreviewCaption.textContent = caption;
  coverPreview.hidden = false;
}

function hideCoverPreview() {
  coverPreview.hidden = true;
  coverPreviewImg.removeAttribute('src');
}

form.cover.addEventListener('change', () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  const file = form.cover.files[0];

  if (file) {
    // URL sementara dari file lokal, sebelum diunggah ke server
    previewUrl = URL.createObjectURL(file);
    showCoverPreview(previewUrl, `Pratinjau: ${file.name} (${Math.round(file.size / 1024)} KB), belum diunggah`);
  } else {
    hideCoverPreview();
  }
});

// ===== Susun FormData =====
function buildFormData() {
  const isEdit = editingId !== null;
  const type = currentType();
  const data = new FormData();

  data.append('title', form.title.value.trim());
  if (!isEdit) data.append('type', type); // jenis tidak bisa diubah saat edit
  data.append('release_year', form.release_year.value);
  data.append('rating', form.rating.value);

  // Genre dikirim sebagai genres[] (array). Kosong = hapus semua genre.
  const genres = form.genres.value.split(',').map((g) => g.trim()).filter(Boolean);
  if (genres.length) genres.forEach((genre) => data.append('genres[]', genre));
  else data.append('genres', '');

  // Hanya field yang relevan dengan jenis media
  for (const name of TYPE_FIELDS[type]) {
    const value = form[name].value.trim();
    // Saat edit, field kosong tidak dikirim supaya nilai lama tetap dipakai
    if (value === '' && (isEdit || OPTIONAL_FIELDS.includes(name))) continue;
    data.append(name, value);
  }

  // Laravel menolak "true"/"false" di FormData, jadi kirim 1 atau 0
  if (type === 'manga') data.append('is_ongoing', form.is_ongoing.checked ? '1' : '0');

  // Cover hanya dikirim jika ada file baru. Tanpa file, cover lama dipertahankan.
  if (form.cover.files[0]) data.append('cover', form.cover.files[0]);

  // PHP tidak membaca FormData pada PATCH, jadi kirim POST + _method=PATCH
  if (isEdit) data.append('_method', 'PATCH');

  return data;
}

// ===== Submit tambah / edit =====
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return; // cegah klik ganda

  const isEdit = editingId !== null;
  clearFieldErrors(form); // error lama dibersihkan setiap submit ulang
  clearAlert(formAlert);
  setButtonLoading(submitButton, true, isEdit ? 'Menyimpan perubahan...' : 'Menyimpan...');

  try {
    const endpoint = isEdit ? `/creator/media/${editingId}` : '/creator/media';
    const result = await apiFetch(endpoint, { method: 'POST', body: buildFormData() });

    resetForm();
    showAlert(formAlert, result.message, 'success');
    await loadMyMedia(); // daftar diperbarui tanpa reload halaman
  } catch (error) {
    // 422: tampilkan error di bawah field masing-masing
    const leftover = error.status === 422 ? showFieldErrors(form, error.errors) : [];
    showAlert(formAlert, [errorMessage(error), ...leftover].join(' '), 'error');
  } finally {
    setButtonLoading(submitButton, false);
    // Teks tombol mengikuti mode form saat ini (bisa sudah kembali ke mode tambah)
    submitButton.textContent = editingId ? 'Simpan perubahan' : 'Simpan konten';
  }
});

// ===== Mode edit =====
function startEdit(media) {
  resetForm();
  editingId = media.id;
  editingType = media.type;

  const d = media.details || {};
  form.title.value = media.title;
  form.type.value = media.type;
  form.type.disabled = true;
  form.release_year.value = media.release_year;
  form.rating.value = media.rating;
  form.genres.value = (media.genres || []).join(', ');
  form.episodes.value = d.episodes ?? '';
  form.minutes_per_episode.value = d.minutes_per_episode ?? '';
  form.studio.value = d.studio ?? '';
  form.country.value = d.country ?? '';
  form.author.value = d.author ?? '';
  form.chapters.value = d.chapters ?? '';
  form.volumes.value = d.volumes ?? '';
  form.is_ongoing.checked = d.status === 'Ongoing';

  if (media.cover_url) showCoverPreview(media.cover_url, 'Cover saat ini. Pilih file baru untuk mengganti.');

  formTitle.textContent = `Edit: ${media.title}`;
  submitButton.textContent = 'Simpan perubahan';
  typeHint.hidden = false;
  draftHint.hidden = true;
  cancelEditButton.hidden = false;
  updateTypeFields();
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  form.title.focus({ preventScroll: true });
}

function resetForm() {
  editingId = null;
  editingType = null;
  form.reset();
  form.type.disabled = false;
  clearFieldErrors(form);
  clearAlert(formAlert);
  hideCoverPreview();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;

  formTitle.textContent = 'Tambah konten';
  submitButton.textContent = 'Simpan konten';
  typeHint.hidden = true;
  draftHint.hidden = false;
  cancelEditButton.hidden = true;
  updateTypeFields();
}

cancelEditButton.addEventListener('click', resetForm);

// ===== Hapus =====
async function deleteMedia(media, button) {
  if (button.disabled) return;
  if (!window.confirm(`Hapus "${media.title}" dari library? Tindakan ini tidak bisa dibatalkan.`)) return;

  setButtonLoading(button, true, 'Menghapus...');
  try {
    const result = await apiFetch(`/creator/media/${media.id}`, { method: 'DELETE' });
    toast(result.message, 'success');
    if (editingId === media.id) resetForm();
    await loadMyMedia();
  } catch (error) {
    toast(errorMessage(error), 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

// ===== Status publikasi =====
async function changeStatus(media, button) {
  if (button.disabled) return; // cegah klik ganda

  const nextStatus = media.publication_status === 'published' ? 'draft' : 'published';
  setButtonLoading(button, true, 'Memproses...');
  try {
    const result = await apiFetch(`/creator/media/${media.id}/status`, {
      method: 'PATCH',
      body: { publication_status: nextStatus },
    });
    toast(result.message, 'success');
    await loadMyMedia();
  } catch (error) {
    toast(errorMessage(error), 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

function statusBadge(media) {
  const published = media.publication_status === 'published';
  return el('span', {
    class: `shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${published ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-400/15 text-amber-300'}`,
    'data-testid': 'studio-status',
    text: published ? 'Published' : 'Draft',
  });
}

// ===== Daftar konten milik creator =====
async function loadMyMedia() {
  showLoading(mediaList, 'Memuat konten Anda...');
  listCount.textContent = '';

  try {
    const { data } = await apiFetch('/creator/media');
    renderList([...data].sort((a, b) => b.id - a.id)); // terbaru di atas
  } catch (error) {
    // Contoh: 403 jika userRole diubah manual padahal token milik user biasa
    mediaList.replaceChildren(
      el('div', { class: 'alert alert-error', role: 'alert', 'data-state': 'error' }, [
        el('p', { class: 'font-semibold', text: `Konten gagal dimuat${error.status ? ` (${error.status})` : ''}.` }),
        el('p', { class: 'mt-1', text: errorMessage(error) }),
        el('button', { type: 'button', class: 'btn btn-ghost mt-3', text: 'Coba lagi', onclick: loadMyMedia }),
      ]),
    );
  }
}

function renderList(items) {
  const publishedCount = items.filter((m) => m.publication_status === 'published').length;
  listCount.textContent = `${items.length} konten · ${publishedCount} published · ${items.length - publishedCount} draft`;

  if (items.length === 0) {
    mediaList.replaceChildren(
      el('div', { class: 'card px-6 py-10 text-center text-slate-400', 'data-state': 'empty', text: isAdmin ? 'Belum ada konten.' : 'Belum ada konten. Tambahkan lewat form di samping.' }),
    );
    return;
  }

  mediaList.replaceChildren(el('ul', { class: 'space-y-3', 'data-testid': 'studio-list' }, items.map(listItem)));
}

function listItem(media) {
  const thumb = media.cover_url
    ? el('img', { src: media.cover_url, alt: `Cover ${media.title}`, loading: 'lazy', class: 'h-20 w-14 shrink-0 rounded-md object-cover', 'data-testid': 'studio-cover' })
    : el('div', { class: 'h-20 w-14 shrink-0 overflow-hidden rounded-md' }, [coverPoster(media, true)]);

  const editButton = el('button', { type: 'button', class: 'btn btn-ghost px-3 py-1.5', 'data-testid': 'edit-button', text: 'Edit' });
  editButton.addEventListener('click', () => startEdit(media));

  const deleteButton = el('button', { type: 'button', class: 'btn btn-danger px-3 py-1.5', 'data-testid': 'delete-button', text: 'Hapus' });
  deleteButton.addEventListener('click', () => deleteMedia(media, deleteButton));

  const isPublished = media.publication_status === 'published';
  const statusButton = el('button', {
    type: 'button',
    class: `btn px-3 py-1.5 ${isPublished ? 'btn-ghost' : 'btn-primary'}`,
    'data-testid': 'status-button',
    text: isPublished ? 'Jadikan draft' : 'Publikasikan',
  });
  statusButton.addEventListener('click', () => changeStatus(media, statusButton));

  return el('li', { class: 'card flex flex-wrap items-center gap-4 p-3', 'data-media-id': media.id, 'data-testid': 'studio-item' }, [
    thumb,
    el('div', { class: 'min-w-40 flex-1' }, [
      el('div', { class: 'flex items-center gap-2' }, [
        el('p', { class: 'truncate font-semibold', 'data-testid': 'studio-title', text: media.title }),
        statusBadge(media),
      ]),
      el('p', { class: 'text-xs text-slate-400', text: `${media.type_label} · ${media.release_year} · ★ ${Number(media.rating).toFixed(1)}` }),
      el('p', { class: 'text-xs text-slate-500', text: isAdmin ? `${media.total_units} · oleh ${media.creator?.username ?? '-'}` : media.total_units }),
    ]),
    el('div', { class: 'flex shrink-0 flex-wrap gap-2' }, isAdmin ? [statusButton] : [statusButton, editButton, deleteButton]),
  ]);
}
