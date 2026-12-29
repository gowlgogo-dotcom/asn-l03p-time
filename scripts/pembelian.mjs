// Run once in Cloud Shell by the project owner. Prepares sign-in and sales on the free Spark plan.
// It is safe to run again: the price, last day, buyers and packs that already exist are kept.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { chooseProject, cli, projectId, root } from "./hosting.mjs";

const consoleUrl = `https://console.firebase.google.com/project/${projectId}`;
const site = "https://asnlo3p.my.id";
const domains = [
  "localhost",
  `${projectId}.firebaseapp.com`,
  `${projectId}.web.app`,
  "asnlo3p.my.id",
];
function gcloud(...args) {
  const out = spawnSync("gcloud", [...args, "--quiet"], { encoding: "utf8" });
  if (out.error) throw out.error;
  if (out.status !== 0) throw Error((out.stderr || "gcloud gagal").trim());
  return out.stdout.trim();
}
const real = { run: cli, gcloud, request: fetch, wait };

// Same address steps as accountId() in public/akun.js and firestore.rules.
export function accountId(email) {
  const [name, domain] = email.trim().toLowerCase().split("@");
  return ["gmail.com", "googlemail.com"].includes(domain)
    ? name.split("+")[0].replaceAll(".", "") + "@gmail.com"
    : name + "@" + domain;
}

export async function setup(tools = real) {
  const { run, gcloud, request, wait } = tools;
  chooseProject(run(root, "projects:list"));
  const firebase = (...args) => run(root, ...args, "--project", projectId);
  const account = gcloud("config", "get-value", "account");
  if (!account.includes("@")) throw Error("Akun Google tidak terbaca.");
  gcloud(
    "services",
    "enable",
    "identitytoolkit.googleapis.com",
    "firestore.googleapis.com",
    "firebaserules.googleapis.com",
    "--project",
    projectId,
  );
  const call = async (method, url, body) => {
    const r = await request(url, {
      method,
      headers: {
        Authorization: "Bearer " + gcloud("auth", "print-access-token"),
        "x-goog-user-project": projectId,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  const need = (r, text) => {
    if (r.status !== 200)
      throw Error(`${text} (${r.data.error?.message || r.status})`);
    return r.data;
  };

  const identity = `https://identitytoolkit.googleapis.com/admin/v2/projects/${projectId}`;
  const google = await call(
    "GET",
    identity + "/defaultSupportedIdpConfigs/google.com",
  );
  if (google.status !== 404) need(google, "Login Google tidak dapat dibaca.");
  if (!google.data.enabled)
    throw Error(
      `Login Google belum aktif. Buka ${consoleUrl}/authentication/providers, aktifkan Google, lalu jalankan perintah ini lagi.`,
    );
  const config = need(
    await call("GET", identity + "/config"),
    "Alamat login tidak dapat dibaca.",
  );
  const known = config.authorizedDomains || [];
  if (domains.some((x) => !known.includes(x)))
    need(
      await call("PATCH", identity + "/config?updateMask=authorizedDomains", {
        authorizedDomains: [...new Set([...known, ...domains])],
      }),
      "Alamat login tidak dapat disimpan.",
    );
  console.log("✓ Login Google aktif untuk kedua alamat situs");

  const isDefault = (x) => x.name.endsWith("/databases/(default)");
  if (!firebase("firestore:databases:list").some(isDefault))
    try {
      firebase(
        "firestore:databases:create",
        "(default)",
        "--location",
        "asia-southeast2",
      );
    } catch (e) {
      throw Error(
        `Database belum dapat dibuat otomatis. Buka ${consoleUrl}/firestore, ketuk Create database, pilih Standard dan lokasi Jakarta (asia-southeast2), lalu jalankan perintah ini lagi. (${e.message})`,
      );
    }
  // The rules come first, so nothing is ever stored in an open database.
  firebase("deploy", "--only", "firestore:rules");
  console.log("✓ Database siap dan terkunci");

  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const write = async (path, fields) => {
    // A new database can take a moment before it accepts writes.
    for (let attempt = 1; ; attempt++) {
      const r = await call("PATCH", `${base}/${path}`, { fields });
      if (r.status === 200) return;
      if (attempt === 6) need(r, "Data awal tidak dapat disimpan.");
      await wait(5000);
    }
  };
  await write("admin/" + accountId(account), {});
  const sales = await call("GET", base + "/situs/langganan");
  if (sales.status === 404)
    await write("situs/langganan", {
      harga: { integerValue: "40000" },
      sampai: { timestampValue: "2027-02-21T16:59:59Z" },
      paket: { integerValue: "0" },
    });
  else need(sales, "Pengaturan penjualan tidak dapat dibaca.");
  console.log("✓ Admin:", account);

  // Look at it the way a visitor does: the price is public, the packs are not.
  const { apiKey } = await (
    await request(`https://${projectId}.web.app/__/firebase/init.json`)
  ).json();
  for (let attempt = 1; ; attempt++) {
    const [open, locked] = await Promise.all(
      ["situs/langganan", "paket/1"].map((path) =>
        request(`${base}/${path}?key=${apiKey}`).then((r) => r.status),
      ),
    );
    if (locked === 200)
      throw Error("Paket terbaca tanpa akun. Jangan mengunggah paket dahulu.");
    if (open === 200 && locked === 403) return;
    if (attempt === 12)
      throw Error(
        `Pemeriksaan belum lulus (${open}, ${locked}). Tunggu beberapa menit, lalu jalankan perintah ini lagi.`,
      );
    await wait(5000);
  }
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    await setup();
    console.log(
      `\nSELESAI. Buka ${site}/#langganan, masuk dengan akun Google ini, lalu unggah paket-berbayar.json di halaman admin.`,
    );
  } catch (e) {
    console.error("\nBELUM SELESAI: " + e.message);
    process.exitCode = 1;
  }
}
