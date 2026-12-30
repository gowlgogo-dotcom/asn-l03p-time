// Writes the guide pages, sitemap and robots.txt for search engines.
// Run `node scripts/halaman.mjs` after changing the text or the free packs.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const folder = new URL("../public/", import.meta.url);
export const origin = "https://asnlo3p.my.id/";
export const channel = "https://whatsapp.com/channel/0029VbA2GytDJ6H588JydS1s";
const read = (name) => readFileSync(new URL(name, folder), "utf8");
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`);
const rule = "Keputusan Menteri PANRB Nomor 674 Tahun 2026";
const scheduleUrl =
  "https://www.setneg.go.id/baca/index/pemerintah_perpanjang_pendaftaran_cpns_2026_hingga_27_desember_simak_lini_masanya";

const list = (rows) =>
  `<dl class="facts">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
const table = (head, rows) =>
  `<div class="table"><table><thead><tr>${head.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
// Only free packs are used here. Paid questions never enter these pages.
function samples(refs) {
  return refs
    .map(([pack, i], n) => {
      const x = JSON.parse(read(`paket-${pack}.json`)).items[i];
      return `<article><h3>${n + 1}. ${esc(x.q)}</h3><ol type="A">${x.options.map((o) => `<li>${esc(o)}</li>`).join("")}</ol><details><summary>Lihat jawaban dan pembahasan</summary><p class="best">Jawaban terbaik: ${"ABCDE"[x.points.indexOf(5)]}. ${esc(x.options[x.points.indexOf(5)])}</p><p>${esc(x.why)}</p></details></article>`;
    })
    .join("");
}
const subject = (type, name, count, minimum, intro, topics, refs, tips) => ({
  file: `latihan-${type.toLowerCase()}.html`,
  link: `Contoh soal ${type}`,
  title: `Contoh Soal ${type} CPNS 2026 dan Pembahasan`,
  description: `Contoh soal ${type} (${name}) untuk latihan SKD CPNS 2026, lengkap dengan kunci, pembahasan, dan kisi-kisi. Latihan mandiri gratis.`,
  body: `<p>${intro}</p>
${list([
  ["Jumlah soal", count],
  ["Nilai maksimal", count * 5],
  ["Ambang batas umum", minimum],
])}
<h2>Kisi-kisi ${type} CPNS 2026</h2><p>Materi berikut mengikuti ${rule}.</p>
<ul>${topics.map((x) => `<li>${x}</li>`).join("")}</ul>
<h2>Contoh soal ${type} dan pembahasan</h2>${samples(refs)}
<h2>Cara berlatih</h2><p>${tips}</p>${
    type === "TKP"
      ? ""
      : `
<h2>Contoh soal HOTS</h2><p>HOTS (Higher Order Thinking Skills) adalah soal yang menuntut analisis dan penalaran, bukan hafalan. Tersedia 75 contoh soal HOTS gratis dengan pembahasan, sebagian besar TIU dan selebihnya TWK.</p><p><a href="./#langganan">Coba Soal HOTS</a></p>`
  }`,
});
// WhatsApp groups run by the owner. Paste an invite link in scripts/grup.json to open a group.
// No official emblems: these groups do not belong to the ministries.
const groups = JSON.parse(
  readFileSync(new URL("grup.json", import.meta.url), "utf8"),
);
const arrow = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Until an agency has a group of its own, its button opens the general group and says so.
const general = groups.nasional[0].tautan;
const shared = [...groups.kementerian, ...groups.lembaga].some(
  (x) => !x.tautan,
);
const groupRow = (name, note, link, mark, label = "Gabung", common = false) => {
  if (
    link &&
    !/^https:\/\/(chat\.whatsapp\.com|whatsapp\.com)\/[\w/?=-]+$/.test(link)
  )
    throw Error("Tautan grup salah: " + name);
  return `<li><span class="mark" aria-hidden="true">${mark}</span><div><b>${esc(name)}</b><small>${esc(note)}</small>${common ? "<em>Grup umum</em>" : ""}</div>${
    link
      ? `<a class="join" href="${link}" target="_blank" rel="noopener" aria-label="${label} ${esc(name)}">${label}${arrow}</a>`
      : `<span class="soon">Segera</span>`
  }</li>`;
};
const groupList = (title, id, rows) =>
  `<h2 id="${id}">${title}</h2><ul class="groups">${rows.map((x) => groupRow("CPNS " + x.singkat + " 2026", x.nama, x.tautan || general, x.ikon, "Gabung", !x.tautan)).join("")}</ul>`;
const groupPage = {
  file: "grup-cpns-2026.html",
  link: "Grup WhatsApp CPNS",
  title: "Grup WhatsApp CPNS 2026 Semua Instansi",
  description:
    "Grup WhatsApp CPNS 2026 gratis untuk pelamar 24 instansi: Kemenkeu, Kemenkes, Kemenag, Kemenkum, Kejaksaan, Mahkamah Agung, BPS, dan lainnya.",
  channelShown: true,
  body: `<p>Bertukar kabar jadwal, berkas, dan latihan SKD dengan sesama pelamar CPNS 2026. Gratis untuk pelamar semua instansi.</p>
