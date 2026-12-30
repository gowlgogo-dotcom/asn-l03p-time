const practiceOnly =
  document.documentElement.hasAttribute("data-asn-practice") ||
  location.hostname.endsWith(".preview.chatgpt.site");
const $ = (id) => document.getElementById(id),
  main = document.querySelector("main"),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
const money = (n) => "Rp" + n.toLocaleString("id-ID"),
  date = (n) => new Date(n).toLocaleString("id-ID"),
  day = (n) =>
    new Date(n).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    });
const btn = (name, call, c = "") =>
  `<button class="${c}" onclick="${call}">${esc(name)}</button>`;
const card = (s) => "<article>" + s + "</article>",
  types = ["TWK", "TIU", "TKP"],
  names = [
    "Tes Wawasan Kebangsaan",
    "Tes Intelegensia Umum",
    "Tes Karakteristik Pribadi",
  ];
const readList = (name) => {
  try {
    const rows = JSON.parse(localStorage[name] || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};
// A damaged save must not stop the whole site from opening.
function restoreExam() {
  try {
    const x = JSON.parse(localStorage.exam || "null");
    if (
      x &&
      Array.isArray(x.items) &&
      x.items.length &&
      Array.isArray(x.answers) &&
      Array.isArray(x.flags) &&
      Number.isFinite(x.end) &&
      x.items[x.i]
    )
      return x;
    delete localStorage.exam;
  } catch {}
  return null;
}
let me = {},
  historyList = [],
  exam = restoreExam(),
  timer,
  page,
  notice,
  room;
function say(s) {
  $("toast").textContent = s;
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").textContent = ""), 4500);
}
window.onunhandledrejection = (e) =>
  say(e.reason?.message || "Terjadi kesalahan. Coba lagi.");
const offline = (message) => Object.assign(Error(message), { retry: true });
const slowActions = ["pay", "generate", "publish"];
// Every request ends: slow or missing servers become a message the user can retry.
async function request(action, body) {
  const limit = new AbortController(),
    stop = setTimeout(
      () => limit.abort(),
      slowActions.includes(action) ? 75000 : 20000,
    );
  try {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: limit.signal,
    });
    if (!r.headers.get("content-type")?.includes("application/json"))
      throw offline("Server belum terhubung. Latihan gratis tetap tersedia.");
    return await r.json();
  } catch (e) {
    if (e.retry) throw e;
    throw offline(
      limit.signal.aborted
        ? "Server terlalu lama merespons. Periksa koneksi, lalu coba lagi."
        : "Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.",
    );
  } finally {
    clearTimeout(stop);
  }
}
// Shows progress on the pressed button and keeps a retry next to it.
async function task(el, work) {
  if (el.disabled) return;
  const label = (el.dataset.label ||= el.textContent);
  el.nextElementSibling?.matches(".error") && el.nextElementSibling.remove();
  el.disabled = true;
  el.textContent = "Memproses…";
  const slow = setTimeout(
    () => (el.textContent = "Koneksi lambat, mohon tunggu…"),
    5000,
  );
  try {
    await work();
    el.textContent = label;
  } catch (e) {
    el.textContent = e.retry ? "Coba lagi" : label;
    const text = e.message || "Terjadi kesalahan. Coba lagi.";
    if (el.isConnected)
      el.insertAdjacentHTML(
        "afterend",
        `<p class="error" role="alert">${esc(text)}</p>`,
      );
    else say(text);
  } finally {
    clearTimeout(slow);
    el.disabled = false;
  }
}
const taskBtn = (name, call, c = "") =>
  btn(name, `task(this,async()=>{${call}})`, c);
// In-page confirmation. Some in-app browsers suppress window.confirm.
function ask(text, yes) {
  return new Promise((resolve) => {
    const box = document.createElement("div");
    box.className = "ask";
    box.innerHTML = `<article role="alertdialog" aria-modal="true" aria-label="Konfirmasi"><p>${esc(text)}</p><div class="row"><button>Batal</button><button class="primary">${esc(yes)}</button></div></article>`;
    const back = document.activeElement,
      buttons = box.querySelectorAll("button");
    const close = (answer) => {
      box.remove();
      back?.isConnected && back.focus();
      resolve(answer);
    };
    buttons.forEach((b, i) => (b.onclick = () => close(!!i)));
    box.onkeydown = (e) => {
      if (e.key === "Escape") close(false);
      if (e.key === "Tab") {
        e.preventDefault();
        buttons[document.activeElement === buttons[0] ? 1 : 0].focus();
      }
    };
    document.body.append(box);
    buttons[1].focus();
  });
}
async function api(action, p = {}) {
  if (practiceOnly) throw Error("Fitur ini memerlukan server akun.");
  const x = await request(action, {
    ...JSON.parse(localStorage.session || "{}"),
    action,
    ...p,
  });
  if (x.error) {
    if (x.error.startsWith("Sesi")) {
      delete localStorage.session;
      me = {};
    }
    throw Error(x.error);
  }
  return x.result;
}
function nav() {
  $("account").hidden = practiceOnly && !sales;
  $("account").textContent =
    me.user || (!practiceOnly && localStorage.session ? "Akun" : "Masuk");
  $("menu").innerHTML = [
    "Beranda",
    "Gratis",
    "Langganan",
    "Riwayat",
    ...(practiceOnly ? [] : ["Komunitas"]),
    "Bantuan",
    ...(me.admin ? ["Admin"] : []),
  ]
    .map(
      (n) =>
        `<button class="${page === n ? "active" : ""} ${["Komunitas", "Admin"].includes(n) ? "more" : ""}" ${page === n ? 'aria-current="page"' : ""} onclick="go('${n}')">${icon(n)}<span>${n}</span></button>`,
    )
    .join("");
}
const icons = {
  Beranda: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  Gratis:
    "M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zm0 0v13",
  Langganan: "M4 8l4 4 4-7 4 7 4-4-1.5 10h-13z",
  Riwayat: "M12 7v5l3.5 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
  Komunitas:
    "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-6 8c0-3 2.5-5 6-5s6 2 6 5m1-8.2a3 3 0 0 0 0-5.6m2 13.8c2 0 3 0 3 0 0-2.200-1.200-4-3.200-4.700",
  Bantuan:
    "M4 12a8 7.500 0 1 1 3.500 6.200L4 19.500l1-3.500a7 7 0 0 1-1-4zm5.500-2a2.500 2.200 0 1 1 2.500 2.500v1m0 2.500v.1",
  Admin: "M12 4l7 2.500V12c0 4-3 6.500-7 8-4-1.500-7-4-7-8V6.500zM9 12l2 2 4-4",
  TWK: "M6 21V4m0 1c4-2.500 7 2 12 0v9c-5 2-8-2.500-12 0",
  TIU: "M5 5h14v14H5zM8.500 9h3m-1.500-1.500v3M14 9h2.500M8.700 14l2.300 2.300m0-2.300-2.300 2.300M14 14.300h2.500M14 16.300h2.500",
  TKP: "M12 20s-7.500-4.200-7.500-9.700A4 4 0 0 1 12 8a4 4 0 0 1 7.500 2.300C19.500 15.800 12 20 12 20z",
  Hot: "M9.500 17h5M10.300 20h3.400M9.500 17c0-2-3-3.200-3-7a5.500 5.500 0 0 1 11 0c0 3.800-3 5-3 7",
};
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
// The public channel, separate from the admin's personal number below.
const channel = () =>
  `<h2>Saluran WhatsApp</h2><p>Ikuti saluran <b>SKD ASN LOOP TIME</b> agar tidak ketinggalan kabar terbaru.</p><a class="button primary" target="_blank" rel="noopener" href="https://whatsapp.com/channel/0029VbA2GytDJ6H588JydS1s">Ikuti saluran</a>`;
