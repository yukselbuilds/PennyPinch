import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const json = (file) => JSON.parse(read(file));
const cargoPackage = read("src-tauri/Cargo.toml").split(/^(?=\[)/m)
  .find((entry) => /^\[package\]\r?$/m.test(entry));
const cargoLockPackage = read("src-tauri/Cargo.lock").split(/^\[\[package\]\]\s*$/m)
  .find((entry) => /^name = "headroom-desktop"\r?$/m.test(entry));
const tomlVersion = (entry) => /^version\s*=\s*"([^"]+)"\s*$/m.exec(entry ?? "")?.[1];
const version = json("package.json").version;
const inputs = {
  "src-tauri/Cargo.toml": tomlVersion(cargoPackage),
  "src-tauri/Cargo.lock": tomlVersion(cargoLockPackage),
  "src-tauri/tauri.conf.json": json("src-tauri/tauri.conf.json").version,
  "compatibility/clients.json": json("compatibility/clients.json").release.app_version,
};

const [tag, ...extra] = process.argv.slice(2);
if (extra.length || (tag !== undefined && tag !== "v" + version)) {
  console.error("The release tag must match v" + version + ".");
  process.exit(1);
}
if (typeof version !== "string" || !/^\d+\.\d+\.\d+(?:-preview\.[1-9]\d*)?$/.test(version)) {
  console.error("package.json must contain a stable or preview version.");
  process.exit(1);
}
const mismatches = Object.entries(inputs).filter(([, value]) => value !== version);
for (const [file, value] of mismatches) {
  console.error(file + " has version " + (value ?? "missing") + ". Expected " + version + ".");
}
if (mismatches.length) process.exit(1);
console.log("Release version matches across all source inputs: " + version);
