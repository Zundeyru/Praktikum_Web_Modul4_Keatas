// Halaman utama: katalog media dari GET /api/media + tombol "Tambah ke koleksi".
import { apiFetch } from '../lib/api.js';
import { coverPoster, el, errorMessage, renderFooter, renderHeader, setButtonLoading, showFlash, showLoading, toast } from '../lib/ui.js';

renderHeader('home');
renderFooter();
showFlash(document.getElementById('page-alert'));

const filterForm = document.getElementById('filter-form');
const catalog = document.getElementById('catalog');
const summary = document.getElementById('catalog-summary');

// Nomor request terakhir, supaya respons lama (pencarian sebelumnya) diabaikan
let latestRequest = 0;

// ===== Ambil katalog =====
async function loadCatalog() {
  const search = filterForm.search.value.trim();
  const type = filterForm.type.value;
  const sort = filterForm.sort.value;

  // Hanya kirim parameter yang terisi
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (type) params.set('type', type);
  if (sort) params.set('sort', sort);

  const requestNumber = ++latestRequest;
  showLoading(catalog, 'Memuat katalog...');
  summary.textContent = '';

  try {
    const query = params.toString();
    const { data } = await apiFetch(`/media${query ? `?${query}` : ''}`);
    if (requestNumber !== latestRequest) return;

    // Konten terbaru (id terbesar) di paling depan, kecuali diurutkan berdasarkan rating
    const items = sort === 'top' ? data : [...data].sort((a, b) => b.id - a.id);
    renderCatalog(items);
  } catch (error) {
    if (requestNumber !== latestRequest) return;
    renderError(error);
  }
}

// ===== Tampilan katalog =====
function renderCatalog(items) {
  if (items.length === 0) {
    summary.textContent = '';
    catalog.replaceChildren(
      el('div', { class: 'card px-6 py-12 text-center', 'data-state': 'empty' }, [
        el('p', { class: 'text-lg font-semibold', text: 'Tidak ada media yang cocok.' }),
        el('p', { class: 'mt-1 text-sm text-slate-400', text: 'Coba kata kunci lain atau pilih jenis "Semua jenis".' }),
      ]),
    );
    return;
  }

  summary.textContent = `Menampilkan ${items.length} judul`;
  catalog.replaceChildren(
    el('div', { class: 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4', 'data-testid': 'catalog-grid' }, items.map(mediaCard)),
  );
}

function renderError(error) {
  summary.textContent = '';
  const retry = el('button', { type: 'button', class: 'btn btn-ghost mt-4', text: 'Coba lagi', onclick: loadCatalog });

  catalog.replaceChildren(
    el('div', { class: 'alert alert-error px-6 py-8 text-center', role: 'alert', 'data-state': 'error' }, [
      el('p', { class: 'font-semibold', text: 'Katalog gagal dimuat.' }),
      el('p', { class: 'mt-1', text: errorMessage(error) }),
      retry,
    ]),
  );
}

// Ringkasan detail sesuai jenis media
function detailText(media) {
  const d = media.details || {};
  switch (media.type) {
    case 'anime':
      return `${d.episodes} episode · ${d.studio}`;
    case 'drama':
      return `${d.episodes} episode · ${d.country}`;
    case 'manga':
      return `${d.chapters} chapter · ${d.author} · ${d.status}`;
    case 'light_novel':
      return `${d.volumes} volume · ${d.chapters} chapter · ${d.author}`;
    default:
      return media.total_units;
  }
}

function mediaCard(media) {
  const coverBox = el('div', { class: 'aspect-[3/4] overflow-hidden bg-slate-800' });

  if (media.cover_url) {
    const img = el('img', { src: media.cover_url, alt: `Cover ${media.title}`, loading: 'lazy', class: 'h-full w-full object-cover transition duration-300 group-hover:scale-105' });
    img.addEventListener('error', () => coverBox.replaceChildren(coverPoster(media)));
    coverBox.append(img);
  } else {
    coverBox.append(coverPoster(media));
  }

  const button = el('button', { type: 'button', class: 'btn btn-primary mt-auto w-full', 'data-testid': 'add-collection', text: 'Tambah ke koleksi' });
  button.addEventListener('click', () => addToCollection(media, button));

  return el('article', { class: 'card group flex flex-col overflow-hidden', 'data-media-id': media.id, 'data-testid': 'media-card' }, [
    el('div', { class: 'relative' }, [
      coverBox,
      el('span', { class: 'absolute top-2 left-2 rounded-full bg-slate-950/80 px-2 py-0.5 text-xs font-semibold text-slate-200', text: media.type_label }),
      el('span', { class: 'absolute top-2 right-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950', text: `★ ${Number(media.rating).toFixed(1)}` }),
    ]),
    el('div', { class: 'flex flex-1 flex-col gap-2 p-3' }, [
      el('h3', { class: 'line-clamp-2 font-semibold leading-snug', 'data-testid': 'media-title', text: media.title }),
      el('p', { class: 'text-xs text-slate-400', text: `${media.release_year} · ${detailText(media)}` }),
      el('p', { class: 'line-clamp-1 text-xs text-slate-500', text: (media.genres || []).join(', ') || 'Tanpa genre' }),
      button,
    ]),
  ]);
}

// ===== Tambah ke koleksi =====
// Tombol tampil juga untuk tamu dan TETAP mengirim request, supaya penolakan 401 terlihat.
async function addToCollection(media, button) {
  if (button.disabled) return; // cegah klik ganda

  setButtonLoading(button, true, 'Menambahkan...');
  try {
    const result = await apiFetch('/collection', { method: 'POST', body: { media_id: media.id } });
    toast(result.message, 'success');
  } catch (error) {
    // 401 juga dialihkan ke login oleh apiFetch. 409 = sudah ada di koleksi.
    toast(errorMessage(error), error.status === 409 ? 'info' : 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

// ===== Event filter =====
let searchTimer;
filterForm.search.addEventListener('input', () => {
  // Tunggu pengguna berhenti mengetik 400 ms sebelum request
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadCatalog, 400);
});
filterForm.type.addEventListener('change', loadCatalog);
filterForm.sort.addEventListener('change', loadCatalog);
filterForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(searchTimer);
  loadCatalog();
});

loadCatalog();
