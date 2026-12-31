"use strict";

// Leaflet and Plan IGN use the same Web Mercator grid (column x, row y).
const planIgnURL =
  "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0" +
  "&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png" +
  "&TILEMATRIXSET=PM_0_19&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";

async function loadTile(tile, coords, signal) {
  const response = await fetch(L.Util.template(planIgnURL, coords), {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  // An HTTP error can contain a valid PNG with the error printed on it.
  // Never give the browser an image to display before checking the status.
  if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "image/png") {
    throw new Error("WMTS " + response.status);
  }
  const url = URL.createObjectURL(await response.blob());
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
  const failed = new Set();
  const retry = L.DomUtil.create("button", "map-retry");
  retry.type = "button";
  retry.hidden = true;
  retry.textContent = unavailable;
  retry.title = retryLabel;
  retry.setAttribute("aria-label", unavailable + " · " + retryLabel);
  L.DomEvent.disableClickPropagation(retry);
  // Leaflet 1.9 redraw() can send a fractional matrix after fitBounds.
  // Reattaching the grid keeps the view and picks an integer WMTS zoom.
  retry.onclick = () => layer.remove().addTo(map);
  const control = L.control({ position: "bottomleft" });
  control.onAdd = () => retry;
  control.addTo(map);

  layer.createTile = (coords, done) => {
    const tile = document.createElement("img");
    tile.alt = "";
    const request = new AbortController();
    pending.set(tile, request);
    const timeout = setTimeout(() => request.abort(), 12000);
    function finish(error) {
      clearTimeout(timeout);
      // The user may have panned, closed the map or switched days.
      if (!pending.delete(tile)) return;
      if (error) {
        tile.removeAttribute("src");
        failed.add(tile);
        retry.hidden = false;
      }
      done(error, tile);
    }
    loadTile(tile, coords, request.signal).then(() => finish(null), finish);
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
