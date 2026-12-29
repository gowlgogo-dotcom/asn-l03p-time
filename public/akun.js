// Accounts and subscriptions without a server: Google sign-in and Firestore, both on the free plan.
// firestore.rules decides who may read what. Nothing in this file is a secret or a lock.
const accountId = (email) => {
  const [name, domain] = email.trim().toLowerCase().split("@");
  return ["gmail.com", "googlemail.com"].includes(domain)
    ? name.split("+")[0].replaceAll(".", "") + "@gmail.com"
    : name + "@" + domain;
};
const store = {
  app: null,
  async load(name) {
    const src = `/__/firebase/11.10.0/firebase-${name}-compat.js`;
    if (document.querySelector(`script[src="${src}"]`)?.dataset.done) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve((s.dataset.done = "1"));
      s.onerror = () => {
        s.remove();
        reject(offline("Login Google belum dapat dimuat. Periksa koneksi."));
      };
      document.head.append(s);
    });
  },
  // Resolves when the browser knows whether someone is signed in.
  auth() {
    return (this.app ||= (async () => {
      this.config ||= await this.settings();
      await this.load("app");
      await this.load("auth");
      if (!firebase.apps.length) firebase.initializeApp(this.config);
      const auth = firebase.auth();
      auth.languageCode = "id";
      await new Promise((resolve) => {
        const stop = auth.onAuthStateChanged(() => {
          resolve();
          setTimeout(() => stop());
        });
      });
      return auth;
    })().catch((e) => {
      this.app = null;
      throw e;
    }));
  },
  async settings() {
    const r = await fetch("/__/firebase/init.json", {
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw offline("Layanan akun belum tersedia.");
    return r.json();
  },
  async user() {
    if (!localStorage["asn-akun"]) return null;
    return (await this.auth()).currentUser;
  },
  async login() {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await (await this.auth()).signInWithPopup(provider);
    } catch (e) {
      throw Error(
        {
          "auth/popup-closed-by-user": "Proses masuk dibatalkan.",
          "auth/cancelled-popup-request": "Proses masuk dibatalkan.",
          "auth/popup-blocked":
            "Browser memblokir jendela Google. Izinkan pop-up, lalu coba lagi.",
          "auth/network-request-failed":
            "Tidak dapat terhubung ke Google. Periksa koneksi, lalu coba lagi.",
        }[e.code] ||
          "Login Google belum berhasil. Buka situs ini melalui Chrome, lalu coba lagi.",
      );
    }
  },
  async logout() {
    await (await this.auth()).signOut();
  },
  async call(path, options = {}) {
    this.config ||= await this.settings();
    const user = await this.user();
    let r;
    try {
      r = await fetch(
        `https://firestore.googleapis.com/v1/projects/${this.config.projectId}/databases/(default)/documents/${path}${path.includes("?") ? "&" : "?"}key=${this.config.apiKey}`,
        {
          ...options,
          headers: user
            ? { Authorization: "Bearer " + (await user.getIdToken()) }
            : {},
          signal: AbortSignal.timeout(options.method ? 60000 : 20000),
        },
      );
    } catch {
      throw offline(
        "Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.",
      );
    }
    if (r.status === 404) return null;
    if (r.status === 429)
      throw offline("Layanan sedang penuh. Coba lagi beberapa saat lagi.");
    if (!r.ok)
      throw Object.assign(Error("Akun ini tidak memiliki akses."), {
        denied: true,
      });
    return r.json();
  },
  read(doc) {
    return Object.fromEntries(
      Object.entries(doc.fields || {}).map(([k, v]) => [
        k,
        "timestampValue" in v
          ? Date.parse(v.timestampValue)
          : "integerValue" in v
            ? Number(v.integerValue)
            : Object.values(v)[0],
      ]),
    );
  },
  async get(path) {
    const doc = await this.call(path);
    return doc && this.read(doc);
  },
  async list(name) {
    const rows = [];
    let next = "";
    do {
      const x = await this.call(
        `${name}?pageSize=300${next && "&pageToken=" + encodeURIComponent(next)}`,
      );
      rows.push(...(x?.documents || []).map((d) => this.read(d)));
      next = x?.nextPageToken || "";
    } while (next);
    return rows;
  },
  // Writes only the given fields. A Date is stored as a time, so the rules can compare it.
  async set(path, data) {
    const fields = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [
        k,
        v instanceof Date
          ? { timestampValue: v.toISOString() }
          : typeof v === "number"
            ? { integerValue: String(v) }
            : typeof v === "boolean"
              ? { booleanValue: v }
              : { stringValue: v },
      ]),
    );
    await this.call(
      `${path}?${Object.keys(data)
        .map((k) => "updateMask.fieldPaths=" + k)
        .join("&")}`,
      { method: "PATCH", body: JSON.stringify({ fields }) },
    );
  },
};

