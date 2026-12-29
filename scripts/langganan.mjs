// Releases the paid version from Cloud Shell. It can be run again at any time.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { chooseProject, cli, marker, projectId, root } from "./hosting.mjs";

const site = `https://${projectId}.web.app`;
const region = "us-central1";
const consoleUrl = `https://console.firebase.google.com/project/${projectId}`;
const services = [
  "identitytoolkit",
  "firestore",
  "firebasestorage",
  "storage",
  "cloudfunctions",
  "cloudbuild",
  "run",
  "artifactregistry",
  "eventarc",
  "pubsub",
].map((x) => x + ".googleapis.com");

function command(name, args, options = {}) {
  const out = spawnSync(name, args, {
    cwd: root,
    encoding: "utf8",
    ...options,
  });
  if (out.error) throw out.error;
  if (out.status !== 0)
    throw Error((out.stderr || "").trim() || `Perintah ${name} gagal.`);
  return (out.stdout || "").trim();
}
const real = {
  run: cli,
  gcloud: (...args) => command("gcloud", [...args, "--quiet"]),
  // Installing and deploying print their own progress.
  show: (name, ...args) => command(name, args, { stdio: "inherit" }),
  request: fetch,
  wait,
  envPath: join(root, "functions", ".env." + projectId),
};

export function readSettings(path) {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split("\n")
      .map((line) => /^([A-Z_]+)="?(.*?)"?$/.exec(line))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}
export function endDate(text, now = Date.now()) {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? Date.parse(text + "T23:59:59+07:00")
    : NaN;
  if (!(time > now))
    throw Error(
      "Tanggal akhir akses harus di masa depan, dengan format 2027-02-21.",
    );
  return text;
}

export async function release(until, tools = real) {
  const { run, gcloud, show, request, envPath } = tools;
  const firebase = (...args) => run(root, ...args, "--project", projectId);
  const saved = readSettings(envPath);
  const last = endDate(until || saved.UNTIL || "2027-02-21");
  chooseProject(run(root, "projects:list"));
  const account = gcloud("config", "get-value", "account");
  console.log("Proyek:", projectId, "\nAkun:", account);

  gcloud(
    "services",
    "enable",
    "cloudbilling.googleapis.com",
    "--project",
    projectId,
  );
  const billing = gcloud(
    "billing",
    "projects",
    "describe",
    projectId,
    "--format=value(billingEnabled)",
  );
  if (billing.toLowerCase() !== "true")
    throw Error(
      `Paket Blaze belum aktif. Aktifkan di ${consoleUrl}/usage/details lalu jalankan perintah ini lagi.`,
    );
  console.log("✓ Paket Blaze aktif");
  gcloud("services", "enable", ...services, "--project", projectId);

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
  const google = await call(
    "GET",
    `https://identitytoolkit.googleapis.com/admin/v2/projects/${projectId}/defaultSupportedIdpConfigs/google.com`,
  );
  if (![200, 404].includes(google.status))
    throw Error(
      "Pengaturan login tidak dapat dibaca: " +
        (google.data.error?.message || google.status),
    );
  if (!google.data.enabled || !google.data.clientId)
    throw Error(
      `Login Google belum aktif. Aktifkan Google di ${consoleUrl}/authentication/providers lalu jalankan perintah ini lagi.`,
    );
  console.log("✓ Login Google aktif");

  let [app] = firebase("apps:list", "WEB");
  if (!app) app = firebase("apps:create", "WEB", "ASN L03P TIME");
  const key = firebase("apps:sdkconfig", "WEB", app.appId).sdkConfig?.apiKey;
  if (!key) throw Error("Kunci aplikasi web tidak ditemukan.");

  const isDefault = (x) => x.name.endsWith("/databases/(default)");
  if (!firebase("firestore:databases:list").some(isDefault))
    firebase("firestore:databases:create", "(default)", "--location", region);
  console.log("✓ Database siap");

  const bucketUrl = `https://firebasestorage.googleapis.com/v1alpha/projects/${projectId}/defaultBucket`;
  let bucket = await call("GET", bucketUrl);
  if (bucket.status === 404)
    bucket = await call("POST", bucketUrl, { location: region });
  if (bucket.status !== 200)
    throw Error(
      `Penyimpanan belum siap. Buka ${consoleUrl}/storage, ketuk Get started, pilih ${region}, lalu jalankan perintah ini lagi. (${bucket.data.error?.message || bucket.status})`,
    );
  console.log("✓ Penyimpanan siap");

  const settings = {
    PRICE: "40000",
    QRIS_URL: site + "/qris.jpg",
    ADMIN_EMAIL: account,
    ...saved,
    UNTIL: last,
    WEB_KEY: key,
    GOOGLE_CLIENT_ID: google.data.clientId,
  };
  writeFileSync(
    envPath,
    Object.entries(settings)
      .map(([k, v]) => `${k}="${v}"\n`)
      .join(""),
    { mode: 0o600 },
  );
  console.log(
    `✓ Admin ${settings.ADMIN_EMAIL}, harga Rp${settings.PRICE}, berlaku sampai ${last}`,
  );

  show("npm", "ci", "--prefix", "functions", "--no-audit", "--no-fund");
  for (let attempt = 1; ; attempt++) {
    try {
      show(
        "npx",
        "-y",
        "firebase-tools@latest",
        "deploy",
        "--only",
        "firestore:rules,storage,functions:api,hosting",
        "--force",
        "--non-interactive",
        "--project",
        projectId,
      );
      break;
    } catch (e) {
      // Google needs a few minutes to grant permissions on a new project.
      if (attempt === 3) throw e;
      console.log("Izin layanan baru belum siap. Mencoba lagi dalam 90 detik…");
      await tools.wait(90000);
    }
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const [page, api] = await Promise.all([
      request(site + "/?asn=" + Date.now()).then((r) => r.text()),
      request(site + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"action":"config"}',
      }).then((r) => r.json()),
    ]).catch(() => [marker]);
    if (
      !page.includes(marker) &&
      api?.result?.clientId === settings.GOOGLE_CLIENT_ID
    )
      return settings;
    await tools.wait(5000);
  }
  throw Error(
    "Rilis selesai, tetapi server belum menjawab. Jalankan perintah ini lagi beberapa menit lagi.",
  );
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    const [option, value, ...rest] = process.argv.slice(2);
    if ((option && option !== "--sampai") || (option && !value) || rest.length)
      throw Error("Opsi tidak dikenal. Contoh: --sampai 2027-03-07");
    await release(value);
    console.log(
      `\nVersi berlangganan terverifikasi: ${site}\nBerikutnya: masuk ke situs dengan akun admin, buka Admin, lalu unggah paket-berbayar.json.`,
    );
  } catch (e) {
    console.error("\n" + e.message);
    process.exitCode = 1;
  }
}