<p class="notice">Grup ini dikelola ASN L03P TIME, bukan grup resmi instansi.${shared ? " Tombol bertanda <b>Grup umum</b> membuka satu grup yang sama untuk semua instansi." : ""}</p>
<h2 id="nasional">Saluran dan grup nasional</h2><ul class="groups">${groupRow("SKD ASN LOOP TIME", "Saluran WhatsApp, kabar dan latihan", channel, "📣", "Ikuti")}${groups.nasional.map((x) => groupRow(x.singkat, x.nama, x.tautan, x.ikon)).join("")}</ul>
<label class="find" for="cari">Cari instansi<input id="cari" type="search" placeholder="Contoh: Kemenkes" autocomplete="off"></label>
<p id="kosong" role="status" hidden>Instansi tidak ditemukan. Coba nama lengkapnya.</p>
${groupList("Kementerian", "kementerian", groups.kementerian)}
${groupList("Lembaga", "lembaga", groups.lembaga)}
<p>Daftar ini memuat <b>24 instansi pusat</b> yang membuka CPNS 2026. Pemerintah daerah tidak membuka formasi pada seleksi ini.</p>
<h2>Aman di dalam grup</h2><ul><li>Jangan pernah membagikan kode OTP, kata sandi SSCASN, atau foto KTP.</li><li>Tidak ada pihak yang bisa menjamin kelulusan. Laporkan ke admin jika ada yang menawarkannya.</li><li>Anggota lain di grup dapat melihat nomor WhatsApp Anda.</li><li>Pastikan setiap kabar di <a href="https://sscasn.bkn.go.id/">SSCASN BKN</a> dan situs resmi instansi.</li></ul>
<script>
{
  const input = document.getElementById("cari"), none = document.getElementById("kosong");
  const lists = ["kementerian", "lembaga"].map((id) => document.getElementById(id));
  const filter = () => {
    const words = input.value.toLowerCase().split(/\\s+/).filter(Boolean);
    let found = 0;
    for (const title of lists) {
      let shown = 0;
      for (const row of title.nextElementSibling.children) {
        const text = row.querySelector("div").textContent.toLowerCase();
        row.hidden = !words.every((w) => text.includes(w));
        shown += !row.hidden;
      }
      title.hidden = !shown;
      found += shown;
    }
    none.hidden = found > 0;
  };
  input.addEventListener("input", filter);
}
</script>`,
};
const freePage = {
  file: "soal-skd-gratis.html",
  link: "Soal SKD gratis",
  title: "Soal SKD Gratis CPNS 2026: 550 Soal dan Pembahasan",
  description:
    "Kerjakan 550 soal SKD gratis untuk CPNS 2026: 5 paket TWK, TIU, dan TKP dengan waktu 100 menit, nilai otomatis, dan pembahasan. Tanpa daftar.",
  body: `<p>Tersedia <b>5 paket soal SKD gratis</b> dengan susunan seperti tes sebenarnya: 110 soal dalam 100 menit. Nilai TWK, TIU, dan TKP langsung keluar setelah selesai, lengkap dengan pembahasan setiap soal.</p>
