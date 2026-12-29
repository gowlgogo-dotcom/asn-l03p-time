# ASN L03P TIME V1.0

Latihan mandiri SKD CPNS dalam bahasa Indonesia. Simulasi berisi 30 TWK, 35 TIU, dan 45 TKP dengan waktu 100 menit. Skor maksimum 550. Tersedia latihan cepat sembilan soal dan tiga soal per materi. Soal latihan ini dibuat untuk belajar mandiri dan tidak berasal dari BKN. Timer lokal terus berjalan saat tab ditutup. Riwayat gratis memuat 30 hasil terakhir per nama pengguna di browser ini.

## Rilis gratis di Firebase Hosting

Gunakan Google Cloud Shell dengan akun yang berwenang pada proyek `asn-l03p-time` atau komputer dengan Node.js 22 dan sesi Firebase CLI. Bila perlu, masuk dengan `npx -y firebase-tools@latest login`. Pada terminal jarak jauh, gunakan `npx -y firebase-tools@latest login --no-localhost` dan masukkan kode hanya di terminal pribadi yang menjalankan login.

Dari akar repositori, jalankan `node scripts/hosting.mjs --setup`. Skrip memeriksa ID proyek dan rilis lama, menerbitkan dua belas berkas latihan, termasuk lima paket gratis dan `hot.json` (75 contoh soal HOTS, lima dari setiap paket berbayar; soal berbayar lain tidak boleh masuk repositori), lalu membandingkan seluruh berkas dari domain Hosting dengan hasil build. Setelah verifikasi, opsi `--setup` mendaftarkan aplikasi web jika belum ada. Untuk menerbitkan latihan saja, jalankan tanpa opsi.

Rilis ini tidak menautkan tagihan, membuat database, atau menerbitkan Functions dan Storage. Situs latihan tidak meminta data akun, menerima pembayaran, atau memanggil API privat. Bila sudah ada rilis selain latihan ini pada situs, skrip berhenti sebelum menimpanya. Jangan mengarahkan rilis ke proyek GO JAPAN.

### Rilis otomatis

Pemilik menjalankan `node scripts/otomatis.mjs` sekali di Cloud Shell. Skrip membuat akun layanan dengan izin Hosting, menghubungkannya ke GitHub melalui Workload Identity Federation tanpa kunci tersimpan, lalu menerbitkan situs. Hanya `.github/workflows/rilis.yml` di cabang `main` yang dapat memakainya. Setelah pemicu `push` diaktifkan, setiap commit di `main` langsung tayang, jadi gabungkan hanya perubahan yang sudah disetujui. Jika versi berlangganan sedang tayang, rilis otomatis versi gratis dilewati.

## Pengujian lokal

Instal Node.js 22 dan Java 25. Dari akar repositori, gunakan emulator pada proyek sementara `demo-asn`. Data, email, dan transaksi tes bersifat sintetis.

```sh
npm ci --prefix functions
node --test scripts/*.test.mjs
WEB_KEY=demo-asn npx -y firebase-tools@latest emulators:exec --project demo-asn --only hosting,auth,firestore,functions,storage "npm test --prefix functions && node scripts/check-api.mjs"
```

Untuk mencoba latihan gratis di emulator Hosting, jalankan perintah berikut dan kunjungi http://127.0.0.1:5127 di perangkat yang menjalankan emulator.

```sh
cd "$(node scripts/hosting.mjs --build)" && npx -y firebase-tools@latest emulators:start --only hosting --project demo-asn
```

## Backend berlangganan

Cloud Functions dan penyediaan Cloud Storage memerlukan paket Blaze. Jangan mengubah paket tagihan tanpa persetujuan pemilik. Periksa biaya, kuota, retensi data dan izin layanan sebelum deployment. Konfigurasi repositori menggunakan Firebase Hosting dengan rewrite /api menuju Cloud Functions, login Google melalui Firebase Authentication, serta akses Firestore dan Storage melalui Firebase Admin SDK. Semua akses klien langsung ke dokumen dan berkas ditolak.

