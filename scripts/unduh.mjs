// Writes public/unduh.html: promo files and captions grouped by social network, for the owner only.
// Run `node scripts/unduh.mjs` after changing a caption or a file in public/unduh.
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { root } from "./hosting.mjs";

const link = "https://asnlo3p.my.id";
const note = "Latihan mandiri, bukan akun resmi BKN atau pemerintah.";
const slides = (day) => [1, 2, 3, 4].map((i) => `hari${day}-slide${i}.png`);
const text = (...lines) => lines.join("\n\n");

const quiz = "poster-kuis-feed.png",
  score = "poster-skor-feed.png",
  story = "poster-skor-story.png",
  video = "video-promosi-asn.mp4";
const answer = [
  "Jawaban kuis, kirim malam hari",
  "Jawabannya C.\n\nTiap baris dan kolom memuat setiap bentuk dan setiap isi satu kali. Yang belum ada adalah persegi biru muda.",
];
// Links in a caption cannot be tapped on Instagram and TikTok, so those point to the bio.
const bioQuiz = text(
  "Coba jawab dalam 5 detik! Tulis jawaban Anda di komentar 👇",
  "Latihan 550 soal SKD gratis, link di bio.",
  `${note}\n#CPNS2027 #SKDCPNS #LatihanSKD #SoalHOTS`,
);
const bioScore = text(
  "Berapa skor SKD Anda kalau tesnya hari ini? Coba 5 paket gratis, tanpa akun dan tanpa pembayaran. Link di bio.",
  `${note}\n#CPNS2027 #SKDCPNS #TWK #TIU #TKP`,
);
const linkQuiz = (ask) =>
  text(
    `Coba jawab dalam 5 detik! ${ask}`,
    `Latihan 550 soal SKD gratis, tanpa akun:\n${link}`,
  );
const linkScore = text(
  "Berapa skor SKD Anda kalau tesnya hari ini? Coba 5 paket gratis, tanpa akun dan tanpa pembayaran:\n" +
    link,
  note,
);
const tags = "\n#CPNS2027 #SKDCPNS #LatihanSKD";
const bio = [
  "Bio profil",
  "Latihan SKD CPNS 2026: kuis harian, soal HOTS, dan 5 paket simulasi gratis. Latihan mandiri, bukan akun resmi BKN atau pemerintah.",
];

// Four quiz videos shared by every network, each with its own caption there.
const clips = JSON.parse(
  readFileSync(join(root, "scripts/video-kuis.json"), "utf8"),
);
const quizzes = (network, label, first, hint = "Satu video per hari.") =>
  clips.map((x, i) => [
    `${label} ${first + i}`,
    x.judul.replace(/^Video \d+: (.)/, (_, c) => "Video kuis " + c),
    [x.file],
    i ? "" : hint,
    [["Caption", x[network]]],
  ]);

// Newest posts, shown first. Files for a reply stay next to the reply text.
const latest = JSON.parse(
  readFileSync(join(root, "scripts/konten-baru.json"), "utf8"),
);
const fresh = (network, before) => [
  "Konten baru",
  ...latest[network].map((x) => [
    x.hari,
    x.judul,
    x.berkas,
    x.petunjuk ||
      (x.balasan ? "Kirim jawabannya besok, setelah ada yang menebak." : ""),
    [
      ["Caption", x.caption],
      ...(x.balasan
        ? [["Balasan, kirim besok", x.balasan, x.berkas_balasan]]
        : []),
    ],
  ]),
  before,
];

