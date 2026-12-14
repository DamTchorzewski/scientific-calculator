// Packages a release: zips the web build into release/scientific-calculator-<tag>-web.zip, packs the engine into
// release/damreboot-calc-engine-<version>.tgz, writes release/SHA256SUMS.txt and the notes of this tag only
// (release-notes.md, git-cliff --latest). Called by .github/workflows/release.yml:
//   pnpm release:package v1.0.0
// Standard: reops/standards/open-source.md (release.yml)

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const tag = process.argv[2];
if (!tag || !/^v\d+\.\d+\.\d+(-[\w.]+)?$/.test(tag)) {
  console.error("usage: pnpm release:package v1.2.3");
  process.exit(2);
}
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
if (`v${version}` !== tag.replace(/-.*/, "") && `v${version}` !== tag) {
  console.error(
    `package.json says ${version}, the tag is ${tag}: bump the version in the release commit.`,
  );
  process.exit(1);
}

rmSync("release", { recursive: true, force: true });
mkdirSync("release");
const zip = `scientific-calculator-${tag}-web.zip`;
execFileSync("zip", ["-qr", path.join("..", "..", "..", "release", zip), "."], {
  cwd: "apps/web/dist",
  stdio: "inherit",
});
execFileSync("pnpm", ["pack", "--pack-destination", path.join("..", "..", "release")], {
  cwd: "packages/engine",
  stdio: "inherit",
});

const sums = readdirSync("release")
  .map(
    (file) =>
      `${createHash("sha256")
        .update(readFileSync(path.join("release", file)))
        .digest("hex")}  ${file}`,
  )
  .join("\n");
writeFileSync(path.join("release", "SHA256SUMS.txt"), `${sums}\n`);

const notes = execFileSync("pnpm", ["exec", "git-cliff", "--latest", "--strip", "header"], {
  encoding: "utf8",
});
writeFileSync("release-notes.md", notes);
console.log(`- release/${zip}, the engine tarball, release/SHA256SUMS.txt, release-notes.md`);
