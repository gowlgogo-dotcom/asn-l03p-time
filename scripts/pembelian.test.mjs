import assert from "node:assert/strict";
import test from "node:test";
import { accountId, setup } from "./pembelian.mjs";

function world({ google = true, database = false, sales = false, leak } = {}) {
  const log = [],
    docs = sales ? { "situs/langganan": {} } : {};
  const reply = (status, data = {}) => ({ status, json: async () => data });
  return {
    log,
    docs,
    run: (_, cmd, ...args) => {
      log.push([cmd, ...args].join(" "));
      if (cmd === "projects:list")
        return [{ displayName: "ASN L03P TIME", projectId: "asn-l03p-time" }];
      if (cmd === "firestore:databases:list")
        return database ? [{ name: "projects/x/databases/(default)" }] : [];
    },
    gcloud: (...args) => (args[0] === "config" ? "Bos.Asn@gmail.com" : "token"),
    wait: async () => {},
    request: async (url, options = {}) => {
      const { method = "GET", body, headers } = options;
      if (url.includes("init.json")) return reply(200, { apiKey: "k" });
      if (url.includes("defaultSupportedIdpConfigs"))
        return google ? reply(200, { enabled: true }) : reply(404);
      if (url.includes("/config")) {
        if (method === "PATCH") log.push("domain " + body);
        return reply(200, { authorizedDomains: ["localhost"] });
      }
      const path = url.split("/documents/")[1].split("?")[0];
      if (!headers) return reply(path.startsWith("paket") && !leak ? 403 : 200);
      if (method === "GET") return reply(docs[path] ? 200 : 404);
      docs[path] = JSON.parse(body).fields;
      log.push("tulis " + path);
      return reply(200);
    },
  };
}
test("Penyiapan mengunci database sebelum menyimpan data", async () => {
  const w = world();
  await setup(w);
  const at = (text) => w.log.findIndex((x) => x.includes(text));
  assert(at("databases:create (default) --location asia-southeast2") > 0);
  assert(at("firestore:rules") > at("databases:create"));
  assert(at("tulis") > at("firestore:rules"));
  assert.match(w.log[at("domain")], /asnlo3p\.my\.id/);
  assert.deepEqual(Object.keys(w.docs), [
    "admin/bosasn@gmail.com",
    "situs/langganan",
  ]);
  assert.equal(w.docs["situs/langganan"].harga.integerValue, "40000");
  assert(!w.log.some((x) => /functions|storage|billing/.test(x)));
});
test("Penyiapan ulang mempertahankan pengaturan yang ada", async () => {
  const w = world({ database: true, sales: true });
  await setup(w);
  assert.deepEqual(w.docs["situs/langganan"], {});
  assert(!w.log.some((x) => x.includes("databases:create")));
});
test("Penyiapan berhenti jika login belum aktif atau paket terbuka", async () => {
  const w = world({ google: false });
  await assert.rejects(setup(w), /Login Google belum aktif/);
  assert(!w.log.some((x) => x.startsWith("tulis")));
  await assert.rejects(setup(world({ leak: true })), /Paket terbaca/);
});
test("Ejaan alamat Gmail yang sama menghasilkan akun yang sama", () => {
  for (const x of [
    "budisantoso@gmail.com",
    "Budi.Santoso@Gmail.com ",
    "budi.santoso+asn@googlemail.com",
  ])
    assert.equal(accountId(x), "budisantoso@gmail.com");
  assert.equal(accountId("a.b@Kantor.go.id"), "a.b@kantor.go.id");
});
