# TRACKIFY — starter project

Starter website untuk berbagi lokasi dua arah dengan persetujuan kedua akun. Ini adalah fondasi web/PWA, belum merupakan APK produksi dengan pelacakan background Android.

## 1. Yang sudah ada
- Login Google melalui Firebase Authentication.
- Membuat link sesi dan bergabung dengan link.
- Maksimal dua anggota per sesi (aturan database membatasi anggota).
- Kedua anggota dapat mengaktifkan/menjeda lokasi secara sadar.
- Peta OpenStreetMap dan posisi anggota.
- Riwayat lokasi pribadi (interval minimal 60 detik) dengan filter tanggal.
- Cache dasar untuk shell aplikasi.

## 2. Siapkan Firebase
1. Buat project di Firebase Console.
2. Tambahkan aplikasi Web, salin konfigurasi ke `src/app.js`.
3. Authentication → Sign-in method → aktifkan Google.
4. Realtime Database → buat database di region yang tersedia.
5. Import `database.rules.json` ke tab Rules.
6. Pada Authentication → Settings → Authorized domains, tambahkan domain GitHub Pages kamu.

Penting: jangan pernah memakai rules terbuka seperti `.read: true` atau `.write: true`. Rules di starter ini membatasi akses berdasarkan anggota sesi. Uji rules dengan akun kedua sebelum dipakai sungguhan.

## 3. Jalankan di komputer
Butuh Node.js LTS.
```bash
npm install
npm run dev
```
Untuk build:
```bash
npm run build
```
Hasil website ada di folder `dist`.

## 4. Hosting GitHub Pages
Untuk deploy Vite ke GitHub Pages, atur `base` pada `vite.config.js` sesuai nama repository (contoh `/trackify/`), lalu build dan deploy folder `dist` memakai GitHub Actions. Firebase Authorized Domains harus memuat `username.github.io`.

Catatan: jika memakai URL project pages `/trackify/`, ubah path aset dan konfigurasi Vite agar memakai base path tersebut. Untuk domain sendiri lebih mudah.

## 5. Membuat proyek Android dengan Capacitor
```bash
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
Android Studio diperlukan untuk build APK/AAB standar. Capacitor menghasilkan wadah Android; pelacakan ketika layar terkunci perlu implementasi native Android Foreground Service + notifikasi permanen + izin lokasi background yang sesuai kebijakan Android. Jangan mengandalkan `watchPosition()` browser untuk background tracking.

## 6. Batasan offline
Shell dan sebagian aset dapat dibuka offline setelah pernah dimuat. Login, peta online, sinkronisasi lokasi, dan berbagi lokasi real-time tetap membutuhkan internet. Tile peta tidak dijamin tersimpan offline.

## 7. Privasi
- Kedua pengguna harus login dan bergabung melalui link.
- Masing-masing harus menekan “Aktifkan lokasi saya”.
- Ada tombol jeda dan pemilik sesi dapat mengakhiri sesi.
- Riwayat disimpan terpisah dan hanya dapat dibaca oleh akun pemilik riwayat.
- Buat kebijakan retensi/penghapusan data sebelum rilis publik.
- Jangan gunakan untuk melacak seseorang tanpa sepengetahuan dan persetujuannya.

## 8. Logo
Ganti file `public/assets/logo.png` dengan logo buatanmu. Gunakan PNG persegi transparan, idealnya 512×512 px. Siapkan ikon 192×192 untuk PWA juga.
