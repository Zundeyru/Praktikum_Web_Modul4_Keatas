// Komponen tampilan bersama: header, pesan, loading, dan error per field.
// Semua teks dari API dipasang lewat textContent (bukan innerHTML) untuk mencegah XSS.
import { canOpenStudio, getRole, getUsername, isLoggedIn, logout, redirectTo, takeFlash } from './auth.js';

// ===== Pembuat elemen =====
// el('p', { class: 'text-sm', text: 'Halo' }, [anak1, anak2])
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value; // aman dari XSS
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }

  for (const child of [].concat(children)) {
    if (child) node.append(child);
  }

  return node;
}

// ===== Header =====
// activePage: 'home' | 'creator' | 'login' | 'register'
export function renderHeader(activePage) {
  const header = document.getElementById('app-header');
  if (!header) return;

  const linkClass = (page) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      activePage === page ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
    }`;

  const nav = el('nav', { class: 'flex flex-wrap items-center gap-1', 'aria-label': 'Menu utama' }, [
    el('a', { href: '/index.html', class: linkClass('home'), text: 'Katalog' }),
  ]);

  // Menu Creator Studio HANYA dibuat untuk role creator & admin (user & tamu tidak punya elemen ini)
  if (canOpenStudio()) {
    nav.append(
      el('a', { href: '/creator-studio.html', class: linkClass('creator'), 'data-testid': 'nav-creator', text: 'Creator Studio' }),
    );
  }

  const account = el('div', { class: 'flex items-center gap-2' });

  if (isLoggedIn()) {
    const logoutButton = el('button', { type: 'button', class: 'btn btn-ghost', 'data-testid': 'logout-button', text: 'Logout' });

    logoutButton.addEventListener('click', async () => {
      setButtonLoading(logoutButton, true, 'Keluar...');
      await logout(); // sesi dihapus di finally, berhasil atau tidak
      redirectTo('/index.html', 'Anda berhasil logout.', 'success');
    });

    account.append(
      el('span', { class: 'hidden text-sm text-slate-400 sm:inline' }, [
        'Halo, ',
        el('strong', { class: 'text-slate-100', text: getUsername() || 'pengguna' }),
        el('span', { class: 'ml-2 rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300', text: getRole() || '-' }),
      ]),
      logoutButton,
    );
  } else {
    account.append(
      el('a', { href: '/login.html', class: linkClass('login'), text: 'Login' }),
      el('a', { href: '/register.html', class: 'btn btn-primary', text: 'Daftar' }),
    );
  }

  header.replaceChildren(
    el('div', { class: 'mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3' }, [
      el('div', { class: 'flex flex-wrap items-center gap-4' }, [
        el('a', { href: '/index.html', class: 'flex items-center gap-2 text-lg font-extrabold tracking-tight' }, [
          el('span', { class: 'grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm text-white', text: 'FP' }),
          el('span', { text: 'FlipPlay' }),
        ]),
        nav,
      ]),
      account,
    ]),
  );
}

// ===== Footer =====
export function renderFooter() {
  document.body.append(
    el('footer', { class: 'mt-16 border-t border-white/5' }, [
      el('div', { class: 'mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-slate-500' }, [
        el('span', { text: '© FlipPlay · Demo Modul 6 Pemrograman Web' }),
        el('span', { text: 'Laravel 12 + JWT · Vite + Tailwind CSS' }),
      ]),
    ]),
  );
}

// ===== Poster pengganti cover =====
// Warna gradien per jenis media (ditulis lengkap supaya terbaca oleh Tailwind)
const TYPE_GRADIENT = {
  anime: 'from-rose-500 to-purple-900',
  drama: 'from-sky-500 to-indigo-900',
  manga: 'from-amber-400 to-red-900',
  light_novel: 'from-emerald-400 to-teal-900',
};

// Dipakai jika cover_url null atau gambar gagal dimuat. small = versi thumbnail.
export function coverPoster(media, small = false) {
  const gradient = TYPE_GRADIENT[media.type] || 'from-slate-600 to-slate-900';

  if (small) {
    return el('div', {
      class: `grid h-full w-full place-items-center bg-linear-to-br ${gradient} text-xl font-black text-white/90`,
      text: media.title.charAt(0).toUpperCase(),
    });
  }

  return el('div', { class: `relative flex h-full w-full flex-col justify-end bg-linear-to-br ${gradient} p-4`, 'data-testid': 'cover-placeholder' }, [
    el('span', { class: 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-8xl font-black text-white/10', text: media.title.charAt(0).toUpperCase() }),
    el('span', { class: 'relative line-clamp-3 text-xl leading-tight font-extrabold text-white drop-shadow', text: media.title }),
    el('span', { class: 'relative mt-1 text-xs text-white/70', text: 'Belum ada cover' }),
  ]);
}

// ===== Kotak pesan =====
export function showAlert(container, message, type = 'info') {
  container.replaceChildren(el('div', { class: `alert alert-${type}`, role: type === 'error' ? 'alert' : 'status', text: message }));
  container.hidden = false;
}

export function clearAlert(container) {
  container.replaceChildren();
  container.hidden = true;
}

// Tampilkan pesan yang dibawa dari halaman sebelumnya (misalnya setelah redirect)
export function showFlash(container) {
  const flash = takeFlash();
  if (flash) showAlert(container, flash.message, flash.type);
}

// Pesan singkat di pojok layar, hilang sendiri
export function toast(message, type = 'info') {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = el('div', { id: 'toast-region', class: 'fixed right-4 bottom-4 z-50 flex w-[min(24rem,calc(100%-2rem))] flex-col gap-2', 'aria-live': 'polite' });
    document.body.append(region);
  }

  const item = el('div', { class: `alert alert-${type} shadow-lg backdrop-blur`, 'data-testid': 'toast', text: message });
  region.append(item);
  setTimeout(() => item.remove(), 5000);
}

// ===== Loading =====
// Nonaktifkan tombol + ganti teks selama request berjalan
export function setButtonLoading(button, isLoading, loadingText = 'Memproses...') {
  if (isLoading) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.replaceChildren(el('span', { class: 'spinner', 'aria-hidden': 'true' }), loadingText);
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || button.textContent;
  }
}

// Isi container dengan indikator memuat
export function showLoading(container, text = 'Memuat data...') {
  container.replaceChildren(
    el('div', { class: 'flex items-center justify-center gap-3 py-12 text-slate-400', 'data-state': 'loading' }, [
      el('span', { class: 'spinner', 'aria-hidden': 'true' }),
      el('span', { text }),
    ]),
  );
}

// ===== Error per field (422) =====
export function clearFieldErrors(form) {
  form.querySelectorAll('[data-error-for]').forEach((node) => {
    node.textContent = '';
    node.hidden = true;
  });
  form.querySelectorAll('.is-invalid').forEach((input) => {
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  });
}

// errors dari Laravel: { title: ['Judul wajib diisi.'], 'genres.0': [...] }
// Mengembalikan pesan yang tidak punya tempat di form (supaya tetap bisa ditampilkan).
export function showFieldErrors(form, errors = {}) {
  const leftover = [];

  for (const [key, messages] of Object.entries(errors)) {
    const field = key.split('.')[0]; // 'genres.0' -> 'genres'
    const target = form.querySelector(`[data-error-for="${field}"]`);

    if (!target) {
      leftover.push(...messages);
      continue;
    }

    target.textContent = messages.join(' ');
    target.hidden = false;

    const input = form.querySelector(`[name="${field}"]`);
    input?.classList.add('is-invalid');
    input?.setAttribute('aria-invalid', 'true');
  }

  return leftover;
}

// Teks yang ramah untuk setiap jenis error dari apiFetch
export function errorMessage(error) {
  if (error?.status === 422) return 'Data belum valid. Periksa kembali isian yang ditandai merah.';
  return error?.message || 'Terjadi kesalahan yang tidak diketahui.';
}
