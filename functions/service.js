const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { randomUUID, createHash } = require("node:crypto");
const { storeProof, readProof } = require("./proofs");
const digest = (value) => createHash("sha256").update(value).digest("hex");
initializeApp();
const db = getFirestore(),
  auth = getAuth(),
  env = process.env;
const check = (ok, msg = "Akses ditolak") => {
  if (!ok) throw Object.assign(new Error(msg), { public: true });
};
const read = async (ref) => (await ref.get()).data();
const list = async (ref) =>
  (await ref.get()).docs.map((d) => ({ ...d.data(), id: d.id }));
const valid = (s) => typeof s === "string" && /^[\w-]{1,128}$/.test(s);
async function identity(method, data) {
  check(env.WEB_KEY, "Firebase belum dikonfigurasi");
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
  check(r.ok, "Periksa akun dan sandi atau coba lagi nanti");
  return r.json();
}
async function run(req) {
  const {
    action: a,
    user,
    password,
    id,
    data,
    message,
    room,
    answers,
  } = req.body;
  const price = Number(env.PRICE),
    days = Number(env.DAYS);
  const offer =
    Number.isSafeInteger(price) &&
    price > 0 &&
    Number.isInteger(days) &&
    days > 0 &&
    days <= 3650 &&
    /^https:\/\//.test(env.QRIS_URL)
      ? { price, days, url: env.QRIS_URL }
      : null;
  if (a === "offer") return offer;
  if (a === "recover") {
    check(env.RECOVERY_EMAIL && env.RECOVERY_URL && env.ADMIN_UID);
    await identity("sendOobCode", {
      requestType: "EMAIL_SIGNIN",
      email: env.RECOVERY_EMAIL,
      continueUrl: env.RECOVERY_URL,
      canHandleCodeInApp: true,
    });
    return "Periksa kotak masuk pemulihan admin.";
  }
  if (a === "resetAdmin") {
    check(
      env.RECOVERY_EMAIL &&
        env.ADMIN_UID &&
        typeof data === "string" &&
        typeof password === "string" &&
        password.length >= 8,
    );
    const verified = await identity("signInWithEmailLink", {
      email: env.RECOVERY_EMAIL,
      oobCode: data,
    });
    check(verified.email?.toLowerCase() === env.RECOVERY_EMAIL.toLowerCase());
    await auth.updateUser(env.ADMIN_UID, { password });
    await db.doc("sessions/" + env.ADMIN_UID).delete();
    return "Sandi diperbarui. Masuk dengan username admin.";
  }
  if (["login", "register"].includes(a)) {
    check(
      typeof user === "string" &&
        /^[a-z0-9_]{4,24}$/.test(user) &&
        typeof password === "string" &&
        password.length >= 8,
      "Gunakan 4–24 huruf kecil, angka atau garis bawah dan minimal 8 karakter sandi",
    );
    const email = user + "@participants.invalid";
    if (user === "admin") {
      check(a === "login");
      check((await auth.getUser(env.ADMIN_UID)).email === email);
    }
    const { localId: uid } = await identity(
      a === "login" ? "signInWithPassword" : "signUp",
      { email, password, returnSecureToken: true },
    );
    check(valid(uid) && (user === "admin") === (uid === env.ADMIN_UID));
    const token = randomUUID();
    await db
      .doc("sessions/" + uid)
      .set({ tokenHash: digest(token), user, expires: Date.now() + 86400000 });
    return { uid, token };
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
    "Sesi berakhir. Masuk kembali.",
  );
  const admin = uid === env.ADMIN_UID,
    account = db.doc("members/" + uid),
    until = (await read(account))?.until || 0;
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
    check(
      offer &&
        offer.price === req.body.price &&
        offer.days === req.body.days &&
        typeof data === "string" &&
        data.length < 850000 &&
        /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(data),
      "Periksa paket dan bukti JPG/PNG maksimal 600 KB",
    );
    const ref = orders.doc();
    await storeProof(
      ref,
      {
        uid,
        user: s.user,
        price,
        days,
        time: Date.now(),
        status: "Menunggu",
      },
      data,
    );
    return true;
  }
  if (a === "activate") {
    check(valid(id));
    return db.runTransaction(async (t) => {
      const ref = orders.doc(id),
        o = (await t.get(ref)).data(),
        m = (await t.get(account)).data();
      check(
        o?.uid === uid && o.status === "Disetujui" && o.code === data,
        "Kode tidak sesuai",
      );
      t.set(account, {
        until: Math.max(Date.now(), m?.until || 0) + o.days * 86400000,
      });
      t.update(ref, { status: "Aktif", used: Date.now() });
      return true;
    });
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
      "Paket ini khusus pelanggan aktif.",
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
      check(o.status === "Menunggu");
      t.update(ref, {
        status: a === "approve" ? "Disetujui" : "Ditolak",
        code: a === "approve" ? randomUUID() : null,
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
        "Format soal salah",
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
