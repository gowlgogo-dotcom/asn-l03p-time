const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { randomUUID, createHash } = require("node:crypto");
const { storeProof, readProof } = require("./proofs");
const digest = (value) => createHash("sha256").update(value).digest("hex");
initializeApp();
const db = getFirestore(),
  env = process.env;
// Everyone who bought this season shares one end date, set by UNTIL. Moving the
// date moves it for every buyer. Change SEASON when a new season is sold.
const SEASON = "SKD 2027";
const check = (ok, msg = "Akses ditolak.") => {
  if (!ok) throw Object.assign(new Error(msg), { public: true });
};
const read = async (ref) => (await ref.get()).data();
const list = async (ref) =>
  (await ref.get()).docs.map((d) => ({ ...d.data(), id: d.id }));
const valid = (s) => typeof s === "string" && /^[\w-]{1,128}$/.test(s);
async function identity(method, data) {
  check(env.WEB_KEY, "Layanan akun belum dikonfigurasi.");
  const root =
    env.FUNCTIONS_EMULATOR === "true" && env.FIREBASE_AUTH_EMULATOR_HOST
      ? "http://" +
        env.FIREBASE_AUTH_EMULATOR_HOST +
        "/identitytoolkit.googleapis.com"
      : "https://identitytoolkit.googleapis.com";
  const r = await fetch(
    root + "/v1/accounts:" + method + "?key=" + env.WEB_KEY,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  check(r.ok, "Gagal masuk dengan Google. Silakan coba lagi.");
  return r.json();
}
async function run(req) {
  const { action: a, id, data, message, room, answers } = req.body;
  const price = Number(env.PRICE),
    closes = /^\d{4}-\d{2}-\d{2}$/.test(env.UNTIL)
      ? Date.parse(env.UNTIL + "T23:59:59+07:00") || 0
      : 0;
  // Sales stay closed until the paid packs are on the server.
  const offer =
    ["offer", "pay"].includes(a) &&
    Number.isSafeInteger(price) &&
    price > 0 &&
    closes > Date.now() &&
    /^https:\/\//.test(env.QRIS_URL) &&
    (
      await db.collection("packs").where("free", "==", false).count().get()
    ).data().count >= Number(env.MIN_PACKS || 15)
      ? { price, until: closes, url: env.QRIS_URL }
      : null;
  if (a === "offer") return offer;
  if (a === "config") return { clientId: env.GOOGLE_CLIENT_ID || null };
  if (a === "google") {
    check(
      typeof data === "string" && data.length < 5000,
      "Gagal masuk dengan Google. Silakan coba lagi.",
    );
    // Firebase checks the Google signature, audience and expiry.
    const account = await identity("signInWithIdp", {
      postBody: new URLSearchParams({
        id_token: data,
        providerId: "google.com",
      }).toString(),
      requestUri: "http://localhost",
      returnSecureToken: true,
    });
    const email = String(account.email || "").toLowerCase();
    check(
      valid(account.localId) && email && account.emailVerified === true,
      "Alamat Google belum terverifikasi.",
    );
    const name = String(account.displayName || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
    const token = randomUUID();
    await db.doc("sessions/" + account.localId).set({
      tokenHash: digest(token),
      user: name || "Peserta",
      email,
      expires: Date.now() + 86400000,
    });
    return { uid: account.localId, token };
  }
  const { uid, token } = req.body;
  check(valid(uid));
  const session = db.doc("sessions/" + uid),
    s = await read(session);
  check(
    s &&
      typeof token === "string" &&
      s.tokenHash === digest(token) &&
      s.expires > Date.now(),
    "Sesi Anda telah berakhir. Silakan masuk kembali.",
  );
  const admin =
      !!env.ADMIN_EMAIL && s.email === env.ADMIN_EMAIL.trim().toLowerCase(),
    account = db.doc("members/" + uid),
    until = (await read(account))?.season === SEASON ? closes : 0;
  const premium = admin || until > Date.now();
  const orders = db.collection("orders"),
    packs = db.collection("packs"),
    tests = db.collection("tests");
  if (a === "logout")
    return db.runTransaction(async (t) => {
      if ((await t.get(session)).data()?.tokenHash === digest(token))
        t.delete(session);
      return true;
    });
  if (a === "me")
    return {
      user: s.user,
      email: s.email,
      admin,
      until,
      premium,
      orders: await list(orders.where("uid", "==", uid)),
      // Titles of locked packs are shown. Their questions stay on the server.
      packs: (await list(packs.select("title", "free"))).map((x) => ({
        id: x.id,
        title: x.title,
        free: x.free === true,
        open: premium || x.free === true,
      })),
      history: await list(
        tests.where("uid", "==", uid).select("title", "time", "result"),
      ),
    };
  if (a === "pay") {
    check(!premium, "Akun ini telah memiliki akses ke semua paket.");
    check(
      offer &&
        offer.price === req.body.price &&
        offer.until === req.body.until &&
        typeof data === "string" &&
        data.length < 850000 &&
        /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(data),
      "Periksa pilihan paket dan bukti pembayaran (JPG atau PNG, maksimal 600 KB).",
    );
    const ref = orders.doc();
    await storeProof(
      ref,
      {
        uid,
        user: s.user,
        email: s.email,
        price,
        season: SEASON,
        time: Date.now(),
        status: "Menunggu",
      },
      data,
    );
    return true;
  }
  if (a === "chat") {
    check(valid(room) && (room === "group" ? premium : admin || room === uid));
    const thread = db.collection("rooms").doc(room),
      posts = thread.collection("posts");
    if (message) {
      check(
        typeof message === "string" && message.trim() && message.length <= 500,
      );
      const time = Date.now();
      await posts.add({ user: s.user, message, time });
      await thread.set(admin ? { time } : { time, user: s.user }, {
        merge: true,
      });
    }
    return (await list(posts.orderBy("time", "desc").limit(60))).reverse();
  }
  if (a === "start") {
    check(valid(id));
    const pack = await read(packs.doc(id));
    check(
      pack && (premium || pack.free === true),
      "Paket ini hanya tersedia bagi pelanggan aktif.",
    );
    const { title, items } = pack,
      ref = tests.doc(),
      end = Date.now() + (items.length === 110 ? 100 : items.length) * 60000;
    await ref.set({ uid, title, end, items });
    return {
      id: ref.id,
      title,
      end,
      items: items.map(({ type, q, options }) => ({ type, q, options })),
    };
  }
  if (a === "save") {
    check(
      valid(id) &&
        Array.isArray(answers) &&
        answers.length <= 110 &&
        answers.every(
          (x) => x === null || (Number.isInteger(x) && x >= 0 && x < 5),
        ) &&
        Number.isSafeInteger(req.body.revision),
    );
    return db.runTransaction(async (t) => {
      const ref = tests.doc(id),
        test = (await t.get(ref)).data();
      check(
        test?.uid === uid &&
          !test.result &&
          answers.length <= test.items.length,
      );
      if (Date.now() > test.end || req.body.revision <= (test.revision || 0))
        return false;
      t.update(ref, { answers, revision: req.body.revision });
      return true;
    });
  }
  if (a === "finish") {
    check(valid(id) && Array.isArray(answers));
    return db.runTransaction(async (t) => {
      const ref = tests.doc(id),
        test = (await t.get(ref)).data();
      check(test?.uid === uid && !test.result);
      const submitted =
        Date.now() <= test.end + 5000 ? answers : test.answers || [];
      const result = test.items.map((x, i) => {
        const answer =
          Number.isInteger(submitted[i]) &&
          submitted[i] >= 0 &&
          submitted[i] < 5
            ? submitted[i]
            : null;
        return { ...x, answer, value: x.points[answer] || 0 };
      });
      t.set(ref, { uid, title: test.title, result, time: Date.now() });
      return result;
    });
  }
  check(admin);
  if (a === "report")
    return {
      orders: await list(orders),
      rooms: await list(db.collection("rooms").orderBy("time", "desc")),
    };
  if (a === "proof" && valid(id)) return readProof(orders.doc(id));
  if (["approve", "reject"].includes(a) && valid(id))
    return db.runTransaction(async (t) => {
      const ref = orders.doc(id),
        o = (await t.get(ref)).data();
      check(o?.status === "Menunggu", "Transaksi ini telah diproses.");
      if (a === "approve") {
        // Access belongs to the Google account that sent the payment.
        t.set(db.doc("members/" + o.uid), { season: o.season });
      }
      t.update(ref, {
        status: a === "approve" ? "Aktif" : "Ditolak",
        verified: Date.now(),
      });
      return true;
    });
  if (a === "generate") return require("./generate")(data, req.body.kind, env);
  if (a === "publish") {
    check(
      typeof data.title === "string" &&
        data.title.trim() &&
        Array.isArray(data.items) &&
        data.items.length > 0 &&
        data.items.length <= 110 &&
        JSON.stringify(data).length < 200000,
    );
    for (const x of data.items) {
      check(
        ["TWK", "TIU", "TKP"].includes(x.type) &&
          Array.isArray(x.options) &&
          x.options.length === 5 &&
          [x.q, x.why, ...x.options].every(
            (v) => typeof v === "string" && v.trim(),
          ) &&
          Array.isArray(x.points) &&
          x.points.slice().sort().join() ===
            (x.type === "TKP" ? "1,2,3,4,5" : "0,0,0,0,5") &&
          x.points.every(Number.isInteger),
        "Format soal tidak sesuai.",
      );
    }
    await packs.add({
      title: data.title.trim().slice(0, 150),
      free: data.free === true,
      items: data.items.map(({ type, q, options, points, why }) => ({
        type,
        q,
        options,
        points,
        why,
      })),
    });
    return true;
  }
  check(false);
}
module.exports = run;
