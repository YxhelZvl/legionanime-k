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

var GENRES = [
  { id: "1", title: "Acción", titleEn: "Action" },
  { id: "12", title: "Comedia", titleEn: "Comedy" },
  { id: "13", title: "Drama", titleEn: "Drama" },
  { id: "21", title: "Aventura", titleEn: "Adventure" },
  { id: "14", title: "Fantasía", titleEn: "Fantasy" },
  { id: "8", title: "Romance", titleEn: "Romance" },
  { id: "2", title: "Ciencia Ficción", titleEn: "Sci-Fi" },
  { id: "10", title: "Terror / Gore", titleEn: "Horror / Gore" },
  { id: "9", title: "Shounen", titleEn: "Shounen" },
  { id: "28", title: "Seinen", titleEn: "Seinen" },
  { id: "43", title: "Isekai", titleEn: "Isekai" },
  { id: "19", title: "Sobrenatural", titleEn: "Supernatural" },
];

// Items tal como los dibuja nuestra pantalla: el toque abre la ficha propia
// (open -> screenEvent "open" con args -> push "detail"); las filas nativas
// de home() no llevan open y siguen abriendo la página de Kino.
function mapItemScreen(it) {
  var m = mapItem(it);
  if (!m) return null;
  m.open = { screen: { args: { animeId: String(m.id), title: m.title } } };
  return m;
}