<p><a class="button" href="./#gratis">Kerjakan soal SKD gratis</a></p>
${table(
  ["Materi", "Soal per paket", "Total 5 paket", "Contoh soal"],
  [
    ["TWK", 30, 150, '<a href="latihan-twk.html">Lihat TWK</a>'],
    ["TIU", 35, 175, '<a href="latihan-tiu.html">Lihat TIU</a>'],
    ["TKP", 45, 225, '<a href="latihan-tkp.html">Lihat TKP</a>'],
    ["Jumlah", 110, 550, ""],
  ],
)}
<h2>Cara mengerjakan</h2><ol><li>Buka <a href="./#gratis">halaman latihan gratis</a> dari HP atau komputer.</li><li>Pilih salah satu dari lima paket. Anda tidak perlu mendaftar.</li><li>Kerjakan dalam 100 menit, lalu lihat nilai dan pembahasannya.</li><li>Bandingkan nilai Anda dengan <a href="ambang-batas-skd-2027.html">ambang batas SKD</a>.</li></ol>
<h2>Contoh soal SKD dan pembahasan</h2>${samples([
    [4, 6],
    [4, 18],
    [5, 12],
    [4, 33],
    [4, 45],
    [5, 36],
    [5, 51],
    [4, 69],
    [5, 93],
    [4, 90],
  ])}
<p><a href="./#gratis">Kerjakan paket lengkapnya</a></p>
<h2>Pertanyaan yang sering diajukan</h2>
<h3>Apakah benar-benar gratis?</h3><p>Ya. Lima paket ini bisa dikerjakan tanpa pembayaran dan tanpa akun. Ada 15 paket tambahan berbayar bagi yang ingin berlatih lebih banyak, tetapi tidak wajib.</p>
<h3>Apakah soalnya sama dengan soal SKD asli?</h3><p>Tidak. Ini soal latihan buatan sendiri yang mengikuti kisi-kisi dalam ${rule}. Tidak ada yang bisa menjamin soal yang sama akan keluar.</p>
<h3>Kapan SKD CPNS 2026 berlangsung?</h3><p>SKD berlangsung 2 sampai 21 Februari 2027. Lihat <a href="jadwal-skd-2027.html">jadwal lengkapnya</a>.</p>`,
};
export const pages = [
  freePage,
  subject(
    "TWK",
    "Tes Wawasan Kebangsaan",
    30,
    65,
    "Tes Wawasan Kebangsaan (TWK) mengukur pengetahuan dan kemampuan menerapkan nilai kebangsaan. Setiap jawaban benar bernilai 5, sedangkan jawaban salah atau kosong bernilai 0.",
    [
      "<b>Nasionalisme:</b> cinta tanah air, persatuan, dan penghargaan terhadap keberagaman",
      "<b>Integritas:</b> kejujuran, tanggung jawab, dan konsistensi",
      "<b>Bela negara:</b> peran warga dalam menjaga kedaulatan dan keutuhan wilayah",
      "<b>Pilar negara:</b> Pancasila, UUD 1945, NKRI, dan Bhinneka Tunggal Ika",
      "<b>Bahasa Indonesia:</b> memahami dan menilai informasi dalam bahasa yang baik dan benar",
    ],
    [
      [2, 11],
      [2, 18],
      [2, 26],
      [3, 1],
      [3, 25],
    ],
    "Dahulukan pasal UUD 1945 yang mengatur lembaga negara dan hak warga, lalu latih soal kasus. Pada soal kasus, tentukan nilai yang paling langsung terlihat dari tindakan tokohnya.",
  ),
  subject(
    "TIU",
    "Tes Intelegensia Umum",
    35,
    80,
    "Tes Intelegensia Umum (TIU) mengukur kemampuan verbal, numerik, dan figural. Setiap jawaban benar bernilai 5, sedangkan jawaban salah atau kosong bernilai 0.",
    [
      "<b>Verbal:</b> silogisme, penalaran induktif, dan analitis",
      "<b>Numerik:</b> berhitung, deret angka, perbandingan kuantitatif, dan soal cerita",
      "<b>Figural:</b> serial, analogi, dan penalaran matriks",
    ],
    [
      [2, 34],
      [2, 43],
      [2, 47],
      [2, 49],
      [2, 51],
    ],
    "Rata-rata waktu SKD kurang dari satu menit per soal. Kerjakan soal yang polanya langsung terlihat, tandai soal yang panjang, lalu kembali setelah semua soal terbaca.",
  ),
  subject(
    "TKP",
    "Tes Karakteristik Pribadi",
    45,
    166,
    "Tes Karakteristik Pribadi (TKP) menilai sikap dan perilaku kerja. Setiap pilihan bernilai 1 sampai 5, jadi tidak ada pilihan yang bernilai 0 kecuali soal dikosongkan.",
    [
      "<b>Pelayanan publik:</b> melayani dengan ramah, sigap, dan tanpa pamrih",
      "<b>Jejaring kerja:</b> membangun kerja sama di dalam dan di luar organisasi",
      "<b>Sosial budaya:</b> menghargai perbedaan latar belakang",
      "<b>Teknologi informasi dan komunikasi:</b> memakai teknologi secara bijak dan etis",
      "<b>Profesionalisme:</b> bekerja dengan keahlian, akuntabilitas, dan komitmen",
      "<b>Anti radikalisme:</b> menolak kekerasan dan pemaksaan keyakinan",
    ],
    [
      [2, 65],
      [2, 72],
      [2, 76],
      [2, 90],
      [2, 97],
    ],
    "Pilih tindakan yang menyelesaikan masalah, sesuai aturan, dan tetap menghargai orang lain. Jawab semua soal, karena jawaban yang kurang tepat masih mendapat nilai.",
  ),
  {
    file: "ambang-batas-skd-2027.html",
    link: "Ambang batas SKD",
    title: "Passing Grade SKD CPNS 2026: Ambang Batas TWK, TIU, TKP",
    description:
      "Nilai ambang batas (passing grade) SKD CPNS 2026 menurut KepmenPANRB 674/2026: TWK 65, TIU 80, TKP 166. Lengkap dengan jumlah soal dan nilai maksimal.",
    body: `<p>Pelamar kebutuhan umum harus mencapai tiga ambang batas sekaligus: <b>TWK 65, TIU 80, dan TKP 166</b>. Nilai ini ditetapkan dalam ${rule}.</p>
