import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { condition, projectNumber, setup } from "./otomatis.mjs";

const workflow = readFileSync(
  new URL("../.github/workflows/rilis.yml", import.meta.url),
  "utf8",
);
const fake = (existing, number = projectNumber) => {
  const calls = [];
  const run = (...args) => {
    calls.push(args.join(" "));
    if (args[0] === "projects" && args[1] === "describe") return number;
    if (args.includes("describe") && !existing) throw Error("NOT_FOUND");
    return "";
  };
  return { calls, run };
};

test("setup creates one Hosting-only identity limited to the main workflow", async () => {
  const { calls, run } = fake(false);
  await setup(run, async () => {});
  const roles = calls.flatMap((c) => c.match(/--role=\S+/g) || []);
  assert.deepEqual(roles, [
    "--role=roles/firebasehosting.admin",
    "--role=roles/serviceusage.serviceUsageConsumer",
    "--role=roles/iam.workloadIdentityUser",
  ]);
  assert.equal(calls.filter((c) => / create(-oidc)? /.test(c)).length, 3);
  assert.ok(!calls.some((c) => c.includes("keys create")));
  assert.match(condition, /ref=='refs\/heads\/main'/);
  assert.ok(
    workflow.includes(
      `projects/${projectNumber}/locations/global/workloadIdentityPools/github/providers/rilis`,
    ),
  );
});

test("setup can be repeated, and stops on the wrong project or a refusal", async () => {
  const again = fake(true);
  await setup(again.run, async () => {});
  assert.ok(!again.calls.some((c) => / create(-oidc)? /.test(c)));
  const wrong = fake(true, "1");
  await assert.rejects(
    setup(wrong.run, async () => {}),
    /bukan proyek ASN/,
  );
  assert.equal(wrong.calls.length, 1);
  const refused = (...a) => {
    if (a.includes("describe") && a[0] === "iam")
      throw Error("PERMISSION_DENIED");
    return projectNumber;
  };
  await assert.rejects(
    setup(refused, async () => {}),
    /PERMISSION_DENIED/,
  );
});
