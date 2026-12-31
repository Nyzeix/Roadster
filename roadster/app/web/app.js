"use strict";
const $ = (s) => document.querySelector(s);
const ui = $("#app"),
  detail = $("#detail"),
  prefs = $("#prefs");
const icons = {
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="M6 18 18 6M6 6h12v12"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  heart: '<path d="M12 21S2 15 2 8.5a5 5 0 0 1 10-1 5 5 0 0 1 10 1C22 15 12 21 12 21Z"/>',
  road: '<path d="M8 3 3 21m13-18 5 18m-9-18v3m0 4v3m0 4v4"/>',
  refresh: '<path d="M3 11a9 9 0 0 1 15-6l3 3m0-5v5h-5m5 5a9 9 0 0 1-15 6l-3-3m0 5v-5h5"/>',
  wind: '<path d="M3 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M4 16h10a3 3 0 1 1-3 3"/>',
  water: '<path d="M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13Z"/>',
  tree: '<path d="M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  coffee: '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Zm13 0h1a3 3 0 1 1 0 6h-1M7 3v2m4-2v2m4-2v2"/>',
  route:
    '<circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 18h10a3 3 0 0 0 0-6H6a3 3 0 0 1 0-6h10"/>',
  star: '<path d="M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10Z"/>',
  book: '<path d="M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2ZM5 19a2 2 0 0 1 2-2h12M9 3v10l3-2 3 2V3"/>',
};
function ic(name) {
  return `<svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">${icons[name]}</svg>`;
}
function sky(code, size = 26) {
  let sun =
    '<g stroke="#eda620" stroke-width="2.3" stroke-linecap="round"><circle fill="#ffbf3f" cx="16" cy="16" r="7"/><path d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2"/></g>';
  let cloud =
    '<path d="M9 24a6 6 0 0 1-.7-12 8.7 8.7 0 0 1 16.4 2A5 5 0 1 1 25 24Z" fill="#b9c9d6" stroke="#90a5b5" stroke-width="1.2"/>';
  let rain =
    '<path d="m10 26-1 3m7-3-1 3m7-3-1 3" stroke="#3b8fd1" stroke-width="2.4" stroke-linecap="round"/>';
  let graphic =
    code === 0
      ? sun
      : code <= 2
        ? '<g transform="scale(.77)">' + sun + "</g>" + cloud
        : code < 50
          ? cloud
          : code >= 95
            ? cloud + '<path d="m17 18-6 8h5l-1 6 7-10h-6Z" fill="#ffc632"/>'
            : (code >= 71 && code <= 77) || code === 85 || code === 86
              ? cloud + '<path stroke="#7097bc" stroke-width="3" stroke-dasharray="3 3" d="M9 28h16"/>'
              : cloud + rain;
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 32 32">${graphic}</svg>`;
}
function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
function dateName(day, short = false) {
  let d = new Date(day + "T12:00:00");
  return d
    .toLocaleDateString(
      "fr-FR",
      short ? { weekday: "short", day: "numeric" } : { weekday: "long", day: "numeric", month: "long" },
    )
    .replace(".", "")
    .replace(/^./, (c) => c.toLocaleUpperCase("fr-FR"));
}
const kmFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function distanceLabel(km) {
  return kmFormat.format(km) + "\u00a0km";
}
function dur(m) {
  return m < 60
    ? m + " min"
    : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "");
}
function at(w, m) {
  if (!w) return "+" + dur(m);
  const [a, b] = w.start.split(":").map(Number),
    t = a * 60 + b + m;
  return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
}
let state,
  towns,
  day,
  page = "home",
  tab = "liked",
  maps = [],
  bigMap,
  opened,
  poll,
  popupTimer;
