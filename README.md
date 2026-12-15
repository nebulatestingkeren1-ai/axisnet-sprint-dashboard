# AXISNET Sprint Backlog Dashboard

Dashboard manajemen **Sprint Backlog**, **Deploy & Release Tracker**, dan **Delivery Analytics** berbasis static web app (`public/`) dengan backend **Firebase Authentication** dan **Cloud Firestore** (project `axisnet-sprint-dashboard`).

## Struktur Project

- `public/index.html`, `public/styles.css`, `public/app.js` — Aplikasi statis zero-build dengan path aset relatif (`./styles.css`, `./app.js`), kompatibel di subpath GitHub Pages maupun root Firebase Hosting.
- `firestore.rules` — Production Cloud Firestore Security Rules dengan RBAC berbasis peran (`admin`, `ao`, `developer`) dan validasi skema ketat.
- `firebase.json` & `.firebaserc` — Konfigurasi Firebase Hosting (`public/`) dan Firestore Rules.
- `.github/workflows/deploy-pages.yml` — Auto-deploy ke GitHub Pages setiap push ke branch `main`.
- `.github/workflows/deploy-firebase.yml` — Auto-deploy ke Firebase Hosting jika GitHub Secret `FIREBASE_SERVICE_ACCOUNT_AXISNET_SPRINT_DASHBOARD` sudah terpasang (akan skip secara aman tanpa error jika secret belum diisi).

---

## 1. Deploy Otomatis via GitHub Pages (Langsung Aktif)

Setiap commit yang di-push ke branch `main` otomatis membangun dan men-deploy folder `public/` ke GitHub Pages:

- **URL Live:** `https://nebulatestingkeren1-ai.github.io/axisnet-sprint-dashboard/`

### Setup 1 Kali untuk Login Google di GitHub Pages

Agar tombol **Continue with Google (Gmail)** berjalan di domain GitHub Pages:

1. Buka [Firebase Console](https://console.firebase.google.com/) → pilih project **`axisnet-sprint-dashboard`**.
2. Masuk ke **Authentication → Settings → Authorized domains**.
3. Klik **Add domain**, lalu tambahkan:
   ```text
   nebulatestingkeren1-ai.github.io
   ```

---

## 2. Deploy ke Firebase Hosting (`axisnet-sprint-dashboard.web.app`)

Domain `axisnet-sprint-dashboard.web.app` sudah otomatis terdaftar di Firebase Authentication. Ada 2 cara deploy:

### Opsi A — Auto-Deploy via GitHub Actions (Tanpa Repot)

1. Generate Service Account JSON di **Firebase Console → Project Settings → Service Accounts → Generate new private key** (atau via `firebase init hosting:github`).
2. Di repo GitHub ini, buka **Settings → Secrets and variables → Actions → New repository secret**.
3. Buat secret bernama:
   ```text
   FIREBASE_SERVICE_ACCOUNT_AXISNET_SPRINT_DASHBOARD
   ```
   lalu paste seluruh isi file JSON service account ke value-nya.
4. Push ke `main` (atau jalankan workflow **Deploy to Firebase Hosting** secara manual dari tab **Actions**).

### Opsi B — Deploy Manual dari Terminal Lokal

Pastikan sudah login Firebase CLI (`firebase login`), lalu jalankan:

```bash
npm run deploy:firebase
```

---

## 3. Deploy Firestore Security Rules & Bootstrap Admin Pertama

### Deploy Rules ke Firebase

Jalankan dari root repo (butuh akses CLI `firebase login` atau `FIREBASE_TOKEN` / `GOOGLE_APPLICATION_CREDENTIALS`):

```bash
npm run deploy:rules
```

### Bootstrap Dokumen Admin Pertama (1 Kali)

`firestore.rules` menerapkan prinsip *least-privilege*: daftar user tidak bisa dibaca publik dan user baru yang mendaftar lewat Google otomatis berstatus `pending`. Untuk menunjuk Admin pertama:

1. Buka **Firebase Console → Firestore Database → Data**.
2. Buat dokumen pada path berikut (gunakan huruf kecil semua untuk email):
   ```text
   artifacts/axisnet-dashboard/public/data/users/<email-admin-lowercase>
   ```
   Contoh ID dokumen: `nama.admin@gmail.com`
3. Isi field minimal berikut:
   ```json
   {
     "email": "nama.admin@gmail.com",
     "role": "admin",
     "status": "approved"
   }
   ```
4. Setelah login dengan akun Google tersebut, Admin dapat menyetujui user baru, menetapkan role (`admin`, `ao`, `developer`), atau melakukan *pre-approve* email langsung dari menu **Admin** di dashboard.

---

## 4. Pengembangan Lokal

```bash
# Jalankan static server lokal di http://localhost:4173
npm run dev

# Cek sintaks JavaScript (public/app.js)
npm run check
```