const adminChat = (text) =>
  "https://wa.me/6287814736427?text=" + encodeURIComponent(text);
const whatsapp = (label = "Hubungi admin di WhatsApp") =>
  `<a class="button" target="_blank" rel="noopener" href="${adminChat("Halo Admin ASN L03P TIME, saya ingin bertanya tentang latihan SKD.")}">${label}</a>`;
// The ring fills up with the share of the maximum score.
const ring = (text, share, max) =>
  `<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/>${share > 0 ? `<circle class="fill" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${Math.min(100, share * 100)} 200"/>` : ""}</svg><div class="board"><b>${text}</b><span> / ${max}</span></div></div>`;
const bar = (x) =>
  `<i class="bar ${x.type}" style="--v:${x.value / x.max};--t:${x.limit / x.max}"></i>`;
// First day of the SKD in the official schedule.
const examDay = Date.parse("2027-02-02T00:00:00+07:00");
function countdown() {
  const days = Math.ceil((examDay - Date.now()) / 86400000);
  return `<p class="tag">ASN 2027${days > 0 ? ` · ${days} hari menuju SKD` : ""}</p>`;
}
// Full simulations taken on this device or account.
const attempts = () =>
  [...readList(key()), ...(me.history || [])].filter(
    (x) => x.result?.length === 110,
  );
function homeScore() {
  const best = attempts().sort((a, b) => total(b.result) - total(a.result))[0];
  if (!best)
    return `${countdown()}<div><h1>Berapa skor SKD Anda?</h1>
    <p>Ukur kesiapan Anda melalui simulasi 110 soal dalam 100 menit. Nilai dan pembahasan langsung tersedia setelah ujian.</p></div>
    ${ring("???", 0, 550)}`;
  const scores = sections(best.result);
  return `${countdown()}<div><h1>Skor SKD tertinggi Anda</h1>
    <p>${
      passed(scores)
        ? "Ketiga nilai Anda telah memenuhi ambang batas."
        : scores
            .filter((x) => x.value < x.limit)
            .map((x) => `${x.type} kurang ${x.limit - x.value} poin`)
            .join(", ") + " untuk mencapai ambang batas."
    }</p></div>
    ${ring(total(best.result), total(best.result) / 550, 550)}
    <div class="split">${scores.map((x) => `<span>${x.type} <b>${x.value}</b></span>`).join("")}</div>`;
}
const tile = (name, title, note, call) =>
  `<button class="tile ${name}" onclick="${call}">${icon(name)}<b>${title}</b><small>${note}</small></button>`;
// Separate pages that search engines can list. They are written by scripts/halaman.mjs.
const guides = [
  ["soal-skd-gratis.html", "Soal SKD gratis", "550 soal dan pembahasan"],
  ["latihan-twk.html", "Contoh soal TWK", "Soal, kunci, dan pembahasan"],
  ["latihan-tiu.html", "Contoh soal TIU", "Verbal, numerik, dan figural"],
  ["latihan-tkp.html", "Contoh soal TKP", "Bobot nilai 1 sampai 5"],
  ["ambang-batas-skd-2027.html", "Ambang batas SKD", "TWK 65, TIU 80, TKP 166"],
  ["jadwal-skd-2027.html", "Jadwal SKD 2027", "2 sampai 21 Februari 2027"],
  ["grup-cpns-2026.html", "Grup WhatsApp CPNS", "Pelamar semua instansi"],
];
function home() {
  main.innerHTML = `<section class="hero">${homeScore()}
    <div class="actions">${btn("Mulai simulasi gratis", "fullExam()", "go")}${btn("Latihan cepat 9 menit", "start()", "secondary")}</div>
    </section>
    <section class="band"><h2>Latihan singkat</h2>
    <div class="tiles">${types.map((t, i) => tile(t, t, names[i].replace("Tes ", ""), `start('${t}')`)).join("")}${tile("Hot", "Soal HOTS", "Analisis dan penalaran", "go('Langganan')")}</div></section>
    <section class="band"><h2>Pilih program latihan</h2>
    <div class="choose">
    <div class="free"><h3>${icon("Gratis")}Gratis</h3><b class="num">Rp0</b>
    <ul><li>5 simulasi lengkap, 550 soal</li><li>Langsung mulai tanpa mendaftar</li><li>Nilai dan pembahasan setiap soal</li></ul>
    ${btn("Buka latihan gratis", "go('Gratis')", "primary")}</div>
    <div class="paid"><h3>${icon("Langganan")}Langganan</h3><b class="num">${money(price)}</b>
    <ul><li>15 simulasi lengkap, 1.650 soal</li><li>Sekali bayar untuk semua paket</li><li>Akses sampai SKD 2027 selesai</li></ul>
    ${btn("Lihat langganan", "go('Langganan')", "gold")}</div>
    </div></section>
    <section class="band guide"><h2>Cara memulai</h2>
    <ol class="rows">
    <li><b class="num">1</b><div><h3>Mulai dari paket gratis</h3><p>Kerjakan satu simulasi untuk mengetahui nilai awal TWK, TIU, dan TKP Anda.</p></div></li>
    <li><b class="num">2</b><div><h3>Asah penalaran dengan Soal HOTS</h3><p>Coba 5 soal pilihan dari setiap paket langganan tanpa biaya.</p></div></li>
    <li><b class="num">3</b><div><h3>Lanjutkan dengan langganan</h3><p>${practiceOnly ? `Dapatkan 15 simulasi lengkap dengan sekali bayar ${money(price)}. ${selling() ? "Bayar melalui QRIS, lalu kirim bukti dan alamat Gmail Anda lewat WhatsApp." : "Pembelian belum dibuka."}` : `Bayar ${money(price)} melalui QRIS. Setelah pembayaran diverifikasi, 15 paket terbuka otomatis di akun Google Anda.`}</p></div></li>
    </ol></section>
    <section class="band"><h2>Panduan SKD 2027</h2>
    <div class="links">${guides.map(([file, name, note]) => `<a href="${file}"><b>${name}</b><small>${note}</small></a>`).join("")}</div>
    <small>ASN L03P TIME adalah latihan mandiri, bukan situs resmi BKN atau pemerintah.</small></section>
    <section class="band">${card(channel())}</section>`;
}
// The subscription covers every paid pack. The server's own price replaces this once it is known.
let price = 40000;
// Best score so far for one pack on this device.
function packBest(name) {
  const list = attempts()
    .filter((x) => x.title.startsWith(name + " "))
    .map((x) => total(x.result));
  return list.length
    ? `<small class="done">Skor terbaik ${Math.max(...list)}</small>`
    : "";
}
function freePage() {
  const more = (me.packs || []).filter((x) => x.free);
  main.innerHTML = `<section class="top"><h1>Latihan gratis</h1>
    <p>Lima simulasi lengkap yang disusun menurut kisi-kisi SKD terbaru. Langsung mulai, tanpa akun dan tanpa pembayaran.</p></section>
    <section class="band"><h2>Simulasi lengkap</h2>
    <ol class="rows">${[1, 2, 3, 4, 5].map((n) => `<li><b class="num">${n}</b><div><h3>Paket gratis ${n}</h3><small>110 soal, 100 menit</small>${packBest("Paket gratis " + n)}</div>${taskBtn("Mulai paket " + n, `await freePack(${n})`, "primary")}</li>`).join("")}</ol>
    ${more.length ? `<h2 class="next">Paket gratis lainnya</h2>${packRows(more)}` : ""}</section>
    <section class="band"><h2>Latihan per materi</h2>
    <div class="subjects">${types.map((t, i) => `<div class="${t}">${icon(t)}<div><h3>${t}</h3><small>${names[i]}<br>3 soal, 3 menit</small></div>${btn("Mulai latihan", `start('${t}')`)}</div>`).join("")}</div>
    <small>Soal disusun untuk latihan mandiri dan bukan soal resmi BKN. Nilai Anda tersimpan di browser ini.</small></section>`;
}
const packRows = (packs) =>
  `<ul class="rows packs">${packs
    .sort((a, b) => a.title.localeCompare(b.title, "id", { numeric: true }))
    .map(
      (x) =>
        `<li><h3>${esc(x.title)}</h3>${taskBtn("Mulai ujian", `const x=await api('start',{id:'${x.id}'});if(!exam)begin(x)`, "primary")}</li>`,
    )
    .join("")}</ul>`;
