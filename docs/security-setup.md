# Security Setup Checklist (AXISNET Sprint Dashboard)

Upgrade keamanan yang berbasis kode sudah aktif otomatis di repository ini (`firestore.rules`, `firebase.json` CSP/HSTS, SRI CDN, Email Verification, Password Policy 10+ karakter, CSV Formula Guard, Admin self-lockout guard, 14-day session enforcement, dan CI emulator tests).

Tersisa **2 konfigurasi manual di Console** dan **1 opsi lanjutan (Blaze Plan)**:

## 1. Aktifkan Firebase App Check (reCAPTCHA v3)
1. Buka **Firebase Console** -> proyek `axisnet-sprint-dashboard` -> **Build > App Check**.
2. Klik **Apps** -> pilih web app dashboard -> pilih **reCAPTCHA v3**.
3. Daftarkan site key dari Google reCAPTCHA Admin untuk domain:
   - `axisnet-sprint-dashboard.web.app`
   - `axisnet-sprint-dashboard.firebaseapp.com`
   - `nebulatestingkeren1-ai.github.io`
4. Tempel **Site Key** ke konstanta `APP_CHECK_RECAPTCHA_SITE_KEY` di `public/js/firebase.js`, lalu commit & push.
5. Setelah trafik berjalan normal di menu Metrics, aktifkan **Enforce** untuk Cloud Firestore & Firebase Auth.

## 2. Kunci HTTP Referrer Web API Key (Google Cloud Console)
1. Buka **Google Cloud Console** -> **APIs & Services > Credentials**.
2. Pilih **Browser key (auto created by Firebase)**.
3. Di bagian **Application restrictions**, pilih **Websites (HTTP referrers)** dan tambahkan:
   - `https://axisnet-sprint-dashboard.web.app/*`
   - `https://axisnet-sprint-dashboard.firebaseapp.com/*`
   - `https://nebulatestingkeren1-ai.github.io/*`
4. Simpan perubahan.

## 3. Opsional — Password Policy di Firebase Auth Console
1. Buka **Firebase Console** -> **Authentication > Settings > Password policy**.
2. Aktifkan minimal 10 karakter, huruf besar, huruf kecil, dan angka agar sinkron dengan validasi di UI.

## 4. Opsional — Pindahkan Webhook Secret ke Cloud Functions (Butuh Blaze Plan)
Folder `functions-optional/` berisi template Cloud Functions v2 (`notifyUserApproved`) yang menggunakan **Secret Manager** sehingga `webhookSecret` tidak pernah dikirim ke browser Admin.
1. Upgrade proyek ke **Blaze Plan**.
2. Salin `functions-optional/` menjadi `functions/`, jalankan `npm install` di dalamnya, lalu tambahkan `"functions": { "source": "functions" }` ke `firebase.json`.
3. Simpan secret:
   ```bash
   firebase functions:secrets:set APPROVAL_WEBHOOK_URL
   firebase functions:secrets:set APPROVAL_WEBHOOK_SECRET
   ```
4. Deploy:
   ```bash
   firebase deploy --only functions
   ```
5. Matikan pengiriman webhook dari browser di tab Admin -> Notifikasi Email agar tidak terjadi pengiriman ganda.
