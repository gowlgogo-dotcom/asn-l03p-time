// Checks firestore.rules against the Auth and Firestore emulators:
// npx firebase-tools emulators:exec --project demo-asn --only auth,firestore "node scripts/check-rules.mjs"
import assert from "node:assert/strict";

const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST || "",
  db = process.env.FIRESTORE_EMULATOR_HOST || "",
  project = process.env.GCLOUD_PROJECT;
for (const host of [auth, db]) assert.match(host, /^127\.0\.0\.1:\d+$/);
assert.match(project, /^demo-/);
const root = `http://${db}/v1/projects/${project}/databases/(default)/documents`;

async function signIn(email, verified = true) {
  const claims = { sub: email, email, email_verified: verified };
  const r = await fetch(
    `http://${auth}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postBody:
          "providerId=google.com&id_token=" +
          encodeURIComponent(JSON.stringify(claims)),
        requestUri: "http://localhost",
        returnSecureToken: true,
      }),
    },
  );
  const { idToken } = await r.json();
  assert(idToken);
  return idToken;
}
const call = async (token, method, path, fields) =>
  (
    await fetch(`${root}/${path}`, {
      method,
      headers: token ? { Authorization: "Bearer " + token } : {},
      body: fields && JSON.stringify({ fields }),
    })
  ).status;
const text = (stringValue) => ({ stringValue }),
  bool = (booleanValue) => ({ booleanValue }),
  time = (ms) => ({ timestampValue: new Date(Date.now() + ms).toISOString() });
const offer = (ms) => ({ sampai: time(ms), paket: { integerValue: "15" } });
const owner = "owner"; // The emulator treats this token as the project owner.

assert.equal(await call(owner, "PATCH", "situs/langganan", offer(1e6)), 200);
assert.equal(await call(owner, "PATCH", "admin/bos@gmail.com", {}), 200);
const [admin, buyer, stranger, unverified] = await Promise.all([
  signIn("Bos@gmail.com"),
  signIn("Budi.San.Toso@gmail.com"),
  signIn("orang.lain@gmail.com"),
  signIn("budisantoso@googlemail.com", false),
]);
assert.equal(await call(admin, "PATCH", "paket/1", { isi: text("[]") }), 200);
const buyerPath = "pembeli/budisantoso@gmail.com";
const everyone = { tamu: null, pembeli: buyer, lain: stranger };

// Before access is granted nobody but the admin can read a pack.
for (const [name, token] of Object.entries(everyone)) {
  assert.equal(await call(token, "GET", "situs/langganan"), 200, name);
  for (const [method, path] of [
    ["GET", "paket/1"],
    ["GET", "paket"],
    ["PATCH", "paket/1"],
    ["DELETE", "paket/1"],
    ["PATCH", buyerPath],
    ["GET", "pembeli"],
    ["PATCH", "admin/orang.lain@gmail.com"],
    ["PATCH", "admin/oranglain@gmail.com"],
    ["GET", "admin"],
    ["GET", "admin/bos@gmail.com"],
    ["PATCH", "situs/langganan"],
    ["GET", "lainnya/1"],
  ])
    assert.equal(
      await call(token, method, path, method === "PATCH" ? {} : undefined),
      403,
      `${name} ${method} ${path}`,
    );
}
assert.equal(await call(admin, "PATCH", "admin/oranglain@gmail.com", {}), 403);

// Granted: only that account, in any spelling of the address, can read packs.
const active = { email: text("budisantoso@gmail.com"), aktif: bool(true) };
assert.equal(await call(admin, "PATCH", buyerPath, active), 200);
assert.equal(await call(buyer, "GET", "paket/1"), 200);
assert.equal(await call(buyer, "GET", buyerPath), 200);
for (const token of [stranger, unverified, null])
  assert.equal(await call(token, "GET", "paket/1"), 403);
assert.equal(await call(stranger, "GET", buyerPath), 403);
for (const path of ["paket/1", buyerPath, "situs/langganan"])
  assert.equal(await call(buyer, "PATCH", path, active), 403, path);

// Revoked, granted again, then past the last day.
assert.equal(
  await call(admin, "PATCH", buyerPath, { ...active, aktif: bool(false) }),
  200,
);
assert.equal(await call(buyer, "GET", "paket/1"), 403);
assert.equal(await call(admin, "PATCH", buyerPath, active), 200);
assert.equal(await call(admin, "PATCH", "situs/langganan", offer(-1000)), 200);
assert.equal(await call(buyer, "GET", "paket/1"), 403);
assert.equal(await call(admin, "GET", "paket/1"), 200);
console.log("ATURAN OK");
