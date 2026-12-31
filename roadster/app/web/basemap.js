"use strict";

// Leaflet and Plan IGN use the same Web Mercator grid (column x, row y).
const planIgnURL =
  "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0" +
  "&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png" +
  "&TILEMATRIXSET=PM_0_19&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";

async function fetchTile(url, signal, cache) {
  const response = await fetch(url, {
    signal,
    cache,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  // An HTTP error can contain a valid PNG with the error printed on it.
  // Never give the browser an image to display before checking the status.
  if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "image/png") {
    throw new Error("WMTS " + response.status);
  }
  return response.blob();
}

// Two previews may use the same missing image. Only share the network request
// while it is active. Each map still owns its image and can unload independently.
const refreshing = new Map();
async function reloadTile(url, signal) {
  let job = refreshing.get(url);
  if (!job) {
    const controller = new AbortController();
    job = { controller, users: 0, image: fetchTile(url, controller.signal, "reload") };
    refreshing.set(url, job);
  }
  job.users++;
  function cancel() {
    if (--job.users === 0) {
      refreshing.delete(url);
      job.controller.abort();
    }
  }
  signal.addEventListener("abort", cancel, { once: true });
  try {
    return await job.image;
  } finally {
    signal.removeEventListener("abort", cancel);
    if (refreshing.get(url) === job) refreshing.delete(url);
  }
}

async function loadTile(tile, coords, signal, cache = "default") {
  const source = L.Util.template(planIgnURL, coords);
  const image = await (cache === "reload" ? reloadTile(source, signal) : fetchTile(source, signal, cache));
  if (signal.aborted) throw signal.reason;
  const url = URL.createObjectURL(image);
  try {
    tile.src = url;
    await tile.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
}

function addBasemap(map, unavailable, retryLabel) {
  const layer = L.gridLayer({
    maxZoom: 19,
    noWrap: true,
    attribution: '<a href="https://cartes.gouv.fr/" target="_blank" rel="noopener noreferrer">© IGN</a>',
  });
  const pending = new Map();
  const failed = new Map();
  const retry = L.DomUtil.create("button", "map-retry");
  retry.type = "button";
  retry.hidden = true;
  retry.textContent = unavailable;
  retry.title = retryLabel;
  retry.setAttribute("aria-label", unavailable + " · " + retryLabel);
  L.DomEvent.disableClickPropagation(retry);
  retry.onclick = () => {
    retry.hidden = true;
    for (const reload of failed.values()) reload();
    failed.clear();
  };
  const control = L.control({ position: "bottomleft" });
  control.onAdd = () => retry;
  control.addTo(map);

  layer.createTile = (coords, done) => {
    const tile = document.createElement("img");
    tile.alt = "";
    function requestTile(cache) {
      const request = new AbortController();
      pending.set(tile, request);
      const timeout = setTimeout(() => request.abort(), 12000);
      function finish(error) {
        clearTimeout(timeout);
        // Unloaded tiles must not trigger retries or late Leaflet callbacks.
        if (!pending.delete(tile)) return;
        // A 404 can have the same cache lifetime as a valid tile. Retry once
        // from the network and let the browser cache the fresh response.
        if (error && cache === "default") return requestTile("reload");
        if (error) {
          tile.removeAttribute("src");
          failed.set(tile, () => requestTile("reload"));
          retry.hidden = false;
        }
        done(error, tile);
      }
      loadTile(tile, coords, request.signal, cache).then(() => finish(null), finish);
    }
    requestTile("default");
    return tile;
  };
  layer.on("tileunload", ({ tile }) => {
    pending.get(tile)?.abort();
    pending.delete(tile);
    failed.delete(tile);
    retry.hidden = failed.size === 0;
  });
  layer.addTo(map);
}
