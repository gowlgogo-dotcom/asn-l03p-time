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
  date = (n) => new Date(n).toLocaleString("id-ID");
const btn = (name, call, c = "") =>
  `<button class="${c}" onclick="${call}">${esc(name)}</button>`;
const card = (s) => "<article>" + s + "</article>",
  types = ["TWK", "TIU", "TKP"],
  names = [
    "Tes Wawasan Kebangsaan",
    "Tes Intelegensia Umum",
    "Tes Karakteristik Pribadi",
  ];
let me = {},
  historyList = [],
  exam = JSON.parse(localStorage.exam || "null"),
  timer,
  page,
  notice,
  room;
function say(s) {
  $("toast").textContent = s;
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").textContent = ""), 4500);
}
window.onunhandledrejection = (e) => say(e.reason.message);
async function api(action, p = {}) {
  if (practiceOnly) throw Error("Fitur ini memerlukan server akun.");
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...JSON.parse(localStorage.session || "{}"),
      action,
      ...p,
    }),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error(
      "Server Firebase belum terhubung. Latihan gratis tetap tersedia.",
    );
  const x = await r.json();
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
  $("account").hidden = practiceOnly;
  $("account").textContent = me.user || "Masuk";
  $("menu").innerHTML = [
    "Beranda",
    ...(practiceOnly ? [] : ["Paket saya"]),
    "Riwayat",
    ...(practiceOnly ? [] : ["Transaksi", "Komunitas"]),
    "Bantuan",
    ...(me.admin ? ["Admin"] : []),
  ]
    .map((n) => btn(n, `go('${n}')`, page === n ? "active" : ""))
    .join("");
}
const illustration = `<svg viewBox="0 0 440 280" aria-hidden="true"><circle cx="251" cy="172" r="142" fill="#2860ae"/><circle cx="319" cy="87" r="37" fill="#ffd083"/><path fill="#457ac2" d="M0 280Q50 152 135 218T440 134V280"/><path fill="#133b77" d="M0 280Q135 202 235 240T440 191V280"/><path stroke="#e9efff" stroke-width="3" d="M208 100V21"/><path fill="#fa5360" d="M209 22q20 -8 49 2v16h-49"/><path fill="white" d="M209 38q20 -8 49 2v15q-29 -10 -49 -2"/><path fill="#9dbfea" d="M55 264V160H360V264"/><path fill="#193f77" d="M69 177h276v76H69"/><path stroke="#e1ecff" stroke-width="15" d="M81 171v80m36 0v-80m182 0v80m36 0v-80"/><path fill="#103161" d="M119 144H297V260H119"/><path stroke="#f1f6ff" stroke-width="20" d="M139 145v106m46 0V145m46 0v106m46 0V145"/><path fill="#fff" d="M96 152v-14L208 78l112 60v14"/><path fill="#739cda" d="M123 136l85-46 85 46"/><circle fill="#ffd083" cx="208" cy="119" r="10"/><path fill="#c5dbfa" d="M111 250h194v10h16v10h15v10H80v-10h15v-10h16"/></svg>`;
function home() {
  main.innerHTML = `<section class="hero">${illustration}
    <small>SIMULASI GRATIS &nbsp; • &nbsp; SKD CPNS</small>
    <h1>Latihan SKD terpadu</h1>
    <p>Kerjakan 30 soal TWK, 35 TIU, dan 45 TKP dalam 100 menit. Lihat nilai dan pembahasan setelah selesai.</p>
    <div class="actions">${btn("Mulai simulasi  →", "fullExam()")}${btn("Latihan cepat · 9 menit", "start()", "secondary")}</div>
    </section>
    <div class="row"><h2>Latihan per materi</h2>${btn("Lihat riwayat", "go('Riwayat')")}</div>
    <div class="grid">${types.map((t, i) => card(`<div class="row"><span class="chip">${t}</span><small>3 soal · 3 menit</small></div><h3>${names[i]}</h3>${btn("Mulai latihan", `start('${t}')`)}`)).join("")}</div>
    <small>Soal latihan mandiri, bukan soal resmi BKN. Hasil latihan gratis tersimpan di browser ini.</small>`;
}
function fullExam() {
  begin({
    items: simulation(),
    title: "Simulasi SKD · 110 soal",
    end: Date.now() + 100 * 60000,
  });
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
  const { id, answers } = exam;
  const revision = ++exam.revision;
  draw();
  if (id)
    api("save", { id, answers, revision }).catch(() => {
      if (exam?.id === id)
        say(
          "Jawaban ada di perangkat ini. Sinkronisasi gagal, periksa koneksi.",
        );
    });
}
function flag() {
  exam.flags[exam.i] = !exam.flags[exam.i];
  draw();
}
function draw(i = exam.i) {
  const moved = exam.i !== i;
  exam.i = i;
  localStorage.exam = JSON.stringify(exam);
  $("account").hidden = practiceOnly;
  $("menu").innerHTML = "";
  $("account").disabled = true;
  const { items, answers, flags } = exam,
    x = items[i],
    done = answers.filter(Number.isInteger).length;
  main.innerHTML = `<div class="exam-layout">
    <article class="question">
    <div class="row"><span class="chip">${x.type} · Soal ${i + 1} dari ${items.length}</span><span id="clock"></span></div>
    <progress max="${items.length}" value="${done}" aria-label="Soal terjawab"></progress>
    <h2>${esc(x.q)}</h2>
    ${x.options.map((o, j) => `<button class="choice ${answers[i] === j ? "picked" : ""}" aria-pressed="${answers[i] === j}" onclick="chooseAnswer(${j})"><b>${"ABCDE"[j]}</b>${esc(o)}</button>`).join("")}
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
const key = () => "history-" + (me.user || "guest");
async function finish(auto) {
  if (!exam || submitting) return;
  const left = exam.items.length - exam.answers.filter(Number.isInteger).length;
  if (
    !auto &&
    !confirm(
      `Kumpulkan sekarang? ${left} soal kosong dan ${exam.flags.filter(Boolean).length} ditandai.`,
    )
  )
    return;
  submitting = true;
  clearInterval(timer);
  const { title, items, id, answers } = exam;
  let result;
  try {
    result = id ? await api("finish", { id, answers }) : score(items, answers);
  } catch (e) {
    submitting = false;
    say(e.message);
    main.innerHTML = card(
      "Jawaban belum terkirim. " +
        btn("Coba lagi", "finish(true)") +
        btn("Tutup ujian", "closeTest()"),
    );
    return;
  }
  submitting = false;
  if (!id) {
    try {
      const entries = [
        { title, result, time: Date.now() },
        ...JSON.parse(localStorage[exam.storageKey] || "[]"),
      ].slice(0, 30);
      localStorage[exam.storageKey] = JSON.stringify(entries);
    } catch {
      say("Penyimpanan browser penuh. Hasil ini tidak tersimpan.");
    }
  }
  closeTest();
  review({ title, result });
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
function review({ title, result }) {
  main.innerHTML =
    card(
      `<small>HASIL LATIHAN · ${esc(title)}</small><h1>${total(result)} / ${result.length * 5}</h1>` +
        types
          .map((t) => t + " " + total(result.filter((x) => x.type === t)))
          .join("　"),
    ) +
    "<h2>Pembahasan</h2>" +
    result
      .map((x, i) =>
        card(
          `<small>${esc(x.type)}</small><br><b>${i + 1}. ${esc(x.q)}</b><p>Jawabanmu · ${esc(x.options[x.answer] || "Kosong")} (+${x.value})</p><b>Jawaban terbaik · ${esc(x.options[x.points.indexOf(5)])}</b><p>${esc(x.why)}</p>`,
        ),
      )
      .join("") +
    btn("Kembali ke beranda", "go('Beranda')");
  scrollTo(0, 0);
}
async function login(action) {
  localStorage.session = JSON.stringify(
    await api(action, {
      user: $("user").value.trim().toLowerCase(),
      password: $("pass").value,
    }),
  );
  await go("Paket saya");
}
async function logout() {
  try {
    await api("logout");
  } finally {
    delete localStorage.session;
    me = {};
    reportOrders = [];
    historyList = [];
    go("Beranda");
  }
}
async function go(p) {
  if (exam) return;
  scrollTo(0, 0);
  page = p;
  clearInterval(timer);
  nav();
  main.innerHTML = "<p>Memuat…</p>";
  if (!practiceOnly && localStorage.session)
    try {
      me = await api("me");
    } catch (e) {
      say(e.message);
      me = {};
    }
  if (page !== p) return;
  nav();
  if (p === "Beranda") return home();
  if (p === "Riwayat") {
    historyList = [
      ...JSON.parse(localStorage[key()] || "[]"),
      ...(me.history || []).filter((x) => x.result),
    ].sort((a, b) => b.time - a.time);
    main.innerHTML =
      "<h2>Riwayat ujian</h2><p>Latihan gratis tersimpan di browser ini.</p>" +
      (historyList
        .map((x, i) =>
          card(
            `<div class="row"><b>${esc(x.title)} · ${total(x.result)}/${x.result.length * 5}</b><small>${date(x.time)}</small>${btn("Pembahasan", "review(historyList[" + i + "])")}</div>`,
          ),
        )
        .join("") || card("Belum ada hasil ujian."));
    return;
  }
  if (p === "Bantuan" && practiceOnly) {
    main.innerHTML = card(
      "<h2>Bantuan latihan</h2><p>Gunakan nomor soal untuk berpindah dan memeriksa jawaban. Waktu terus berjalan jika halaman ditutup. Buka kembali di browser yang sama untuk melanjutkan.</p><p>Jawaban TWK dan TIU yang benar bernilai 5. Bobot TKP berkisar dari 1 hingga 5. Soal kosong bernilai 0.</p><p>Browser ini menyimpan 30 hasil terakhir. Buka Riwayat untuk membaca pembahasan.</p>" +
        btn("Buka riwayat", "go('Riwayat')"),
    );
    return;
  }
  if (practiceOnly) return home();
  if (p === "Bantuan") {
    main.innerHTML =
      card(
        '<h2>Smart Quick Chat</h2><input id="ask" placeholder="Tanyakan tentang ujian, kode, pembayaran, akun…" oninput="quick()"><p id="reply"></p>' +
          ["Kode akses", "Pembayaran", "Ujian", "Akun"]
            .map((t) => btn(t, `$('ask').value='${t}';quick()`))
            .join(" "),
      ) +
      card(
        btn(
          "Hubungi admin",
          me.user
            ? "chat('" + JSON.parse(localStorage.session).uid + "')"
            : "go('Akun')",
          "primary",
        ) + (me.user ? "" : " Masuk untuk mengirim pesan."),
      );
    return;
  }
  if (!me.user || p === "Akun") {
    main.innerHTML = me.user
      ? card("Masuk sebagai " + esc(me.user) + " " + btn("Keluar", "logout()"))
      : card(
          `<h2>Masuk atau daftar</h2><p>Gunakan 4–24 huruf kecil, angka atau garis bawah. Sandi minimal 8 karakter.</p><label>Username<input id="user" autocomplete="username"></label><label>Kata sandi<input id="pass" type="password" autocomplete="current-password"></label><br><br>${btn("Masuk", "login('login')", "primary")} ${btn("Daftar", "login('register')")} ${btn("Pemulihan admin", "api('recover').then(say)")}`,
        );
    return;
  }
  if (p === "Paket saya") {
    main.innerHTML =
      "<h2>Folder paket SKD</h2>" +
      (me.premium
        ? card(me.admin ? "Administrator" : "Aktif hingga " + date(me.until)) +
          (me.packs
            .map((x) =>
              card(
                `<div class="row"><b>${esc(x.title)}</b>${btn("Mulai ujian", `api('start',{id:'${x.id}'}).then(begin)`, "primary")}</div>`,
              ),
            )
            .join("") || card("Belum ada paket terbit."))
        : card(
            "Akses khusus pelanggan. " +
              btn("Lihat transaksi", "go('Transaksi')"),
          ));
  }
  if (p === "Komunitas")
    return me.premium
      ? chat("group")
      : (main.innerHTML = card(
          "Grup khusus pelanggan aktif. " +
            btn("Berlangganan", "go('Transaksi')"),
        ));
  if (p === "Transaksi") {
    const o = await api("offer");
    if (page !== p) return;
    main.innerHTML =
      card(
        "<h2>Langganan SKD</h2>" +
          (o
            ? `<p>${money(o.price)} · ${o.days} hari. Pindai QRIS kemudian unggah bukti transfer.</p><img alt="QRIS merchant" src="${esc(o.url)}"><input type="file" id="file" accept="image/png,image/jpeg">${btn("Kirim bukti", `pay(${o.price},${o.days})`, "primary")}`
            : "Pembayaran belum dibuka."),
      ) + orders(me.orders, false);
  }
  if (p === "Admin" && me.admin) {
    const r = await api("report");
    if (page !== p) return;
    reportOrders = r.orders;
    const paid = r.orders.filter((x) =>
      ["Aktif", "Disetujui"].includes(x.status),
    );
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
        `<h3>Generator soal</h3><p>Gunakan materi yang boleh dikirim ke Gemini. Periksa kunci dan pembahasan sebelum terbit.</p><select id="kind"><option value="pdf">PDF</option><option value="docx">Word DOCX</option><option value="form">Google Form</option><option value="drive">Google Drive</option><option value="sheet">Google Sheets</option></select><input id="file" type="file" accept=".pdf,.docx"><input id="source" placeholder="ID file Google">${btn("Buat draf", "generate()")} ${btn("Contoh format", "$('draft').value=JSON.stringify({title:'Latihan',items:bank},null,2)")}<textarea id="draft" placeholder="Tinjau JSON soal"></textarea>${btn("Terbitkan paket", "publish()", "primary")}`,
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
      "Dibuat (UTC)",
      "Status",
      "Diverifikasi (UTC)",
      "Penerimaan (Rp)",
    ],
    ...reportOrders.map((row) => [
      row.id,
      row.user,
      new Date(row.time).toISOString(),
      row.status,
      row.verified ? new Date(row.verified).toISOString() : "",
      ["Aktif", "Disetujui"].includes(row.status) ? row.price : 0,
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
  $("reply").textContent = /kode|akses|aktiv/.test(q)
    ? "Setelah disetujui, salin kode dan aktifkan di Transaksi. Kode berlaku sekali."
    : /bayar|qris|bukti/.test(q)
      ? "Pindai QRIS di Transaksi dan unggah JPG atau PNG maksimal 600 KB."
      : /ujian|skor|waktu/.test(q)
        ? "Waktu berjalan sejak ujian dimulai. Buka Riwayat untuk melihat pembahasan."
        : /akun|masuk|sandi/.test(q)
          ? "Login baru mengakhiri sesi sebelumnya. Jangan bagikan sandi."
          : "Pilih topik atau hubungi admin.";
}
function orders(rows, admin) {
  return rows
    .sort((a, b) => b.time - a.time)
    .map((x) =>
      card(
        `<b>${esc(x.user)} · ${money(x.price)} · ${x.status}</b><p>${date(x.time)} · ${x.id}</p>` +
          (admin && x.status === "Menunggu"
            ? btn("Lihat bukti", `proof('${x.id}')`) +
              `<div id="p${x.id}"></div>`
            : !admin && x.status === "Disetujui"
              ? `Kode <b>${x.code}</b><input id="c${x.id}" placeholder="Tempel kode">${btn("Aktifkan", `api('activate',{id:'${x.id}',data:$('c${x.id}').value.trim()}).then(()=>go('Paket saya'))`)}`
              : " "),
      ),
    )
    .join("");
}
async function proof(id) {
  const data = await api("proof", { id });
  $("p" + id).innerHTML =
    `<img alt="Bukti pembayaran" src="${esc(data)}">` +
    ["approve", "reject"]
      .map((a) =>
        btn(
          a === "approve" ? "Setujui" : "Tolak",
          `if(confirm('Konfirmasi keputusan setelah memeriksa mutasi?'))api('${a}',{id:'${id}'}).then(()=>go('Admin'))`,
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
async function pay(price, days) {
  await api("pay", { price, days, data: await file(600000) });
  go("Transaksi");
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
  await api("publish", { data: JSON.parse($("draft").value) });
  go("Paket saya");
}
function chat(id) {
  clearInterval(timer);
  room = id;
  main.innerHTML = card(
    `<h2>${id === "group" ? "Grup pelanggan" : "Bantuan admin"}</h2><div id="posts"></div><form onsubmit="event.preventDefault();refresh($('message').value)"><input id="message" required maxlength="500" placeholder="Tulis pesan"><button class="primary">Kirim</button></form>`,
  );
  refresh();
  timer = setInterval(() => refresh(), 6000);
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
const recovery = new URLSearchParams(location.search);
async function resetAdmin() {
  const message = await api("resetAdmin", {
    data: recovery.get("oobCode"),
    password: $("newpass").value,
  });
  delete localStorage.session;
  say(message);
  go("Akun");
}
if (
  !practiceOnly &&
  recovery.get("mode") === "signIn" &&
  recovery.has("oobCode")
) {
  history.replaceState(null, "", "/");
  main.innerHTML = card(
    '<h2>Pemulihan admin</h2><label>Sandi baru (minimal 8 karakter)<input type="password" autocomplete="new-password" id="newpass"></label>' +
      btn("Simpan sandi", "resetAdmin()", "primary"),
  );
} else if (exam && (!practiceOnly || !exam.id)) {
  begin(exam);
  if (!practiceOnly && localStorage.session)
    api("me").then((x) => {
      me = x;
    });
} else {
  exam = null;
  go("Beranda");
}
