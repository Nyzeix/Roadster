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
      assert.equal(options.cache, "default");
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

// Use the real GridLayer callbacks with a small offline Leaflet stand-in.
async function testRetries() {
  const calls = [];
  const completed = [];
  const coords = { z: 9, x: 258, y: 176 };
  const button = { setAttribute() {} };
  const layer = {
    addTo() {},
    on(event, handler) {
      this[event] = handler;
    },
  };
  const addBasemap = vm.runInNewContext(code + "\naddBasemap", {
    L: {
      Util: { template: (url, values) => url.replace(/{(\w+)}/g, (_, key) => values[key]) },
      gridLayer: () => layer,
      control: () => ({ addTo() {} }),
      DomUtil: { create: () => button },
      DomEvent: { disableClickPropagation() {} },
    },
    document: {
      createElement: () => ({ decode: async () => {}, removeAttribute() {} }),
    },
    AbortController,
    setTimeout,
    clearTimeout,
    URL,
    fetch: (url, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () => reject(options.signal.reason));
        calls.push({
          url,
          ...options,
          respond(status) {
            resolve(new Response("tile", { status, headers: { "content-type": "image/png" } }));
          },
        });
      }),
  });
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  const create = (point = coords) =>
    layer.createTile(point, (error, tile) => completed.push({ error, tile }));
  const modes = () => calls.map((c) => c.cache);
  addBasemap({}, "Unavailable", "Retry");

  // A shared cached 404 needs one fresh request. Closing one preview must
  // leave the other preview's download alive.
  const a = create(),
    b = create();
  calls[0].respond(404);
  calls[1].respond(404);
  await flush();
  assert.deepEqual(modes(), ["default", "default", "reload"]);
  assert.equal(calls[2].url, calls[0].url);
  assert.equal(button.hidden, true);
  assert.equal(completed.length, 0);
  layer.tileunload({ tile: a });
  assert.equal(calls[2].signal.aborted, false);
  calls[2].respond(200);
  await flush();
  assert.deepEqual(completed, [{ error: null, tile: b }]);
  assert.equal(button.hidden, true);

  // Persistent errors stop after one retry. Manual retry only touches the
  // failed tile, even if a neighbour has already loaded.
  calls.length = 0;
  completed.length = 0;
  const good = create({ ...coords, x: 259 }),
    bad = create();
  calls[0].respond(200);
  calls[1].respond(503);
  await flush();
  calls[2].respond(503);
  await flush();
  assert.deepEqual(modes(), ["default", "default", "reload"]);
  assert.equal(button.hidden, false);
  assert.equal(completed[0].tile, good);
  assert.match(completed[1].error.message, /503/);
  button.onclick();
  assert.deepEqual(modes(), ["default", "default", "reload", "reload"]);
  assert.equal(calls[3].url, calls[1].url);
  calls[3].respond(200);
  await flush();
  assert.deepEqual(completed.at(-1), { error: null, tile: bad });
  assert.equal(button.hidden, true);

  // Removing the last consumer aborts the request, with no late callbacks.
  for (const duringRetry of [false, true]) {
    calls.length = 0;
    completed.length = 0;
    const tile = create();
    if (duringRetry) {
      calls[0].respond(404);
      await flush();
    }
    layer.tileunload({ tile });
    await flush();
    assert.equal(calls.at(-1).signal.aborted, true);
    assert.equal(calls.length, duringRetry ? 2 : 1);
    assert.equal(completed.length, 0);
    assert.equal(button.hidden, true);
  }
  console.log("Automatic cache refresh, shared downloads, manual retry and cancellation verified.");
}

testBasemap()
  .then(testRetries)
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
