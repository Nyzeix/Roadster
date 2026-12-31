"use strict";

// Offline check for every UI string, including labels in static markup.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = (file) => fs.readFileSync(path.join(__dirname, "../roadster/app/web", file), "utf8");
const catalogue = vm.runInNewContext(read("strings.js") + "\nstrings");
const used = new Set(["liked", "done", "stop", "stops"]);
for (const [, key] of read("app.js").matchAll(/\btr\("([\w]+)"/g)) used.add(key);
for (const [, key] of read("index.html").matchAll(/data-(?:text|label)="(\w+)"/g)) used.add(key);
assert.deepEqual(new Set(Object.keys(catalogue)), used);
for (const [key, labels] of Object.entries(catalogue)) {
  assert.deepEqual(Object.keys(labels).sort(), ["en", "fr"], key);
  assert(labels.fr.trim() && labels.en.trim(), key);
  const fields = (text) => (text.match(/\{\w+\}/g) || []).sort();
  assert.deepEqual(fields(labels.fr), fields(labels.en), key);
}
console.log("Checked", used.size, "UI strings in English and French.");