function subscribePage(offer) {
  const open = me.premium || me.admin,
    paid = (me.packs || []).filter((x) => !x.free),
    pending = me.orders?.some((x) => x.status === "Menunggu");
  const status = me.admin
    ? "Anda masuk sebagai administrator. Semua paket dapat diakses."
    : me.premium
      ? "Langganan aktif hingga " + day(me.until) + "."
      : practiceOnly
        ? "Pembelian belum dibuka. Untuk saat ini, Anda dapat mencoba 5 Soal HOTS dari setiap paket."
        : pending
          ? "Pembayaran Anda sedang kami verifikasi. Paket terbuka otomatis setelah pembayaran disetujui."
          : "Akun ini belum berlangganan. Ikuti langkah pembelian di bawah.";
  main.innerHTML = `<section class="top paid"><h1>${icon("Langganan")}Paket langganan</h1>
    <b class="num">${money(price)}</b>
    <p>Sekali bayar untuk 15 simulasi lengkap berisi 1.650 soal beserta pembahasannya.${offer ? ` Akses berlaku sampai SKD selesai, ${day(offer.until)}.` : ""}</p>
    <p class="status">${me.user || practiceOnly ? status : "Masuk dengan akun Google untuk membeli atau membuka paket Anda. Akses berlaku pada akun yang digunakan saat pembelian."}</p>
    ${me.user || practiceOnly ? "" : btn("Masuk dengan Google", "go('Akun')", "gold")}${me.admin ? btn("Buka halaman admin", "go('Admin')", "gold") : me.premium ? btn("Buka komunitas", "go('Komunitas')", "gold") : ""}</section>
    ${open ? `<section class="band"><h2>Paket Anda</h2>${paid.length ? packRows(paid) : "<p>Belum ada paket yang diterbitkan.</p>"}</section>` : ""}
    ${
      me.user && !me.admin
        ? `<section class="band"><h2>${me.premium ? "Pembayaran" : "Cara membeli"}</h2>${
            me.premium
              ? "<p>Pembayaran Anda telah diterima.</p>"
              : offer
                ? `<ol class="pay"><li>Pindai QRIS di bawah. Jika membayar dari HP ini, simpan gambarnya lalu pilih dari galeri di aplikasi pembayaran Anda.</li><li>Pastikan nama penerima <b>GLOBAL GO</b>, lalu masukkan nominal <b>${money(offer.price)}</b>.</li><li>Unggah bukti transfer. Akses akan diberikan kepada akun <b>${esc(me.email)}</b> setelah diverifikasi admin.</li></ol><img class="qris" alt="QRIS GLOBAL GO, NMID ID1026579198288" src="${esc(offer.url)}"><p><a class="button" target="_blank" download="qris-asn-l03p.jpg" href="${esc(offer.url)}">Simpan gambar QRIS</a></p><h3>Bukti transfer</h3><input type="file" id="file" aria-label="Bukti transfer" accept="image/png,image/jpeg">${taskBtn("Kirim bukti", `await pay(${offer.price},${offer.until})`, "primary")}`
                : "<p>Pembayaran belum dibuka.</p>"
          }${me.orders.length ? '<h2 class="next">Transaksi Anda</h2>' + orders(me.orders, false) : ""}</section>`
        : ""
    }
    ${open ? "" : hotHome()}
    ${me.admin ? "" : `<section class="band"><h2>Butuh bantuan?</h2><p>Admin kami siap menjawab pertanyaan Anda melalui WhatsApp di nomor 0878-1473-6427.</p>${whatsapp()}</section>`}`;
  if (pending) waitApproval();
}
function fullExam() {
  begin({
    items: simulation(),
    title: "Simulasi SKD · 110 soal",
    end: Date.now() + 100 * 60000,
  });
}
// Packs 2 to 5 are only downloaded when a participant opens them.
async function freePack(n) {
  let items;
  if (n === 1) items = simulation();
  else {
    try {
      const r = await fetch(`paket-${n}.json`, {
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw Error();
      items = (await r.json()).items.map(shuffled);
    } catch {
      throw offline(
        "Paket belum dapat dimuat. Periksa koneksi, lalu coba lagi.",
      );
    }
  }
  if (exam || page !== "Gratis") return;
  begin({
    items,
    title: `Paket gratis ${n} · 110 soal`,
    end: Date.now() + 100 * 60000,
  });
}
// Five sample questions from each paid pack, answered one at a time without a timer.
const hotCount = 15;
let hotSets, hot;
function hotHome() {
  return `<section class="band hot"><h2>${icon("Hot")}Soal HOTS</h2>
    <p>HOTS (Higher Order Thinking Skills) melatih Anda menganalisis dan menarik kesimpulan, bukan sekadar menghafal.</p>
    <p>Coba lima soal pilihan dari setiap paket langganan, mulai dari pola gambar dan logika hingga studi kasus. Pembahasan muncul setelah Anda menjawab.</p>
    <div class="hot-list">${Array.from({ length: hotCount }, (_, i) => taskBtn(`Paket ${i + 1}`, `await openHot(${i + 1})`).replace(/(\d+)<\/button>/, "<b>$1</b></button>")).join("")}</div>
    <small>Soal disusun untuk latihan mandiri dan bukan soal resmi BKN.</small></section>`;
}
async function openHot(n) {
  if (!hotSets)
    try {
      const r = await fetch("hot.json", { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw Error();
      hotSets = await r.json();
    } catch {
      throw offline(
        "Soal HOTS belum dapat dimuat. Periksa koneksi, lalu coba lagi.",
      );
    }
  if (exam || page !== "Langganan") return;
  hot = { n, i: 0, right: 0, items: hotSets[n - 1].map(shuffled) };
  drawHot();
}
function drawHot(picked) {
  const { n, i, items } = hot,
    x = items[i],
    best = x.points.indexOf(5),
    done = picked !== undefined;
  main.innerHTML = `<article class="question">
    <div class="row"><span class="chip Hot">Soal HOTS · Paket ${n}</span><small>Soal ${i + 1} dari ${items.length}</small></div>
    <h2>${rich(x.q)}</h2>
    ${x.options.map((o, j) => `<button class="choice ${done ? (j === best ? "right" : j === picked ? "wrong" : "") : ""}" ${done ? "disabled" : ""} onclick="answerHot(${j})"><b>${"ABCDE"[j]}</b>${rich(o)}</button>`).join("")}
    ${done ? `<div id="hot-answer" role="status"><h3>${picked === best ? "✓ Jawaban benar" : `✗ Jawaban belum tepat. Jawaban terbaik adalah ${"ABCDE"[best]}.`}</h3><p>${esc(x.why)}</p></div>` : ""}
    <div class="row exam-actions">${btn("Keluar", "go('Langganan')")}${done ? btn(i < items.length - 1 ? "Berikutnya →" : "Lihat hasil", "nextHot()", "primary") : ""}</div>
    </article>`;
  if (done) $("hot-answer").scrollIntoView({ block: "nearest" });
  else scrollTo(0, 0);
}
function answerHot(j) {
  if (hot.items[hot.i].points[j] === 5) hot.right++;
  drawHot(j);
}
function nextHot() {
  if (++hot.i < hot.items.length) return drawHot();
  const { n, right, items } = hot;
  main.innerHTML = card(
    `<small>Soal HOTS, Paket ${n}</small><h1>${right} dari ${items.length} benar</h1>
    <p>Anda telah mengerjakan ${items.length} dari 110 soal pada Paket SKD ${n}. ${practiceOnly && !selling() ? "Paket lengkap belum dibuka. Silakan lanjutkan latihan dengan paket gratis." : "Berlangganan untuk mengakses seluruh soal dan pembahasannya."}</p>
    <div class="actions">${n < hotCount ? taskBtn(`Lanjut ke Soal HOTS Paket ${n + 1}`, `await openHot(${n + 1})`, "primary") : ""}${practiceOnly && !selling() ? btn("Kerjakan paket gratis", "go('Gratis')") : btn("Lihat langganan", "go('Langganan')")}</div>`,
  );
  scrollTo(0, 0);
}
function start(type) {
  const items = bank.filter((x) => !type || x.type === type);
  begin({
    items,
    title: type || "SKD terpadu",
    end: Date.now() + items.length * 60000,
  });
}
function begin(data) {
  exam = {
    i: 0,
    answers: [],
    flags: [],
    revision: 0,
    storageKey: key(),
    ...data,
  };
  draw();
  clearInterval(timer);
  timer = setInterval(tick, 500);
  scrollTo(0, 0);
  tick();
}
function tick() {
  if (!exam) return;
  const n = Math.max(0, Math.ceil((exam.end - Date.now()) / 1000));
  $("clock").textContent = [Math.floor(n / 60), n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  if (!n) finish(true);
}
function chooseAnswer(j) {
  if (Date.now() >= exam.end) return tick();
  exam.answers[exam.i] = j;
  exam.revision++;
  draw();
  sync();
}
function sync() {
  if (!exam?.id || submitting) return;
  const { id, answers, revision } = exam;
  api("save", { id, answers, revision }).catch((e) => {
    if (exam?.id === id && !submitting)
      say(
        e.retry
          ? "Jawaban tersimpan di perangkat ini. Sinkronisasi gagal, periksa koneksi Anda."
          : e.message,
      );
  });
}
addEventListener("online", sync);
function flag() {
  exam.flags[exam.i] = !exam.flags[exam.i];
  draw();
}
function draw(i = exam.i) {
  const moved = exam.i !== i;
  exam.i = i;
  try {
    localStorage.exam = JSON.stringify(exam);
  } catch {
    say("Penyimpanan browser penuh. Jangan tutup halaman ini.");
  }
  $("account").hidden = practiceOnly && !sales;
  $("menu").innerHTML = "";
  $("account").disabled = true;
  const { items, answers, flags } = exam,
    x = items[i],
    done = answers.filter(Number.isInteger).length;
  main.innerHTML = `<div class="exam-layout">
    <article class="question">
    <div class="row"><span class="chip ${x.type}">${x.type} · Soal ${i + 1} dari ${items.length}</span><span id="clock"></span></div>
    <progress max="${items.length}" value="${done}" aria-label="Soal terjawab"></progress>
    <h2>${rich(x.q)}</h2>
    ${x.options.map((o, j) => `<button class="choice ${answers[i] === j ? "picked" : ""}" aria-pressed="${answers[i] === j}" onclick="chooseAnswer(${j})"><b>${"ABCDE"[j]}</b>${rich(o)}</button>`).join("")}
    <div class="row exam-actions">
    ${i ? btn("← Kembali", "draw(" + (i - 1) + ")") : ""}
    ${btn(flags[i] ? "★ Ditandai" : "☆ Tandai", "flag()", flags[i] ? "flagged" : "")}
    ${i < items.length - 1 ? btn("Berikutnya →", "draw(" + (i + 1) + ")", "primary") : btn("Selesai", "finish()", "primary")}
    </div></article>
    <article class="navigator"><h3>Navigasi soal</h3>
    <p>${done} terjawab · ${items.length - done} kosong<br>${flags.filter(Boolean).length} ditandai</p>
    <div class="numbers">${items.map((_, k) => btn(k + 1, "draw(" + k + ")", "n " + (flags[k] ? "flagged " : answers[k] != null ? "picked " : "") + (i === k ? "now" : ""))).join("")}</div>
    ${btn("Kumpulkan jawaban", "finish()", "submit")}
    </article></div>`;
  if (moved) scrollTo(0, 0);
  if (exam.end > Date.now()) tick();
}
let submitting = false;
const session = () => JSON.parse(localStorage.session || "{}");
const key = () => "history-" + ((me.user && session().uid) || "guest");
async function finish(auto) {
  if (!exam || submitting) return;
  const left = exam.items.length - exam.answers.filter(Number.isInteger).length;
  if (
    !auto &&
    !(await ask(
      `Kumpulkan jawaban sekarang? ${left} soal belum dijawab dan ${exam.flags.filter(Boolean).length} soal ditandai.`,
      "Kumpulkan",
    ))
  )
    return;
  // Time can run out while the question is open.
  if (!exam || submitting) return;
  submitting = true;
  document.querySelector(".ask")?.remove();
  clearInterval(timer);
  const { title, items, id, answers } = exam,
    time = Date.now();
  let result;
  try {
    if (id) main.innerHTML = card("Mengirim jawaban…");
    result = id ? await submit(id, answers) : score(items, answers);
  } catch (e) {
    submitting = false;
    say(e.message);
    main.innerHTML = card(
      `<p class="error" role="alert">Jawaban belum terkirim. ${esc(e.message)}</p>` +
        btn("Coba lagi", "finish(true)") +
        btn("Tutup ujian", "closeTest()"),
    );
    return;
  }
  submitting = false;
  if (!id) {
    try {
      const entries = [
        { title, result, time },
        ...readList(exam.storageKey),
      ].slice(0, 30);
      localStorage[exam.storageKey] = JSON.stringify(entries);
    } catch {
      say("Penyimpanan browser penuh. Hasil ini tidak tersimpan.");
    }
  }
  closeTest();
  review({ title, result, time });
}
// The server may have scored the exam even if its reply was lost.
async function submit(id, answers) {
  const stored = async () =>
    (await api("me")).history.find((x) => x.id === id)?.result;
  if (exam.sent) {
    const result = await stored();
    if (result) return result;
  }
  exam.sent = true;
  localStorage.exam = JSON.stringify(exam);
  return api("finish", { id, answers });
}
function closeTest() {
  exam = null;
  delete localStorage.exam;
  $("account").disabled = false;
  page = "Beranda";
  nav();
  home();
}
const total = (r) => r.reduce((n, x) => n + x.value, 0);
// Nilai ambang batas kebutuhan umum menurut KepmenPANRB Nomor 674 Tahun 2026.
const thresholds = { TWK: 65, TIU: 80, TKP: 166 };
const sections = (result) =>
  types
    .map((type) => ({ type, items: result.filter((x) => x.type === type) }))
    .filter((x) => x.items.length)
    .map(({ type, items }) => ({
      type,
      value: total(items),
      max: items.length * 5,
      limit: result.length === 110 ? thresholds[type] : 0,
    }));
const passed = (scores) => scores.every((x) => x.value >= x.limit);
let shown;
function scoreBoard({ title, result, time }) {
  const scores = sections(result),
    sum = total(result),
    full = result.length === 110,
    ok = full && passed(scores),
    earlier = full
      ? attempts()
          .filter((x) => x.time < time)
          .map((x) => total(x.result))
      : [],
    best = Math.max(...earlier);
  return `<section class="hero score"><div>
    <p class="tag">${esc(title)}</p><h1>Skor SKD Anda</h1>
    ${full ? `<p class="status">${!earlier.length ? "Skor pertama Anda telah tercatat." : sum > best ? `Skor tertinggi baru, naik ${sum - best} poin dari ${best}.` : `Skor tertinggi Anda ${best}.`}</p><p class="stamp ${ok ? "" : "not"}">${ok ? "✓ Memenuhi" : "Belum memenuhi"} nilai ambang batas</p>` : ""}</div>
    ${ring(sum, sum / (result.length * 5), result.length * 5)}
    ${full ? `<div class="actions">${taskBtn("Bagikan skor", "await shareScore()", "go")}${btn("Kerjakan paket lain", "go('Gratis')", "secondary")}</div>` : ""}</section>
    <section class="band"><h2>Nilai per materi</h2><div class="gauges">${scores.map((x) => `<div class="${x.type}">${icon(x.type)}<h3>${x.type}</h3><p><b class="num">${x.value}</b> dari ${x.max}</p>${bar(x)}${full ? `<p class="${x.value >= x.limit ? "ok" : "low"}">${x.value >= x.limit ? "✓ Memenuhi" : `Kurang ${x.limit - x.value} poin`}</p><small>minimal ${x.limit}</small>` : ""}</div>`).join("")}</div>
    ${full ? "<small>Garis tegak pada batang adalah ambang batas kebutuhan umum menurut KepmenPANRB 674/2026. Ketiga nilai harus terpenuhi. Skor ini merupakan hasil latihan, bukan nilai resmi.</small>" : ""}</section>`;
}
// Draws the score as a portrait picture that can be posted or saved.
async function scoreImage({ result }) {
  const scores = sections(result),
    sum = total(result),
    canvas = document.createElement("canvas"),
    c = canvas.getContext("2d");
  canvas.width = 1080;
  canvas.height = 1350;
  const font = (size, weight = 800) =>
      `${weight} ${size}px "Plus Jakarta Sans", sans-serif`,
    write = (text, x, y, size, color, align = "left", weight) => {
      c.font = font(size, weight);
      c.fillStyle = color;
      c.textAlign = align;
      c.fillText(text, x, y);
    },
    box = (x, y, w, h, radius, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, radius);
      c.fill();
    },
    arc = (share, color) => {
      c.beginPath();
      c.arc(540, 480, 226, -Math.PI / 2, -Math.PI / 2 + share * 2 * Math.PI);
      c.lineWidth = 46;
      c.lineCap = "round";
      c.strokeStyle = color;
      c.stroke();
    };
  await document.fonts.load(font(40)).catch(() => {});
  box(0, 0, 1080, 1350, 0, "#1d63ed");
  write("Skor SKD Saya", 540, 150, 64, "#fff", "center");
  arc(1, "#ffffff38");
  if (sum) arc(sum / 550, "#ffc53d");
  write(sum, 540, 520, 168, "#fff", "center");
  write("dari 550", 540, 586, 42, "#dbe7ff", "center", 600);
  box(60, 790, 960, 350, 48, "#fff");
  const colors = { TWK: "#e2492f", TIU: "#1d63ed", TKP: "#0c8457" };
  scores.forEach((x, i) => {
    const y = 868 + i * 100;
    write(x.type, 110, y + 14, 40, colors[x.type]);
    box(250, y - 16, 520, 32, 16, "#e9eff9");
    box(
      250,
      y - 16,
      Math.max(32, (520 * x.value) / x.max),
      32,
      16,
      x.value ? colors[x.type] : "#e9eff9",
    );
    box(248 + (520 * x.limit) / x.max, y - 26, 5, 52, 2, "#14213d");
    write(x.value, 970, y + 18, 52, "#14213d", "right");
  });
  write("ASN L03P TIME", 60, 1240, 44, "#fff");
  write(
    "Hasil latihan, bukan nilai resmi",
    60,
    1290,
    28,
    "#dbe7ff",
    "left",
    500,
  );
  write("asnlo3p.my.id", 1020, 1240, 38, "#fff", "right", 700);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
async function shareScore() {
  const blob = await scoreImage(shown),
    file = new File([blob], "skor-skd.png", { type: "image/png" }),
    url = URL.createObjectURL(blob),
    box = document.createElement("div"),
    back = document.activeElement;
  box.className = "ask share";
  box.innerHTML = `<article role="dialog" aria-modal="true" aria-label="Gambar skor"><img alt="Skor SKD Saya ${total(shown.result)} dari 550" src="${url}">
    <div class="actions">${navigator.canShare?.({ files: [file] }) ? '<button class="primary" data-do="share">Bagikan</button>' : ""}<a class="button" download="skor-skd.png" href="${url}">Simpan gambar</a><button data-do="close">Tutup</button></div></article>`;
  const close = () => {
    box.remove();
    URL.revokeObjectURL(url);
    back?.isConnected && back.focus();
  };
  box.onclick = (e) => {
    const action = e.target.dataset?.do;
    if (action === "close" || e.target === box) close();
    // Closing the phone's share sheet is not an error.
    if (action === "share")
      navigator.share({ files: [file], text: "Skor SKD Saya" }).catch(() => {});
  };
  box.onkeydown = (e) => e.key === "Escape" && close();
  document.body.append(box);
  box.querySelector("button").focus();
}
function review(entry) {
  const { result } = (shown = entry);
  main.innerHTML =
    scoreBoard(entry) +
    '<section class="band"><h2>Pembahasan</h2>' +
    result
      .map((x, i) =>
        card(
          `<div class="row"><span class="chip ${esc(x.type)}">${esc(x.type)} · ${i + 1}</span><b class="${x.value === 5 ? "ok" : "low"}">+${x.value}</b></div><h3>${rich(x.q)}</h3><p>Jawaban Anda · ${rich(x.options[x.answer] || "Tidak dijawab")}</p><p class="best">Jawaban terbaik · ${rich(x.options[x.points.indexOf(5)])}</p><p>${esc(x.why)}</p>`,
        ),
      )
      .join("") +
    btn("Kembali ke beranda", "go('Beranda')") +
    "</section>";
  scrollTo(0, 0);
}
// Google Identity Services shows the accounts already signed in on this phone.
let googleScript;
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return (googleScript ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const stop = setTimeout(() => script.onerror(), 20000);
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      clearTimeout(stop);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(stop);
      script.remove();
      googleScript = null;
      reject(
        offline(
          "Tombol Google tidak dapat dimuat. Periksa koneksi, lalu coba lagi.",
        ),
      );
    };
    document.head.append(script);
  }));
}
async function enter(credential) {
  const box = $("google");
  if (box) box.innerHTML = '<p role="status">Memproses akun Google…</p>';
  try {
    localStorage.session = JSON.stringify(
      await api("google", { data: credential }),
    );
    window.google?.accounts?.id?.cancel();
    go("Langganan");
  } catch (e) {
    if (page === "Akun" || $("google")) failed("Akun", e);
    else say(e.message);
  }
}
async function signIn(current) {
  const [{ clientId }] = await Promise.all([api("config"), loadGoogle()]);
  if (!current()) return;
  if (!clientId) throw Error("Layanan masuk dengan Google belum tersedia.");
  main.innerHTML = card(
    '<h2>Masuk dengan Google</h2><p>Pilih akun Google yang terhubung dengan perangkat ini. Anda tidak perlu membuat kata sandi.</p><div id="google"></div><p><small>Nama Anda ditampilkan di grup pelanggan. Alamat email hanya terlihat oleh admin. Jika tombol tidak muncul, buka situs ini di Chrome.</small></p>',
  );
  const id = google.accounts.id;
  id.initialize({
    client_id: clientId,
    callback: (x) => enter(x.credential),
    auto_select: true,
    use_fedcm_for_prompt: true,
  });
  id.renderButton($("google"), {
    theme: "filled_blue",
    size: "large",
    text: "continue_with",
    locale: "id",
    width: Math.min(320, $("google").clientWidth),
  });
  id.prompt();
}
async function logout() {
  try {
    await api("logout");
  } finally {
    window.google?.accounts?.id?.disableAutoSelect();
    delete localStorage.session;
    me = {};
    reportOrders = [];
    historyList = [];
    go("Beranda");
  }
}
function failed(p, e) {
  main.innerHTML = card(
    `<h2>Halaman belum dapat dimuat</h2><p class="error" role="alert">${esc(e.message)}</p>` +
      btn("Coba lagi", `go('${p}')`, "primary") +
      " " +
      btn("Latihan gratis", "go('Gratis')"),
  );
}
async function go(p) {
  if (exam) return;
  scrollTo(0, 0);
  page = p;
  clearInterval(timer);
  nav();
  // Free practice never waits for the account server.
  if (p === "Beranda" || p === "Gratis") {
    p === "Gratis" ? freePage() : home();
    if (!practiceOnly && localStorage.session)
      api("me")
        .then((x) => {
          me = x;
        })
        .catch((e) => {
          if (!e.retry) say(e.message);
        })
        .finally(() => {
          if (page !== p || exam) return;
          nav();
          if (p === "Gratis" && me.packs?.some((x) => x.free)) freePage();
          if (p === "Beranda" && me.history?.length) home();
        });
    return;
  }
  main.innerHTML = '<p id="loading" role="status">Memuat…</p>';
  const visit = ++visits,
    slow = setTimeout(() => {
      if (visit === visits && $("loading"))
        $("loading").textContent = "Koneksi lambat, mohon tunggu…";
    }, 5000);
  try {
    await show(p, () => visit === visits && page === p && !exam);
  } catch (e) {
    if (visit === visits && page === p && !exam) failed(p, e);
  } finally {
    clearTimeout(slow);
  }
}
let visits = 0;
async function show(p, current) {
  if (!practiceOnly && localStorage.session)
    try {
      const x = await api("me");
      if (!localStorage.session) return;
      me = x;
    } catch (e) {
      // An expired session leads to the login form. A lost connection can be retried.
      if (e.retry && !["Riwayat", "Bantuan"].includes(p)) throw e;
      if (current()) say(e.message);
    }
  if (!current()) return;
  nav();
  if (p === "Riwayat") {
    historyList = [
      ...readList(key()),
      ...(me.history || []).filter((x) => x.result),
    ].sort((a, b) => b.time - a.time);
    main.innerHTML =
      '<section class="top"><h1>Riwayat ujian</h1><p>Hasil latihan tersimpan di browser ini.</p></section>' +
      (historyList.length
        ? `<ol class="rows history">${historyList
            .map(
              (x, i) =>
                `<li><b class="num">${total(x.result)}/${x.result.length * 5}</b><div><h3>${esc(x.title)}</h3><small>${date(x.time)}</small><p>${sections(
                  x.result,
                )
                  .map((y) => `<span>${y.type} ${y.value}${bar(y)}</span>`)
                  .join(
                    "",
                  )}</p></div>${btn("Pembahasan", "review(historyList[" + i + "])")}</li>`,
            )
            .join("")}</ol>`
        : card(
            "Belum ada hasil ujian. Kerjakan simulasi pertama Anda untuk mulai memantau perkembangan nilai.",
          ));
    return;
  }
  if (practiceOnly && (await accountPage(p, current))) return;
  if (p === "Bantuan" && practiceOnly) {
    main.innerHTML =
      card(
        "<h1>Ada yang dapat kami bantu?</h1><h3>Selama ujian</h3><p>Ketuk nomor soal untuk berpindah dan meninjau jawaban. Waktu tetap berjalan meskipun halaman ditutup, dan ujian dapat dilanjutkan di browser yang sama.</p><h3>Penilaian</h3><p>Setiap jawaban TWK dan TIU yang benar bernilai 5. Jawaban TKP bernilai 1 sampai 5. Soal yang tidak dijawab bernilai 0.</p><h3>Hasil dan pembahasan</h3><p>Halaman Riwayat menyimpan 30 hasil terakhir di browser ini, lengkap dengan pembahasannya.</p>" +
          `<div class="actions">${btn("Buka riwayat", "go('Riwayat')")}${whatsapp()}</div>`,
      ) + card(channel());
    return;
  }
  if (p === "Langganan") {
    const offer = me.user ? await api("offer") : null;
    if (!current()) return;
    price = offer?.price || price;
    return subscribePage(offer);
  }
  if (practiceOnly) return home();
  if (p === "Bantuan") {
    main.innerHTML =
      card(
        '<h1>Ada yang dapat kami bantu?</h1><input id="ask" placeholder="Ketik topik: ujian, akses, pembayaran, atau akun" oninput="quick()"><p id="reply"></p><div class="actions">' +
          ["Akses paket", "Pembayaran", "Ujian", "Akun"]
            .map((t) => btn(t, `$('ask').value='${t}';quick()`))
            .join(" ") +
          "</div>",
      ) +
      card(
        btn(
          "Hubungi admin",
          me.user ? "chat('" + session().uid + "')" : "go('Akun')",
          "primary",
        ) +
          (me.user
            ? ""
            : " Masuk dengan Google untuk mengirim pesan kepada admin."),
      ) +
      card(
        `<h3>WhatsApp admin</h3><p>0878-1473-6427</p>${whatsapp("Buka WhatsApp")}`,
      ) +
      card(channel());
    return;
  }
  if (!me.user) return signIn(current);
  if (p === "Akun") {
    main.innerHTML = card(
      `<h2>${esc(me.user)}</h2><p>${esc(me.email)}</p><div class="actions">` +
        (me.admin ? btn("Buka halaman admin", "go('Admin')", "primary") : "") +
        (me.premium ? btn("Buka komunitas", "go('Komunitas')") : "") +
        taskBtn("Keluar", "await logout()") +
        "</div>",
    );
    return;
  }
  if (p === "Komunitas")
    return me.premium
      ? chat("group")
      : (main.innerHTML = card(
          "Grup khusus pelanggan aktif. " +
            btn("Berlangganan", "go('Langganan')"),
        ));
  if (p === "Admin" && me.admin) {
    const r = await api("report");
    if (!current()) return;
    reportOrders = r.orders;
    const paid = r.orders.filter((x) => x.status === "Aktif");
    main.innerHTML =
      card(
        `<h2>Penerimaan terverifikasi</h2><h1>${money(paid.reduce((n, x) => n + x.price, 0))}</h1>${paid.length} pembayaran dari ${r.orders.length} transaksi<br>${btn("Unduh laporan CSV", "downloadReport()")}`,
      ) +
      card(
        "<h3>Pesan bantuan</h3>" +
          r.rooms
            .filter((x) => x.id !== "group")
            .map((x) => btn(x.user || x.id, `chat('${x.id}')`))
            .join(" "),
      ) +
      card(
        `<h3>Unggah semua paket</h3><p>Pilih berkas paket-berbayar.json. Paket yang sudah ada tidak diterbitkan dua kali. Pembelian terbuka setelah 15 paket berbayar tersedia.</p><input id="packs" type="file" aria-label="Berkas paket" accept=".json,application/json">${taskBtn("Terbitkan semua", "await publishAll()", "primary")}`,
      ) +
      card(
        `<h3>Generator soal</h3><p>Gunakan materi yang boleh dikirim ke Gemini. Periksa kunci dan pembahasan sebelum terbit.</p><select id="kind"><option value="pdf">PDF</option><option value="docx">Word DOCX</option><option value="form">Google Form</option><option value="drive">Google Drive</option><option value="sheet">Google Sheets</option></select><input id="file" type="file" accept=".pdf,.docx"><input id="source" placeholder="ID file Google">${taskBtn("Buat draf", "await generate()")} ${btn("Contoh format", "$('draft').value=JSON.stringify({title:'Latihan',items:bank},null,2)")}<textarea id="draft" placeholder="Tinjau JSON soal"></textarea><label><input id="free" type="checkbox"> Paket gratis untuk semua peserta terdaftar</label>${taskBtn("Terbitkan paket", "await publish()", "primary")}`,
      ) +
      orders(r.orders, true);
  }
}
let reportOrders = [];
function downloadReport() {
  const rows = [
    [
      "Transaksi",
      "Peserta",
      "Email",
      "Dibuat (UTC)",
      "Status",
      "Diverifikasi (UTC)",
      "Penerimaan (Rp)",
    ],
    ...reportOrders.map((row) => [
      row.id,
      row.user,
      row.email || "",
      new Date(row.time).toISOString(),
      row.status,
      row.verified ? new Date(row.verified).toISOString() : "",
      row.status === "Aktif" ? row.price : 0,
    ]),
  ];
  const csv = rows
    .map((row) =>
      row
        .map(
          (value) =>
            '"' +
            String(value)
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "laporan-asn-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function quick() {
  const q = $("ask").value.toLowerCase();
  $("reply").textContent = /kode|akses|aktiv|paket/.test(q)
    ? "Paket langganan terbuka otomatis pada akun Google pembeli setelah pembayaran diverifikasi admin, tanpa kode aktivasi. Akun yang belum berlangganan dapat menggunakan paket gratis."
    : /bayar|qris|bukti/.test(q)
      ? "Pindai QRIS di halaman Langganan, lalu unggah bukti pembayaran berformat JPG atau PNG."
      : /ujian|skor|waktu/.test(q)
        ? "Waktu dihitung sejak ujian dimulai. Pembahasan tersedia di halaman Riwayat."
        : /akun|masuk|sandi|google|gmail/.test(q)
          ? "Gunakan akun Google Anda untuk masuk. Masuk di perangkat baru akan mengakhiri sesi di perangkat sebelumnya."
          : "Silakan pilih topik atau hubungi admin.";
}
function orders(rows, admin) {
  return rows
    .sort((a, b) => b.time - a.time)
    .map((x) =>
      card(
        `<b>${esc(x.user)} · ${money(x.price)} · ${x.status}</b><p>${admin && x.email ? esc(x.email) + " · " : ""}${date(x.time)} · ${x.id}</p>` +
          (admin && x.status === "Menunggu"
            ? taskBtn("Lihat bukti", `await proof('${x.id}')`) +
              `<div id="p${x.id}"></div>`
            : !admin && x.status === "Menunggu"
              ? `<p>Paket langganan terbuka otomatis pada akun ini setelah pembayaran diverifikasi admin.</p>`
              : " "),
      ),
    )
    .join("");
}
// While a payment is pending, the buyer's page opens the packs by itself.
function waitApproval() {
  const pending = me.orders.find((x) => x.status === "Menunggu").id;
  clearInterval(timer);
  timer = setInterval(async () => {
    if (document.hidden || page !== "Langganan" || exam) return;
    const x = await api("me").catch(() => null);
    const status = x?.orders.find((o) => o.id === pending)?.status;
    if (!status || status === "Menunggu" || page !== "Langganan" || exam)
      return;
    me = x;
    if (status === "Aktif") {
      go("Langganan");
      say(
        "Pembayaran telah disetujui. Semua paket langganan kini dapat diakses.",
      );
    } else {
      go("Langganan");
      say(
        "Pembayaran belum dapat disetujui. Periksa bukti pembayaran, lalu kirim kembali.",
      );
    }
  }, 15000);
}
async function proof(id) {
  const data = await api("proof", { id });
  $("p" + id).innerHTML =
    `<img alt="Bukti pembayaran" src="${esc(data)}">` +
    ["approve", "reject"]
      .map((a) =>
        taskBtn(
          a === "approve" ? "Setujui" : "Tolak",
          `if(await ask('Apakah mutasi merchant sudah diperiksa? ${a === "approve" ? "Akses akan langsung diberikan kepada akun pembeli." : "Pembeli dapat mengirim ulang bukti pembayaran."}','${a === "approve" ? "Setujui" : "Tolak"}')){await api('${a}',{id:'${id}'});go('Admin')}`,
        ),
      )
      .join("");
}
function file(limit) {
  const f = $("file").files[0];
  if (!f || f.size > limit)
    throw Error("Pilih berkas maksimal " + limit / 1000 + " KB");
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(f);
  });
}
// Phone photos are often larger than the server accepts, so shrink them first.
async function receipt() {
  const f = $("file").files[0];
  if (!f || f.size <= 600000) return file(600000);
  const url = URL.createObjectURL(f),
    image = new Image();
  try {
    image.src = url;
    await image.decode().catch(() => {
      throw Error("Berkas tidak dapat dibaca. Pilih gambar JPG atau PNG.");
    });
    const canvas = document.createElement("canvas");
    for (const [side, quality] of [
      [2000, 0.85],
      [1600, 0.75],
      [1200, 0.7],
    ]) {
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length < 780000) return data;
    }
    throw Error(
      "Gambar terlalu besar. Pilih tangkapan layar yang lebih kecil.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function pay(price, until) {
  await api("pay", { price, until, data: await receipt() });
  go("Langganan");
}
async function generate() {
  const kind = $("kind").value,
    data = ["pdf", "docx"].includes(kind)
      ? (await file(4000000)).split(",")[1]
      : $("source").value.trim();
  say("Menyiapkan draf…");
  $("draft").value = JSON.stringify(
    await api("generate", { kind, data }),
    null,
    2,
  );
}
async function publish() {
  let data;
  try {
    data = JSON.parse($("draft").value);
  } catch {
    throw Error("Format JSON soal tidak terbaca. Periksa kembali drafnya.");
  }
  const free = $("free").checked;
  await api("publish", { data: { ...data, free } });
  go(free ? "Gratis" : "Langganan");
}
async function publishAll() {
  const f = $("packs").files[0];
  if (!f) throw Error("Pilih berkas paket terlebih dahulu.");
  const list = await f
    .text()
    .then(JSON.parse)
    .catch(() => null);
  if (
    !Array.isArray(list) ||
    !list.length ||
    !list.every((x) => x?.title && Array.isArray(x.items))
  )
    throw Error("Berkas paket tidak dapat dibaca. Pilih berkas yang benar.");
  // Titles already on the server are skipped, so a broken upload can be repeated.
  const have = new Set((await api("me")).packs.map((x) => x.title));
  for (const [i, x] of list.entries()) {
    if (have.has(x.title)) continue;
    say(`Menerbitkan paket ${i + 1} dari ${list.length}…`);
    await api("publish", {
      data: { title: x.title, items: x.items, free: x.free === true },
    });
  }
  await go("Langganan");
  say(`${list.length} paket telah tersedia.`);
}
function chat(id) {
  clearInterval(timer);
  room = id;
  main.innerHTML = card(
    `<h2>${id === "group" ? "Grup pelanggan" : "Bantuan admin"}</h2><div id="posts">Memuat…</div><form onsubmit="event.preventDefault();task(this.lastElementChild,()=>refresh($('message').value))"><input id="message" required maxlength="500" placeholder="Tulis pesan"><button class="primary">Kirim</button></form>`,
  );
  const load = () =>
    refresh().catch((e) => {
      const target = $("posts");
      if (!e.retry) return say(e.message);
      if (target && room === id && !target.querySelector("b"))
        target.innerHTML = `<p class="error" role="alert">${esc(e.message)}</p>${btn("Coba lagi", `chat('${id}')`)}`;
    });
  load();
  timer = setInterval(load, 6000);
}
async function refresh(message) {
  const target = $("posts"),
    rows = await api("chat", { room, message });
  if (target !== $("posts")) return;
  target.innerHTML = rows
    .map(
      (x) =>
        `<b>${esc(x.user)}</b> <small>${date(x.time)}</small><p>${esc(x.message)}</p>`,
    )
    .join("");
  if (message) $("message").value = "";
}
if (practiceOnly) accountStart();
if (exam && (!practiceOnly || !exam.id)) {
  begin(exam);
  if (!practiceOnly && localStorage.session)
    api("me").then(
      (x) => {
        me = x;
      },
      () => {},
    );
  sync();
} else {
  exam = null;
  go(
    { "#gratis": "Gratis", "#langganan": "Langganan" }[location.hash] ||
      "Beranda",
  );
}
