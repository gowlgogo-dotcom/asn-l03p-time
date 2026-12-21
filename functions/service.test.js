const test = require("node:test"),
  assert = require("node:assert/strict");
test(
  "access and purchase lifecycle",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async () => {
    assert.match(
      process.env.FIRESTORE_EMULATOR_HOST,
      /^(127\.0\.0\.1|localhost):\d+$/,
    );
    Object.assign(process.env, {
      GCLOUD_PROJECT: "demo-asn",
      ADMIN_UID: "boss",
      QRIS_URL: "https://example.invalid",
      PRICE: "10000",
      DAYS: "30",
    });
    const run = require("./service"),
      db = require("firebase-admin/firestore").getFirestore();
    const call = (uid, action, fields = {}) =>
      run({ body: { uid, action, token: uid, ...fields } });
    const member = (...args) => call("student", ...args),
      admin = (...args) => call("boss", ...args);
    for (const uid of ["student", "boss", "other"])
      await db
        .doc("sessions/" + uid)
        .set({ token: uid, user: uid, expires: Date.now() + 60000 });
    await assert.rejects(member("report"));
    await assert.rejects(member("me", { token: "old" }));
    await assert.rejects(member("chat", { room: "group" }));
    await member("pay", {
      data: "data:image/png;base64,AAAA",
      price: 10000,
      days: 30,
    });
    const { id } = (await admin("report")).orders[0];
    await assert.rejects(member("proof", { id }));
    await assert.rejects(member("approve", { id }));
    await admin("approve", { id });
    await assert.rejects(admin("approve", { id }));
    const data = (await member("me")).orders[0].code;
    await assert.rejects(call("other", "activate", { id, data }));
    await member("activate", { id, data });
    await assert.rejects(member("activate", { id, data }));
    await member("chat", { room: "group", message: "Halo" });
    await admin("publish", {
      data: {
        title: "Demo",
        items: [
          {
            q: "1+1?",
            options: ["1", "2", "3", "4", "5"],
            points: [0, 5, 0, 0, 0],
            type: "TIU",
            why: "2",
          },
        ],
      },
    });
    const pack = (await member("me")).packs[0];
    const exam = await member("start", { id: pack.id });
    assert.equal(exam.items[0].points, undefined);
    assert.equal((await member("me")).history[0].items, undefined);
    const submission = { id: exam.id, answers: [1] };
    assert.equal((await member("finish", submission))[0].value, 5);
    await assert.rejects(member("finish", submission));
    await member("logout");
    await assert.rejects(member("me"));
  },
);
test(
  "login replaces the previous device session",
  {
    skip:
      !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      !process.env.FIRESTORE_EMULATOR_HOST,
  },
  async () => {
    assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST, /^127\.0\.0\.1:\d+$/);
    Object.assign(process.env, {
      FUNCTIONS_EMULATOR: "true",
      WEB_KEY: "demo-asn",
    });
    const run = require("./service");
    const user = "tester" + Date.now(),
      password = require("node:crypto").randomUUID();
    const first = await run({ body: { action: "register", user, password } });
    const second = await run({ body: { action: "login", user, password } });
    await assert.rejects(run({ body: { action: "me", ...first } }));
    assert.equal((await run({ body: { action: "me", ...second } })).user, user);
  },
);
test(
  "admin recovery link is single-use",
  {
    skip:
      !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      !process.env.FIRESTORE_EMULATOR_HOST,
  },
  async () => {
    const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
    assert.match(host, /^127\.0\.0\.1:\d+$/);
    const run = require("./service"),
      auth = require("firebase-admin/auth").getAuth();
    Object.assign(process.env, {
      RECOVERY_EMAIL: "help@example.invalid",
      RECOVERY_URL: "http://localhost:5000/",
      ADMIN_UID: "boss",
    });
    const password = require("node:crypto").randomUUID();
    await auth.createUser({ uid: "boss", email: "admin@participants.invalid" });
    await run({ body: { action: "recover" } });
    const resp = await fetch(
      "http://" + host + "/emulator/v1/projects/demo-asn/oobCodes",
    );
    const data = (await resp.json()).oobCodes.at(-1).oobCode;
    const reset = () => run({ body: { action: "resetAdmin", data, password } });
    await reset();
    await assert.rejects(reset());
    assert.equal(
      (await run({ body: { action: "login", user: "admin", password } })).uid,
      "boss",
    );
  },
);
