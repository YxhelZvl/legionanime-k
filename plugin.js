// LegionAnime plugin para Kino.
// Todo el contenido viene de un servidor proxy propio: el plugin
// solo llama a sus endpoints; los enlaces de LegionAnime y los extractores
// viven en el backend y no se exponen aquí.

function clip(s, n) {
  s = String(s == null ? "" : s);
  return s.length > n ? s.slice(0, n).trim() : s;
}



var URL_BASE = "https://joe-commodity-daisy-sum.trycloudflare.com";

function base() {
  var v = String(URL_BASE || "").trim();
  while (v.length > 1 && v.charAt(v.length - 1) === "/") v = v.slice(0, -1);
  return v;
}

function hasServer() { return base() !== ""; }

function apiPath(p) { return base() + p; }

async function api(path) {
  var server = base();
  if (!server) throw kino.error("unavailable", "falta URL_BASE");
  var r;
  try {
    r = await kino.fetch(server + path, { timeoutMs: 25000 });
  } catch (e) {
    throw kino.error("unavailable", String((e && e.message) || e));
  }
  if (!r || !r.ok) {
    var detail = "";
    try { detail = await r.text(); } catch (e2) { detail = ""; }
    var code = r && r.status === 404 ? "not_found" : "unavailable";
    throw kino.error(code, "backend " + (r ? r.status : "?") + " " + clip(detail, 120));
  }
  try { return await r.json(); } catch (e3) { throw kino.error("unavailable", "respuesta no JSON"); }
}