1. Pilih hanya proyek `asn-l03p-time`. Periksa database Firestore Native Standard default dan bucket default ASN. Pilih lokasi sumber daya bersama pemilik sebelum membuatnya jika belum ada. Periksa dampak aturan terhadap data yang sudah ada.
2. Aktifkan provider Google di Firebase Authentication dan nonaktifkan Email/Password. Ambil Web client ID dari pengaturan provider itu, lalu tambahkan URL HTTPS situs ke Authorized JavaScript origins pada OAuth client yang sama di Google Cloud Console. Peserta dan admin masuk dengan akun Google tanpa username atau sandi.
3. Simpan konfigurasi privat di luar Git. WEB_KEY berasal dari SDK config aplikasi web, GOOGLE_CLIENT_ID adalah Web client ID, dan ADMIN_EMAIL adalah satu alamat Google administrator. Mengganti ADMIN_EMAIL langsung mencabut akses admin lama setelah Functions diterbitkan ulang. Sesi aplikasi berlaku 24 jam dan login berikutnya menggantikan sesi lama. Jangan menyimpan kredensial, token, alamat administrator, atau kunci API di dalam public.
4. Untuk membuka pembayaran, isi PRICE dalam rupiah bulat, UNTIL sebagai tanggal akhir akses (contoh 2027-02-21, sampai pukul 23.59 WIB), serta QRIS_URL berupa URL HTTPS gambar merchant yang disetujui, yaitu https://asn-l03p-time.web.app/qris.jpg yang berasal dari `public/qris.jpg`. QRIS ini statis, jadi pembeli mengetik nominal sendiri. Bukti JPEG/PNG maksimal 600 KB diproses ulang di server sebelum disimpan di bucket privat. Admin harus membandingkan bukti dengan mutasi merchant. Foto yang lebih besar diperkecil di HP sebelum dikirim. Setiap peserta hanya dapat memiliki satu transaksi yang menunggu, dan gambar bukti yang sama ditolak kecuali transaksi sebelumnya ditolak admin. Persetujuan admin langsung membuka semua paket untuk akun Google yang mengirim transaksi, tanpa kode. Semua pembeli memakai tanggal akhir yang sama, dan mengubah UNTIL mengubahnya untuk semua pembeli. Pembelian baru terbuka setelah 15 paket berbayar diterbitkan. Laporan CSV menghitung penerimaan bruto terverifikasi.
5. Untuk generator, sediakan GEMINI_KEY melalui konfigurasi server privat, MODEL bila dibutuhkan, serta hak baca terbatas Drive, Google Forms dan Sheets untuk identitas Google server. Bagikan hanya file yang boleh diproses dan periksa scope Workspace. Gunakan PDF teks, DOCX, Google Docs di Drive, ID Form atau ID Sheets. Maksimal 4 MB per unggahan dan 40.000 karakter sumber untuk draf hingga 10 soal. Admin meninjau JSON dan menerbitkan hingga 110 soal per paket.
6. Cara termudah adalah menjalankan `node scripts/langganan.mjs` di Cloud Shell setelah paket Blaze dan login Google aktif. Skrip ini menyiapkan database, penyimpanan, konfigurasi privat dan rilis. Untuk mengubah tanggal akhir akses, jalankan `node scripts/langganan.mjs --sampai 2027-03-07`. Secara manual, jika proyek sudah memiliki fasilitas yang dibutuhkan dan pemilik menyetujui biaya, gunakan `npx -y firebase-tools@latest deploy --project asn-l03p-time --only firestore:rules,storage,functions:api,hosting`. Uji akses admin dan peserta, login Google, integrasi Google, QRIS, serta isolasi data di staging sebelum membuka transaksi.

## Batas layanan

Admin menandai paket sebagai gratis atau berbayar saat menerbitkan. Paket gratis terbuka bagi setiap peserta terdaftar. Paket berbayar hanya terbuka untuk akun Google dengan langganan aktif, dan satu langganan membuka semuanya. Paket 110 soal berdurasi 100 menit. Paket lain memberikan satu menit per soal. Jawaban paket tersimpan di server setiap kali dipilih. Setelah tenggat ditambah toleransi lima detik, server memakai jawaban terakhir yang berhasil disinkronkan. Pesan disegarkan setiap enam detik dan bantuan cepat mencocokkan kata kunci. Belum ada OCR atau rekonsiliasi bank otomatis. Sebelum rilis berbayar, tetapkan retensi bukti pembayaran dan pesan, pembatasan laju permintaan, pengelolaan kunci Gemini melalui Secret Manager dan pengujian beban serta biaya baca Firestore.
