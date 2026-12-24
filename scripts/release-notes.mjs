// Home Assistant prepends the GitHub tag to the release title. Keep that
// version out of both the title and the repeated changelog section heading.
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const starFooter = "⭐ **Enjoying Native More Info Card?** Please [give it a star on GitHub](https://github.com/thomasgregg/native-more-info-card). It helps other Home Assistant users discover the project and is a great way to show your support.";

export function withStarFooter(notes) {
  const body = notes.trimEnd();
  // Keep a release-specific star request when the author supplied one.
  const footer = body.split("\n").at(-1);
  if (footer?.startsWith("⭐ ") && footer.includes("](https://github.com/thomasgregg/native-more-info-card)")) return body;
  return body + "\n\n---\n\n" + starFooter;
}

export function releaseMetadata(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const marker = `## ${version}`;
  if (lines.filter(line => line === marker).length !== 1) {
    throw new Error(`Expected exactly one changelog section for ${version}`);
  }
  const start = lines.indexOf(marker) + 1;
  const end = lines.findIndex((line, index) => index >= start && line.startsWith("## "));
  const section = lines.slice(start, end === -1 ? undefined : end);
  const titles = section.filter(line => /^<!-- release-title:/.test(line));
  if (titles.length > 1) throw new Error("Duplicate release title");
  const explicit = titles[0]?.match(/^<!-- release-title: (.+) -->$/)?.[1];
  if (titles.length && !explicit) throw new Error("Invalid release title");
  const title = explicit?.trim() || "Native More Info Card";
  // A user-facing title may describe features, but must never repeat the tag.
  if (/\bv?\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/i.test(title)) {
    throw new Error("Release title must not contain a version number");
  }
  const notes = section.filter(line => line !== titles[0]).join("\n").trim();
  if (!notes) throw new Error("Release notes are empty");
  return { title, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {version} = JSON.parse(readFileSync("package.json", "utf8"));
  const {title, notes} = releaseMetadata(readFileSync("CHANGELOG.md", "utf8"), version);
  writeFileSync("release-notes.md", withStarFooter(notes) + "\n");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `title=${title}\n`);
  else console.log(title);
}
