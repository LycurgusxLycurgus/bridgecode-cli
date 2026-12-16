// Decides how a tag is released and writes its notes from CHANGELOG.md.
// Usage: node scripts/release-plan.mjs <tag> <notes-file>   prints "stable" or "prerelease"
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// A version with a "-" suffix is a semver prerelease; anything else is stable.
export function releaseKind(version) {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`Not a release version: ${version}`);
  return version.includes("-") ? "prerelease" : "stable";
}

// The body of the "## <version>" section, without its heading.
export function releaseNotes(changelog, version) {
  const lines = changelog.replace(/\r\n/g, "\n").split("\n");
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const heading = new RegExp(`^## ${escaped}( \\(.*\\))?$`);
  const starts = lines.flatMap((line, i) => (heading.test(line) ? [i] : []));
  if (starts.length !== 1) throw new Error(`CHANGELOG.md needs exactly one "## ${version}" section`);
  if (/candidate/i.test(lines[starts[0]])) throw new Error(`CHANGELOG.md still marks ${version} as a candidate`);
  const rest = lines.slice(starts[0] + 1);
  const next = rest.findIndex(line => line.startsWith("## "));
  const body = (next < 0 ? rest : rest.slice(0, next)).join("\n").trim();
  if (!body) throw new Error(`CHANGELOG.md section ${version} is empty`);
  return body + "\n";
}

export function releasePlan(tag, pkg, changelog) {
  if (tag !== `v${pkg.version}`) throw new Error(`Tag ${tag} does not match package version ${pkg.version}`);
  return { kind: releaseKind(pkg.version), notes: releaseNotes(changelog, pkg.version) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [tag, out] = process.argv.slice(2);
  if (!tag || !out) throw new Error("Usage: node scripts/release-plan.mjs <tag> <notes-file>");
  const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const plan = releasePlan(tag, pkg, readFileSync(path.join(root, "CHANGELOG.md"), "utf8"));
  writeFileSync(out, plan.notes);
  process.stdout.write(plan.kind + "\n");
}
