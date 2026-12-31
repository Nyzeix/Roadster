"use strict";

// Exercise the production tile loader offline. Some tile servers return a
// decodable PNG even when they reject the request with an HTTP error.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const code = fs.readFileSync(path.join(__dirname, "../roadster/app/web/basemap.js"), "utf8");

async function testBasemap() {
  const tile = { decode: async () => {} };
  const coords = { z: 11, x: 1035, y: 704 };
  const signal = new AbortController().signal;
  let response;
  const revoked = [];
  const load = vm.runInNewContext(code + "\nloadTile", {
    L: { Util: { template: (url, values) => url.replace(/{(\w+)}/g, (_, key) => values[key]) } },
    URL: {
      createObjectURL: () => "blob:map",
      revokeObjectURL: (url) => revoked.push(url),
    },
    fetch: async (url, options) => {
      const wmts = new URL(url);
      assert.equal(wmts.origin + wmts.pathname, "https://data.geopf.fr/wmts");
      assert.equal(wmts.searchParams.get("LAYER"), "GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2");
      assert.equal(wmts.searchParams.get("TILEMATRIXSET"), "PM_0_19");
      assert.equal(wmts.searchParams.get("TILEMATRIX"), "11");
      assert.equal(wmts.searchParams.get("TILEROW"), "704");
      assert.equal(wmts.searchParams.get("TILECOL"), "1035");
      assert.equal(options.credentials, "omit");
      assert.equal(options.referrerPolicy, "no-referrer");
      assert.equal(options.signal, signal);
      return response;
    },
  });

  for (const [status, type] of [
    [403, "image/png"],
    [200, "text/xml"],
    [503, "text/html"],
  ]) {
    response = new Response("error", { status, headers: { "content-type": type } });
    await assert.rejects(load(tile, coords, signal), /WMTS/);
    assert.equal(response.bodyUsed, false);
    assert.equal(tile.src, undefined);
  }

  response = new Response("map", { headers: { "content-type": "image/png" } });
  await load(tile, coords, signal);
  assert.equal(tile.src, "blob:map");
  assert.deepEqual(revoked, ["blob:map"]);

  response = new Response("invalid", { headers: { "content-type": "image/png" } });
  tile.decode = async () => {
    throw Error("Invalid image");
  };
  await assert.rejects(load(tile, coords, signal), /Invalid image/);
  assert.equal(revoked.length, 2);
  console.log("WMTS coordinates, privacy, error images and cleanup verified.");
}

testBasemap().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
