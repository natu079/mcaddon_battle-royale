import { build, context } from "esbuild";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const p = (...parts) => join(root, ...parts);
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const writeJson = (path, value) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

const pkg = readJson(p("package.json"));

function installedVersion(name, required = true) {
  const file = p("node_modules", name, "package.json");
  if (!existsSync(file)) {
    if (!required) return null;
    console.error(`エラー: ${name} がありません。先に npm install を実行してください。`);
    process.exit(1);
  }
  return readJson(file).version;
}

const serverVersion = installedVersion("@minecraft/server");
const serverUiVersion = installedVersion("@minecraft/server-ui");
const vanillaVersion = installedVersion("@minecraft/vanilla-data", false);

function toSemver(version) {
  return version.split(".").slice(0, 3).map(Number);
}

function minEngineVersion() {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(vanillaVersion ?? "");
  return match
    ? [Number(match[1]), Number(match[2]), Number(match[3])]
    : [1, 26, 0];
}

const packVersion = toSemver(pkg.version);
const engineVersion = minEngineVersion();
const buildDir = p("build");
const distDir = p("dist");

const BP_DIR = p("packs/BP");
const RP_DIR = p("packs/RP");
const BUILD_BP = p("build/BP");
const BUILD_RP = p("build/RP");

const entryPoint = p("src/main.ts");
const scriptOut = p("build/BP/scripts/main.js");

function patchManifests() {
  const bp = readJson(p("build/BP/manifest.json"));
  const rp = readJson(p("build/RP/manifest.json"));

  for (const manifest of [bp, rp]) {
    manifest.header.version = packVersion;
    manifest.header.min_engine_version = engineVersion;
    for (const module of manifest.modules) {
      module.version = packVersion;
    }
  }

  for (const dependency of bp.dependencies) {
    if (dependency.module_name === "@minecraft/server") {
      dependency.version = serverVersion;
    } else if (dependency.module_name === "@minecraft/server-ui") {
      dependency.version = serverUiVersion;
    } else if (dependency.uuid) {
      dependency.version = packVersion;
    }
  }

  writeJson(p("build/BP/manifest.json"), bp);
  writeJson(p("build/RP/manifest.json"), rp);
}

function prepare() {
  rmSync(buildDir, { recursive: true, force: true });

  if (!existsSync(BP_DIR) || !existsSync(RP_DIR)) {
    console.error("エラー: packs/BP または packs/RP が見つかりません。");
    process.exit(1);
  }

  mkdirSync(buildDir, { recursive: true });
  cpSync(BP_DIR, BUILD_BP, { recursive: true });
  cpSync(RP_DIR, BUILD_RP, { recursive: true });
  patchManifests();
}

function zip(output, cwd, entries) {
  rmSync(output, { force: true });
  try {
    execFileSync("zip", ["-qr", output, ...entries], { cwd });
  } catch (error) {
    if (error.code === "ENOENT") {
      console.error("エラー: zip コマンドが見つかりません。sudo apt install zip で導入してください。");
      process.exit(1);
    }
    throw error;
  }
}

function packageAll() {
  const slug = pkg.name.replace(/^mc-addon-/, "");
  const base = `${slug}_v${pkg.version}`;
  mkdirSync(distDir, { recursive: true });

  const addonPath = join(distDir, `${base}.mcaddon`);
  const bpPath = join(distDir, `${base}_BP.mcpack`);
  const rpPath = join(distDir, `${base}_RP.mcpack`);

  zip(addonPath, buildDir, ["BP", "RP"]);
  zip(bpPath, BUILD_BP, readdirSync(BUILD_BP));
  zip(rpPath, BUILD_RP, readdirSync(BUILD_RP));

  console.log("");
  console.log(`  パック: v${pkg.version} / Script API ${serverVersion} / エンジン ${engineVersion.join(".")}`);
  for (const file of [addonPath, bpPath, rpPath]) {
    console.log(`  ${file.slice(root.length + 1)}`);
  }
  console.log("");
}

const esbuildOptions = {
  entryPoints: [entryPoint],
  outfile: scriptOut,
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  external: ["@minecraft/server", "@minecraft/server-ui"],
  legalComments: "none",
  logLevel: "info",
};

const repackPlugin = {
  name: "repack",
  setup(buildApi) {
    buildApi.onEnd((result) => {
      if (result.errors.length > 0) return;
      patchManifests();
      packageAll();
    });
  },
};

prepare();

if (process.argv.includes("--watch")) {
  const ctx = await context({ ...esbuildOptions, plugins: [repackPlugin] });
  await ctx.watch();
  console.log("変更を監視しています（Ctrl+C で終了）");
} else {
  await build(esbuildOptions);
  patchManifests();
  packageAll();
}
