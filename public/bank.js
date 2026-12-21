const bank = [
  [
    "TWK",
    "Lembaga yang berwenang mengubah dan menetapkan UUD 1945 adalah …",
    "DPR|MPR|MA|MK|DPD",
    1,
    "Pasal 3 ayat (1) UUD 1945 memberi kewenangan ini kepada MPR.",
  ],
  [
    "TWK",
    "Musyawarah untuk mencapai mufakat paling langsung mencerminkan sila ke …",
    "Satu|Dua|Tiga|Empat|Lima",
    3,
    "Sila keempat menekankan permusyawaratan dan perwakilan.",
  ],
  [
    "TWK",
    "Semboyan Bhinneka Tunggal Ika berasal dari karya …",
    "Sutasoma|Pararaton|Arjunawiwaha|Negarakertagama|Bharatayuddha",
    0,
    "Kakawin Sutasoma ditulis oleh Mpu Tantular.",
  ],
  [
    "TIU",
    "Tentukan suku berikutnya dari 3, 7, 15, 31, …",
    "45|47|61|62|63",
    4,
    "Kalikan dua lalu tambah satu. 31 × 2 + 1 = 63.",
  ],
  [
    "TIU",
    "Enam petugas menyelesaikan pekerjaan dalam 8 hari. Dengan produktivitas sama, berapa hari untuk 12 petugas?",
    "2|3|4|5|6",
    2,
    "Beban 48 orang-hari dibagi 12 orang menghasilkan 4 hari.",
  ],
  [
    "TIU",
    "Semua arsip digital dicadangkan. Sebagian laporan adalah arsip digital. Kesimpulan yang pasti benar adalah …",
    "Semua laporan dicadangkan|Sebagian laporan dicadangkan|Tidak ada laporan dicadangkan|Semua arsip adalah laporan|Semua cadangan adalah laporan",
    1,
    "Laporan yang merupakan arsip digital pasti dicadangkan.",
  ],
  [
    "TKP",
    "Pemohon lanjut usia kesulitan mengisi formulir daring. Apa tindakan Anda?",
    "Mengabaikan|Menyuruh kembali besok|Memberi brosur|Menunjukkan loket bantuan|Mendampingi sesuai prosedur sambil menjaga privasi",
    [1, 2, 3, 4, 5],
    "Pendampingan langsung dan perlindungan data mendukung pelayanan inklusif.",
  ],
  [
    "TKP",
    "Rekan mengirim data pribadi warga ke grup yang salah. Anda akan …",
    "Segera meminta penghapusan dan melapor sesuai prosedur|Meneruskan ke grup lain|Menunggu atasan|Mengingatkan lewat pesan pribadi|Meminta penghapusan saja",
    [5, 1, 2, 3, 4],
    "Batasi penyebaran segera dan ikuti prosedur insiden.",
  ],
  [
    "TKP",
    "Dua anggota tim berselisih menjelang tenggat. Apa langkah Anda?",
    "Memihak teman|Membiarkan|Memfasilitasi diskusi singkat dan menyepakati tugas|Meminta arahan ketua|Menyarankan keduanya tenang",
    [1, 2, 5, 4, 3],
    "Mediasi dengan pembagian kerja yang jelas menjaga kolaborasi dan tenggat.",
  ],
].map(([type, q, o, k, why]) => ({
  type,
  q,
  options: o.split("|"),
  points: Array.isArray(k) ? k : [0, 1, 2, 3, 4].map((i) => (i === k ? 5 : 0)),
  why,
}));
function score(items, answers) {
  return items.map((x, i) => ({
    ...x,
    answer: answers[i] ?? null,
    value: x.points[answers[i]] || 0,
  }));
}
