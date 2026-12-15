# AXISNET Sprint Backlog Dashboard

Dashboard manajemen **Sprint Backlog**, **Deploy & Release Tracker**, dan **Delivery Analytics** berbasis static web app (`public/`) dengan backend **Firebase Authentication** dan **Cloud Firestore** (project `axisnet-sprint-dashboard`).

## Struktur Project

- `public/index.html`, `public/styles.css`, `public/app.js` — Aplikasi statis zero-build dengan path aset relatif (`./styles.css`, `./app.js`), kompatibel di subpath GitHub Pages maupun root Firebase Hosting.
- `firestore.rules` — Production Cloud Firestore Security Rules dengan RBAC berbasis peran (`admin`, `ao`, `dev`) dan validasi skema ketat.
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

## 3. Setup Login Microsoft / Outlook / Office 365 SSO (1 Kali)

Dashboard mendukung login menggunakan **Google (Gmail)** maupun **Microsoft / Outlook / Office 365 SSO**. Agar tombol **Continue with Microsoft / Outlook SSO** aktif:

1. Buka [Azure Portal → Microsoft Entra ID → App registrations → New registration](https://portal.azure.com/#view/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/RegisteredApps).
2. Isi nama aplikasi (mis. `AXISNET Sprint Dashboard`), lalu pilih **Supported account types**:
   - **Accounts in any organizational directory (Any Microsoft Entra ID tenant - Multitenant) and personal Microsoft accounts (e.g. Skype, Xbox)** (agar mendukung akun Outlook personal maupun email kantor Microsoft 365).
3. Pada **Redirect URI**, pilih platform **Web**, lalu masukkan URL handler Firebase Auth:
   ```text
   https://axisnet-sprint-dashboard.firebaseapp.com/__/auth/handler
   ```
4. Setelah dibuat, catat **Application (client) ID**, lalu buka **Certificates & secrets → New client secret** dan salin **Value** secret-nya.
5. Buka **Firebase Console → project `axisnet-sprint-dashboard` → Authentication → Sign-in method → Add new provider → Microsoft**:
   - Aktifkan toggle **Enable**.
   - Masukkan **Application ID** dan **Application secret** dari Azure Portal, lalu klik **Save**.
6. *(Opsional)* Jika ingin membatasi login hanya untuk 1 tenant Azure AD perusahaan, isi `MANUAL_SSO_CONFIG.microsoftTenant` di `public/app.js` dengan **Directory (tenant) ID** perusahaan.

---

## 4. Alur Waiting Approval & Notifikasi Email (Gratis / Firebase Spark Plan)

1. Setiap user baru yang login via **Google** atau **Microsoft / Outlook SSO** (selama belum di-approve atau di-pre-approve) otomatis masuk ke halaman **Waiting Approval (`Menunggu Approval PM`)** dengan status `pending` dan role default `dev`.
2. User dapat memantau status secara real-time atau menekan tombol **Cek Status Sekarang**, sedangkan Admin menerima notifikasi antrean di **Account Mgmt**.
3. Untuk mengirim **email notifikasi otomatis** saat user disetujui tanpa perlu upgrade ke Firebase Blaze Plan:
   - Buka menu **Account Mgmt → Notifikasi Email** (khusus Admin).
   - Pilih salah satu metode gratis berikut lalu simpan:
     - **EmailJS** *(gratis 200 email/bulan, cocok untuk Outlook & Gmail)*: isi `Service ID`, `Template ID`, dan `Public Key` dengan variabel `{{to_email}}`, `{{to_name}}`, `{{role}}`, `{{approved_by}}`, `{{dashboard_url}}`, `{{subject}}`, `{{message}}`.
     - **HTTPS Webhook** *(Microsoft Power Automate Outlook / Google Apps Script)*: tempel URL `https://...` webhook (di panel **Notifikasi Email** juga tersedia snippet Google Apps Script yang tinggal copy-paste & deploy sebagai Web App).
   - Klik **Kirim Test Email ke Email Saya** untuk verifikasi, lalu aktifkan checkbox pengiriman otomatis dan simpan.

---

## 5. Deploy Firestore Security Rules & Bootstrap Admin Pertama

### Deploy Rules ke Firebase

Setiap ada pembaruan di `firestore.rules` (termasuk dukungan Microsoft SSO, field tracking email approval, dan koleksi `admin_settings`), jalankan dari root repo:

```bash
npm run deploy:rules
```

### Bootstrap Dokumen Admin Pertama (1 Kali)

`firestore.rules` menerapkan prinsip *least-privilege*: daftar user tidak bisa dibaca publik dan user baru yang mendaftar lewat Google maupun Microsoft / Outlook otomatis berstatus `pending`. Untuk menunjuk Admin pertama:

1. Buka **Firebase Console → Firestore Database → Data**.
2. Buat dokumen pada path berikut (gunakan huruf kecil semua untuk email):
   ```text
   artifacts/axisnet-dashboard/public/data/users/<email-admin-lowercase>
   ```
   Contoh ID dokumen: `nama.admin@gmail.com` atau `nama.admin@outlook.com`
3. Isi field minimal berikut:
   ```json
   {
     "email": "nama.admin@gmail.com",
     "role": "admin",
     "status": "approved"
   }
   ```
4. Setelah login dengan akun tersebut, Admin dapat menyetujui user baru, menetapkan role (`admin`, `ao`, `dev`), mengatur notifikasi email otomatis, atau melakukan *pre-approve* email langsung dari menu **Account Mgmt** di dashboard.

---

## 6. Pengembangan Lokal

```bash
# Jalankan static server lokal di http://localhost:4173
npm run dev

# Cek sintaks JavaScript (public/app.js)
npm run check
```
