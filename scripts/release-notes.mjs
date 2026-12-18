#!/usr/bin/env node
// Prints the CHANGELOG.md section for a version (default: package.json's), for the GitHub release body.
//   node scripts/release-notes.mjs [version]
// Exits 1 when the section is missing or empty, so a release cannot go out without notes.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function notesFor(changelog, version) {
  const lines = changelog.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && (/^## \[/.test(l) || /^\[[^\]]+\]: /.test(l)));
  if (end < 0) end = lines.length;
  const body = lines.slice(start + 1, end).join("\n").trim();
  return body || null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const version = process.argv[2] || JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
  const notes = notesFor(readFileSync(join(ROOT, "CHANGELOG.md"), "utf8"), version);
  if (!notes) { console.error(`CHANGELOG.md has no notes for ${version}`); process.exit(1); }
  process.stdout.write(notes + "\n");
}