const paidPacks = 15;
// The public sales settings: price, last day and how many packs are uploaded. Null until set up.
let sales = null,
  salesLoad;
const selling = () =>
  !!sales && sales.paket >= paidPacks && Date.now() < sales.sampai;
function loadSales() {
  return (salesLoad ||= store
    .get("situs/langganan")
    .then((x) => {
      sales = x;
      if (x) price = x.harga;
    })
    .catch(() => {
      salesLoad = null;
    }));
}
async function loadAccount() {
  const user = sales && (await store.user());
  if (!user) return (me = {});
  const id = accountId(user.email),
    [buyer, admin] = await Promise.all([
      store.get("pembeli/" + id),
      store.get("admin/" + id),
    ]);
  me = {
    user: user.displayName || user.email,
    email: user.email,
    admin: !!admin,
    premium: !!buyer?.aktif && Date.now() < sales.sampai,
    until: sales.sampai,
  };
}
async function accountStart() {
  await loadSales();
  if (!sales) return;
  await loadAccount().catch(() => {});
  if (exam) return;
  nav();
  if (page === "Beranda") home();
}
async function accountLogin() {
  await store.login();
  localStorage["asn-akun"] = "1";
  await go("Langganan");
}
async function accountLogout() {
  await store.logout();
  delete localStorage["asn-akun"];
  me = {};
  go("Beranda");
}
const loginBtn = (c = "primary") =>
  taskBtn("Masuk dengan Google", "await accountLogin()", c);

