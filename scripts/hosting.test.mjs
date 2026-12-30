import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chooseProject, publish, stage, setupWeb } from "./hosting.mjs";

const asn = { displayName: "ASN L03P TIME", projectId: "asn-l03p-time" };
const previous = { displayName: "GO JAPAN", projectId: "go-japan" };
const folder = stage();
const read = (name) => readFileSync(join(folder, "public", name), "utf8");

test("Memilih hanya satu proyek ASN dan menolak target yang meragukan", () => {
  assert.equal(chooseProject([previous, asn]), asn.projectId);
  for (const list of [
    [previous],
    [{ ...asn, projectId: "asn-l03p-time-other" }],
    [asn, asn],
    [{ ...asn, projectId: previous.projectId }],
    [{ displayName: asn.displayName }],
    [{ ...asn, resources: { hostingSite: previous.projectId } }],
  ]) {
    assert.throws(() => chooseProject(list));
  }
});
test("Paket Spark hanya berisi aset publik, tanpa konfigurasi server", () => {
  assert.deepEqual(readdirSync(join(folder, "public")).sort(), [
    "akun.js",
    "ambang-batas-skd-2027.html",
    "app.js",
    "bank.js",
    "figur.js",
    "fonts.css",
    "google868961e4a9c63919.html",
    "grup-cpns-2026.html",
    "hot.json",
    "ikon.svg",
    "index.html",
    "jadwal-skd-2027.html",
    "latihan-tiu.html",
    "latihan-tkp.html",
    "latihan-twk.html",
    "paket-2.json",
    "paket-3.json",
    "paket-4.json",
    "paket-5.json",
    "pratinjau.png",
    "qris.jpg",
    "robots.txt",
    "simulation.js",
    "sitemap.xml",
    "soal-skd-gratis.html",
    "style.css",
    "unduh",
    "unduh.html",
  ]);
  // Every promo file is linked from its page, and nothing else is in the folder.
  assert.deepEqual(
    readdirSync(join(folder, "public/unduh")).sort(),
    [
      ...new Set(
        [
          ...read("unduh.html").matchAll(/download="([\w-]+\.(?:png|mp4))"/g),
        ].map((x) => x[1]),
      ),
    ].sort(),
  );
  assert.match(read("unduh.html"), /noindex/);
  assert(!/unduh/.test(read("sitemap.xml") + read("index.html")));
  assert.match(read("index.html"), /data-asn-practice/);
  const config = JSON.parse(
    readFileSync(join(folder, "firebase.json"), "utf8"),
  );
  assert.deepEqual(Object.keys(config).sort(), ["emulators", "hosting"]);
  assert.equal(config.hosting.rewrites, undefined);
});

function mock(released = false) {
  const calls = [];
  const run = (dir, cmd, ...args) => {
    assert.equal(dir, folder);
    if (cmd === "projects:list") return [previous, asn];
    assert.deepEqual(args.slice(-2), ["--project", asn.projectId]);
    calls.push(cmd);
    const name = "projects/123/sites/" + asn.projectId;
    if (cmd === "hosting:sites:list")
      return { sites: [{ name, type: "DEFAULT_SITE" }] };
    if (cmd === "hosting:channel:list")
      return {
        channels: released
          ? [{ name: name + "/channels/live", release: {} }]
          : [],
      };
    assert.equal(cmd, "deploy");
    assert.deepEqual(args.slice(0, 2), ["--only", "hosting"]);
  };
  return { run, calls };
}
test("Menolak penimpaan situs lain dan respons tidak pasti", async () => {
  for (const [released, status] of [
    [true, 200],
    [true, 404],
    [false, 200],
    [false, 500],
  ]) {
    const { run, calls } = mock(released);
    await assert.rejects(
      publish(folder, run, async () => new Response("Situs lain", { status })),
      /dibatalkan/,
    );
    assert(!calls.includes("deploy"));
  }
});
test("Simulasi rilis hanya Hosting dan pemeriksaan isi situs", async () => {
  const { run, calls } = mock();
  const url = "https://" + asn.projectId + ".web.app/";
  const files = [];
  const result = await publish(folder, run, async (target) => {
    assert(target.startsWith(url));
    if (!calls.includes("deploy")) return new Response("", { status: 404 });
    const file = new URL(target).pathname.slice(1) || "index.html";
    files.push(file);
    return new Response(readFileSync(join(folder, "public", file)));
  });
  assert.equal(result, url);
  assert.deepEqual(
    files.sort(),
    readdirSync(join(folder, "public"), { recursive: true })
      .filter((x) => x !== "unduh")
      .sort(),
  );
});
test("Pendaftaran web tidak menggandakan aplikasi dan tidak mengubah layanan lain", () => {
  for (const existing of [true, false]) {
    const calls = [];
    setupWeb((dir, cmd, ...args) => {
      assert.deepEqual(args.slice(-2), ["--project", "asn-l03p-time"]);
      calls.push([cmd, ...args.slice(0, -2)]);
      if (cmd === "apps:list") return existing ? [{ appId: "app" }] : [];
    });
    assert.deepEqual(calls, [
      ["apps:list", "WEB"],
      ...(existing ? [] : [["apps:create", "WEB", "ASN L03P TIME"]]),
    ]);
  }
});