function mapItemsScreen(list) {
  var out = [];
  (list || []).forEach(function (it) { var m = mapItemScreen(it); if (m) out.push(m); });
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

function scaffold(title, titleEn, leading, body, actions, opts) {
  opts = opts || {};
  var appBar = {
    type: "AppBar",
    title: clip(title, 120),
    titleEn: clip(titleEn || title, 120),
    mergeWithKinoBar: true,
    dense: true,
    backgroundColor: "primary",
    leading: leading || null,
    actions: (actions || []).slice(0, 4),
  };
  var out = { type: "Scaffold", appBar: appBar, body: body };
  if (opts.bottomView) out.bottomNavigationBar = bottomNav(opts.bottomView);
  if (opts.onBack) out.onBack = opts.onBack;
  return out;
}

function bottomNav(view) {
  return {
    type: "NavigationBar",
    value: view,
    onChanged: "nav",
    items: [
      { key: "home", icon: "home", label: "Inicio", labelEn: "Home" },
      { key: "search", icon: "search", label: "Buscar", labelEn: "Search" },
      { key: "categories", icon: "filter_list", label: "Categorías", labelEn: "Categories" },
    ],
  };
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
    } else if (ref.indexOf("lang:") === 0) {
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=4&language=" + encodeURIComponent(ref.slice(5));
  } else if (ref.indexOf("status:") === 0) {
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=4&status=" + encodeURIComponent(ref.slice(7));
  } else if (ref.indexOf("type:") === 0) {
    path = "/api/catalog?page=" + page + "&limit=24&orderBy=4&type=" + encodeURIComponent(ref.slice(5));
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

export async function categories() {
  var out = [{ id: "popular", title: "Populares", ref: "popular" }];
  GENRES.forEach(function (g) { out.push({ id: "g" + g.id, title: g.title, ref: "genre:" + g.id }); });
  out.push({ id: "latino", title: "Latino y Castellano", ref: "lang:3" });
  out.push({ id: "subtitulado", title: "Subtitulado", ref: "lang:1" });
  out.push({ id: "emision", title: "En emisión", ref: "status:1" });
  return out.slice(0, 24);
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

function homeLeading() { return { type: "IconButton", icon: "arrow_back", labelText: "Inicio", labelTextEn: "Home", onPressed: "goHome" }; }

function sectionTitle(es, en) {
  return { type: "Text", text: es, textEn: en, style: "h3", color: "primary" };
}

function genreButton(g, eventName) {
  return {
    type: "Button", variant: "secondary", radius: "full", key: "gbtn-" + g.id,
    labelText: clip(g.title, 30), labelTextEn: clip(g.titleEn || g.title, 30),
    onPressed: { event: eventName || "openGenre", arg: String(g.id) },
  };
}

function quickGenreRow() {
  var ids = ["1", "12", "8", "14", "43", "10"];
  var btns = [];
  GENRES.forEach(function (g) { if (ids.indexOf(g.id) >= 0) btns.push(genreButton(g)); });
  btns.push({
    type: "Button", variant: "secondary", radius: "full", key: "gbtn-all",
    labelText: "Ver todo", labelTextEn: "See all",
    onPressed: "openCategories",
  });
  return { type: "Row", wrap: true, gap: 8, children: btns };
}

function pickFeatured(home) {
  function first(list) {
    var arr = mapItems(list || []);
    for (var i = 0; i < arr.length; i++) if (arr[i].poster) return arr[i];
    return null;
  }
  return first(home.popular) || first(home.recents) || first(home.emissions);
}

function heroFor(featured, lang) {
  if (!featured) return null;
  var meta = (featured.badges && featured.badges.length ? featured.badges.join(" · ") : "") ||
    (lang === "en" ? "Trending now" : "Popular ahora");
  return {
    type: "heroCard",
    title: clip(featured.title, 120), titleEn: clip(featured.title, 120),
    text: clip(meta, 200), textEn: clip(meta, 200),
    image: featured.poster,
    h: { compact: 240, expanded: 320 },
    buttons: [
      { type: "ElevatedButton", icon: "play", labelText: lang === "en" ? "Watch now" : "Ver ahora", labelTextEn: "Watch now", onPressed: { event: "detail", arg: String(featured.id) } },
      { type: "Button", variant: "secondary", labelText: lang === "en" ? "Categories" : "Categorías", labelTextEn: "Categories", onPressed: "openCategories" },
    ],
  };
}

function renderHome(ctx) {
  var state = ctx.state || {}; var lang = ctx.lang || "es";
  if (!hasServer()) return renderSetup(ctx);
  var children = [];
  if (!state.loaded) {
    children.push(skeletonRails());
    children.push({ type: "Skeleton", shape: "card" });
  } else if (state.error && !state.home) {
    children.push(errorBlock("No se pudo cargar", "Could not load"));
    children.push({ type: "ElevatedButton", icon: "refresh", labelText: "Reintentar", labelTextEn: "Retry", onPressed: "refresh" });
  } else if (state.home) {
    var home = state.home;
    var hero = heroFor(pickFeatured(home), lang);
    if (hero) children.push(hero);
    var cols = [];
    cols.push(sectionTitle(lang === "en" ? "Browse genres" : "Explorar géneros", lang === "en" ? "Browse genres" : "Explorar géneros"));
    cols.push(quickGenreRow());
    function rail(id, title, titleEn, items, ref) {
      var mapped = mapItemsScreen(items || []).slice(0, 24);
      if (!mapped.length) return;
      var node = { type: "titleRail", title: title, titleEn: titleEn, items: mapped, size: "medium" };
      if (ref) node.ref = ref;
      cols.push(node);
    }
    rail("recents", "Recientes", "Recent", home.recents, "recents");
    rail("emissions", "En emisión", "On air", home.emissions, "emissions");
    rail("popular", "Populares", "Popular", home.popular, "popular");
    children.push({ type: "Column", padding: 12, gap: 16, children: cols });
  }
  return scaffold("LegionAnime", "LegionAnime", closeLeading(),
    { type: "SingleChildScrollView", children: children },
    [refreshAction(), settingsAction()], { bottomView: "home" });
}

function renderSearch(ctx) {
  var state = ctx.state || {}; var lang = ctx.lang || "es";
  var inputs = state.inputs || {};
  var typed = String(inputs.q || "").trim();
  var query = String(state.query || "").trim();
  var stale = typed !== query;
  var results = (state.results || []).slice(0, 48);

  var col = [];
  col.push({
    type: "Row", gap: 8, crossAxisAlignment: "end",
    children: [
      {
        type: "TextField", key: "q", kind: "search", flex: 12, autofocus: true,
        labelText: "Buscar anime", labelTextEn: "Search anime",
        onSubmitted: "search",
        onChanged: "queryChanged",
      },
      { type: "ElevatedButton", labelText: "Buscar", labelTextEn: "Search", icon: "search", onPressed: "search" },
    ],
  });

  if (state.searching) {
    col.push({ type: "Text", text: lang === "en" ? "Searching…" : "Buscando…", textEn: lang === "en" ? "Searching…" : "Buscando…", style: "caption", color: "muted" });
    col.push(skeletonGrid());
  } else if (stale || !query) {
    col.push({
      type: "Text", style: "caption", color: "muted",
      text: lang === "en" ? "Type a title and press Search to see results here." : "Escribe un título y pulsa Buscar para ver aquí los resultados.",
      textEn: lang === "en" ? "Type a title and press Search to see results here." : "Escribe un título y pulsa Buscar para ver aquí los resultados.",
    });
    col.push(sectionTitle(lang === "en" ? "Popular genres" : "Géneros populares", lang === "en" ? "Popular genres" : "Géneros populares"));
    col.push(quickGenreRow());
    var popular = state.home ? mapItemsScreen(state.home.popular || []).slice(0, 12) : [];
    if (popular.length) {
      col.push(sectionTitle(lang === "en" ? "Popular right now" : "Popular ahora", lang === "en" ? "Popular right now" : "Popular ahora"));
      col.push({ type: "titleGrid", items: popular, columns: { compact: 2, medium: 3, expanded: 5 } });
    }
  } else {
    col.push({
      type: "Row", gap: 8, crossAxisAlignment: "center",
      children: [
        { type: "Text", text: (lang === "en" ? "Results for “" : "Resultados para “") + clip(query, 60) + "”", textEn: "Results for “" + clip(query, 60) + "”", style: "h3", color: "primary", flex: 12 },
        { type: "Badge", text: String(results.length), color: "primary" },
      ],
    });
    if (!results.length) col.push(emptyBlock("Sin resultados", "No results"));
    else {
      col.push({
        type: "titleGrid", items: results,
        columns: { compact: 2, medium: 3, expanded: 5 },
        onEndReached: { event: "moreSearch" },
        loadingMore: state.searchingMore === true,
        done: !state.searchNext,
      });
      if (state.searchNext && results.length < 48) {
        col.push({ type: "ElevatedButton", icon: "add", labelText: "Cargar más", labelTextEn: "Load more", onPressed: "moreSearch" });
      }
    }
  }

  return scaffold(lang === "en" ? "Search" : "Buscar", lang === "en" ? "Search" : "Buscar", homeLeading(),
    { type: "SingleChildScrollView", padding: 12, children: [{ type: "Column", gap: 12, children: col }] },
    [settingsAction()], { bottomView: "search", onBack: "goHome" });
}

var LANG_OPTIONS = [
  { value: "all", label: "Todos", labelEn: "All" },
  { value: "1", label: "Subtitulado", labelEn: "Subtitled" },
  { value: "3", label: "Latino y Castellano", labelEn: "Latin & Castilian Spanish" },
  { value: "2", label: "Donghua", labelEn: "Donghua" },
];
var STATUS_OPTIONS = [
  { value: "all", label: "Todos", labelEn: "All" },
  { value: "1", label: "En emisión", labelEn: "On air" },
  { value: "2", label: "Finalizado", labelEn: "Finished" },
];
var ORDER_OPTIONS = [
  { value: "4", label: "Más visitados", labelEn: "Most visited" },
  { value: "2", label: "Recientes", labelEn: "Recent" },
  { value: "3", label: "A-Z", labelEn: "A-Z" },
  { value: "6", label: "Mejor valoración", labelEn: "Top rated" },
];

function genreOptions() {
  var out = [{ value: "all", label: "Todos", labelEn: "All" }];
  GENRES.forEach(function (g) { out.push({ value: g.id, label: g.title, labelEn: g.titleEn }); });
  return out;
}

function optLabel(options, value) {
  for (var i = 0; i < options.length; i++) if (String(options[i].value) === String(value)) return options[i].label;
  return "";
}

function catChips(key, label, labelEn, value, options, arg) {
  return {
    type: "Chips", key: key, labelText: label, labelTextEn: labelEn,
    value: value || "all", options: options, arg: arg, onChanged: "catChanged",
  };
}

function renderCategories(ctx) {
  var state = ctx.state || {}; var lang = ctx.lang || "es";
  var genre = state.catGenre || "all";
  var language = state.catLang || "all";
  var status = state.catStatus || "all";
  var order = state.catOrder || "4";
  var items = (state.catItems || []).slice(0, 48);

  var summary = [optLabel(genreOptions(), genre), optLabel(LANG_OPTIONS, language), optLabel(STATUS_OPTIONS, status), optLabel(ORDER_OPTIONS, order)]
    .filter(function (x) { return !!x; }).join(" · ");

  var col = [];
  col.push(sectionTitle(lang === "en" ? "Categories" : "Categorías", lang === "en" ? "Categories" : "Categorías"));
  if (summary) col.push({ type: "Text", text: summary, style: "caption", color: "muted", maxLines: 2 });
  col.push(catChips("catGenre", "Género", "Genre", genre, genreOptions(), "genre"));
  col.push(catChips("catLang", "Idioma", "Language", language, LANG_OPTIONS, "lang"));
  col.push(catChips("catStatus", "Estado", "Status", status, STATUS_OPTIONS, "status"));
  col.push(catChips("catOrder", "Orden", "Order", order, ORDER_OPTIONS, "order"));
  col.push({
    type: "Row", gap: 8,
    children: [
      { type: "TextButton", icon: "refresh", labelText: "Restablecer filtros", labelTextEn: "Reset filters", onPressed: "categoryReset" },
      { type: "Badge", text: String(items.length), color: "primary" },
    ],
  });
  col.push({ type: "Divider" });
  if (!state.catLoaded && !items.length) col.push(skeletonGrid());
  else if (state.catLoading) col.push(skeletonGrid());
  else if (!items.length) col.push(emptyBlock("Sin resultados con estos filtros", "No results with these filters"));
  else {
    col.push({ type: "titleGrid", items: items, columns: { compact: 2, medium: 3, expanded: 5 } });
    if (state.catNext && items.length < 48) {
      col.push({ type: "ElevatedButton", icon: "add", labelText: "Cargar más", labelTextEn: "Load more", onPressed: "moreCategory" });
    }
  }

  return scaffold(lang === "en" ? "Categories" : "Categorías", lang === "en" ? "Categories" : "Categorías", homeLeading(),
    { type: "SingleChildScrollView", padding: 12, children: [{ type: "Column", gap: 12, children: col }] },
    [refreshAction(), settingsAction()], { bottomView: "categories", onBack: "goHome" });
}

function renderDetail(ctx) {
  var state = ctx.state || {}; var lang = ctx.lang || "es";
  var d = state.detail;
  var back = backLeading();
  var actions = [settingsAction()];
  if (!d) {
    return scaffold(state.detailTitle || "LegionAnime", state.detailTitle || "LegionAnime", back,
      { type: "Column", padding: 12, gap: 12, children: [{ type: "Skeleton", shape: "card" }, { type: "Skeleton", lines: 3 }] }, actions);
  }
  var series = d.series || {};
  var currentId = state.detailId || "";
  var title = series.title || d.title || state.detailTitle || "LegionAnime";
  var eps = d.episodes || [];
  var shown = Math.min(eps.length, Math.max(1, state.epShown || 48));

  var items = [];
  var backdropUrl = absUrl(series.backdrop) || absUrl(series.poster);
  var heroMeta = series.overview ? clip(series.overview, 180) : (series.genres || []).join(" · ");
  var hero = {
    type: "heroCard",
    title: clip(title, 120), titleEn: clip(title, 120),
    text: clip(heroMeta, 220), textEn: clip(heroMeta, 220),
    h: { compact: 240, expanded: 320 },
    buttons: [],
  };
  if (backdropUrl) hero.image = backdropUrl;
  if (eps.length) hero.buttons.push({
    type: "ElevatedButton", icon: "play",
    labelText: lang === "en" ? "Play" : "Reproducir", labelTextEn: "Play",
    onPressed: { event: "play", arg: eps[0].ref },
  });
  hero.buttons.push({
    type: "Button", variant: "secondary",
    labelText: lang === "en" ? "Open in Kino" : "Ver en Kino", labelTextEn: "Open in Kino",
    onPressed: { go: { title: { ref: "a:" + currentId, kind: "series", id: kid(currentId), title: title } } },
  });
  items.push(hero);

  var info = [];
  var badgeRow = [];
  if (series.year) badgeRow.push({ type: "Badge", text: String(series.year), color: "primary" });
  if (typeof series.rating === "number" && series.rating > 0) badgeRow.push({ type: "Badge", text: "★ " + series.rating.toFixed(1), color: "warning" });
  if (d.anime && d.anime.status) badgeRow.push({ type: "Badge", text: clip(String(d.anime.status), 20), color: "primary" });
  if (d.anime && d.anime.type) badgeRow.push({ type: "Badge", text: clip(String(d.anime.type), 20) });
  if (badgeRow.length) info.push({ type: "Row", wrap: true, gap: 8, children: badgeRow });
  if (series.genres && series.genres.length) info.push({ type: "Text", text: series.genres.join(" · "), color: "primary", maxLines: 2 });
  if (series.overview) info.push({ type: "Text", text: series.overview, style: "p" });
  if (info.length) items.push({ type: "Card", radius: "large", children: [{ type: "Column", padding: 12, gap: 8, children: info }] });

  if (d.seasons && d.seasons.length > 1) {
    var chips = d.seasons.map(function (s) {
      var id = s.id || String(s.ref || "").replace(/^a:/, "");
      return {
        type: "Button", variant: (s.current || id === currentId) ? "primary" : "secondary", radius: "full",
        labelText: clip(s.title || s.id, 30), labelTextEn: clip(s.title || s.id, 30),
        onPressed: { event: "variant", arg: id }, key: "var-" + id,
      };
    });
    items.push({ type: "Column", gap: 8, children: [
      sectionTitle(lang === "en" ? "Language / version" : "Idioma / versión", lang === "en" ? "Language / version" : "Idioma / versión"),
      { type: "Row", wrap: true, gap: 8, children: chips },
    ] });
  }

  items.push({
    type: "Row", gap: 8, crossAxisAlignment: "center",
    children: [
      { type: "Text", text: lang === "en" ? "Episodes" : "Capítulos", textEn: "Episodes", style: "h3", color: "primary", flex: 12 },
      { type: "Badge", text: String(eps.length), color: "primary" },
    ],
  });
  if (!eps.length) items.push(emptyBlock("Sin capítulos", "No episodes"));
  eps.slice(0, shown).forEach(function (ep) {
    var n = ep.number || 1;
    var epTitle = ep.title ? n + ". " + ep.title : (lang === "en" ? "Episode " : "Episodio ") + n;
    var key = "ep-" + String(ep.ref || n).replace(/[^A-Za-z0-9_-]/g, "-");
    var leading = n <= 999
      ? { type: "CircleAvatar", text: String(n), backgroundColor: "primary", labelText: epTitle }
      : { type: "CircleAvatar", icon: "play", backgroundColor: "primary", labelText: epTitle };
    items.push({
      type: "ListTile", key: key,
      title: clip(epTitle, 200), subtitle: ep.airDate || undefined,
      leading: leading,
      trailing: { type: "Icon", name: "play", color: "primary" },
      onTap: { event: "play", arg: ep.ref },
    });
  });
  if (eps.length > shown) {
    items.push({
      type: "ElevatedButton", icon: "add",
      labelText: (lang === "en" ? "Show more episodes" : "Mostrar más capítulos") + " (" + shown + "/" + eps.length + ")",
      labelTextEn: "Show more episodes (" + shown + "/" + eps.length + ")",
      onPressed: "moreEpisodes",
    });
  }

  return scaffold(title, title, back, { type: "ListView", padding: 12, gap: 12, items: items }, actions);
}

function renderSetup(ctx) {
  var lang = (ctx && ctx.lang) || "es";
  var children = [
    { type: "Text", text: "LegionAnime", style: "h2", color: "primary" },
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
  var view = state.view || "home";
  if (view === "search") return renderSearch(ctx || {});
  if (view === "categories") return renderCategories(ctx || {});
  return renderHome(ctx || {});
}

async function loadHome() {
  var d = await api("/api/home");
  return { home: d, loaded: true, error: "" };
}

async function loadDetail(id, title) {
  var d = await api("/api/anime/" + encodeURIComponent(id));
  return { detail: d, detailId: id, epShown: 48, detailTitle: title || (d.series && d.series.title) || "", loaded: true, error: "" };
}

async function searchNow(q, append, st) {
  var d = await api("/api/search?q=" + encodeURIComponent(q) + "&page=0&limit=24");
  var results = mapItemsScreen(d.items || []);
  if (append && st.results) results = st.results.concat(results);
  return {
    query: q,
    results: results.slice(0, 48),
    searching: false,
    searchStale: false,
    searchNext: d.next != null ? String(d.next) : "",
    searchPage: 0,
  };
}

function catDefaults() { return { genre: "all", lang: "all", status: "all", order: "4" }; }

function catParamsFromState(state, override) {
  var p = {
    genre: (state && state.catGenre) || "all",
    lang: (state && state.catLang) || "all",
    status: (state && state.catStatus) || "all",
    order: (state && state.catOrder) || "4",
  };
  if (override) for (var k in override) if (override[k] != null) p[k] = String(override[k]);
  return p;
}

function catalogPath(params, page) {
  function v(x) { return (!x || x === "all") ? "" : String(x); }
  return "/api/catalog?page=" + page + "&limit=24" +
    "&genre=" + encodeURIComponent(v(params.genre)) +
    "&language=" + encodeURIComponent(v(params.lang)) +
    "&status=" + encodeURIComponent(v(params.status)) +
    "&orderBy=" + encodeURIComponent(v(params.order) || "4");
}

async function loadCatalog(params, page, st) {
  var d = await api(catalogPath(params, page));
  var items = mapItemsScreen(d.items || []);
  var out = page > 0 && st.catItems ? st.catItems.concat(items) : items;
  return {
    view: "categories",
    catItems: out.slice(0, 48),
    catNext: d.next != null ? String(d.next) : "",
    catPage: page,
    catGenre: params.genre || "all",
    catLang: params.lang || "all",
    catStatus: params.status || "all",
    catOrder: params.order || "4",
    catLoaded: true,
    catLoading: false,
    loaded: true,
    error: "",
  };
}

function fail(toastMsg, err) {
  var msg = clip(toastMsg + (err ? ": " + String((err && err.message) || err) : ""), 300);
  return { toast: msg, state: { error: true, loaded: true, searching: false, catLoading: false } };
}

export async function screenEvent(ev) {
  var name = ev.name || "";
  var state = ev.state || {};
  var route = ev.route || { name: "main", params: {} };
  var lang = ev.lang || "es";
  var arg = ev.arg == null ? "" : String(ev.arg);

  if (name === "open") {
    if (!hasServer()) return { state: { loaded: true } };
    try {
      if (route.name === "detail") {
        var id0 = route.params && (route.params.id || route.params.anime_id || route.params.ref);
        if (id0) id0 = animeId(String(id0));
        if (id0) return { state: await loadDetail(String(id0), route.params && route.params.title) };
        return { state: await loadHome(), route: { pop: true } };
      }
      if (route.name === "setup") return { state: { loaded: true } };
      if (route.name === "categories") {
        return { state: await loadCatalog(catDefaults(), 0, state) };
      }
      var args = route.args || {};
      if (args.animeId || args.id) {
        var hid = animeId(String(args.animeId || args.id));
        var hs = {};
        try { hs = await loadHome(); } catch (e1) { hs = {}; }
        try {
          var ds = await loadDetail(hid, args.title || "");
          var merged = {};
          for (var k1 in hs) merged[k1] = hs[k1];
          for (var k2 in ds) merged[k2] = ds[k2];
          return { state: merged, route: { push: "detail", params: { id: hid } } };
        } catch (e2) {
          return { state: hs.loaded ? hs : { loaded: true, error: true }, toast: clip(String((e2 && e2.message) || e2), 300) };
        }
      }
      return { state: await loadHome() };
    } catch (e) { return { state: { loaded: true, error: true }, toast: clip(String((e && e.message) || e), 300) }; }
  }

  if (!hasServer() && name !== "saved") return null;

  switch (name) {
    case "back": return { route: { pop: true } };
    case "goHome": return { state: { view: "home" } };

    case "setup": return { route: { push: "setup", params: {} } };

    case "saved":
      try { return { route: { pop: true }, state: await loadHome(), toast: lang === "en" ? "Server saved" : "Servidor guardado" }; }
      catch (e) { return { route: { pop: true }, toast: lang === "en" ? "Server saved" : "Servidor guardado" }; }

    case "nav": {
      var v = String(ev.value == null ? arg : ev.value) || "home";
      if (v === "categories" && !(state.catItems && state.catItems.length)) {
        try { return { state: await loadCatalog(catParamsFromState(state), 0, state) }; }
        catch (e) { return fail("No se pudieron cargar las categorías", e); }
      }
      return { state: { view: v } };
    }

    case "openCategories": {
      if (state.catItems && state.catItems.length) return { state: { view: "categories" } };
      try { return { state: await loadCatalog(catDefaults(), 0, state) }; }
      catch (e) { return fail("No se pudieron cargar las categorías", e); }
    }

    case "openGenre": {
      var gp = catDefaults(); gp.genre = arg || "all";
      try { return { state: await loadCatalog(gp, 0, state) }; }
      catch (e) { return fail("No se pudo cargar el género", e); }
    }

    case "catChanged": {
      var field = arg || "genre";
      var override = {}; override[field] = ev.value == null ? "" : String(ev.value);
      var params = catParamsFromState(state, override);
      try { return { state: await loadCatalog(params, 0, state) }; }
      catch (e) { return fail("No se pudieron cargar las categorías", e); }
    }

    case "categoryReset": {
      try { return { state: await loadCatalog(catDefaults(), 0, state) }; }
      catch (e) { return fail("No se pudieron restablecer los filtros", e); }
    }

    case "moreCategory": {
      if (!state.catNext || (state.catItems || []).length >= 48) return null;
      try { return { state: await loadCatalog(catParamsFromState(state), (state.catPage || 0) + 1, state) }; }
      catch (e) { return fail("No se pudo cargar más", e); }
    }

    case "refresh": {
      try {
        if (route.name === "categories" || state.view === "categories") {
          return { state: await loadCatalog(catParamsFromState(state), 0, state) };
        }
        if (state.view === "search" && state.query) {
          return { state: await searchNow(String(state.query), false, state) };
        }
        return { state: await loadHome() };
      } catch (e) { return fail("No se pudo recargar", e); }
    }

    case "queryChanged": {
      var current = String(ev.value == null ? (state.inputs && state.inputs.q) || "" : ev.value).trim();
      if (current === "") {
        return { state: { query: "", results: [], searching: false, searchStale: false, searchNext: "", searchPage: 0 } };
      }
      if (current !== String(state.query || "")) return { state: { searchStale: true } };
      return null;
    }

    case "search": {
      var raw = ev.value != null ? ev.value : (state.inputs && state.inputs.q) || arg;
      var q = String(raw || "").trim();
      if (!q) return { state: { query: "", results: [], searching: false, searchStale: false, searchNext: "" } };
      try { return { state: await searchNow(q, false, state) }; }
      catch (e) { return { state: { query: q, results: [], searching: false, searchStale: false }, toast: clip(String((e && e.message) || e), 300) }; }
    }

    case "moreSearch": {
      var q2 = state.query || "";
      if (!q2 || (state.results || []).length >= 48) return null;
      var page = (state.searchPage || 0) + 1;
      try {
        var d = await api("/api/search?q=" + encodeURIComponent(q2) + "&page=" + page * 24 + "&limit=24");
        var more = mapItemsScreen(d.items || []);
        var all = (state.results || []).concat(more).slice(0, 48);
        return { state: { results: all, searchNext: d.next != null ? String(d.next) : "", searchPage: page, searchingMore: false } };
      } catch (e) { return fail("No se pudo cargar más", e); }
    }

    case "moreEpisodes": {
      return { state: { epShown: (state.epShown || 48) + 48 } };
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
      var seriesTitle = state.detailTitle || (state.detail && state.detail.series && state.detail.series.title) || "LegionAnime";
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