// Each post: when, title, files, note, then [label, text, files] to copy.
// A plain string is a heading between posts.
const groups = [
  [
    "instagram",
    "Instagram",
    "Isi tautan di profil dulu supaya “link di bio” bisa diketuk.",
    [
      ...fresh("instagram", "Konten sebelumnya, lanjutkan mulai 2 Januari"),
      [
        "Sekali saja",
        "Tautan di profil",
        [],
        "Edit profil, lalu Tautan, dan tempel alamat ini.",
        [["Tautan", link]],
      ],
      [
        "Unggahan 1",
        "Poster kuis untuk feed",
        [quiz],
        "",
        [["Caption", bioQuiz], answer],
      ],
      [
        "Unggahan 2",
        "Poster skor untuk story",
        [story],
        "Tambahkan stiker Tautan berisi alamat ini.",
        [["Tautan stiker", link]],
      ],
      [
        "Unggahan 3",
        "Video untuk Reels",
        [video],
        "Unggah beberapa jam setelah poster kuis, karena video ini membuka jawabannya.",
        [["Caption", bioScore]],
      ],
      [
        "Unggahan 4, besok",
        "Poster skor untuk feed",
        [score],
        "",
        [["Caption", bioScore]],
      ],
      ...quizzes(
        "instagram",
        "Unggahan",
        5,
        "Unggah sebagai Reels, satu video per hari.",
      ),
    ],
  ],
  [
    "x",
    "X",
    "Konten baru diunggah malam hari, jadwal 7 hari diunggah siang. Kirim balasannya di bawah unggahan yang sama.",
    [
      ...fresh("x", "Jadwal 7 hari"),
      ["Sekali saja", "Bio profil X", [], "", [bio]],
      [
        "Selasa, 29 Desember",
        "Video ambang batas",
        ["hari1-video.mp4"],
        "Sematkan unggahan ini di profil.",
        [
          [
            "Caption",
            text(
              "Total SKD 400, tapi belum memenuhi ambang batas. Kok bisa?",
              "TWK 60, TIU 140, TKP 200. Jumlahnya besar, tetapi TWK masih kurang 5 poin dari batas 65.",
              "Materi mana yang paling sulit buat Anda: TWK, TIU, atau TKP?",
              `Cek nilai Anda, gratis: ${link}`,
              "#CPNS2027 #SKDCPNS",
            ),
          ],
          [
            "Balasan pertama",
            text(
              "Yang bisa dikerjakan di sana: 5 paket simulasi, 110 soal per paket, lengkap dengan skor dan pembahasan. Tanpa akun dan tanpa pembayaran.",
              "Latihan mandiri, bukan situs resmi BKN atau pemerintah.",
            ),
          ],
        ],
      ],
      [
        "Rabu, 30 Desember",
        "Kuis tiga kotak",
        ["hari2-kuis-kotak.png"],
        "Kirim jawabannya malam hari, setelah ada yang menebak.",
        [
          [
            "Caption",
            text(
              "Ada hadiah di salah satu dari tiga kotak ini, dan hanya satu tulisan yang benar.",
              "Hadiahnya di kotak A, B, atau C? Tulis alasannya juga, ya.",
              `Jawaban saya kirim malam ini. Soal lainnya, gratis: ${link}`,
              "#CPNS2027 #SoalHOTS",
            ),
          ],
          [
            "Balasan malam",
            text(
              "Jawabannya kotak B.",
              "Jika di A, ketiga tulisan salah.\nJika di C, ketiga tulisan benar.\nJika di B, hanya tulisan kotak A yang benar.",
              "Siapa yang tebakannya benar?",
            ),
          ],
        ],
      ],
      [
        "Kamis, 31 Desember",
        "Slide ambang batas SKD",
        slides(3),
        "Pilih keempat gambar sesuai urutan nomornya.",
        [
          [
            "Caption",
            text(
              "Ambang batas SKD CPNS untuk kebutuhan umum:",
              "TWK 65\nTIU 80\nTKP 166",
              "Ketiganya harus terpenuhi sekaligus. Setelah itu, peringkat nilai yang menentukan.",
              `Cek nilai Anda, gratis: ${link}`,
              "Sumber: Kepmen PANRB 674/2026\n#CPNS2027",
            ),
          ],
          [
            "Balasan pertama",
            text(
              "Pelamar cum laude, diaspora, disabilitas, dan putra-putri Papua punya ketentuan sendiri. Cek pengumuman instansi Anda.",
              `Penjelasan lengkap: ${link}/ambang-batas-skd-2027.html`,
            ),
          ],
        ],
      ],
      [
        "Jumat, 1 Januari",
        "Polling hitungan cepat",
        [],
        "Tanpa gambar. Ketuk ikon polling di X, lalu isi empat pilihan: 45 km/jam, 43 km/jam, 40 km/jam, 37 km/jam. Durasi 1 hari.",
        [
          [
            "Caption",
            text(
              "Anda pergi dengan kelajuan 60 km/jam, lalu pulang lewat jalan yang sama dengan 30 km/jam.",
              "Berapa kelajuan rata-ratanya untuk seluruh perjalanan?",
              `Jangan buru-buru memilih. Soal lainnya, gratis: ${link}`,
              "#CPNS2027 #SoalHOTS",
            ),
          ],
          [
            "Balasan besok",
            text(
              "Jawabannya 40 km/jam, bukan 45.",
              "Misal jaraknya 60 km. Pergi 1 jam, pulang 2 jam. Total 120 km dalam 3 jam, jadi 40 km/jam.",
              "Jebakannya: waktu pulang lebih lama, jadi kedua angka tidak bisa langsung dirata-ratakan.",
            ),
          ],
        ],
      ],
      [
        "Sabtu, 2 Januari",
        "Slide jadwal CPNS",
        slides(5),
        "Cek dulu sscasn.bkn.go.id sebelum mengunggah. Kalau jadwalnya berubah, tunda dulu.",
        [
          [
            "Caption",
            text(
              "Tanggal yang perlu dicatat pelamar CPNS:",
              "5–8 Jan: hasil administrasi\n9–11 Jan: masa sanggah\n27 Jan–1 Feb: jadwal SKD\n2–21 Feb: pelaksanaan SKD",
              "Jadwal bisa berubah, cek juga SSCASN.",
              "Anda melamar ke instansi mana?",
              `Latihan gratis: ${link}`,
              "#CPNS2027",
            ),
          ],
          [
            "Balasan pertama",
            text(
              "Supaya tidak ketinggalan kabar SKD, ikuti saluran WhatsApp kami:",
              "https://whatsapp.com/channel/0029VbA2GytDJ6H588JydS1s",
              "Kami bukan akun resmi BKN atau pemerintah.",
            ),
          ],
        ],
      ],
      [
        "Minggu, 3 Januari",
        "Kuis pola gambar",
        ["hari6-kuis-pola.png"],
        "Kirim jawabannya malam hari.",
        [
          [
            "Caption",
            text(
              "Perhatikan titik-titiknya dari kiri ke kanan di setiap baris.",
              "Gambar mana yang melengkapi: A, B, C, D, atau E?",
              `Yang menjawab, tulis juga polanya. Soal lainnya, gratis: ${link}`,
              "#CPNS2027 #SoalHOTS",
            ),
          ],
          [
            "Balasan malam",
            text(
              "Jawabannya D.",
              "Kolom ketiga menggabungkan semua titik dari kolom pertama dan kedua.",
              "Baris terakhir: satu titik di bawah, ditambah dua titik di atas.",
            ),
          ],
        ],
      ],
      [
        "Senin, 4 Januari",
        "Slide rencana 4 minggu",
        slides(7),
        "Unggah tanggal 4 atau 5 Januari supaya hitungan 4 minggunya tepat.",
        [
          [
            "Caption",
            text(
              "SKD dimulai 2 Februari, berarti tinggal sekitar 4 minggu.",
              "Minggu 1: cari titik lemah\nMinggu 2: perbaiki satu materi\nMinggu 3: latih kecepatan\nMinggu 4: gladi bersih",
              "Anda sudah sampai tahap mana?",
              `Latihan gratis: ${link}`,
              "#CPNS2027 #SKDCPNS",
            ),
          ],
          [
            "Balasan pertama",
            text(
              "Pembagian paketnya:",
              "Minggu 1: paket 1\nMinggu 2: paket 2\nMinggu 3: paket 3 dan 4\nMinggu 4: paket 5",
              "Kelimanya gratis dan tanpa akun.",
              "Latihan mandiri, bukan situs resmi BKN atau pemerintah.",
            ),
          ],
        ],
      ],
      ...quizzes(
        "x",
        "Video tambahan",
        1,
        "Unggah setelah konten di atas selesai, atau sebagai unggahan kedua pada hari yang sama.",
      ),
    ],
  ],
  [
    "tiktok",
    "TikTok",
    "Tulis asnlo3p.my.id di bio, karena tautan di caption tidak bisa diketuk.",
    [
      ...fresh("tiktok", "Konten sebelumnya, lanjutkan mulai 2 Januari"),
      [
        "Sekali saja",
        "Banner profil",
        ["tiktok-banner-profil-2.png", "tiktok-banner-polos.png"],
        "Perbarui TikTok, buka Profil, Edit profil, lalu Tambah latar belakang atau Ubah latar belakang (nama tombol bisa berbeda). Pakai banner pertama dan geser sampai alamat situs berada di antara ikon atas, di atas nama. Kalau tetap menabrak nama, pakai banner polos.",
        [],
        ["Banner dengan alamat situs", "Banner polos"],
      ],
      [
        "Sekali saja",
        "Bio TikTok",
        [],
        "Di Edit profil, tempel di bagian Bio.",
        [
          [
            "Bio",
            "5 paket latihan SKD CPNS gratis\nasnlo3p.my.id\nBukan akun resmi BKN",
          ],
        ],
      ],
      [
        "Unggahan 1",
        "Poster untuk disematkan",
        ["tiktok-poster-sematan.png"],
        "Unggah sebagai foto. Setelah tayang, buka unggahannya, ketuk titik tiga, lalu Sematkan.",
        [
          [
            "Caption",
            text(
              "Latihan SKD CPNS 2027 gratis: 5 paket, 550 soal, lengkap dengan skor dan pembahasan. Tanpa akun.",
              "Ketik asnlo3p.my.id di browser Anda.",
              `${note}\n#CPNS2027 #SKDCPNS #LatihanSKD #SoalHOTS`,
            ),
          ],
        ],
      ],
      ...quizzes("tiktok", "Unggahan", 2),
      [
        "Unggahan 6",
        "Poster kuis",
        [quiz],
        "Unggah sebagai foto.",
        [["Caption", bioQuiz], answer],
      ],
      [
        "Unggahan 7",
        "Video promosi",
        [video],
        "Unggah beberapa jam setelah poster kuis, karena video ini membuka jawabannya.",
        [["Caption", bioScore]],
      ],
      [
        "Unggahan 8",
        "Poster skor",
        [story],
        "Unggah sebagai foto.",
        [["Caption", bioScore]],
      ],
    ],
  ],
  [
    "facebook",
    "Facebook",
    "Tautan di caption bisa langsung diketuk.",
    [
      [
        "Unggahan 1",
        "Poster kuis",
        [quiz],
        "",
        [
          [
            "Caption",
            text(linkQuiz("Tulis jawaban Anda di komentar 👇"), note + tags),
          ],
          answer,
        ],
      ],
      [
        "Unggahan 2",
        "Video promosi",
        [video],
        "Unggah beberapa jam setelah poster kuis, karena video ini membuka jawabannya.",
        [["Caption", linkScore + tags]],
      ],
      [
        "Unggahan 3, besok",
        "Poster skor",
        [score],
        "",
        [["Caption", linkScore + tags]],
      ],
      ...quizzes("facebook", "Unggahan", 4),
    ],
  ],
  [
    "whatsapp",
    "WhatsApp",
    "Untuk saluran WhatsApp. Tautannya bisa langsung diketuk.",
    [
      [
        "Kiriman 1",
        "Poster kuis",
        [quiz],
        "",
        [
          ["Caption", text(linkQuiz("Menurut Anda, jawabannya apa?"), note)],
          answer,
        ],
      ],
      [
        "Kiriman 2",
        "Video promosi",
        [video],
        "Kirim beberapa jam setelah poster kuis, karena video ini membuka jawabannya.",
        [["Caption", linkScore]],
      ],
      [
        "Kiriman 3, besok",
        "Poster skor",
        [score],
        "",
        [["Caption", linkScore]],
      ],
      ...quizzes("whatsapp", "Kiriman", 4),
    ],
  ],
  [
    "profil",
    "Foto profil",
    "Pilih satu untuk semua media sosial supaya mudah dikenali.",
    [
      ["Pilihan 1", "Maskot", ["foto-profil-1-maskot.png"], "", []],
      ["Pilihan 2", "Tulisan ASN 2027", ["foto-profil-2-tulisan.png"], "", []],
      ["Pilihan 3", "Jam ASN 2027", ["foto-profil-3-jam.png"], "", []],
      [
        "Untuk nomor admin",
        "Admin WhatsApp",
        ["foto-profil-whatsapp-admin.png"],
        "",
        [],
      ],
    ],
  ],
];