// Returns false for pages that do not need an account.
async function accountPage(p, current) {
  if (!["Langganan", "Akun", "Admin"].includes(p)) return false;
  await loadSales();
  if (sales) await loadAccount();
  if (!current()) return true;
  nav();
  if (!sales) return p === "Langganan" ? (buyPage(), true) : false;
  // The sign-in window only opens reliably when its script is ready before the tap.
  if (!me.user) await store.auth().catch(() => {});
  if (!current()) return true;
  if (p === "Langganan") buyPage();
  else if (!me.user)
    main.innerHTML = card(
      `<h1>Masuk ke akun Anda</h1><p>Gunakan akun Google yang alamat Gmail-nya dikirim kepada admin saat pembelian. Paket gratis tidak memerlukan akun.</p>${loginBtn()}`,
    );
  else if (p === "Admin" && me.admin) await adminPage(current);
  else
    main.innerHTML = card(
      `<h2>${esc(me.user)}</h2><p>${esc(me.email)}</p><p>${me.admin ? "Anda masuk sebagai administrator." : me.premium ? `Langganan aktif hingga ${day(me.until)}.` : "Akun ini belum berlangganan."}</p><div class="actions">${me.admin ? btn("Buka halaman admin", "go('Admin')", "primary") : btn(me.premium ? "Buka paket Anda" : "Lihat langganan", "go('Langganan')", "primary")}${taskBtn("Keluar", "await accountLogout()")}</div>`,
    );
  return true;
}
function buyPage() {
  const open = me.premium || me.admin;
  const status = me.admin
    ? "Anda masuk sebagai administrator. Semua paket dapat diakses."
    : me.premium
      ? `Langganan aktif hingga ${day(me.until)}.`
      : !selling()
        ? "Pembelian belum dibuka. Untuk saat ini, Anda dapat mencoba 5 Soal HOTS dari setiap paket."
        : me.user
          ? "Akun ini belum berlangganan. Ikuti langkah pembelian di bawah."
          : "Sudah membeli? Masuk dengan akun Google yang Anda daftarkan.";
  main.innerHTML = `<section class="top paid"><h1>${icon("Langganan")}Paket langganan</h1>
    <b class="num">${money(price)}</b>
    <p>Sekali bayar untuk 15 simulasi lengkap berisi 1.650 soal beserta pembahasannya.${selling() ? ` Akses berlaku sampai SKD selesai, ${day(sales.sampai)}.` : ""}</p>
    <p class="status">${status}</p>
    ${me.admin ? btn("Buka halaman admin", "go('Admin')", "gold") : selling() && !me.user ? loginBtn("gold") : ""}</section>
    ${
      open
        ? `<section class="band"><h2>Paket Anda</h2>${
            sales.paket
              ? `<ol class="rows">${Array.from(
                  { length: sales.paket },
                  (_, i) => i + 1,
                )
                  .map(
                    (n) =>
                      `<li><b class="num">${n}</b><div><h3>Paket SKD ${n}</h3><small>110 soal, 100 menit</small>${packBest("Paket SKD " + n)}</div>${taskBtn("Mulai paket " + n, `await paidPack(${n})`, "primary")}</li>`,
                  )
                  .join("")}</ol>`
              : "<p>Belum ada paket yang diunggah.</p>"
          }</section>`
        : selling()
          ? `<section class="band"><h2>Cara membeli</h2>
    <ol class="rows steps">
    <li><b class="num">1</b><div><h3>Bayar ${money(price)} melalui QRIS</h3><p>Pindai kode ini, atau simpan gambarnya lalu pilih dari galeri di aplikasi pembayaran Anda. Pastikan nama penerima <b>GLOBAL GO</b> dan masukkan nominal <b>${money(price)}</b>.</p>
    <img class="qris" alt="QRIS GLOBAL GO, NMID ID1026579198288" src="qris.jpg"><a class="button" target="_blank" download="qris-asn-l03p.jpg" href="qris.jpg">Simpan gambar QRIS</a></div></li>
    <li><b class="num">2</b><div><h3>Kirim bukti lewat WhatsApp</h3><p>Isi alamat Gmail yang akan dipakai untuk berlatih. Setelah WhatsApp terbuka, lampirkan tangkapan layar bukti transfer.</p>
    <label for="gmail">Alamat Gmail</label><input id="gmail" type="email" inputmode="email" autocomplete="email" placeholder="nama@gmail.com" value="${esc(me.email || "")}">
    ${taskBtn("Kirim ke WhatsApp admin", "sendProof()", "primary")}</div></li>
    <li><b class="num">3</b><div><h3>Masuk dan mulai berlatih</h3><p>Setelah pembayaran diperiksa, admin membuka 15 paket untuk Gmail tersebut. ${me.user ? "Ketuk tombol di bawah untuk memeriksa akses Anda." : "Masuk dengan akun yang sama untuk mengerjakannya."}</p>
    ${me.user ? taskBtn("Periksa akses", "await checkAccess()") : loginBtn("")}</div></li>
    </ol></section>`
          : ""
    }
    ${open ? "" : hotHome()}
    ${me.admin ? "" : `<section class="band"><h2>Butuh bantuan?</h2><p>Admin kami siap menjawab pertanyaan Anda melalui WhatsApp di nomor 0878-1473-6427.</p>${whatsapp()}</section>`}`;
}
const emailPattern = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
function sendProof() {
  const text = $("gmail").value.trim();
  if (text.match(emailPattern)?.[0] !== text)
    throw Error("Tulis alamat Gmail yang lengkap, misalnya nama@gmail.com.");
  window.open(
    adminChat(
      `Halo Admin ASN L03P TIME, saya sudah membayar ${money(price)} untuk 15 paket SKD.\n\nGmail: ${text}\n\nBerikut bukti transfernya.`,
    ),
    "_blank",
    "noopener",
  );
}
async function checkAccess() {
  await loadAccount();
  if (!me.premium)
    throw Error(
      "Akses belum dibuka. Admin akan membukanya setelah pembayaran diperiksa.",
    );
  await go("Langganan");
  say("Langganan Anda sudah aktif. Selamat berlatih.");
}
async function paidPack(n) {
  const x = await store.get("paket/" + n);
  if (!x) throw Error("Paket belum tersedia.");
  if (exam || page !== "Langganan") return;
  begin({
    items: JSON.parse(x.isi).map(shuffled),
    title: `Paket SKD ${n} · 110 soal`,
    end: Date.now() + 100 * 60000,
  });
}