async function api(path, body) {
  const res = await fetch(
    "api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Roadster": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).error || "Roadster est indisponible. Réessaie dans un instant.",
    );
  return res.json();
}
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("visible");
  clearTimeout(popupTimer);
  popupTimer = setTimeout(() => $("#toast").classList.remove("visible"), 3600);
}
function townButton() {
  $("#location").innerHTML =
    ic("pin") + esc(state.origin ? towns[state.origin].split(" (")[0] : "Mon départ") + ic("down");
}
function findRoute(id) {
  return state.routes.concat(state.archive).find((r) => r.id === id);
}
function topSlot(date) {
  const list = [];
  for (const r of state.routes)
    for (const [d, w] of Object.entries(r.windows)) {
      if (!date || date === d) list.push({ r, d, w });
    }
  return list.sort((a, b) => b.w.score - a.w.score || a.d.localeCompare(b.d))[0];
}
function markButton(r, key) {
  const active = state[key].includes(r.id),
    like = key === "liked";
  const label = like
    ? active
      ? "Retirer des favoris"
      : "Ajouter aux favoris"
    : active
      ? "Déjà parcourue"
      : "Marquer comme parcourue";
  return `<button data-act="${key}" data-id="${r.id}" type="button" class="${like ? "fav" : "btn plain"} ${active ? "active" : ""}" aria-label="${label}" title="${label}" aria-pressed="${active}">${ic(like ? "heart" : "check")}${like ? "" : label}</button>`;
}
function meteo(w) {
  return `<span>${sky(w.code, 24)}${w.temp} °C</span><span>${ic("water")}${w.rain} %</span><span>${ic("wind")}${w.wind} km/h</span>`;
}
function hero() {
  const slot = topSlot(day),
    best = topSlot();
  const sub = slot
    ? slot.w.score < 45
      ? "Conditions défavorables"
      : slot.d === best.d
        ? "Meilleur créneau de la semaine"
        : "Créneau du jour"
    : "Préparer une balade";
  let featured = slot?.r || state.routes[0],
    w = slot?.w;
  return `<section class="hero"><div class="eyebrow"><i></i>${sub}</div>
   <h1>${dateName(day)}</h1>
   <div id="featured-route" class="legend">${ic("route")}<span>${esc(featured.title)} · ${distanceLabel(featured.km)}</span></div>
   ${
     w
       ? `<div class="conditions"><b>${w.start} – ${w.end}</b><div class="weather-values">${meteo(w)}</div></div>`
       : `<p>${state.fetched ? "Plus de créneau de jour pour la durée de ces boucles." : "Prévisions en attente pour cette sélection."}</p>`
   }
   <button class="btn red" data-act="detail" data-id="${featured.id}" aria-describedby="featured-route">Voir la balade ${ic("arrow")}</button>
   </section>
   <div class="week">${state.days
     .map((d, i) => {
       let v = topSlot(d)?.w,
         picked = day === d;
       return `<button class="day ${picked ? "picked" : ""}" aria-pressed="${picked}" data-act="day" data-value="${d}">
        <span>${i === 0 ? "Aujourd’hui" : dateName(d, true)}</span>
        ${v ? `<div>${sky(v.code)}<b>${v.temp}°</b></div><small>${v.start} – ${v.end}</small>` : "<div>—</div><small>Indisponible</small>"}
     </button>`;
     })
     .join("")}</div>`;
}
function cardSlot(w, kind) {
  if (!w) return `<span>${esc(page === "book" ? kind : "Sans créneau")}</span>`;
  const warning = w.score < 45 ? `<small>${esc(w.label)}</small>` : "";
  return `<div class="slot"><span title="${esc(w.label)}">${sky(w.code, 24)}${w.start} – ${w.end}</span>${warning}</div>`;
}
function card(r, index) {
  const w = r.windows?.[day],
    label = { 65: "Petite boucle", 115: "Demi-journée", 180: "Grande balade" }[r.tier];
  return `<article><div class="mapwrap"><div class="map" id="map${index}"></div>
    <span class="badge">${label}</span>${markButton(r, "liked")}</div>
    <div class="info"><div class="metrics"><b>${distanceLabel(r.km)}</b><span>${ic("clock")}${dur(r.total)}</span><span>${ic("coffee")}${r.visits.length} pauses</span></div>
    <h3><button data-act="detail" data-id="${r.id}">${esc(r.title)}</button></h3>
    <p class="stops">${esc([r.town, ...r.visits.map((p) => p.town), r.town].join(" → "))}</p>
    <div class="meta"><span>${ic("tree")}${r.rural} % hors zone urbaine</span>${state.done.includes(r.id) ? `<span>${ic("check")}Parcourue</span>` : ""}</div>
    <div class="action">${cardSlot(w, r.kind)}<button class="circle" aria-label="Détails de ${esc(r.title)}" data-act="detail" data-id="${r.id}">${ic("arrow")}</button></div></div></article>`;
}
// Keep the full route visible, including the numbered stops. Reserve extra
// room above the route only when a control would cover part of it.
function fitRoute(map, el, line, large) {
  const bounds = L.latLngBounds(line);
  const inset = large ? 40 : 24;
  const fit = (top) =>
    map.fitBounds(bounds, {
      paddingTopLeft: [inset, top],
      paddingBottomRight: [inset, large ? 40 : 28],
      animate: false,
    });
  fit(inset);
  const box = el.getBoundingClientRect();
  const overlays = large
    ? [el.querySelector(".leaflet-control-zoom"), detail.querySelector(".tools")]
    : el.parentElement.querySelectorAll(".badge, .fav");
  const blocked = Array.from(overlays, (node) => node.getBoundingClientRect())
    .filter((rect) => rect.right > box.left && rect.left < box.right && rect.top < box.bottom)
    .map((rect) => ({
      left: rect.left - box.left - 16,
      right: rect.right - box.left + 16,
      bottom: rect.bottom - box.top + 16,
    }));
  const overlaps = line.some((position) => {
    const { x, y } = map.latLngToContainerPoint(position);
    return blocked.some((rect) => x > rect.left && x < rect.right && y < rect.bottom);
  });
  if (overlaps) fit(Math.max(...blocked.map((rect) => rect.bottom)));
}