// Searchable captions replace the ones above; every entry must match exactly one post.
const captions = JSON.parse(
  readFileSync(join(root, "scripts/caption-fyp.json"), "utf8"),
);
for (const [id, , , posts] of groups) {
  const cards = posts.filter((x) => typeof x !== "string");
  const caption = (x) => x[4].find(([label]) => label === "Caption");
  for (const { judul_mengandung: part, caption: value } of captions[id] || []) {
    const hits = cards.filter((x) =>
      x[1].toLowerCase().includes(part.toLowerCase()),
    );
    if (hits.length !== 1 || !caption(hits[0]))
      throw new Error(
        `Caption ${id} "${part}" cocok dengan ${hits.length} kartu`,
      );
    caption(hits[0])[1] = value;
  }
  if (id === "facebook")
    for (const x of cards)
      if (caption(x))
        caption(x)[1] = caption(x)[1].replaceAll("#CPNS2027", "#CPNS2026");
}

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const size = (file) => {
  const n = statSync(join(root, "public/unduh", file)).size;
  return n > 1e6
    ? (n / 1e6).toFixed(1).replace(".", ",") + " MB"
    : Math.round(n / 1e3) + " KB";
};
const media = (file, title, i, all) => `<div class="berkas">
${file.endsWith("mp4") ? `<video src="unduh/${file}" controls playsinline preload="none"></video>` : `<img src="unduh/${file}" alt="" loading="lazy">`}
<a href="unduh/${file}" download="${file}" aria-label="Unduh ${esc(title)}${all > 1 ? " " + (i + 1) : ""}">Unduh${all > 1 ? " " + (i + 1) : ""}</a><small>${size(file)}</small></div>`;
const reply = (label, title, files) => {
  const name = label.split(",")[0].toLowerCase();
  return files
    .map((f, i) =>
      media(f, `gambar ${name}, ${title}`, i, files.length).replace(
        ">Unduh<",
        `>Unduh gambar ${name}<`,
      ),
    )
    .join("");
};
const card = ([when, title, files, hint, copies, names]) => `<article>
<p class="kapan">${when}</p><h3>${esc(title)}</h3>${hint ? `<p>${esc(hint)}</p>` : ""}
${files.length ? `<div class="media${files.length > 1 && !names ? " banyak" : ""}">${files.map((f, i) => (names ? `<div><b>${names[i]}</b>${media(f, names[i], 0, 1)}</div>` : media(f, title, i, files.length))).join("\n")}</div>` : ""}
${copies.map(([label, value, extra = []]) => `<div class="teks"><b>${label}</b><pre>${esc(value)}</pre><button type="button" aria-label="Salin ${label.toLowerCase()}, ${esc(title)}">Salin ${label.split(",")[0].toLowerCase()}</button>${reply(label, title, extra)}</div>`).join("\n")}
</article>`;
const post = (x) =>
  typeof x === "string" ? `<h3 class="kelompok">${x}</h3>` : card(x);

