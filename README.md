# FlipPlay API & Frontend — Modul 6

FlipPlay adalah katalog **anime, drama, manga, dan light novel**. Pengguna bisa menjelajahi katalog dan menyimpan judul ke koleksi pribadi beserta progresnya. Akun **creator** punya **Creator Studio** untuk menambah, mengedit, dan menghapus konten miliknya sendiri, termasuk mengunggah cover.

Repositori ini berisi dua bagian:

- **Backend**: REST API Laravel 12 dengan autentikasi JWT dan RBAC (role `user` / `creator`). Kodenya ada di root folder ini.
- **Frontend**: Vite + JavaScript murni + Tailwind CSS v4, multi-halaman, ada di folder `frontend/`.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Backend | PHP 8.2+, Laravel 12, `php-open-source-saver/jwt-auth`, MySQL |
| Frontend | Vite 8, JavaScript murni (tanpa framework), Tailwind CSS v4 |
| Pengujian | Postman / Newman (API), Playwright (alur di browser) |

## Prasyarat

- PHP 8.2 atau lebih baru dan Composer
- MySQL / MariaDB (misalnya dari Laragon atau XAMPP)
- Node.js 20 atau lebih baru dan npm

## Menjalankan backend

```bash
composer install
cp .env.example .env            # Windows CMD: copy .env.example .env
php artisan key:generate
php artisan jwt:secret --force
```

> **PENTING: `--force` wajib ditulis.** Tanpa `--force`, `jwt:secret` meminta konfirmasi dengan jawaban default **"no"**. Akibatnya `JWT_SECRET` tetap kosong dan login error 500.

Buat database kosong bernama **`flipplay_api`** (lewat phpMyAdmin, HeidiSQL, atau `CREATE DATABASE flipplay_api;`), lalu:

```bash
php artisan migrate --seed
php artisan storage:link
php artisan serve               # http://127.0.0.1:8000
```

`storage:link` membuat `public/storage`, supaya file cover di `storage/app/public/covers` bisa dibuka lewat URL.

## Menjalankan frontend

Buka terminal kedua (backend tetap berjalan):

```bash
cd frontend
npm install
cp .env.example .env            # Windows CMD: copy .env.example .env
npm run dev                     # http://localhost:5173
```

Perintah lain: `npm run build` untuk membuat build produksi ke `frontend/dist/`, dan `npm run test:e2e` untuk menjalankan uji Playwright. Uji Playwright membutuhkan backend dan frontend yang sedang berjalan, serta `npx playwright install chromium` sekali saja.

## Akun demo

Dibuat oleh `php artisan migrate --seed`:

| Role | Email | Password |
| --- | --- | --- |
| user | `habibi@flipplay.id` | `password123` |
| user | `iqbal@flipplay.id` | `password123` |
| creator | `creator@flipplay.id` | `password123` |

Akun yang dibuat lewat halaman **Daftar** selalu ber-role `user`. Kolom `role` tidak ada di `$fillable`, jadi tidak bisa diisi dari request.

## Konfigurasi environment

### Backend (`.env`)

| Variabel | Contoh | Keterangan |
| --- | --- | --- |
| `APP_URL` | `http://127.0.0.1:8000` | **Port wajib ditulis.** Dipakai untuk membentuk `cover_url`. |
| `DB_CONNECTION` | `mysql` | |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `3306` | |
| `DB_DATABASE` | `flipplay_api` | |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / *(kosong)* | |
| `FRONTEND_URLS` | `http://localhost:5173,http://127.0.0.1:5173` | Origin yang diizinkan CORS (dipisahkan koma), dibaca di `config/cors.php`. |
| `JWT_SECRET` | *(diisi oleh `jwt:secret --force`)* | Jangan dibagikan atau di-commit. |
| `JWT_ALGO` | `HS256` | |
| `JWT_TTL` | `60` | Masa berlaku token dalam menit. |

### Frontend (`frontend/.env`)