function drawMap(el, r, large = false) {
  const map = L.map(el, {
    zoomControl: large,
    fadeAnimation: large,
    attributionControl: true,
    dragging: large,
    scrollWheelZoom: false,
    touchZoom: large,
    boxZoom: large,
    keyboard: large,
    doubleClickZoom: large,
    zoomSnap: 0.1,
    zoomDelta: 0.75,
    maxZoom: 18,
  });
  map.attributionControl.setPrefix(false);
  const line = r.line.map(([x, y]) => [y, x]);
  const frame = () => fitRoute(map, el, line, large);
  frame();
  map.on("resize", frame);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
  L.polyline(line, { color: "white", weight: large ? 8 : 6, interactive: false }).addTo(map);
  L.polyline(line, { color: "#e53725", weight: large ? 4.7 : 3.5, interactive: false }).addTo(map);
  r.visits.forEach((v, i) => {
    const marker = L.marker([v.road[1], v.road[0]], {
      keyboard: large,
      interactive: large,
      title: v.title,
      icon: L.divIcon({ html: String(i + 1), className: "numberpin", iconSize: large ? [28, 28] : [20, 20] }),
    }).addTo(map);
    if (large) {
      marker.bindPopup(`<b>${esc(v.title)}</b><br>${esc(v.town)} · ${v.minutes} min`);
      if (v.gap > 60) {
        const point = [v.xy[1], v.xy[0]];
        L.polyline([marker.getLatLng(), point], { dashArray: "3 5", weight: 2, color: "#222" }).addTo(map);
        L.circleMarker(point, { radius: 5, fillColor: "white", color: "#222", fillOpacity: 1 })
          .bindTooltip(esc(v.title))
          .addTo(map);
      }
    }
  });
  const start = L.circleMarker(line[0], {
    radius: large ? 8 : 6,
    color: "white",
    weight: 3,
    fillColor: "#242422",
    fillOpacity: 1,
  }).addTo(map);
  if (large) start.bindTooltip("Départ et retour · " + esc(r.town));
  return map;
}
function render() {
  maps.forEach((m) => m.remove());
  maps = [];
  townButton();
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("selected", b.dataset.act === page));
  const book = page === "book";
  const list = book ? state[tab].map(findRoute).filter(Boolean) : state.routes;
  if (!state.days.includes(day)) day = topSlot()?.d || state.days[0];
  const heading = book
    ? `<div class="section"><h2>Mon carnet</h2><div class="tabs">${["liked", "done"].map((t) => `<button data-act="tab" data-value="${t}" class="${t === tab ? "on" : ""}">${t === "liked" ? "Favoris" : "Parcourues"} · ${state[t].length}</button>`).join("")}</div></div>`
    : list.length
      ? hero() +
        `<div class="section"><div><h2>Boucles au départ de ${esc(list[0].town)}</h2><p>Durées avec pauses · Parcours renouvelés chaque semaine</p></div><button class="btn plain" data-act="plan" ${state.status ? "disabled" : ""}>${ic("refresh")} Nouvelles boucles</button></div>`
      : `<section class="hero welcome"><div class="eyebrow"><i></i>Yvelines et alentours</div><h1>Prendre la route</h1><p>Trois idées de balade, des pauses en chemin et les meilleurs créneaux météo de la semaine.</p><button class="btn red" data-act="settings" ${state.status ? "disabled" : ""}>${ic("pin")} Choisir le départ</button></section>`;
  ui.innerHTML =
    heading +
    '<div id="feedback" role="status"></div><div class="cards">' +
    list.map(card).join("") +
    "</div>" +
    (book && !list.length
      ? `<div class="empty">${ic("book")}<h3>${tab === "liked" ? "Garde tes prochaines escapades" : "Tes souvenirs de route"}</h3><p>${tab === "liked" ? "Utilise le cœur sur une boucle pour la retrouver ici." : "Depuis une fiche, marque la balade comme parcourue."}</p><button class="btn dark" data-act="home">Explorer</button></div>`
      : "") +
    (!book && list.length
      ? `<p class="note">Pour chaque jour, la météo résume le meilleur créneau parmi les boucles. Risque maximal de pluie et vent maximal aux étapes. ${state.fetched ? "Relevé à " + new Date(state.fetched * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) + "." : ""}</p>`
      : "");
  list.forEach((r, i) => maps.push(drawMap($("#map" + i), r)));
  centerPickedDay();
  feedback();
}
function centerPickedDay() {
  const picked = $(".day.picked");
  if (picked && window.innerWidth <= 700) {
    const strip = $(".week");
    strip.scrollLeft = picked.offsetLeft - strip.offsetLeft - (strip.clientWidth - picked.offsetWidth) / 2;
  }
}
window.addEventListener("resize", centerPickedDay);
function feedback() {
  let msg = state.status || state.error;
  $("#feedback").innerHTML = msg
    ? `<div class="notification">${state.status ? '<i class="spin"></i>' : ""}${esc(msg)}</div>`
    : "";
}
function closeBtn() {
  return `<button data-act="close" class="circle" aria-label="Fermer">${ic("close")}</button>`;
}
function settings() {
  prefs.innerHTML = `<form id="choose"><div class="row"><h2>Point de départ</h2>${closeBtn()}</div>
 <p>Choisis une commune des Yvelines ou des environs. La boucle part du secteur de la mairie et y revient.</p>
 <label for="city">Commune</label><input id="city" list="cities" placeholder="Nom de la commune" required autocomplete="off" value="${esc(towns[state.origin] || "")}">
 <datalist id="cities">${Object.values(towns)
   .sort()
   .map((v) => `<option value="${esc(v)}"></option>`)
   .join("")}</datalist>
 <small>Les routes sont calculées par l’IGN et les prévisions par Open-Meteo avec les coordonnées des lieux. Le départ est mémorisé dans Roadster. Aucun calendrier nécessaire.</small>
 <button class="btn red" type="submit">Trouver mes boucles ${ic("arrow")}</button></form>`;
  prefs.showModal();
  const city = $("#city");
  city.focus();
  city.select();
  city.oninput = () => city.setCustomValidity("");
  $("#choose").onsubmit = async (e) => {
    e.preventDefault();
    const value = city.value.toLowerCase().trim();
    const matches = Object.keys(towns).filter((k) =>
      [towns[k], towns[k].split(" (")[0]].some((v) => v.toLowerCase() === value),
    );
    if (matches.length !== 1) {
      city.setCustomValidity("Sélectionne une commune de la liste.");
      city.reportValidity();
      return;
    }
    prefs.close();
    await plan(matches[0]);
  };
}
function sheet(r, selected = null) {
  const item = findRoute(r.id),
    base = item?.windows?.[day];
  const slots = base ? [base, ...base.alternatives].sort((a, b) => a.start.localeCompare(b.start)) : [];
  const w = slots.find((t) => t.start === selected) || base;
  const loc = (xy) => xy[1] + "," + xy[0];
  const link =
    "https://www.google.com/maps/dir/?" +
    new URLSearchParams({
      api: 1,
      origin: loc(r.line[0]),
      destination: loc(r.line.at(-1)),
      waypoints: r.visits.map((v) => loc(v.road)).join("|"),
      travelmode: "driving",
      avoid: "highways,tolls",
    });
  detail.innerHTML = `<div class="detailgrid"><div id="big"></div>
 <div class="sheet"><div class="row"><span class="over">${ic("route")} ${esc(r.town)} · ${distanceLabel(r.km)}</span><div class="tools">${markButton(r, "liked")}${closeBtn()}</div></div>
 <h2>${esc(r.title)}</h2>
 <div class="meta"><span>${ic("clock")}${dur(r.drive)} de route</span><span>${ic("coffee")}${dur(r.total - r.drive)} de pauses</span></div>
 <p class="roads">${r.rural} % hors zone urbaine · Sans autoroute ${r.roads.length ? " · " + esc(r.roads.join(" / ")) : ""}</p>
 ${
   w
     ? `<div class="forecast"><strong>${dateName(day)} · ${w.start} – ${w.end}</strong><div class="conditions">${meteo(w)}</div>
 <small>${w.label} · ${w.low} à ${w.high} °C · Rafales ${w.gust} km/h</small>
 ${slots.length > 1 ? `<div class="other">Départ ${slots.map((t) => `<button data-act="slot" data-value="${t.start}" aria-pressed="${t === w}">${t.start}</button>`).join("")}</div>` : ""}</div>`
     : '<div class="forecast">Aucun créneau météo disponible pour cette sélection.</div>'
 }
 <div class="exports"><a class="btn red" href="api/route/${r.id}.gpx" download="roadster-${r.tier}.gpx">${ic("download")} Trace GPX</a>
 <a class="btn plain" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Google Maps ${ic("up")}</a></div>
 <small>Le GPX conserve le tracé IGN. Google Maps recalcule la route entre les étapes et peut la modifier.</small>
 <h3>Carnet de route</h3>
 <ol class="timeline"><li><time>${w?.start || "Départ"}</time><b>${esc(r.town)}</b></li>
 ${r.visits
   .map(
     (
       p,
       i,
     ) => `<li><time>${at(w, p.at)}</time><em>${i + 1}</em><a href="${esc("https://www.google.com/maps/search/?" + new URLSearchParams({ api: 1, query: loc(p.xy) }))}" target="_blank" rel="noopener noreferrer">${esc(p.title)} ${ic("up")}</a>
 <div class="muted">${esc(p.town)} · ${p.minutes} min · ${esc(p.kind)}</div><p>${esc(p.tip)}</p>
 ${p.gap >= 75 ? `<small>Point d’intérêt à ~${Math.round(p.gap / 10) * 10} m du tracé à vol d’oiseau.</small>` : ""}</li>`,
   )
   .join("")}
 <li><time>${w?.end || dur(r.total)}</time><b>Retour à ${esc(r.town)}</b></li></ol>
 <p class="muted">Les étapes sont des repères routiers. Stationnement, accès et horaires à vérifier sur place.</p>
 ${markButton(r, "done")}<small class="version">IGN BD TOPO® · ${esc(r.version || "")} · Temps hors trafic</small>
 </div></div>`;
}
async function openRoute(id) {
  const r = await api("route/" + id);
  opened = r;
  sheet(r);
  detail.showModal();
  bigMap = drawMap($("#big"), r, true);
}
detail.addEventListener("close", () => {
  bigMap?.remove();
  opened = null;
});
async function update(force = true) {
  clearTimeout(poll);
  try {
    const fresh = await api("state");
    const changed = !state || state.routes[0]?.id !== fresh.routes[0]?.id;
    if (changed || (!state?.fetched && fresh.fetched)) day = null;
    const needs =
      force ||
      changed ||
      state.fetched !== fresh.fetched ||
      !!state.status !== !!fresh.status ||
      state.days[0] !== fresh.days[0] ||
      JSON.stringify(state.routes.map((r) => r.windows)) !==
        JSON.stringify(fresh.routes.map((r) => r.windows));
    state = fresh;
    if (needs) render();
    else feedback();
    poll = setTimeout(() => update(false), state.status ? 1300 : 180000);
  } catch (e) {
    if (!state)
      ui.innerHTML =
        '<div class="empty">Connexion indisponible. <button class="btn plain" data-act="retry">Réessayer</button></div>';
    toast(e.message);
    poll = setTimeout(init, 10000);
  }
}
async function plan(origin) {
  try {
    clearTimeout(poll);
    state = await api("plan", origin ? { origin } : {});
    page = "home";
    day = null;
    render();
    poll = setTimeout(() => update(false), 900);
  } catch (e) {
    toast(e.message);
    await update();
  }
}
document.addEventListener("click", async (e) => {
  if (e.target.closest(".mapwrap") && !e.target.closest("a,button")) {
    const id = e.target.closest("article").querySelector('[data-act="detail"]').dataset.id;
    return openRoute(id).catch((e) => toast(e.message));
  }
  const b = e.target.closest("button[data-act]");
  if (!b || b.disabled) return;
  e.preventDefault();
  const { act, id, value } = b.dataset;
  try {
    if (act === "slot") {
      const old = $("#big");
      const scroll = $(".sheet").scrollTop;
      const pos = detail.scrollTop;
      sheet(opened, value);
      $("#big").replaceWith(old);
      $(".sheet").scrollTop = scroll;
      detail.scrollTop = pos;
      return;
    }
    if (act === "settings") return settings();
    if (act === "close") return b.closest("dialog").close();
    if (act === "retry") return init();
    if (act === "plan") return await plan();
    if (act === "detail") return await openRoute(id);
    if (act === "liked" || act === "done") {
      b.disabled = true;
      state = await api("mark", { id, key: act });
      const active = state[act].includes(id);
      if (detail.open) b.outerHTML = markButton(opened, act);
      toast(
        act === "liked"
          ? active
            ? "Ajoutée aux favoris"
            : "Retirée des favoris"
          : active
            ? "Balade enregistrée"
            : "Balade retirée de l’historique",
      );
      if (page === "home" && act === "liked") {
        const btn = ui.querySelector('[data-act="liked"][data-id="' + id + '"]');
        if (btn) btn.outerHTML = markButton(findRoute(id), "liked");
        return;
      }
    } else if (act === "home" || act === "book") {
      page = act;
      if (act === "home") day = null;
    } else if (act === "tab") tab = value;
    else if (act === "day") day = value;
    render();
  } catch (error) {
    b.disabled = false;
    toast(error.message);
  }
});
for (const dlg of [detail, prefs])
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
async function init() {
  clearTimeout(poll);
  try {
    towns = await api("towns");
    await update();
  } catch (e) {
    toast("En attente de Roadster…");
    poll = setTimeout(init, 5000);
  }
}
init();
