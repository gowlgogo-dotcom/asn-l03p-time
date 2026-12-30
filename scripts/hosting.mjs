import { spawnSync } from "node:child_process";
import {
  readFileSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  mkdtempSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const marker = '<html lang="id" data-asn-practice>';
const assets = [
  "index.html",
  "app.js",
  "akun.js",
  "qris.jpg",
  "style.css",
  "fonts.css",
  "bank.js",
  "simulation.js",
  "figur.js",
  "paket-2.json",
  "paket-3.json",
  "paket-4.json",
  "paket-5.json",
  "hot.json",
  // Proof of ownership for Google Search Console. Removing it ends the verification.
  "google868961e4a9c63919.html",
  "ambang-batas-skd-2027.html",
  "grup-cpns-2026.html",
  "ikon.svg",
  "jadwal-skd-2027.html",
  "latihan-tiu.html",
  "latihan-tkp.html",
  "latihan-twk.html",
  "pratinjau.png",
  "robots.txt",
  "sitemap.xml",
  "soal-skd-gratis.html",
  // Promo material for the owner to save on a phone. Reached by its address only.
  "unduh.html",
  ...readdirSync(join(root, "public/unduh"))
    .filter((name) => /\.(png|mp4)$/.test(name))
    .map((name) => "unduh/" + name),
];
export const projectId = "asn-l03p-time";

export function chooseProject(projects) {
  const matches = projects.filter((p) => p.projectId === projectId);
  if (matches.length !== 1)
    throw Error("Akun ini belum memiliki akses unik ke asn-l03p-time.");
  const { resources, state } = matches[0];
  if (
    (resources?.hostingSite && resources.hostingSite !== projectId) ||
    (state && state !== "ACTIVE")
  )
    throw Error("Periksa status proyek dan situs default ASN.");
  return projectId;
}

// Stage only the named public files in a fresh directory, without functions or rules.
export function stage() {
  const folder = mkdtempSync(join(tmpdir(), "asn-spark-"));
  const { headers } = JSON.parse(
    readFileSync(join(root, "firebase.json"), "utf8"),
  ).hosting;
  const config = {
    hosting: { public: "public", headers },
    emulators: {
      hosting: { host: "127.0.0.1", port: 5127 },
      ui: { enabled: false },
    },
  };
  mkdirSync(join(folder, "public/unduh"), { recursive: true });
  for (const name of assets) {
    let contents = readFileSync(join(root, "public", name));
    if (name === "index.html") {
      contents = contents.toString().replace('<html lang="id">', marker);
      if (!contents.includes(marker))
        throw Error("Gagal mengaktifkan mode latihan.");
    }
    writeFileSync(join(folder, "public", name), contents);
  }
  writeFileSync(join(folder, "firebase.json"), JSON.stringify(config, null, 2));
  return folder;
}

export function cli(cwd, ...args) {
  const opts = { cwd, encoding: "utf8" };
  const out = spawnSync(
    "npx",
    ["-y", "firebase-tools@latest", ...args, "--non-interactive", "--json"],
    opts,
  );
  if (out.error) throw out.error;
  let reply;
  try {
    reply = JSON.parse(out.stdout);
  } catch {
    throw Error(
      "Firebase CLI gagal menjalankan " +
        args[0] +
        ". Periksa versi Node dan koneksi.",
    );
  }
  if (out.status !== 0 || reply.status !== "success")
    throw Error(reply.error || "Firebase gagal menjalankan " + args[0]);
  return reply.result;
}

export function setupWeb(run = cli) {
  const firebase = (...args) => run(root, ...args, "--project", projectId);
  const apps = firebase("apps:list", "WEB");
  if (!apps.length) firebase("apps:create", "WEB", "ASN L03P TIME");
  console.log(
    "Aplikasi web siap. Aktifkan provider Google di Firebase Console.",
  );
}

export async function publish(folder, run = cli, get = fetch) {
  const id = chooseProject(run(folder, "projects:list"));
  const firebase = (...args) => run(folder, ...args, "--project", id);
  console.log("Proyek ASN:", id);
  const { sites } = firebase("hosting:sites:list");
  if (!sites.length) firebase("hosting:sites:create", id);
  else if (
    !sites.some(
      (site) =>
        site.name.endsWith("/sites/" + id) && site.type === "DEFAULT_SITE",
    )
  )
    throw Error("Tidak ada situs default yang cocok.");
  const url = "https://" + id + ".web.app/";
  const request = (path) =>
    get(url + path + "?asn=" + Date.now(), {
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
  const { channels } = firebase("hosting:channel:list", "--site", id);
  const hasRelease = channels.some(
    (c) => c.name.endsWith("/channels/live") && c.release,
  );
  const response = await request("");
  const empty = !hasRelease && response.status === 404;
  if (!empty && (!response.ok || !(await response.text()).includes(marker)))
    throw Error(
      "Situs tidak kosong atau tidak dapat diperiksa. Publikasi dibatalkan.",
    );
  firebase("deploy", "--only", "hosting");
  for (let attempt = 0; attempt < 5; attempt++) {
    const results = await Promise.all(
      assets.map(async (name) => {
        const r = await request(name === "index.html" ? "" : name);
        return (
          r.ok &&
          Buffer.from(await r.arrayBuffer()).equals(
            readFileSync(join(folder, "public", name)),
          )
        );
      }),
    );
    if (results.every(Boolean)) return url;
    await wait(2500);
  }
  throw Error("Deployment selesai, tetapi isi situs belum terverifikasi.");
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    const folder = stage();
    if (process.argv[2] === "--build") console.log(folder);
    else if (!process.argv[2] || process.argv[2] === "--setup") {
      console.log("Situs terverifikasi:", await publish(folder));
      if (process.argv[2] === "--setup") setupWeb();
    } else throw Error("Opsi tidak dikenal.");
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