${table(
  ["Materi", "Jumlah soal", "Nilai maksimal", "Ambang batas"],
  [
    ["TWK", 30, 150, 65],
    ["TIU", 35, 175, 80],
    ["TKP", 45, 225, 166],
    ["Jumlah", 110, 550, "Ketiganya terpenuhi"],
  ],
)}
<h2>Mengapa nilai total saja tidak cukup</h2><p>Nilai 400 tetap tidak memenuhi syarat jika salah satu materi berada di bawah ambang batasnya. Contohnya, TWK 60, TIU 140, dan TKP 200 berjumlah 400, tetapi TWK masih kurang 5 poin.</p>
<h2>Berapa jawaban benar yang diperlukan</h2><ul><li><b>TWK 65</b> berarti sedikitnya 13 dari 30 soal benar.</li><li><b>TIU 80</b> berarti sedikitnya 16 dari 35 soal benar.</li><li><b>TKP 166</b> berarti rata-rata sekitar 3,7 poin untuk setiap soal.</li></ul>
<h2>Kebutuhan khusus</h2><p>Lulusan cum laude, diaspora, penyandang disabilitas, dan putra-putri Papua memiliki ketentuan yang berbeda. Periksa pengumuman instansi yang Anda lamar.</p>`,
  },
  {
    file: "jadwal-skd-2027.html",
    link: "Jadwal SKD 2027",
    title: "Jadwal SKD CPNS 2026: Tanggal Tes dan Pengumuman",
    description:
      "Jadwal SKD CPNS 2026 berlangsung 2 sampai 21 Februari 2027. Lihat tanggal pengumuman administrasi, jadwal SKD, hasil SKD, dan SKB beserta sumber resminya.",
    body: `<p>SKD CPNS 2026 berlangsung <b>2 sampai 21 Februari 2027</b>. Jadwal ini mengikuti surat BKN tertanggal 21 Desember 2026 yang memperpanjang masa pendaftaran.</p>
