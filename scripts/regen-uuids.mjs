import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const writeJson = (path, value) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

const bpPath = join(root, "..", "packs", "BP", "manifest.json");
const rpPath = join(root, "..", "packs", "RP", "manifest.json");

const bp = readJson(bpPath);
const rp = readJson(rpPath);

const oldRpUuid = rp.header.uuid;
const newRpUuid = randomUUID();

bp.header.uuid = randomUUID();
for (const module of bp.modules) {
  module.uuid = randomUUID();
}
for (const dependency of bp.dependencies) {
  if (dependency.uuid === oldRpUuid) {
    dependency.uuid = newRpUuid;
  }
}

rp.header.uuid = newRpUuid;
for (const module of rp.modules) {
  module.uuid = randomUUID();
}

writeJson(bpPath, bp);
writeJson(rpPath, rp);

console.log("BP / RP の UUID をすべて作り直しました。");
console.log(`  BP header: ${bp.header.uuid}`);
console.log(`  RP header: ${rp.header.uuid}`);
