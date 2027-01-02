#!/usr/bin/env node
// Sends the "Please update" screen to old iPhone builds. See README.md.
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync, execSync } = require("child_process");

const app = path.dirname(require.resolve("../package.json"));
const builds = require("./builds.json");
const dist = path.join(__dirname, "dist");
const send = process.argv.includes("--send");

/** What every build in builds.json has inside. Another version would crash it. */
const INSTALLED = { "react-native": "0.81.5", react: "19.1.0", expo: "54.0.34", "expo-modules-core": "3.0.30", "expo-font": "14.0.11", "expo-asset": "12.0.13" };
/** Newest build this may ever reach. 14 and up are version 1.0.5. */
const LAST_OLD_BUILD = 13;

const fail = (why) => {
  console.error(why);
  process.exit(1);
};
const eas = path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "eas-cli", "bin", "run");
const easJson = (args) =>
  JSON.parse(execFileSync(process.execPath, [eas, ...args, "--json", "--non-interactive"], { cwd: app, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));

for (const [name, version] of Object.entries(INSTALLED)) {
  const now = require(path.join(app, "node_modules", name, "package.json")).version;
  if (now !== version) fail(`${name} is ${now} here but ${version} in the old builds. Don't send this.`);
}

// Trust Expo's own record of each build, not only the list in this folder.
const known = easJson(["build:list", "--platform", "ios", "--status", "finished", "--limit", "50"]);
for (const { version, build, runtime } of builds) {
  const same = known.filter((b) => b.runtime?.version === runtime);
  if (!same.length || same.some((b) => Number(b.appBuildVersion) > LAST_OLD_BUILD)) fail(`${version} (${build}) doesn't match an old build on Expo.`);
}
console.log(`${builds.length} old builds confirmed on Expo.`);

fs.rmSync(dist, { recursive: true, force: true });
const expo = path.join(app, "node_modules", "expo", "bin", "cli");
const exported = spawnSync(process.execPath, [expo, "export", "--platform", "ios", "--output-dir", "dist", "--dump-assetmap"], { cwd: __dirname, stdio: "inherit" });
if (exported.status !== 0) fail("The screen didn't build.");

if (!send) {
  console.log("Checked. Nothing was sent: add --send for that.");
  process.exit(0);
}
if (execSync("git status --porcelain", { cwd: app, encoding: "utf8" }).trim()) fail("Commit first, so what is sent is on record.");

for (const { version, build, runtime } of builds) {
  console.log(`\n── ${version} (${build}) ──`);
  const sent = spawnSync(
    process.execPath,
    [eas, "update", "--branch", "production", "--platform", "ios", "--skip-bundler", "--input-dir", "dist", "--message", `Please update screen for iPhone ${version} (${build})`, "--non-interactive"],
    { cwd: __dirname, stdio: "inherit", env: { ...process.env, OLD_RUNTIME: runtime } },
  );
  if (sent.status !== 0) fail(`Stopped at ${version} (${build}). Builds before it were sent.`);
}
console.log(`\nSent to ${builds.length} old builds.`);