${table(
  ["Tahapan", "Tanggal"],
  [
    ["Hasil seleksi administrasi", "5–8 Januari 2027"],
    ["Masa sanggah administrasi", "9–11 Januari 2027"],
    ["Pengumuman pascasanggah", "14–16 Januari 2027"],
    ["Pengumuman jadwal SKD", "27 Januari–1 Februari 2027"],
    ["Pelaksanaan SKD", "2–21 Februari 2027"],
    ["Pengumuman hasil SKD", "1–7 Maret 2027"],
    ["Pelaksanaan SKB CAT", "30 Maret–6 April 2027"],
  ],
)}
<p>Sumber: <a href="${scheduleUrl}">Kementerian Sekretariat Negara</a>. Jadwal dapat berubah, jadi periksa juga <a href="https://sscasn.bkn.go.id/">SSCASN BKN</a> dan pengumuman instansi Anda.</p>
<h2>Yang dapat disiapkan sekarang</h2><ul><li>Kerjakan satu simulasi 110 soal untuk mengetahui nilai awal Anda.</li><li>Bandingkan nilai TWK, TIU, dan TKP dengan <a href="ambang-batas-skd-2027.html">ambang batas</a>.</li><li>Latih materi yang nilainya paling jauh dari ambang batas, lalu ulangi simulasi.</li></ul>`,
  },
  groupPage,
];

const index = read("index.html");
const header = /<strong\s*>\s*(<svg[\s\S]*?<\/svg\s*>)/.exec(index)[1];
const page = (x) => `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${x.title}</title>
<meta name="description" content="${x.description}">
<link rel="canonical" href="${origin}${x.file}">
<meta property="og:type" content="article">
<meta property="og:locale" content="id_ID">
<meta property="og:site_name" content="ASN L03P TIME">
<meta property="og:title" content="${x.title}">
<meta property="og:description" content="${x.description}">
<meta property="og:url" content="${origin}${x.file}">
<meta property="og:image" content="${origin}pratinjau.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1d63ed">
<link rel="icon" href="ikon.svg" type="image/svg+xml">
<link rel="stylesheet" href="fonts.css">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header><div class="wrap row"><a class="brand" href="./"><strong>${header}ASN L03P TIME</strong></a><a class="button" href="./#gratis">Mulai latihan</a></div></header>
<main class="wrap guide-page">
<p class="crumb"><a href="./">Beranda</a> › ${x.link}</p>
<h1>${x.title}</h1>
${x.body}
<section class="cta"><h2>Ukur nilai SKD Anda</h2><p>Tersedia 5 paket simulasi gratis berisi 550 soal, tanpa akun dan tanpa pembayaran.</p><a class="button" href="./#gratis">Kerjakan simulasi gratis</a></section>
${x.channelShown ? "" : `<h2>Saluran WhatsApp</h2><p>Ikuti saluran <a href="${channel}" target="_blank" rel="noopener">SKD ASN LOOP TIME</a> di WhatsApp untuk mendapatkan kabar terbaru.</p>`}
<h2>Panduan lainnya</h2><ul>${pages
  .filter((y) => y !== x)
  .map((y) => `<li><a href="${y.file}">${y.title}</a></li>`)
  .join("")}</ul>
</main>
<footer><div class="wrap"><strong>ASN L03P TIME</strong><p>Latihan mandiri SKD CPNS 2026. Bukan situs resmi BKN atau pemerintah.</p></div></footer>
</body>
</html>
`;
export function build() {
  return Object.fromEntries([
    ...pages.map((x) => [x.file, page(x)]),
    [
      "sitemap.xml",
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", ...pages.map((x) => x.file)].map((x) => `<url><loc>${origin}${x}</loc></url>`).join("\n")}\n</urlset>\n`,
    ],
    [
      "robots.txt",
      `User-agent: *\nAllow: /\n\nSitemap: ${origin}sitemap.xml\n`,
    ],
  ]);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  for (const [name, text] of Object.entries(build()))
    writeFileSync(fileURLToPath(new URL(name, folder)), text);