const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Materi promosi · ASN L03P TIME</title>
<link rel="icon" href="ikon.svg" type="image/svg+xml">
<link rel="stylesheet" href="fonts.css">
<link rel="stylesheet" href="style.css">
<style>
main { max-width: 720px; margin: auto; padding: 24px 16px 64px; }
.pilih { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 16px -16px 8px; padding: 10px 16px; background: #f1f5fc; }
.pilih a { display: flex; align-items: center; justify-content: center; min-height: 44px; border: 1px solid #c9d6ea; border-radius: 12px; background: #fff; color: #14213d; font-weight: 700; font-size: 15px; text-decoration: none; }
.pilih a[aria-current] { background: #14213d; border-color: #14213d; color: #fff; }
article { margin: 14px 0; padding: 16px; background: #fff; border: 1px solid #dbe4f2; border-radius: 18px; }
article h3 { margin: 0 0 6px; font-size: 20px; }
.kelompok { margin: 28px 0 0; font-size: 22px; }
.teks .berkas { margin-top: 14px; }
.kapan { margin: 0; color: #1249bd; font-weight: 700; font-size: 14px; }
.media { display: grid; gap: 12px; margin-top: 12px; }
.banyak { grid-template-columns: 1fr 1fr; }
.berkas img, .berkas video { display: block; width: 100%; max-height: 340px; object-fit: contain; background: #eef3fb; border-radius: 12px; }
.berkas small { display: block; text-align: center; margin-top: 4px; }
.berkas a, .teks button { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 48px; margin-top: 8px; border: 0; border-radius: 12px; font: inherit; font-weight: 700; color: #fff; background: #1d5fe8; text-decoration: none; }
.teks { margin-top: 14px; padding: 14px; background: #eef3fd; border-radius: 14px; }
.teks pre { margin: 6px 0 4px; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
.teks button { background: #14213d; }
</style>
</head>
<body>
<main>
<h1>Materi promosi</h1>
<p>Pilih media sosialnya, unduh berkasnya, lalu salin captionnya. Kerjakan berurutan dari atas.</p>
<nav class="pilih" aria-label="Media sosial">${groups.map(([id, name]) => `<a href="#${id}">${name}</a>`).join("")}</nav>
${groups.map(([id, name, hint, posts]) => `<section id="${id}">\n<h2>${name}</h2><p>${esc(hint)}</p>\n${posts.map(post).join("\n")}\n</section>`).join("\n")}
</main>
<script>
const parts = [...document.querySelectorAll("section")], tabs = [...document.querySelectorAll(".pilih a")];
function show(id, move) {
  if (!parts.some((x) => x.id === id)) id = parts[0].id;
  for (const x of parts) {
    x.hidden = x.id !== id;
    // Only the videos on screen load their preview, to save mobile data.
    if (!x.hidden) for (const v of x.querySelectorAll("video")) v.preload = "metadata";
  }
  for (const x of tabs) x.hash === "#" + id ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current");
  if (move) scrollTo(0, 0);
}
show(location.hash.slice(1));
addEventListener("hashchange", () => show(location.hash.slice(1), true));
for (const x of tabs)
  x.addEventListener("click", (e) => {
    e.preventDefault();
    history.replaceState(null, "", x.hash);
    show(x.hash.slice(1), true);
  });
document.addEventListener("click", async (e) => {
  const b = e.target.closest(".teks button");
  if (!b) return;
  const pre = b.previousElementSibling, label = (b.dataset.label ||= b.textContent);
  try {
    await navigator.clipboard.writeText(pre.textContent);
    b.textContent = "✓ Tersalin";
  } catch {
    getSelection().selectAllChildren(pre);
    b.textContent = document.execCommand("copy") ? "✓ Tersalin" : "Tekan lama teksnya untuk menyalin";
  }
  clearTimeout(b.timer);
  b.timer = setTimeout(() => (b.textContent = label), 2500);
});
</script>
</body>
</html>
`;
writeFileSync(join(root, "public/unduh.html"), html);