function absUrl(rel) {
  if (!rel) return undefined;
  rel = String(rel);
  if (/^https?:\/\//i.test(rel)) return rel;
  return base() + rel;
}

function kid(raw) {
  var s = String(raw == null ? "" : raw).replace(/[^A-Za-z0-9._~-]/g, "");
  return s.slice(0, 128) || "x";
}

function mapItem(it) {
  if (!it) return null;
  var out = {
    id: kid(it.id || it.ref || it.title || "x"),
    ref: it.ref || ("a:" + (it.id || "")),
    title: clip(it.title || it.name || "Sin título", 200),
    kind: "series",
  };
  if (it.ref === undefined && it.id) out.ref = "a:" + it.id;
  if (it.poster) out.poster = absUrl(it.poster);
  if (it.backdrop) out.backdrop = absUrl(it.backdrop);
  if (it.overview) out.overview = clip(it.overview, 4000);
  if (it.originalTitle) out.originalTitle = clip(it.originalTitle, 200);
  if (it.genres && it.genres.length) out.genres = it.genres.slice(0, 5).map(function (g) { return clip(g, 30); });
  if (it.year) out.year = it.year;
  if (typeof it.rating === "number") out.rating = Math.max(0, Math.min(10, it.rating));
  if (it.ids) out.ids = it.ids;
  if (it.lang) out.lang = clip(it.lang, 30);
  if (it.badges && it.badges.length) out.badges = it.badges.slice(0, 3).map(function (b) { return clip(b, 20); });
  return out;
}

function mapItems(list) {
  var out = [];
  (list || []).forEach(function (it) { var m = mapItem(it); if (m) out.push(m); });
  return out;
}

function mapEpisode(ep) {
  var out = { number: Math.max(1, Math.min(99999, ep.number || 1)), ref: ep.ref };
  if (ep.title) out.title = clip(ep.title, 200);
  if (ep.still) out.still = absUrl(ep.still);
  if (ep.overview) out.overview = clip(ep.overview, 4000);
  if (ep.airDate) out.airDate = ep.airDate;
  if (ep.runtimeMinutes) out.runtimeMinutes = ep.runtimeMinutes;
  return out;
}

function scaffold(title, titleEn, leading, body, actions) {
  var appBar = {
    type: "AppBar",
    title: clip(title, 120),
    titleEn: clip(titleEn || title, 120),
    mergeWithKinoBar: true,
    dense: true,
    leading: leading || null,
    actions: (actions || []).slice(0, 4),
  };
  return { type: "Scaffold", appBar: appBar, body: body };
}

function closeLeading() { return { type: "IconButton", icon: "close", labelText: "Cerrar", labelTextEn: "Close", onPressed: { close: true } }; }
function backLeading() { return { type: "IconButton", icon: "arrow_back", labelText: "Volver", labelTextEn: "Back", onPressed: "back" }; }
function settingsAction() { return { type: "IconButton", icon: "settings", labelText: "Ajustes", labelTextEn: "Settings", onPressed: "setup" }; }
function refreshAction() { return { type: "IconButton", icon: "refresh", labelText: "Recargar", labelTextEn: "Refresh", onPressed: "refresh" }; }

function skeletonGrid() {
  var children = [];
  for (var i = 0; i < 6; i++) children.push({ type: "Skeleton", shape: "card" });
  return { type: "GridView", columns: { compact: 2, expanded: 4 }, gap: 12, padding: 12, children: children };
}

function skeletonRails() {
  var kids = [{ type: "Skeleton", shape: "title", lines: 1 }, { type: "Skeleton", shape: "card" }];
  return { type: "Column", padding: 12, gap: 12, children: kids };
}

function errorBlock(msg, msgEn) {
  return { type: "errorState", title: msg || "Algo salió mal", titleEn: msgEn || "Something went wrong", icon: "warning" };
}

function emptyBlock(msg, msgEn) {
  return { type: "emptyState", title: msg || "Nada por aquí", titleEn: msgEn || "Nothing here", icon: "movie" };
}

// ---------------------------------------------------------------------------
// catálogo
// ---------------------------------------------------------------------------

export async function home() {
  var d = await api("/api/home");
  var rows = [];
  function row(id, title, items, ref, genre) {
    var r = { id: id, title: title, items: items.slice(0, 24) };
    if (ref) r.ref = ref;
    if (genre) r.genre = genre;
    if (r.items.length) rows.push(r);
  }
  row("recents", "Recientes", mapItems(d.recents || []), undefined, "anime");
  row("emissions", "En emisión", mapItems(d.emissions || []), undefined, "anime");
  row("popular", "Populares", mapItems(d.popular || []), "popular", "anime");
  return rows;
}

export async function search(query) {
  var q = ((query && query.q) || "").trim();
  if (!q) return { items: [], next: undefined };
  var cursor = query && query.cursor ? String(query.cursor) : "0";
  var page = parseInt(cursor, 10); if (isNaN(page)) page = 0;
  var d = await api("/api/search?q=" + encodeURIComponent(q) + "&page=" + page + "&limit=24");
  var out = { items: mapItems(d.items || []) };
  if (d.next != null) out.next = String(d.next);
  return out;
}

export async function browse(ref, cursor) {
  var page = cursor ? parseInt(String(cursor), 10) : 0; if (isNaN(page)) page = 0;
  ref = String(ref || "popular");
  var path;
  if (ref === "popular") {
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=4";
  } else if (ref === "recents") {
    var d0 = await api("/api/home");
    return { items: mapItems((d0.recents || []).slice(0, 24)) };
  } else if (ref === "emissions") {
    var d1 = await api("/api/home");
    return { items: mapItems((d1.emissions || []).slice(0, 24)) };
  } else if (ref.indexOf("genre:") === 0) {
    var genre = ref.slice(6);
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=4&genre=" + encodeURIComponent(genre);
  } else if (ref.indexOf("orderBy:") === 0) {
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=" + encodeURIComponent(ref.slice(8));
  } else if (ref.indexOf("search:") === 0) {
    path = "/api/catalog?page=" + page + "&limit=24&search=" + encodeURIComponent(ref.slice(7));
  } else if (ref.indexOf("catalog:") === 0) {
    path = "/api/catalog?page=" + page + "&limit=24";
  } else {
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=4";
  }
  var d = await api(path);
  var out = { items: mapItems(d.items || []) };
  if (d.next != null) out.next = String(d.next);
  return out;
}

function animeId(ref) {
  var s = String(ref || "");
  if (s.indexOf("a:") === 0) return s.slice(2);
  if (s.indexOf("e:") === 0) return s.slice(2).split(":")[0];
  return s;
}

function animeSeriesInfo(d) {
  var s = d.series || {};
  var out = {};
  if (s.title) out.title = s.title;
  if (s.poster) out.poster = absUrl(s.poster);
  if (s.backdrop) out.backdrop = absUrl(s.backdrop);
  if (s.overview) out.overview = clip(s.overview, 4000);
  if (s.genres && s.genres.length) out.genres = s.genres.slice(0, 5);
  if (s.year) out.year = s.year;
  if (typeof s.rating === "number") out.rating = s.rating;
  if (s.ids) out.ids = s.ids;
  return out;
}

export async function episodes(ref) {
  var id = animeId(ref);
  var d = await api("/api/anime/" + encodeURIComponent(id));
  var eps = (d.episodes || []).map(mapEpisode).slice(0, 5000);
  var out = { series: animeSeriesInfo(d), episodes: eps };
  if (d.seasons && d.seasons.length) out.seasons = d.seasons.slice(0, 50);
  return out;
}

export async function details(ref) {
  var id = animeId(ref);
  var d = await api("/api/anime/" + encodeURIComponent(id));
  return animeSeriesInfo(d);
}

// ---------------------------------------------------------------------------
// resolve
// ---------------------------------------------------------------------------

function streamOut(s, alternatives) {
  var out = { url: absUrl(s.url) };
  if (s.mime) out.mime = s.mime;
  if (s.label) out.label = clip(s.label, 48);
  if (alternatives && alternatives.length) out.alternatives = alternatives.slice(0, 8);
  return out;
}

export async function resolve(ref) {
  ref = String(ref || "");
  // servidor individual de un capítulo: p:<episode_id>:<index>
  if (ref.indexOf("p:") === 0) {
    var rest = ref.slice(2);
    var parts = rest.split(":");
    var epId = parts[0]; var i = parts[1] || "0";
    var d1 = await api("/api/extract/" + encodeURIComponent(epId) + "/" + encodeURIComponent(i));
    return streamOut(d1);
  }
  // capítulo: e:<episode_id>
  var episodeRef = ref;
  if (ref.indexOf("e:") === 0) episodeRef = ref.slice(2);
  else if (ref.indexOf("a:") === 0) {
    // serie suelta: primer capítulo
    var epInfo = await episodes(ref);
    if (!epInfo.episodes.length) throw kino.error("not_found", "sin capítulos");
    episodeRef = epInfo.episodes[0].ref.replace(/^e:/, "");
  } else if (/^\d+$/.test(ref)) {
    episodeRef = ref;
  } else {
    throw kino.error("not_found", "ref desconocida");
  }
  var d = await api("/api/streams/" + encodeURIComponent(episodeRef));
  var s = (d.streams && d.streams[0]) || d.stream || null;
  if (!s || !s.url) throw kino.error("unavailable", "sin streams");
  var alternatives = [];
  (d.alternatives || []).forEach(function (a) {
    if (!a || !a.ref) return;
    alternatives.push({ label: clip(a.label || "Servidor", 48), ref: clip(a.ref, 512) });
  });
  return streamOut(s, alternatives);
}

// ---------------------------------------------------------------------------
// pantalla
// ---------------------------------------------------------------------------

function renderHome(ctx) {
  var state = ctx.state || {}; var lang = ctx.lang || "es";
  var server = hasServer();
  if (!server) return renderSetup(ctx);

  var inputs = state.inputs || {};
  var typedQuery = String(inputs.q || "").trim();
  var query = String(state.query || "").trim();
  var searchMode = typedQuery !== "";
  var results = state.results || [];

  var children = [];

  var searchField = {
    type: "TextField", key: "q", kind: "search", flex: 12,
    labelText: "Buscar anime", labelTextEn: "Search anime",
    onSubmitted: "search",
    onChanged: "queryChanged",
  };
  children.push({
    type: "Row", gap: 8, crossAxisAlignment: "end",
    children: [
      searchField,
      { type: "ElevatedButton", labelText: "Buscar", labelTextEn: "Search", icon: "search", onPressed: "search" },
    ],
  });

  if (searchMode) {
    // Mientras hay búsqueda, no se mezcla con inicio.
    if (state.searching) {
      children.push(skeletonGrid());
    } else if (!query) {
      children.push(emptyBlock(
        lang === "en" ? "Press Search" : "Pulsa Buscar",
        lang === "en" ? "Press Search" : "Pulsa Buscar"
      ));
    } else if (query === typedQuery || !typedQuery) {
      if (!results.length) children.push(emptyBlock("Sin resultados", "No results"));
      else {
        children.push({ type: "titleGrid", items: results, columns: { compact: 2, expanded: 4 } });
        if (state.searchNext) children.push({ type: "ElevatedButton", labelText: "Cargar más", labelTextEn: "Load more", onPressed: "moreSearch" });
      }
    } else {
      // Texto editado pero sin confirmar: no mostramos resultados viejos.
      children.push(emptyBlock(
        lang === "en" ? "Press Search" : "Pulsa Buscar",
        lang === "en" ? "Press Search" : "Pulsa Buscar"
      ));
    }
  } else if (!state.loaded) {
    children.push({ type: "Skeleton", shape: "card" });
  } else if (state.error) {
    children.push(errorBlock("No se pudo cargar", "Could not load"));
  } else if (state.home) {
    var home = state.home;
    function rail(id, title, items, ref) {
      if (!items || !items.length) return;
      var node = { type: "titleRail", title: title, titleEn: title, items: items.slice(0, 24), size: "medium" };
      if (ref) node.ref = ref;
      children.push(node);
    }
    rail("recents", lang === "en" ? "Recent" : "Recientes", mapItems(home.recents || []));
    rail("emissions", lang === "en" ? "On air" : "En emisión", mapItems(home.emissions || []));
    rail("popular", lang === "en" ? "Popular" : "Populares", mapItems(home.popular || []), "popular");
  }

  return scaffold("LegionAnime", "LegionAnime", closeLeading(), { type: "SingleChildScrollView", padding: 12, children: children }, [refreshAction(), settingsAction()]);
}

function renderDetail(ctx) {
  var state = ctx.state || {}; var lang = ctx.lang || "es";
  var d = state.detail;
  var back = backLeading();
  var actions = [settingsAction()];
  if (!d) {
    return scaffold(state.detailTitle || "LegionAnime", state.detailTitle || "LegionAnime", back,
      { type: "Column", padding: 12, children: [{ type: "Skeleton", shape: "card" }, { type: "Skeleton", lines: 3 }] }, actions);
  }
  var series = d.series || {};
  var currentId = state.detailId || "";
  var title = series.title || d.title || state.detailTitle || "LegionAnime";

  var infoChildren = [];
  infoChildren.push({ type: "Text", text: title, textEn: title, style: "h2" });
  if (series.year) infoChildren.push({ type: "Text", text: String(series.year), style: "caption" });
  if (series.genres && series.genres.length) infoChildren.push({ type: "Text", text: series.genres.join(" · "), color: "muted", maxLines: 2 });
  if (typeof series.rating === "number" && series.rating > 0) infoChildren.push({ type: "Text", text: "★ " + series.rating.toFixed(1), color: "warning" });

  var header = [];
  var posterUrl = absUrl(series.poster);
  if (posterUrl) header.push({ type: "Image", url: posterUrl, alt: title, aspect: "2:3", width: 120, fit: "cover" });
  header.push({ type: "Column", flex: 12, gap: 4, children: infoChildren });
  var headerRow = { type: "Row", gap: 12, crossAxisAlignment: "start", children: header };

  var items = [];
  items.push(headerRow);
  if (series.overview) items.push({ type: "Text", text: series.overview, style: "p", maxLines: 8 });
  items.push({ type: "Divider" });

  // variantes de idioma / versión
  if (d.seasons && d.seasons.length > 1) {
    var chips = d.seasons.map(function (s) {
      var id = s.id || String(s.ref || "").replace(/^a:/, "");
      return {
        type: "Button", variant: (s.current || id === currentId) ? "primary" : "secondary",
        labelText: clip(s.title || s.id, 30), labelTextEn: clip(s.title || s.id, 30),
        onPressed: { event: "variant", arg: id }, key: "var-" + id,
      };
    });
    items.push({ type: "Column", gap: 8, children: [
      { type: "Text", text: lang === "en" ? "Language / version" : "Idioma / versión", style: "h3" },
      { type: "Row", wrap: true, gap: 8, children: chips },
    ] });
    items.push({ type: "Divider" });
  }

  // acciones
  var eps = d.episodes || [];
  var actionsRow = [];
  if (eps.length) {
    actionsRow.push({
      type: "ElevatedButton", labelText: lang === "en" ? "Play" : "Reproducir", labelTextEn: "Play", icon: "play",
      onPressed: { event: "play", arg: eps[0].ref },
    });
    actionsRow.push({
      type: "Button", variant: "secondary", labelText: lang === "en" ? "Open in Kino" : "Ver en Kino", labelTextEn: "Open in Kino",
      onPressed: { go: { title: { ref: "a:" + currentId, kind: "series", id: kid(currentId), title: title } } },
    });
  }
  if (actionsRow.length) { items.push({ type: "Row", wrap: true, gap: 8, children: actionsRow }); items.push({ type: "Divider" }); }

  // capítulos
  items.push({ type: "Text", text: lang === "en" ? "Episodes" : "Capítulos", textEn: "Episodes", style: "h3" });
  if (!eps.length) items.push(emptyBlock("Sin capítulos", "No episodes"));
  eps.slice(0, 500).forEach(function (ep) {
    var n = ep.number || 1;
    var epTitle = ep.title ? n + ". " + ep.title : (lang === "en" ? "Episode " : "Episodio ") + n;
    var subtitle = ep.airDate || undefined;
    var key = "ep-" + String(ep.ref || n).replace(/[^A-Za-z0-9_-]/g, "-");
    items.push({
      type: "ListTile", key: key, dense: true,
      title: clip(epTitle, 200), subtitle: subtitle,
      leading: { type: "Icon", name: "play" },
      onTap: { event: "play", arg: ep.ref },
    });
  });

  return scaffold(title, title, back, { type: "ListView", padding: 12, gap: 8, items: items }, actions);
}

function renderSetup(ctx) {
  var lang = (ctx && ctx.lang) || "es";
  var children = [
    { type: "Text", text: "LegionAnime", style: "h2" },
    {
      type: "Text",
      text: lang === "en"
        ? "Server configured in plugin.js (`URL_BASE`). No address needs to be typed."
        : "Servidor configurado en plugin.js (`URL_BASE`). No hace falta escribir ninguna dirección.",
      textEn: "Server configured in plugin.js (`URL_BASE`). No address needs to be typed.",
    },
    { type: "Text", text: base(), style: "caption", color: "muted" },
  ];
  return scaffold("LegionAnime", "LegionAnime", hasServer() ? backLeading() : closeLeading(), { type: "SingleChildScrollView", padding: 16, children: children }, []);
}

export async function screen(ctx) {
  var route = (ctx && ctx.route) || { name: "main", params: {} };
  var state = (ctx && ctx.state) || {};
  if (!hasServer()) return renderSetup(ctx || {});
  if (route.name === "setup") return renderSetup(ctx || {});
  if (route.name === "detail") return renderDetail({ ...ctx, state: state, route: route });
  // buscar en pantalla principal
  return renderHome(ctx || {});
}

async function loadHome() {
  var d = await api("/api/home");
  return { home: d, loaded: true, error: "" };
}

async function loadDetail(id, title) {
  var d = await api("/api/anime/" + encodeURIComponent(id));
  return { detail: d, detailId: id, detailTitle: title || (d.series && d.series.title) || "", loaded: true, error: "" };
}

async function searchNow(q, append, state) {
  var d = await api("/api/search?q=" + encodeURIComponent(q) + "&page=0&limit=24");
  var results = mapItems(d.items || []);
  if (append && state.results) results = state.results.concat(results);
  return {
    query: q,
    results: results,
    searching: false,
    searchNext: d.next != null ? String(d.next) : "",
    searchPage: 0,
  };
}

function fail(toastMsg, err) {
  var msg = clip(toastMsg + (err ? ": " + String((err && err.message) || err) : ""), 300);
  return { toast: msg, state: { error: true, loaded: true, searching: false } };
}

export async function screenEvent(ev) {
  var name = ev.name || "";
  var state = ev.state || {};
  var route = ev.route || { name: "main", params: {} };
  var lang = ev.lang || "es";
  var arg = ev.arg == null ? "" : String(ev.arg);

  // reservado
  if (name === "open") {
    if (!hasServer()) return { state: { loaded: true } };
    try {
      if (route.name === "detail") {
        var id = route.params && (route.params.id || route.params.anime_id || route.params.ref);
        if (id) id = animeId(String(id));
        if (id) return { state: await loadDetail(String(id), route.params && route.params.title) };
        // sin id, al inicio
        return { state: await loadHome(), route: { pop: true } };
      }
      if (route.name === "setup") return { state: { loaded: true } };
      return { state: await loadHome() };
    } catch (e) { return { state: { loaded: true, error: true }, toast: clip(String((e && e.message) || e), 300) }; }
  }

  if (!hasServer() && name !== "saved") return null;

  switch (name) {
    case "back": return { route: { pop: true } };

    case "setup": return { route: { push: "setup", params: {} } };

    case "saved":
      try { return { route: { pop: true }, state: await loadHome(), toast: lang === "en" ? "Server saved" : "Servidor guardado" }; }
      catch (e) { return { route: { pop: true }, toast: lang === "en" ? "Server saved" : "Servidor guardado" }; }

    case "refresh":
      try { return { state: await loadHome() }; } catch (e) { return fail("No se pudo recargar", e); }

    case "queryChanged": {
      var current = String(ev.value == null ? (state.inputs && state.inputs.q) || "" : ev.value).trim();
      if (current === "") {
        return { state: { query: "", results: [], searching: false, searchNext: "", searchPage: 0 } };
      }
      return null;
    }

    case "search": {
      var raw = ev.value != null ? ev.value : (state.inputs && state.inputs.q) || arg;
      var q = String(raw || "").trim();
      if (!q) return { state: { query: "", results: [], searching: false, searchNext: "" } };
      try { return { state: await searchNow(q, false, state) }; }
      catch (e) { return { state: { query: q, results: [], searching: false }, toast: clip(String((e && e.message) || e), 300) }; }
    }

    case "moreSearch": {
      var q2 = state.query || "";
      if (!q2) return null;
      var page = (state.searchPage || 0) + 1;
      try {
        var d = await api("/api/search?q=" + encodeURIComponent(q2) + "&page=" + page * 24 + "&limit=24");
        var more = mapItems(d.items || []);
        return { state: { results: (state.results || []).concat(more), searchPage: page, searchNext: d.next != null ? String(d.next) : "" } };
      } catch (e) { return fail("No se pudo cargar más", e); }
    }

    case "openItem":
    case "detail": {
      var itemId = arg;
      if (!itemId) return null;
      var id = animeId(itemId);
      try {
        return { state: await loadDetail(id, ""), route: { push: "detail", params: { id: id } } };
      } catch (e) { return fail("No se pudo abrir", e); }
    }

    case "variant": {
      var vid = animeId(arg);
      if (!vid) return null;
      try { return { state: await loadDetail(vid, "") }; }
      catch (e) { return fail("No se pudo abrir la variante", e); }
    }

    case "play": {
      var epRef = arg;
      if (!epRef) return null;
      // Kino sintético tipo película para un capítulo
      var seriesTitle = (state.detail && state.detail.title) || state.detailTitle || "LegionAnime";
      var epNumber = 1;
      var epTitle = "";
      var eps = (state.detail && state.detail.episodes) || [];
      for (var i = 0; i < eps.length; i++) {
        if (eps[i].ref === epRef) { epNumber = eps[i].number || i + 1; epTitle = eps[i].title || ""; break; }
      }
      var title = seriesTitle + (epNumber ? " · Ep. " + epNumber : "");
      if (epTitle) title += " " + epTitle;
      var episodeId = epRef.indexOf("e:") === 0 ? epRef.slice(2) : epRef;
      return { go: { play: { ref: "e:" + episodeId, kind: "movie", id: kid("ep-" + episodeId), title: clip(title, 120) } } };
    }

    default: return null;
  }
}
