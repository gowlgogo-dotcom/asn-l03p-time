// Run once in Cloud Shell. Lets the release workflow on main publish Hosting, without a stored key.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { projectId, publish, stage } from "./hosting.mjs";

export const projectNumber = "721642827607";
const repository = "gowlgogo-dotcom/asn-l03p-time";
const repositoryId = "1506176557";
const email = `rilis-situs@${projectId}.iam.gserviceaccount.com`;
const pool = ["--location=global", "--workload-identity-pool=github"];
// Only this workflow file, on main, in this repository can sign in.
export const condition = [
  `assertion.repository_id=='${repositoryId}'`,
  "assertion.ref=='refs/heads/main'",
  `assertion.workflow_ref=='${repository}/.github/workflows/rilis.yml@refs/heads/main'`,
].join(" && ");

function gcloud(...args) {
  const out = spawnSync(
    "gcloud",
    [...args, "--project", projectId, "--quiet"],
    { encoding: "utf8" },
  );
  if (out.error) throw out.error;
  if (out.status !== 0) throw Error((out.stderr || "gcloud gagal").trim());
  return out.stdout.trim();
}

export async function setup(run = gcloud, pause = wait) {
  // New APIs, accounts and pools take a short while before other calls can see them.
  const retry = async (...args) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return run(...args);
      } catch (e) {
        if (attempt === 6) throw e;
        await pause(10000);
      }
    }
  };
  const ensure = async (describe, create) => {
    try {
      run(...describe);
    } catch (e) {
      if (!/NOT_FOUND|not found|does not exist/i.test(e.message)) throw e;
      await retry(...create);
    }
  };
  if (
    run("projects", "describe", projectId, "--format=value(projectNumber)") !==
    projectNumber
  )
    throw Error("Proyek yang terbuka bukan proyek ASN.");
  run(
    "services",
    "enable",
    ...[
      "iam",
      "iamcredentials",
      "sts",
      "cloudresourcemanager",
      "serviceusage",
      "firebase",
      "firebasehosting",
    ].map((x) => x + ".googleapis.com"),
  );
  console.log("✓ Layanan izin aktif");

  await retry("iam", "service-accounts", "list", "--format=value(email)");
  await ensure(
    ["iam", "service-accounts", "describe", email],
    [
      "iam",
      "service-accounts",
      "create",
      "rilis-situs",
      "--display-name=Rilis situs otomatis",
    ],
  );
  for (const role of [
    "roles/firebasehosting.admin",
    "roles/serviceusage.serviceUsageConsumer",
  ])
    await retry(
      "projects",
      "add-iam-policy-binding",
      projectId,
      `--member=serviceAccount:${email}`,
      `--role=${role}`,
      "--condition=None",
    );
  console.log("✓ Akun rilis siap, dengan izin Hosting saja");

  const pools = ["iam", "workload-identity-pools"];
  await ensure(
    [...pools, "describe", "github", "--location=global"],
    [...pools, "create", "github", "--location=global"],
  );
  const mapping = [
    "--attribute-mapping=google.subject=assertion.sub,attribute.repository_id=assertion.repository_id",
    `--attribute-condition=${condition}`,
  ];
  await ensure(
    [...pools, "providers", "describe", "rilis", ...pool],
    [
      ...pools,
      "providers",
      "create-oidc",
      "rilis",
      ...pool,
      "--issuer-uri=https://token.actions.githubusercontent.com",
      ...mapping,
    ],
  );
  await retry(
    ...pools,
    "providers",
    "update-oidc",
    "rilis",
    ...pool,
    ...mapping,
  );
  await retry(
    "iam",
    "service-accounts",
    "add-iam-policy-binding",
    email,
    "--role=roles/iam.workloadIdentityUser",
    `--member=principalSet://iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/github/attribute.repository_id/${repositoryId}`,
  );
  console.log("✓ GitHub tersambung tanpa kunci rahasia");
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    await setup();
    console.log("Menayangkan versi terbaru. Tunggu sebentar…");
    console.log("Situs terverifikasi:", await publish(stage()));
    console.log("\nSELESAI. Rilis berikutnya tidak perlu perintah lagi.");
  } catch (e) {
    console.error("\nBELUM SELESAI: " + e.message);
    process.exitCode = 1;
  }
}
