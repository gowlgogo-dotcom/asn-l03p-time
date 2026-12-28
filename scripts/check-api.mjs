import assert from "node:assert/strict";

// Only run against the Hosting emulator in the disposable demo project.
assert.match(
  process.env.FIREBASE_AUTH_EMULATOR_HOST || "",
  /^127\.0\.0\.1:\d+$/,
);
assert.match(process.env.FIRESTORE_EMULATOR_HOST || "", /^127\.0\.0\.1:\d+$/);
async function request(action, fields = {}) {
  const r = await fetch("http://127.0.0.1:5127/api", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...fields }),
  });
  assert.match(r.headers.get("content-type") || "", /application\/json/);
  const response = await r.json();
  if (!r.ok) throw Error(response.error);
  return response.result;
}
const credentials = {
  data: JSON.stringify({
    sub: "test" + Date.now(),
    email: "test" + Date.now() + "@example.com",
    email_verified: true,
    name: "Peserta Uji",
  }),
};
const first = await request("google", credentials);
assert.equal((await request("me", first)).admin, false);
const next = await request("google", credentials);
await assert.rejects(request("me", first), /Sesi/);
await assert.rejects(request("report", next), /Akses/);
const messages = await request("chat", {
  ...next,
  room: next.uid,
  message: "Bantuan",
});
assert.equal(messages[0].message, "Bantuan");
await request("logout", next);
await assert.rejects(request("me", next), /Sesi/);
console.log("Hosting → Functions → Authentication → Firestore OK");