| Variabel | Contoh | Keterangan |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000/api` | Base URL yang dipakai `apiFetch()` di `src/lib/api.js`. |

## Struktur folder

```text
flipplay-api/
├── app/
│   ├── Http/Controllers/     AuthController, MediaController, CreatorStudioController,
│   │                         CollectionController, UserController
│   ├── Http/Middleware/      CheckRole (RBAC), ForceJsonResponse, ParseMultipartPatch
│   ├── Http/Requests/        Validasi (pesan media di Concerns/MediaValidationMessages.php)
│   ├── Http/Resources/       MediaResource, UserResource, CollectionItemResource
│   └── Models/               User (JWTSubject), Media
├── config/cors.php           CORS untuk frontend
├── database/migrations/      Tabel users, media, collections
├── database/seeders/         Katalog awal + akun demo
├── routes/api.php            Semua endpoint API
├── postman/                  Postman Collection + file cover untuk pengujian
└── frontend/
    ├── index.html            Katalog (halaman utama)
    ├── login.html, register.html
    ├── creator-studio.html   Khusus role creator
    ├── src/lib/api.js        Base URL + apiFetch()
    ├── src/lib/auth.js       Sesi, route guard, penanganan 401, logout
    ├── src/lib/ui.js         Header, pesan, loading, error per field
    ├── src/pages/*.js        Logika tiap halaman
    └── tests/                Uji Playwright + screenshot
```

## Dokumentasi endpoint

Base URL: `http://127.0.0.1:8000/api`. Kirim header `Accept: application/json`. Endpoint yang butuh login memakai header `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Role | Deskripsi |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | Tidak | - | Daftar akun baru `{ username, email, password, password_confirmation }`. 201 `{ data, message }` tanpa token, role selalu `user`. |
| POST | `/auth/login` | Tidak | - | Login `{ email, password }`. 200 `{ message, user, token, token_type, expires_in }`. Kredensial salah dibalas 401. |
| GET | `/auth/me` | Ya | semua | Profil pengguna yang sedang login. |
| POST | `/auth/logout` | Ya | semua | Logout. Token dimasukkan ke blacklist, sehingga token lama dibalas 401. |
| GET | `/media` | Tidak | - | Katalog publik. Query: `search`, `type`, `sort=top`, `limit`. Respons `{ data: [...] }` tanpa pagination. |
| GET | `/media/{id}` | Tidak | - | Detail media + `collected_by` (hanya `id`, `username`, `progress`). |
| GET | `/users` | Ya | semua | Daftar pengguna + jumlah koleksi. |
| GET | `/users/{id}` | Ya | semua | Detail pengguna + koleksinya. |
| GET | `/collection` | Ya | user, creator | Koleksi milik pengguna yang login. |
| POST | `/collection` | Ya | user, creator | Tambah `{ media_id }`. Hasilnya 201, 409 jika sudah ada, atau 422 jika media tidak ada. |
| PATCH | `/collection/{media_id}` | Ya | user, creator | Ubah `{ progress }`. Dibalas 422 jika melebihi total episode/chapter. |
| DELETE | `/collection/{media_id}` | Ya | user, creator | Hapus dari koleksi. Dibalas 404 jika tidak ada di koleksi. |
| GET | `/creator/media` | Ya | creator | Daftar media milik creator. |
| POST | `/creator/media` | Ya | creator | Tambah media (JSON atau FormData + `cover`). Hasilnya 201. |
| GET | `/creator/media/{id}` | Ya | creator | Detail media milik sendiri. Dibalas 403 jika milik creator lain. |
| PUT/PATCH | `/creator/media/{id}` | Ya | creator | Ubah media. Untuk FormData, kirim **POST + `_method=PATCH`**. Tanpa file baru, cover lama dipertahankan. |
| DELETE | `/creator/media/{id}` | Ya | creator | Hapus media beserta file cover-nya. |

**Field media:** `title`, `type` (`anime` \| `drama` \| `manga` \| `light_novel`), `release_year`, `rating` (0–10), `genres[]`, `cover` (jpg/jpeg/png/webp, maks 2 MB).

| Jenis | Field wajib | Field opsional |
| --- | --- | --- |
| anime | `episodes`, `studio` | `minutes_per_episode` (default 24) |
| drama | `episodes`, `country` | `minutes_per_episode` (default 60) |
| manga | `author`, `chapters` | `is_ongoing` (`1`/`0`) |
| light_novel | `author`, `chapters`, `volumes` | - |

Pada respons, field khusus jenis ada di dalam `details`, dan `is_ongoing` berubah menjadi `details.status` (`"Ongoing"` / `"Tamat"`). `cover_url` bernilai `null` jika belum ada cover.

**Kode status error:**

| Status | Arti |
| --- | --- |
| 401 | Belum login, token tidak valid, kedaluwarsa, atau sudah logout |
| 403 | Role tidak berhak, atau media milik creator lain |
| 404 | Data atau endpoint tidak ditemukan |
| 405 | Method tidak didukung (misalnya `POST /media`) |
| 409 | Media sudah ada di koleksi |
| 422 | Validasi gagal: `{ message, errors: { field: [pesan] } }` |

## Pengujian API dengan Postman

File: `postman/FlipPlay API - Modul 6.postman_collection.json` (Collection v2.1).

1. Postman: **Import**, lalu pilih file di atas.
2. **Pilih ulang file cover setelah import.** Postman tidak menyimpan file lokal, jadi buka request berikut dan pilih ulang file di tab **Body > form-data** pada key `cover`:
   - `B. … / Tambah anime + cover (FormData)` pilih `postman/cover-1.png`
   - `B. … / GAGAL: cover bukan gambar` pilih `postman/bukan-gambar.txt`
   - `B. … / POST + _method=PATCH ganti cover` pilih `postman/cover-2.png`
3. Jalankan seluruh collection lewat **Run collection**, folder **berurutan** 0, A, B, C, D. Token, `creator_id`, ID media, dan `cover_url` disimpan otomatis ke *collection variables* oleh script test. Nilai awal token sengaja kosong.
4. Data uji memakai `run_id` unik, dan media uji dihapus lagi di folder D, jadi collection bisa dijalankan berulang kali. Setiap run menambah dua akun `user_<angka>` dan `nakal_<angka>` dari uji register.

Lewat terminal (backend harus berjalan):

```bash
npx newman run "postman/FlipPlay API - Modul 6.postman_collection.json" --working-dir postman
```

`--working-dir postman` membuat Newman mencari `cover-1.png`, `cover-2.png`, dan `bukan-gambar.txt` di folder `postman/`.

## Masalah umum dan solusinya

| Masalah | Penyebab | Solusi |
| --- | --- | --- |
| Halaman polos tanpa desain, tombol tidak berfungsi, atau "Cannot GET /register.html" | Halaman dibuka lewat **Live Server VS Code** (port 5500) atau dobel-klik file HTML | Jangan pakai Live Server. Jalankan `npm run dev` di folder `frontend`, lalu buka `http://localhost:5173`. Hanya Vite yang memproses Tailwind dan `import.meta.env`. |
| Error **CORS** di console browser ("blocked by CORS policy") | Origin frontend tidak ada di `FRONTEND_URLS`, atau config masih ter-cache | Buka frontend di `http://localhost:5173` atau `http://127.0.0.1:5173`. Jika memakai origin lain, tambahkan ke `FRONTEND_URLS`, lalu `php artisan config:clear` dan restart `php artisan serve`. |
| Muncul "Tidak dapat terhubung ke server" | Backend mati atau `VITE_API_BASE_URL` salah | Jalankan `php artisan serve`, periksa `frontend/.env`, lalu restart `npm run dev` (Vite hanya membaca `.env` saat start). |
| **Cover tidak tampil** atau `cover_url` 404 | `storage:link` belum dijalankan, atau `APP_URL` tanpa port | Jalankan `php artisan storage:link`, pastikan `APP_URL=http://127.0.0.1:8000`, lalu `php artisan config:clear`. |
| **Port terpakai** (`Port 5173 is already in use` / 8000 terpakai) | Ada server lain di port yang sama | Tutup proses lama. Frontend sengaja memakai `strictPort: true` supaya tidak pindah ke port lain yang tidak diizinkan CORS. Untuk backend, `php artisan serve --port=8001` bisa dipakai, asalkan `APP_URL` dan `VITE_API_BASE_URL` ikut diubah. |
| **Token kedaluwarsa**, tiba-tiba kembali ke login dengan pesan "Sesi Anda telah berakhir" | Token JWT berlaku `JWT_TTL` menit (default 60) | Login ulang. Ini perilaku normal: `apiFetch()` menghapus sesi lalu mengarahkan ke login setiap kali API membalas 401. |
| Login error 500 | `JWT_SECRET` kosong | Jalankan `php artisan jwt:secret --force`, lalu `php artisan config:clear`. |
