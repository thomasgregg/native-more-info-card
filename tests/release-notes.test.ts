import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error The public release script is executable JavaScript.
import { releaseMetadata } from "../scripts/release-notes.mjs";

test("release title and body contain no redundant version heading", () => {
  const metadata = releaseMetadata("# Changelog\n\n## 0.1.0-beta.3\n<!-- release-title: Camera spacing and native navigation -->\n\n- Fix camera spacing.\n\n## 0.1.0-beta.2\n- Earlier work.\n", "0.1.0-beta.3");
  assert.deepEqual(metadata, {title:"Camera spacing and native navigation",notes:"- Fix camera spacing."});
});
test("release metadata falls back to a version-free title", () => {
  assert.deepEqual(releaseMetadata("## 1.2.3\n- Fix", "1.2.3"), {title:"Native More Info Card",notes:"- Fix"});
});
test("release metadata rejects repeated versions and malformed release sections", () => {
  assert.throws(()=>releaseMetadata("## 1.2.3\n<!-- release-title: Native More Info Card v1.2.3 -->\n- Fix","1.2.3"),/must not contain/);
  assert.throws(()=>releaseMetadata("## 1.2.3\n- Fix\n## 1.2.3\n- Duplicate","1.2.3"),/exactly one/);
  assert.throws(()=>releaseMetadata("## 1.2.3\n<!-- release-title: Test -->","1.2.3"),/empty/);
});
test("current changelog and publication workflow use validated metadata", () => {
  const version=JSON.parse(readFileSync("package.json","utf8")).version;
  const {title,notes}=releaseMetadata(readFileSync("CHANGELOG.md","utf8"),version);
  assert.ok(title && notes);
  const workflow=readFileSync(".github/workflows/validate.yml","utf8");
  assert.match(workflow,/node scripts\/release-notes\.mjs/);
  assert.match(workflow,/--title "\$RELEASE_TITLE"/);
});