// Admin: paste the buyer's message, tap once.
async function adminPage(current) {
  const buyers = (await store.list("pembeli")).sort(
    (a, b) => b.waktu - a.waktu,
  );
  if (!current()) return;
  const active = buyers.filter((x) => x.aktif).length;
  main.innerHTML =
    `<section class="top"><h1>Halaman admin</h1><p>${selling() ? "Pembelian terbuka." : sales.paket < paidPacks ? "Pembelian belum terbuka. Unggah 15 paket terlebih dahulu." : "Pembelian ditutup karena masa akses sudah berakhir."}</p></section>` +
    card(
      `<h2>Beri akses</h2><p>Tempel pesan WhatsApp dari pembeli atau alamat Gmail-nya. Periksa dahulu bahwa uangnya sudah masuk.</p><textarea id="buyer" class="short" aria-label="Pesan atau Gmail pembeli" placeholder="nama@gmail.com"></textarea>${taskBtn("Beri akses", "await grant()", "primary")}<div id="granted" role="status"></div>`,
    ) +
    card(
      `<h2>${active} pembeli aktif</h2>${buyers.length ? `<ul class="rows buyers">${buyers.map((x) => `<li><div><b>${esc(x.email)}</b><small>${x.aktif ? "Aktif" : "Dicabut"} · ${date(x.waktu)}</small></div>${taskBtn(x.aktif ? "Cabut" : "Aktifkan", `await access('${esc(encodeURIComponent(x.email))}',${!x.aktif})`)}</li>`).join("")}</ul>` : "<p>Belum ada pembeli.</p>"}`,
    ) +
    card(
      `<h2>Paket soal</h2><p>${sales.paket} dari ${paidPacks} paket sudah diunggah. Pilih berkas paket-berbayar.json untuk mengunggah atau memperbarui semuanya.</p><input id="packs" type="file" aria-label="Berkas paket" accept=".json,application/json">${taskBtn("Unggah paket", "await uploadPacks()", sales.paket < paidPacks ? "primary" : "")}`,
    ) +
    card(
      `<h2>Masa akses</h2><p>Berlaku untuk semua pembeli. Ganti tanggalnya jika jadwal SKD berubah.</p><label for="until">Hari terakhir</label><input id="until" type="date" value="${new Date(sales.sampai + 7 * 3600000).toISOString().slice(0, 10)}">${taskBtn("Simpan tanggal", "await saveUntil()")}`,
    );
}
async function grant() {
  const found = [
    ...new Set(
      ($("buyer").value.match(emailPattern) || []).map((x) => x.toLowerCase()),
    ),
  ];
  if (!found.length) throw Error("Alamat Gmail tidak ditemukan.");
  if (found.length > 1)
    throw Error(
      `Ada ${found.length} alamat: ${found.join(", ")}. Sisakan satu.`,
    );
  const email = found[0];
  if (
    !email.endsWith("@gmail.com") &&
    !(await ask(
      `${email} bukan alamat Gmail. Tetap beri akses?`,
      "Tetap beri akses",
    ))
  )
    return;
  await store.set("pembeli/" + accountId(email), {
    email,
    aktif: true,
    waktu: new Date(),
  });
  await go("Admin");
  if (!$("granted")) return;
  $("granted").innerHTML =
    `<p class="done">✓ Akses aktif untuk ${esc(email)}.</p><a class="button" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Pembayaran Anda sudah kami terima. 15 paket SKD sudah aktif untuk ${email}, berlaku sampai ${day(sales.sampai)}.\n\nMasuk dengan akun Google tersebut di https://asnlo3p.my.id/#langganan`)}">Kabari pembeli di WhatsApp</a>`;
}
async function access(encoded, aktif) {
  const email = decodeURIComponent(encoded);
  if (
    !(await ask(
      aktif
        ? `Aktifkan kembali akses ${email}?`
        : `Cabut akses ${email}? Pembeli ini tidak dapat lagi membuka paket langganan.`,
      aktif ? "Aktifkan" : "Cabut",
    ))
  )
    return;
  await store.set("pembeli/" + accountId(email), { email, aktif });
  await go("Admin");
  say(aktif ? "Akses diaktifkan kembali." : "Akses telah dicabut.");
}
async function uploadPacks() {
  const f = $("packs").files[0];
  if (!f) throw Error("Pilih berkas paket terlebih dahulu.");
  const list = await f
    .text()
    .then(JSON.parse)
    .catch(() => null);
  if (
    !Array.isArray(list) ||
    list.length !== paidPacks ||
    !list.every(
      (x, i) =>
        x?.title === `Paket SKD ${i + 1}` &&
        x.items?.length === 110 &&
        x.items.every(
          (q) => q.q && q.options?.length === 5 && q.points?.length === 5,
        ),
    )
  )
    throw Error("Berkas paket tidak dapat dibaca. Pilih paket-berbayar.json.");
  for (const [i, x] of list.entries()) {
    say(`Mengunggah paket ${i + 1} dari ${list.length}…`);
    await store.set("paket/" + (i + 1), { isi: JSON.stringify(x.items) });
  }
  await store.set("situs/langganan", { paket: list.length });
  sales.paket = list.length;
  await go("Admin");
  say("15 paket telah tersedia. Pembelian terbuka.");
}
async function saveUntil() {
  const last = $("until").value;
  if (!last) throw Error("Pilih tanggal terlebih dahulu.");
  const until = new Date(last + "T23:59:59+07:00");
  await store.set("situs/langganan", { sampai: until });
  sales.sampai = until.getTime();
  await go("Admin");
  say("Masa akses telah diperbarui.");
}
