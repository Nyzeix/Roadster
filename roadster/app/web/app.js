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
const configuredLanguage = document.documentElement.lang;
const preferenceKey = "roadster.language";
let language = configuredLanguage;
try {
  const saved = JSON.parse(localStorage.getItem(preferenceKey));
  if (saved?.base === configuredLanguage && ["en", "fr"].includes(saved.language)) {
    language = saved.language;
  } else {
    localStorage.removeItem(preferenceKey);
  }
} catch {
  // Private browsing may disable storage. Switching still works in this tab.
}

function tr(key, values = {}) {
  return strings[key][language].replace(/\{(\w+)\}/g, (_, field) => values[field]);
}
function locale() {
  return language === "en" ? "en-GB" : "fr-FR";
}
function translatePage() {
  document.documentElement.lang = language;
  document.querySelectorAll("[data-text]").forEach((el) => {
    el.textContent = tr(el.dataset.text);
  });
  document.querySelectorAll("[data-label]").forEach((el) => {
    el.setAttribute("aria-label", tr(el.dataset.label));
  });
  document.querySelectorAll(".language button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.lang === language));
  });
  $("#toast").classList.remove("visible");
}
async function switchLanguage(next) {
  if (next === language) return;
  // Get the translated routes first so the entire view switches together.
  if (state) {
    try {
      state = await api("state", undefined, next);
    } catch {
      toast(tr("unavailable"));
      return;
    }
  }
  language = next;
  try {
    if (language === configuredLanguage) localStorage.removeItem(preferenceKey);
    else localStorage.setItem(preferenceKey, JSON.stringify({ base: configuredLanguage, language }));
  } catch {
    // The preference remains in memory.
  }
  translatePage();
  if (state) render();
  else init();
}
function dateName(day, short = false) {
  const d = new Date(day + "T12:00:00");
  if (short) {
    const weekday = d.toLocaleDateString(locale(), { weekday: "short" }).replace(".", "");
    return (weekday + " " + d.getDate()).replace(/^./, (c) => c.toLocaleUpperCase(locale()));
  }
  return d
    .toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" })
    .replace(/^./, (c) => c.toLocaleUpperCase(locale()));
}
function distanceLabel(km) {
  return km.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "\u00a0km";
}
function dur(m) {
  if (m < 60) return m + " min";
  const hours = Math.floor(m / 60);
  const minutes = m % 60;
  if (language === "en") return hours + "h" + (minutes ? " " + minutes + "m" : "");
  return hours + " h" + (minutes ? " " + String(minutes).padStart(2, "0") : "");
}
function at(w, m) {
  if (!w) return "+" + dur(m).replaceAll(" ", "");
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
async function api(path, body, lang = language) {
  const current = language;
  let res, data;
  try {
    res = await fetch(
      "api/" + path + "?lang=" + lang,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Roadster": "1" },
            body: JSON.stringify(body),
          }
        : {},
    );
    data = await res.json();
  } catch {
    throw Error(tr("unavailable"));
  }
  // An older request may finish after a switch. Never repeat a write.
  if (current !== language) return api(body ? "state" : path);
  if (!res.ok) throw Error(data.error || tr("unavailable"));
  return data;
}
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("visible");
  clearTimeout(popupTimer);
  popupTimer = setTimeout(() => $("#toast").classList.remove("visible"), 3600);
}
function townButton() {
  $("#location").innerHTML =
    ic("pin") + esc(state.origin ? towns[state.origin].split(" (")[0] : tr("location")) + ic("down");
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
      ? tr("removeLike")
      : tr("addLike")
    : active
      ? tr("alreadyDone")
      : tr("markDone");
  return `<button data-act="${key}" data-id="${r.id}" type="button" class="${like ? "fav" : "btn plain"} ${active ? "active" : ""}" aria-label="${label}" title="${label}" aria-pressed="${active}">${ic(like ? "heart" : "check")}${like ? "" : label}</button>`;
}
function meteo(w) {
  return `<span title="${tr("temperature")}">${sky(w.code, 24)}${w.temp} °C</span><span title="${tr("rain")}">${ic("water")}${w.rain}${language === "fr" ? " " : ""}%</span><span title="${tr("wind")}">${ic("wind")}${w.wind} km/h</span>`;
}
function hero() {
  const slot = topSlot(day),
    best = topSlot();
  const sub = slot
    ? slot.w.score < 45
      ? tr("poor")
      : slot.d === best.d
        ? tr("best")
        : tr("todaySlot")
    : tr("plan");
  let featured = slot?.r || state.routes[0],
    w = slot?.w;
  return `<section class="hero"><div class="eyebrow"><i></i>${sub}</div>
   <h1>${dateName(day)}</h1>
   <div id="featured-route" class="legend">${ic("route")}<span>${esc(featured.title)} · ${distanceLabel(featured.km)}</span></div>
   ${
     w
       ? `<div class="conditions"><b>${w.start} – ${w.end}</b><div class="weather-values">${meteo(w)}</div></div>`
       : `<p>${state.fetched ? tr("noDaylight") : tr("pending")}</p>`
   }
   <button class="btn red" data-act="detail" data-id="${featured.id}" aria-describedby="featured-route">${tr("view")} ${ic("arrow")}</button>
   </section>
   <div class="week">${state.days
     .map((d, i) => {
       let v = topSlot(d)?.w,
         picked = day === d;
       return `<button class="day ${picked ? "picked" : ""}" aria-pressed="${picked}" data-act="day" data-value="${d}">
        <span>${i === 0 ? tr("today") : dateName(d, true)}</span>
        ${v ? `<div>${sky(v.code)}<b>${v.temp}°</b></div><small>${v.start} – ${v.end}</small>` : `<div>—</div><small>${tr("none")}</small>`}
     </button>`;
     })
     .join("")}</div>`;
}
function cardSlot(w, kind) {
  if (!w) return `<span>${esc(page === "book" ? kind : tr("noSlot"))}</span>`;
  const warning = w.score < 45 ? `<small>${esc(w.label)}</small>` : "";
  return `<div class="slot"><span title="${esc(w.label)}">${sky(w.code, 24)}${w.start} – ${w.end}</span>${warning}</div>`;
}
function card(r, index) {
  const w = r.windows?.[day],
    label = { 65: tr("short"), 115: tr("half"), 180: tr("long") }[r.tier];
  return `<article><div class="mapwrap"><div class="map" id="map${index}"></div>
    <span class="badge">${label}</span>${markButton(r, "liked")}</div>
    <div class="info"><div class="metrics"><b>${distanceLabel(r.km)}</b><span>${ic("clock")}${dur(r.total)}</span><span>${ic("coffee")}${tr(r.visits.length === 1 ? "stop" : "stops", { count: r.visits.length })}</span></div>
    <h3><button data-act="detail" data-id="${r.id}">${esc(r.title)}</button></h3>
    <p class="stops">${esc([r.town, ...r.visits.map((p) => p.town), r.town].join(" → "))}</p>
    <div class="meta"><span>${ic("tree")}${tr("rural", { value: r.rural })}</span>${state.done.includes(r.id) ? `<span>${ic("check")}${tr("completed")}</span>` : ""}</div>
    <div class="action">${cardSlot(w, r.kind)}<button class="circle" aria-label="${tr("details", { title: esc(r.title) })}" data-act="detail" data-id="${r.id}">${ic("arrow")}</button></div></div></article>`;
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
    zoomControl: false,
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
  if (large) L.control.zoom({ zoomInTitle: tr("zoomIn"), zoomOutTitle: tr("zoomOut") }).addTo(map);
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
      alt: v.title,
      icon: L.divIcon({ html: String(i + 1), className: "numberpin", iconSize: large ? [28, 28] : [20, 20] }),
    }).addTo(map);
    if (large) {
      marker.bindPopup(`<b>${esc(v.title)}</b><br>${esc(v.town)} · ${v.minutes} min`);
      marker.on("popupopen", ({ popup }) => {
        popup
          .getElement()
          .querySelector(".leaflet-popup-close-button")
          ?.setAttribute("aria-label", tr("closePopup"));
      });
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
  if (large) start.bindTooltip(tr("roundTrip", { town: esc(r.town) }));
  return map;
}
function render() {
  maps.forEach((m) => m.remove());
  maps = [];
  townButton();
  document
    .querySelectorAll("nav button[data-act]")
    .forEach((b) => b.classList.toggle("selected", b.dataset.act === page));
  const book = page === "book";
  const list = book ? state[tab].map(findRoute).filter(Boolean) : state.routes;
  if (!state.days.includes(day)) day = topSlot()?.d || state.days[0];
  const heading = book
    ? `<div class="section"><h2>${tr("book")}</h2><div class="tabs">${["liked", "done"].map((t) => `<button data-act="tab" data-value="${t}" class="${t === tab ? "on" : ""}">${tr(t)} · ${state[t].length}</button>`).join("")}</div></div>`
    : list.length
      ? hero() +
        `<div class="section"><div><h2>${tr("from", { town: esc(list[0].town) })}</h2><p>${tr("durations")}</p></div><button class="btn plain" data-act="plan" ${state.status ? "disabled" : ""}>${ic("refresh")} ${tr("new")}</button></div>`
      : `<section class="hero welcome"><div class="eyebrow"><i></i>${tr("region")}</div><h1>${tr("welcome")}</h1><p>${tr("intro")}</p><button class="btn red" data-act="settings" ${state.status ? "disabled" : ""}>${ic("pin")} ${tr("choose")}</button></section>`;
  ui.innerHTML =
    heading +
    '<div id="feedback" role="status"></div><div class="cards">' +
    list.map(card).join("") +
    "</div>" +
    (book && !list.length
      ? `<div class="empty">${ic("book")}<h3>${tab === "liked" ? tr("emptyLiked") : tr("emptyDone")}</h3><p>${tab === "liked" ? tr("likeHint") : tr("doneHint")}</p><button class="btn dark" data-act="home">${tr("explore")}</button></div>`
      : "") +
    (!book && list.length
      ? `<p class="note">${tr("weatherHint")} ${state.fetched ? tr("updated", { time: new Date(state.fetched * 1000).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) }) : ""}</p>`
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
  return `<button data-act="close" class="circle" aria-label="${tr("close")}">${ic("close")}</button>`;
}
function settings() {
  prefs.innerHTML = `<form id="choose" novalidate><div class="row"><h2>${tr("startPoint")}</h2>${closeBtn()}</div>
 <p>${tr("startHint")}</p>
 <label for="city">${tr("town")}</label><input id="city" list="cities" placeholder="${tr("townName")}" required autocomplete="off" value="${esc(towns[state.origin] || "")}">
 <datalist id="cities">${Object.values(towns)
   .sort((a, b) => a.localeCompare(b, locale()))
   .map((v) => `<option value="${esc(v)}"></option>`)
   .join("")}</datalist>
 <small>${tr("privacy")}</small>
 <button class="btn red" type="submit">${tr("find")} ${ic("arrow")}</button></form>`;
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
      city.setCustomValidity(tr("invalidTown"));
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
 <div class="meta"><span>${ic("clock")}${tr("driving", { time: dur(r.drive) })}</span><span>${ic("coffee")}${tr("breaks", { time: dur(r.total - r.drive) })}</span></div>
 <p class="roads">${tr("rural", { value: r.rural })} · ${tr("motorways")} ${r.roads.length ? " · " + esc(r.roads.join(" / ")) : ""}</p>
 ${
   w
     ? `<div class="forecast"><strong>${dateName(day)} · ${w.start} – ${w.end}</strong><div class="conditions">${meteo(w)}</div>
 <small>${esc(w.label)} · ${tr("range", w)} · ${tr("gusts", { speed: w.gust })}</small>
 ${slots.length > 1 ? `<div class="other">${tr("leaveAt")} ${slots.map((t) => `<button data-act="slot" data-value="${t.start}" aria-pressed="${t === w}">${t.start}</button>`).join("")}</div>` : ""}</div>`
     : `<div class="forecast">${tr("noWeather")}</div>`
 }
 <div class="exports"><a class="btn red" href="api/route/${r.id}.gpx?lang=${language}" download="roadster-${r.tier}.gpx">${ic("download")} ${tr("gpx")}</a>
 <a class="btn plain" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Google Maps ${ic("up")}</a></div>
 <small>${tr("gpxHint")}</small>
 <h3>${tr("itinerary")}</h3>
 <ol class="timeline"><li><time>${w?.start || tr("departure")}</time><b>${esc(r.town)}</b></li>
 ${r.visits
   .map(
     (
       p,
       i,
     ) => `<li><time>${at(w, p.at)}</time><em>${i + 1}</em><a href="${esc("https://www.google.com/maps/search/?" + new URLSearchParams({ api: 1, query: loc(p.xy) }))}" target="_blank" rel="noopener noreferrer">${esc(p.title)} ${ic("up")}</a>
 <div class="muted">${esc(p.town)} · ${p.minutes} min · ${esc(p.kind)}</div><p>${esc(p.tip)}</p>
 ${p.gap >= 75 ? `<small>${tr("gap", { metres: Math.round(p.gap / 10) * 10 })}</small>` : ""}</li>`,
   )
   .join("")}
 <li><time>${w?.end || dur(r.total)}</time><b>${tr("return", { town: esc(r.town) })}</b></li></ol>
 <p class="muted">${tr("access")}</p>
 ${markButton(r, "done")}<small class="version">IGN BD TOPO® · ${esc(r.version || "")} · ${tr("traffic")}</small>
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
      ui.innerHTML = `<div class="empty">${tr("offline")} <button class="btn plain" data-act="retry">${tr("retry")}</button></div>`;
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
        act === "liked" ? (active ? tr("saved") : tr("removed")) : active ? tr("recorded") : tr("forgotten"),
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
    toast(tr("waiting"));
    poll = setTimeout(init, 5000);
  }
}
document.querySelectorAll(".language button").forEach((button) => {
  button.addEventListener("click", () => switchLanguage(button.lang));
});
translatePage();
init();
