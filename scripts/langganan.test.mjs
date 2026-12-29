import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { endDate, readSettings, release } from "./langganan.mjs";

const reply = (status, data) => new Response(JSON.stringify(data), { status });
function mock({
  billing = "True",
  google = true,
  ready = false,
  fails = 0,
} = {}) {
  const log = [],
    envPath = join(mkdtempSync(join(tmpdir(), "asn-uji-")), ".env");
  const tools = {
    envPath,
    wait: async () => log.push("wait"),
    gcloud: (...args) => {
      if (args[0] === "config") return "pemilik@example.com";
      if (args[0] === "billing") return billing;
      if (args[0] === "auth") return "token";
      assert.deepEqual(args.slice(-2), ["--project", "asn-l03p-time"]);
      log.push("enable");
      return "";
    },
    run: (dir, cmd, ...args) => {
      if (cmd === "projects:list") return [{ projectId: "asn-l03p-time" }];
      assert.deepEqual(args.slice(-2), ["--project", "asn-l03p-time"]);
      if (cmd === "apps:sdkconfig") return { sdkConfig: { apiKey: "kunci" } };
      if (cmd === "apps:list") return ready ? [{ appId: "a" }] : [];
      if (cmd === "firestore:databases:list")
        return ready ? [{ name: "projects/x/databases/(default)" }] : [];
      log.push(cmd);
      return { appId: "a" };
    },
    show: (name, ...args) => {
      log.push(name);
      if (name === "npx") {
        assert(args.includes("firestore:rules,storage,functions:api,hosting"));
        if (fails-- > 0) throw Error("izin");
      }
    },
    request: async (url, options = {}) => {
      if (url.includes("identitytoolkit"))
        return google
          ? reply(200, { enabled: true, clientId: "klien" })
          : reply(404, {});
      if (url.includes("defaultBucket")) {
        if (options.method === "GET") return reply(ready ? 200 : 404, {});
        assert.deepEqual(JSON.parse(options.body), { location: "us-central1" });
        log.push("bucket");
        return reply(200, {});
      }
      assert(url.startsWith("https://asn-l03p-time.web.app/"));
      return url.endsWith("/api")
        ? reply(200, { result: { clientId: "klien" } })
        : new Response('<html lang="id">');
    },
  };
  return { tools, log, envPath };
}
test("Berhenti sebelum mengubah apa pun jika Blaze atau login belum aktif", async () => {
  for (const [state, message] of [
    [{ billing: "False" }, /Blaze/],
    [{ google: false }, /Login Google/],
  ]) {
    const { tools, log } = mock(state);
    await assert.rejects(release(undefined, tools), message);
    assert(log.every((x) => x === "enable"));
  }
});
test("Proyek baru disiapkan lengkap, proyek siap tidak dibuat ulang", async () => {
  const fresh = mock({ fails: 1 });
  await release(undefined, fresh.tools);
  assert.deepEqual(fresh.log, [
    "enable",
    "enable",
    "apps:create",
    "firestore:databases:create",
    "bucket",
    "npm",
    "npx",
    "wait",
    "npx",
  ]);
  assert.deepEqual(readSettings(fresh.envPath), {
    PRICE: "40000",
    QRIS_URL: "https://asn-l03p-time.web.app/qris.jpg",
    ADMIN_EMAIL: "pemilik@example.com",
    UNTIL: "2027-02-21",
    WEB_KEY: "kunci",
    GOOGLE_CLIENT_ID: "klien",
  });
  assert.equal(statSync(fresh.envPath).mode & 0o777, 0o600);
  const ready = mock({ ready: true });
  await release(undefined, ready.tools);
  assert.deepEqual(ready.log, ["enable", "enable", "npm", "npx"]);
});
test("Tanggal akhir dapat diubah dan pengaturan lain tetap", async () => {
  const { tools, envPath } = mock({ ready: true });
  writeFileSync(
    envPath,
    'PRICE="50000"\nADMIN_EMAIL="lain@example.com"\nUNTIL="2027-02-21"\nGEMINI_KEY="g"\n',
  );
  await release("2027-03-07", tools);
  const now = readSettings(envPath);
  assert.equal(now.UNTIL, "2027-03-07");
  assert.equal(now.PRICE, "50000");
  assert.equal(now.ADMIN_EMAIL, "lain@example.com");
  assert.equal(now.GEMINI_KEY, "g");
  assert.throws(() => endDate("2020-01-01"));
  assert.throws(() => endDate("21-02-2027"));
  assert(readFileSync(envPath, "utf8").endsWith("\n"));
});
