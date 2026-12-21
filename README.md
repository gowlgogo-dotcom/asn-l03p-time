# ASN L03P TIME V1.0

Latihan SKD berbahasa Indonesia. Direktori public berisi antarmuka dan sembilan soal contoh orisinal. Jalankan dengan `python3 -m http.server 3000 --directory public`. Latihan gratis berjalan di browser, memakai waktu perangkat, dan menyimpan 30 hasil terakhir per nama pengguna di perangkat itu. Hindari komputer bersama. Nilai latihan ini tidak cocok untuk sertifikasi.

## Firebase Hosting gratis (Spark)

Dengan Node.js 22 atau 24 dan akun Firebase yang memiliki izin Hosting, jalankan `node scripts/hosting.mjs` dari akar repositori. Skrip menggunakan Firebase CLI yang terpasang atau menjalankan CLI resmi melalui npx. Gunakan sesi Google Cloud Shell terotorisasi atau jalankan `firebase login` terlebih dahulu.

Skrip mencari tepat satu proyek bernama **ASN L03P TIME**, memeriksa situs default, dan menghentikan proses jika ada rilis lain. Publikasi hanya mencakup latihan gratis, riwayat lokal, pembahasan, dan bantuan. Login, layanan berlangganan dan pembayaran tidak aktif. Skrip tidak mengubah paket tagihan, aturan Firestore, maupun Functions. URL ditampilkan setelah keempat berkas publik sesuai dengan hasil build.

Untuk menguji tanpa memublikasikan, jalankan `node --test scripts/hosting.test.mjs`. Untuk menjalankan emulator dengan Firebase CLI yang sudah terpasang, gunakan

```sh
cd "$(node scripts/hosting.mjs --build)" && firebase emulators:start --only hosting --project demo-asn
```

## Firebase khusus ASN dengan backend

1. Gunakan proyek baru khusus ASN dengan penagihan untuk Functions, Firestore Native dan Hosting. Periksa ID dan situs default sebelum deploy. Aturan Firestore menolak seluruh akses klien langsung. Cloud Functions memeriksa sesi untuk setiap operasi privat.
2. Aktifkan Firebase Authentication Email/Password dan Email Link. Buat akun administrator secara privat dengan alias internal `admin@participants.invalid` dan sandi acak yang kuat. Username pada situs adalah `admin`. Catat UID. Daftarkan domain Hosting sebagai authorized domain dan arahkan tautan masuk email ke halaman utama yang menangani mode signIn dan oobCode.
3. Masukkan konfigurasi ke functions/.env lokal yang diabaikan Git. WEB_KEY adalah API key Firebase Web untuk Identity Toolkit. ADMIN_UID adalah UID admin tadi. RECOVERY_EMAIL hanya untuk tautan pemulihan dan RECOVERY_URL adalah URL HTTPS situs ASN dengan garis miring akhir. Jangan pakai email pemulihan sebagai akun administrator. Login baru menggantikan sesi lama, sesi berlaku 24 jam.
4. Isi PRICE dalam rupiah bulat, DAYS dalam hari dan QRIS_URL dengan URL HTTPS gambar QRIS merchant terverifikasi. Tanpa ketiganya pembayaran tertutup. Admin wajib mencocokkan bukti dengan mutasi merchant sebelum menyetujui. Kode hanya berlaku untuk pemilik transaksi dan dapat digunakan sekali. Laporan menghitung penerimaan bruto yang disetujui termasuk kode yang belum digunakan.
5. Gunakan GEMINI_KEY di lingkungan privat untuk generator dan MODEL bila perlu. Jangan simpan nilai konfigurasi di Git. Aktifkan API Drive, Forms dan Sheets. Identitas Google Application Default Credentials perlu scope baca dan akses ke file yang dibagikan. Pastikan kredensial runtime mendukung scope Workspace. Gunakan PDF teks, DOCX, Google Docs melalui Drive, ID Form atau ID Sheets. Batas unggahan 4 MB, sumber dipotong pada 40.000 karakter, hingga 10 soal per draf. Admin dapat mengedit JSON dan menerbitkan hingga 110 soal per paket. Periksa izin materi dan isi sebelum mengirim ke Gemini.
6. Dengan Node 22, jalankan `npm ci --prefix functions`. Periksa `firebase projects:list` lalu gunakan `firebase deploy --project ID_PROYEK_ASN --only functions:api,firestore:rules,hosting` setelah mengganti ID. Jangan gunakan proyek GO JAPAN. Uji pemulihan email, layanan Google, QRIS dan otorisasi di staging sebelum menerima pengguna.

## Pengujian

Dengan Firebase CLI dan Java yang sesuai, jalankan dari akar repo

```sh
firebase emulators:exec --project demo-asn --only auth,firestore "npm test --prefix functions"
```

Tes menggunakan emulator kosong pada localhost. Tanpa emulator tes integrasi dilewati. Periksa juga di browser dengan mengisi simulasi, memuat ulang di tengah ujian, mengumpulkan jawaban dan membuka riwayat.

## Batas operasional

Satu langganan membuka semua folder terbit. Timer paket satu menit per soal, dengan toleransi pengiriman lima detik. Pesan diperbarui setiap enam detik, bantuan cepat memakai pencocokan kata kunci. Belum ada OCR, rekonsiliasi bank otomatis, atau jaminan pengiriman jawaban saat offline. Sebelum peluncuran publik, tetapkan retensi bukti pembayaran dan pesan, batasi laju permintaan, pindahkan kunci Gemini ke Secret Manager dan uji beban serta biaya baca Firestore.
