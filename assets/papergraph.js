/* Paper graph — mapa interactivo de publicaciones.
 * Requiere assets/papers-data.js (window.PAPER_GRAPH) y assets/papergraph.css.
 * Uso:  <div class="pgraph" data-pg data-imgbase="images/papers/"></div>
 * El idioma sale de <html lang>. La paleta se deriva de --accent de site.css.
 */
(function () {
  "use strict";

  /* ---------- color: sRGB <-> OKLCH, para derivar la rampa del --accent ---------- */
  var g = function (x) { return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; };
  var gi = function (x) { return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  function toOklch(rgb) {
    var r = gi(rgb[0]), gg = gi(rgb[1]), b = gi(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * gg + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * gg + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * gg + 0.6299787005 * b);
    var L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    var A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    var B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return [L, Math.sqrt(A * A + B * B), Math.atan2(B, A)];
  }
  function fromOklch(L, C, H) {
    var A = C * Math.cos(H), B = C * Math.sin(H);
    var l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
    var m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
    var s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
    var r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    var gg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    var b = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    return [r, gg, b].map(function (v) {
      return Math.round(Math.max(0, Math.min(1, g(v))) * 255);
    });
  }
  function parseColor(str) {
    var m = /^#?([0-9a-f]{6})$/i.exec(str.trim());
    if (m) {
      var n = parseInt(m[1], 16);
      return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    }
    m = /rgba?\(([^)]+)\)/i.exec(str);
    if (m) {
      var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
      return [p[0] / 255, p[1] / 255, p[2] / 255];
    }
    return [0.37, 0.51, 0.59]; // #5f8296
  }
  /* Escalones validados para contraste y daltonismo sobre el fondo claro del sitio. */
  var RAMP_L = [0.735, 0.672, 0.610, 0.548, 0.486, 0.424, 0.362];
  var RAMP_C = [0.046, 0.058, 0.068, 0.076, 0.080, 0.078, 0.070];
  function buildRamp(accent) {
    var H = toOklch(parseColor(accent))[2];
    return RAMP_L.map(function (L, i) {
      var c = fromOklch(L, RAMP_C[i], H);
      return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
    });
  }

  /* ---------- textos ---------- */
  var T = {
    es: {
      of: "de", works: "trabajos", color: "el color indica las citas",
      search: "Título, tema o coautor…", searchAria: "Buscar publicaciones",
      table: "Tabla", full: "Pantalla completa", clear: "Limpiar filtros", from: "Desde",
      cites: "Citas", cite1: "cita", citeN: "citas",
      hint: "Nodos más grandes y de color más intenso = más citados. Las líneas unen papers de temática cercana.",
      related: "Trabajos relacionados", noabs: "El resumen de este trabajo no está disponible en una fuente abierta.",
      colWork: "Trabajo", colVenue: "Publicado en", colCites: "Citas", colLinks: "Links",
      scholar: "Buscar en Google Scholar", pub: "Publicación",
      zin: "Acercar", zout: "Alejar", zfit: "Encuadrar", close: "Cerrar",
      empty: "Ningún trabajo coincide con los filtros.",
      introH: "Explorá la producción científica",
      introP: "Cada círculo es un trabajo. Están agrupados por tema y conectados cuando comparten temática.",
      intro1: "Hacé clic en un nodo para ver el resumen, la figura y los links.",
      intro2: "Arrastrá para mover el mapa, rueda del mouse para hacer zoom.",
      intro3: "Usá los filtros de arriba para aislar un tema o un rango de años.",
      aria: "Grafo de publicaciones agrupadas por tema"
    },
    en: {
      of: "of", works: "works", color: "colour shows citations",
      search: "Title, topic or co-author…", searchAria: "Search publications",
      table: "Table", full: "Fullscreen", clear: "Clear filters", from: "From",
      cites: "Citations", cite1: "citation", citeN: "citations",
      hint: "Larger, deeper nodes are more cited. Lines connect papers on related topics.",
      related: "Related work", noabs: "No abstract for this work is available from an open source.",
      colWork: "Work", colVenue: "Published in", colCites: "Citations", colLinks: "Links",
      scholar: "Find on Google Scholar", pub: "Publication",
      zin: "Zoom in", zout: "Zoom out", zfit: "Fit to view", close: "Close",
      empty: "No work matches the current filters.",
      introH: "Explore the research",
      introP: "Each circle is one work. They are grouped by topic and connected when they share one.",
      intro1: "Click a node for the summary, the figure and the links.",
      intro2: "Drag to move the map, scroll to zoom.",
      intro3: "Use the filters above to isolate a topic or a range of years.",
      aria: "Graph of publications grouped by topic"
    }
  };

  var SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : s; return d.innerHTML; }

  function build(root) {
    var DATA = window.PAPER_GRAPH;
    if (!DATA) { root.textContent = "papers-data.js no cargó."; return; }

    var lang = (document.documentElement.lang || "es").slice(0, 2).toLowerCase();
    if (!T[lang]) lang = "es";
    var t = T[lang];
    var LBL = lang === "en" ? "label_en" : "label_es";
    var TLD = lang === "en" ? "tldr_en" : "tldr_es";
    var IMG = root.getAttribute("data-imgbase") || "images/papers/";
    var locale = lang === "en" ? "en-GB" : "es-AR";

    var PAPERS = DATA.papers, THEMES = DATA.themes, EDGES = DATA.edges, N = PAPERS.length;
    var RAMP = buildRamp(getComputedStyle(root).getPropertyValue("--accent") || "#5f8296");
    var MAXC = PAPERS.reduce(function (a, p) { return Math.max(a, p.cites); }, 1);
    var lg = function (c) { return Math.log1p(c) / Math.log1p(MAXC); };
    var fill = function (c) { return RAMP[Math.min(6, Math.floor(lg(c) * 6.999))]; };
    var radius = function (c) { return 5.2 + lg(c) * 7; };
    var YEARS = PAPERS.map(function (p) { return p.year; });
    var YMIN = Math.min.apply(null, YEARS), YMAX = Math.max.apply(null, YEARS);

    /* ---------- estructura ---------- */
    root.innerHTML = "";
    var bar = el("div", "pg-bar");
    var count = el("div", "pg-count", "<b>" + N + "</b> " + t.of + " <b>" + N + "</b> " + t.works + " · " + t.color);
    var search = el("div", "pg-search",
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.5-4.5"/></svg>' +
      '<input type="search" placeholder="' + esc(t.search) + '" aria-label="' + esc(t.searchAria) + '">');
    var qEl = search.querySelector("input");
    var tableBtn = el("button", "pg-btn", esc(t.table));
    tableBtn.type = "button"; tableBtn.setAttribute("aria-pressed", "false");
    var fsBtn = el("button", "pg-btn", esc(t.full));
    fsBtn.type = "button";
    bar.append(count, search, tableBtn, fsBtn);

    var filters = el("div", "pg-filters");
    var stage = el("div", "pg-stage");
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("class", "pg-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", t.aria);
    var legend = el("div", "pg-legend",
      "<h4>" + esc(t.cites) + '</h4><div class="pg-ramp"></div>' +
      '<div class="pg-rlab"><span>0</span><span>' + MAXC.toLocaleString(locale) + "</span></div>" +
      '<div class="pg-hint">' + esc(t.hint) + "</div>");
    RAMP.forEach(function (c) { var s = el("span"); s.style.background = c; legend.querySelector(".pg-ramp").append(s); });
    var zoom = el("div", "pg-zoom");
    var zin = el("button", null, "+"), zout = el("button", null, "−"), zfit = el("button", null, "⤢");
    [[zin, t.zin], [zout, t.zout], [zfit, t.zfit]].forEach(function (p) {
      p[0].type = "button"; p[0].title = p[1]; p[0].setAttribute("aria-label", p[1]);
    });
    zoom.append(zin, zout, zfit);
    var tip = el("div", "pg-tip");
    var tableView = el("div", "pg-table");
    var panel = el("div", "pg-panel");
    panel.setAttribute("aria-live", "polite");
    var canvas = el("div", "pg-canvas");
    canvas.append(svg, legend, zoom, tip);
    stage.append(canvas, panel, tableView);
    root.append(bar, filters, stage);

    var gRoot = document.createElementNS(SVGNS, "g"),
        gClab = document.createElementNS(SVGNS, "g"),
        gEdge = document.createElementNS(SVGNS, "g"),
        gNode = document.createElementNS(SVGNS, "g"),
        gNlab = document.createElementNS(SVGNS, "g");
    gRoot.append(gClab, gEdge, gNode, gNlab); svg.append(gRoot);

    /* ---------- anclas por tema ---------- */
    var TKEYS = Object.keys(THEMES);
    var counts = {}; TKEYS.forEach(function (k) {
      counts[k] = PAPERS.filter(function (p) { return p.theme === k; }).length;
    });
    var ordered = TKEYS.slice().sort(function (a, b) { return counts[b] - counts[a]; });
    var ANCHOR = {};
    (function () {
      var R1 = 430, R2 = 810, KX = 1.42, KY = 0.70;
      ANCHOR[ordered[0]] = { x: 0, y: 0 };
      var r1 = ordered.slice(1, 6), r2 = ordered.slice(6);
      r1.forEach(function (k, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / r1.length;
        ANCHOR[k] = { x: Math.cos(a) * R1 * KX, y: Math.sin(a) * R1 * KY };
      });
      r2.forEach(function (k, i) {
        var a = -Math.PI / 2 + Math.PI / r2.length + i * 2 * Math.PI / r2.length;
        ANCHOR[k] = { x: Math.cos(a) * R2 * KX, y: Math.sin(a) * R2 * KY };
      });
    })();

    var nodes = PAPERS.map(function (p, i) {
      var a = ANCHOR[p.theme];
      return { i: i, p: p, x: a.x + (Math.random() - .5) * 180, y: a.y + (Math.random() - .5) * 180,
               vx: 0, vy: 0, r: radius(p.cites), fx: null, fy: null, hidden: false };
    });
    var links = EDGES.map(function (e) { return { a: nodes[e[0]], b: nodes[e[1]], w: e[2] }; });
    var adj = nodes.map(function () { return []; });
    links.forEach(function (l) { adj[l.a.i].push(l.b.i); adj[l.b.i].push(l.a.i); });

    /* ---------- simulación ---------- */
    var alpha = 1;
    function tick() {
      var REP = 1700, SPR = 0.020, CL = 0.028, DAMP = 0.86, i, j, u, v;
      for (i = 0; i < N; i++) {
        u = nodes[i];
        for (j = i + 1; j < N; j++) {
          v = nodes[j];
          var dx = v.x - u.x, dy = v.y - u.y, d2 = dx * dx + dy * dy;
          if (d2 < 1e-4) { dx = Math.random() - .5; dy = Math.random() - .5; d2 = dx * dx + dy * dy; }
          var d = Math.sqrt(d2);
          var f = (u.p.theme === v.p.theme ? REP : REP * 2.3) / d2;
          var ux = dx / d, uy = dy / d;
          u.vx -= ux * f; u.vy -= uy * f; v.vx += ux * f; v.vy += uy * f;
          var min = u.r + v.r + 5.5;
          if (d < min) { var push = (min - d) * 0.42; u.vx -= ux * push; u.vy -= uy * push; v.vx += ux * push; v.vy += uy * push; }
        }
      }
      links.forEach(function (l) {
        var dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1;
        var rest = l.a.p.theme === l.b.p.theme ? 74 : 190;
        var f = (d - rest) * SPR * (0.55 + l.w), ux = dx / d, uy = dy / d;
        l.a.vx += ux * f; l.a.vy += uy * f; l.b.vx -= ux * f; l.b.vy -= uy * f;
      });
      nodes.forEach(function (u) {
        var a = ANCHOR[u.p.theme];
        u.vx += (a.x - u.x) * CL; u.vy += (a.y - u.y) * CL;
        u.vx += -u.x * 0.0016; u.vy += -u.y * 0.0016;
        if (u.fx !== null) { u.x = u.fx; u.y = u.fy; u.vx = u.vy = 0; return; }
        u.vx *= DAMP; u.vy *= DAMP;
        u.x += u.vx * alpha; u.y += u.vy * alpha;
      });
    }

    /* ---------- dibujo ---------- */
    var edgeEls = links.map(function () {
      var e = document.createElementNS(SVGNS, "line");
      e.setAttribute("class", "pg-edge"); gEdge.append(e); return e;
    });
    var clabEls = {};
    TKEYS.forEach(function (k) {
      var x = document.createElementNS(SVGNS, "text");
      x.setAttribute("class", "pg-clabel"); x.setAttribute("text-anchor", "middle");
      x.textContent = THEMES[k][LBL]; gClab.append(x); clabEls[k] = x;
    });
    var nodeEls = nodes.map(function (n) {
      var gg = document.createElementNS(SVGNS, "g");
      gg.setAttribute("class", "pg-node"); gg.setAttribute("tabindex", "-1"); gg.setAttribute("role", "button");
      gg.setAttribute("aria-label", n.p.title + " — " + n.p.venue + " " + n.p.year + " — " + n.p.cites + " " + t.citeN);
      var c = document.createElementNS(SVGNS, "circle");
      c.setAttribute("r", n.r); c.setAttribute("fill", fill(n.p.cites));
      gg.append(c); gNode.append(gg); n.el = gg; n.circle = c; return gg;
    });
    nodes.forEach(function (n) {
      var x = document.createElementNS(SVGNS, "text");
      x.setAttribute("class", "pg-nlabel"); x.setAttribute("text-anchor", "middle");
      x.style.display = "none"; gNlab.append(x); n.lab = x;
    });

    var tx = 0, ty = 0, k = 1, W = 800, H = 600;
    function resize() {
      var r = svg.getBoundingClientRect();
      if (!r.width) return;
      W = r.width; H = r.height;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(svg);
    else window.addEventListener("resize", resize);
    resize();

    function applyT() {
      gRoot.setAttribute("transform", "translate(" + tx + "," + ty + ") scale(" + k + ")");
      gNlab.style.display = k > 1.35 ? "" : "none";
    }
    function fit() {
      var vis = nodes.filter(function (n) { return !n.hidden; });
      var src = vis.length ? vis : nodes;
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      src.forEach(function (n) {
        x0 = Math.min(x0, n.x - n.r); y0 = Math.min(y0, n.y - n.r);
        x1 = Math.max(x1, n.x + n.r); y1 = Math.max(y1, n.y + n.r);
      });
      y0 -= 34;
      var m = 46;
      k = Math.min((W - m * 2) / (x1 - x0 || 1), (H - m * 2) / (y1 - y0 || 1));
      k = Math.max(0.16, Math.min(2.4, k));
      tx = W / 2 - ((x0 + x1) / 2) * k; ty = H / 2 - ((y0 + y1) / 2) * k;
      applyT();
    }
    function draw() {
      links.forEach(function (l, i) {
        var e = edgeEls[i];
        e.setAttribute("x1", l.a.x); e.setAttribute("y1", l.a.y);
        e.setAttribute("x2", l.b.x); e.setAttribute("y2", l.b.y);
      });
      nodes.forEach(function (n) {
        n.el.setAttribute("transform", "translate(" + n.x + "," + n.y + ")");
        if (k > 1.35) { n.lab.setAttribute("x", n.x); n.lab.setAttribute("y", n.y - n.r - 5); }
      });
      TKEYS.forEach(function (key) {
        var grp = nodes.filter(function (n) { return n.p.theme === key && !n.hidden; });
        var x = clabEls[key];
        if (!grp.length) { x.style.display = "none"; return; }
        x.style.display = "";
        var cx = 0, top = Infinity;
        grp.forEach(function (n) { cx += n.x; top = Math.min(top, n.y - n.r); });
        x.setAttribute("x", cx / grp.length); x.setAttribute("y", top - 21);
      });
    }

    var settled = false, frames = 0, relax = 0, autoFit = true, running = false;
    function loop() {
      if (!settled || relax > 0) {
        var steps = (!settled && frames < 120) ? 2 : 1;
        for (var s = 0; s < steps; s++) tick();
        if (relax > 0) relax--;
        if (!settled) {
          frames++;
          alpha = frames < 200 ? 1 : Math.max(0.12, alpha * 0.992);
          if (autoFit && (frames === 90 || frames === 420 || frames === 880)) fit();
          if (frames >= 900) settled = true;
        }
        draw();
      }
      requestAnimationFrame(loop);
    }
    function start() {
      if (running) return;
      running = true;
      resize();
      for (var i = 0; i < 160; i++) tick();
      draw(); fit(); loop();
    }

    /* ---------- interacción ---------- */
    var drag = null, TAP = 5;
    svg.addEventListener("pointerdown", function (ev) {
      autoFit = false;
      var gg = ev.target.closest(".pg-node");
      if (gg) {
        var idx = nodeEls.indexOf(gg), n = nodes[idx];
        drag = { node: n, idx: idx, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, moved: false };
        n.fx = n.x; n.fy = n.y; relax = Math.max(relax, 120); alpha = Math.max(alpha, 0.55);
      } else {
        drag = { pan: true, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, tx0: tx, ty0: ty };
        svg.classList.add("grabbing");
      }
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener("pointermove", function (ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      if (Math.abs(ev.clientX - drag.x0) > TAP || Math.abs(ev.clientY - drag.y0) > TAP) drag.moved = true;
      if (drag.pan) { tx = drag.tx0 + (ev.clientX - drag.x0); ty = drag.ty0 + (ev.clientY - drag.y0); applyT(); }
      else {
        var r = svg.getBoundingClientRect();
        drag.node.fx = (ev.clientX - r.left - tx) / k;
        drag.node.fy = (ev.clientY - r.top - ty) / k;
        draw();
      }
    });
    function endDrag(ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      var d = drag; drag = null;
      if (d.pan) { svg.classList.remove("grabbing"); return; }
      d.node.fx = d.node.fy = null;
      if (!d.moved) select(d.idx);   // el puntero quedó capturado: el click no llega al nodo
    }
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);
    svg.addEventListener("wheel", function (ev) {
      ev.preventDefault(); autoFit = false;
      var r = svg.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
      var f = Math.exp(-ev.deltaY * 0.0016), nk = Math.max(0.16, Math.min(5, k * f));
      tx = mx - (mx - tx) * (nk / k); ty = my - (my - ty) * (nk / k); k = nk; applyT();
    }, { passive: false });
    function zoomBy(f) {
      autoFit = false;
      var nk = Math.max(0.16, Math.min(5, k * f));
      tx = W / 2 - (W / 2 - tx) * (nk / k); ty = H / 2 - (H / 2 - ty) * (nk / k); k = nk; applyT();
    }
    zin.onclick = function () { zoomBy(1.35); };
    zout.onclick = function () { zoomBy(1 / 1.35); };
    zfit.onclick = function () { autoFit = false; fit(); };

    fsBtn.onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (root.requestFullscreen) root.requestFullscreen().catch(function () {});
    };
    document.addEventListener("fullscreenchange", function () {
      setTimeout(function () { resize(); fit(); }, 60);
    });

    /* tooltip */
    svg.addEventListener("pointerover", function (ev) {
      var gg = ev.target.closest(".pg-node"); if (!gg) return;
      var p = nodes[nodeEls.indexOf(gg)].p;
      tip.innerHTML = (p.img ? '<img alt="" src="' + IMG + esc(p.img) + '" onerror="this.remove()">' : "") +
        "<b></b><u></u><i></i>";
      tip.querySelector("b").textContent = p.title;
      tip.querySelector("u").innerHTML = p[TLD] ? "<b>TLDR:</b> " + esc(p[TLD]) : "";
      tip.querySelector("i").textContent = p.venue + " " + p.year + " · " + p.cites + " " + (p.cites === 1 ? t.cite1 : t.citeN);
      tip.style.opacity = 1;
    });
    svg.addEventListener("pointermove", function (ev) {
      if (tip.style.opacity !== "1") return;
      var r = svg.getBoundingClientRect();
      var tw = tip.offsetWidth || 300, th = tip.offsetHeight || 170;
      var x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
      if (x + tw + 10 > W) x = Math.max(4, ev.clientX - r.left - tw - 14);
      if (y + th + 10 > H) y = Math.max(4, ev.clientY - r.top - th - 14);
      tip.style.left = x + "px"; tip.style.top = y + "px";
    });
    svg.addEventListener("pointerout", function (ev) {
      if (!ev.relatedTarget || !ev.relatedTarget.closest || !ev.relatedTarget.closest(".pg-node")) tip.style.opacity = 0;
    });

    /* ---------- panel ---------- */
    var selected = null;
    function linksFor(p) {
      var out = [];
      if (p.arxiv) out.push(["arXiv " + p.arxiv, "https://arxiv.org/abs/" + p.arxiv]);
      if (p.doi) out.push(["DOI", "https://doi.org/" + p.doi]);
      if (p.url) {
        var name = p.url.indexOf("nature.com") > -1 ? "Nature"
          : p.url.indexOf("thelancet") > -1 ? "The Lancet"
          : p.url.indexOf("pnas") > -1 ? "PNAS" : t.pub;
        out.push([name, p.url]);
      }
      if (!out.length) out.push([t.scholar, "https://scholar.google.com/scholar?q=" + encodeURIComponent(p.title)]);
      return out;
    }
    function select(i) {
      selected = i;
      var p = PAPERS[i];
      var nb = adj[i].slice().sort(function (a, b) { return PAPERS[b].cites - PAPERS[a].cites; }).slice(0, 5);
      panel.innerHTML = '<div class="pg-pin">' +
        '<button class="pg-close" type="button" aria-label="' + esc(t.close) + '">✕</button>' +
        '<div class="pg-theme">' + esc(THEMES[p.theme][LBL]) + "</div>" +
        "<h3>" + esc(p.title) + "</h3>" +
        '<p class="pg-au">' + esc(p.authors).replace(/E\. Ferrante/g, "<b>E. Ferrante</b>") + "</p>" +
        '<div class="pg-meta"><span class="tag">' + esc(p.venue) + " " + p.year + "</span>" +
        '<span class="pg-cites"><i class="pg-dot" style="background:' + fill(p.cites) + '"></i>' +
        p.cites + " " + (p.cites === 1 ? t.cite1 : t.citeN) + "</span></div>" +
        (p[TLD] ? '<p class="pg-tldr"><b>TLDR:</b> ' + esc(p[TLD]) + "</p>" : "") +
        (p.img ? '<div class="pg-fig"><img src="' + IMG + esc(p.img) + '" alt="" loading="lazy" onerror="this.parentNode.remove()"></div>' : "") +
        '<div class="pg-abs">' + (p.abstract ? esc(p.abstract) : '<span class="pg-noabs">' + esc(t.noabs) + "</span>") + "</div>" +
        '<div class="pg-links">' + linksFor(p).map(function (l) {
          return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + " ↗</a>";
        }).join("") + "</div>" +
        (nb.length ? '<div class="pg-rel"><h4>' + esc(t.related) + "</h4>" + nb.map(function (j) {
          return '<button type="button" data-go="' + j + '">' + esc(PAPERS[j].title) +
            "<span>" + esc(PAPERS[j].venue) + " " + PAPERS[j].year + " · " + PAPERS[j].cites + " " + t.citeN + "</span></button>";
        }).join("") + "</div>" : "") + "</div>";
      panel.scrollTop = 0;
      panel.querySelector(".pg-close").onclick = deselect;
      Array.prototype.forEach.call(panel.querySelectorAll("[data-go]"), function (b) {
        b.onclick = function () { select(+b.getAttribute("data-go")); };
      });
      paint();
    }
    function deselect() {
      selected = null;
      panel.innerHTML = '<div class="pg-pin pg-intro"><h3>' + esc(t.introH) + "</h3><p>" + esc(t.introP) +
        "</p><ul><li>" + esc(t.intro1) + "</li><li>" + esc(t.intro2) + "</li><li>" + esc(t.intro3) + "</li></ul></div>";
      paint();
    }

    /* ---------- filtros ---------- */
    var active = {}, query = "", yFrom = YMIN;
    ordered.forEach(function (key) {
      var b = el("button", "pg-chip", esc(THEMES[key][LBL]) + ' <span class="n">' + counts[key] + "</span>");
      b.type = "button"; b.setAttribute("aria-pressed", "false");
      b.onclick = function () {
        active[key] = !active[key];
        b.setAttribute("aria-pressed", active[key] ? "true" : "false");
        paint();
      };
      filters.append(b);
    });
    var yrs = el("div", "pg-years",
      "<label>" + esc(t.from) + '</label><input type="range" min="' + YMIN + '" max="' + YMAX + '" value="' + YMIN +
      '" aria-label="' + esc(t.from) + '"><b>' + YMIN + "</b>");
    var yInput = yrs.querySelector("input"), yOut = yrs.querySelector("b");
    yInput.oninput = function () { yFrom = +yInput.value; yOut.textContent = yFrom; paint(); };
    filters.append(yrs);
    var clearBtn = el("button", "pg-chip", esc(t.clear));
    clearBtn.type = "button";
    clearBtn.onclick = function () {
      active = {}; query = ""; yFrom = YMIN; qEl.value = ""; yInput.value = YMIN; yOut.textContent = YMIN;
      Array.prototype.forEach.call(filters.querySelectorAll('[aria-pressed]'), function (b) {
        b.setAttribute("aria-pressed", "false");
      });
      paint();
    };
    filters.append(clearBtn);
    qEl.addEventListener("input", function () { query = qEl.value.trim().toLowerCase(); paint(); });

    function anyActive() { return Object.keys(active).some(function (k2) { return active[k2]; }); }
    function matches(p) {
      if (anyActive() && !active[p.theme]) return false;
      if (p.year < yFrom) return false;
      if (query) {
        var hay = (p.title + " " + p.authors + " " + p.venue + " " + THEMES[p.theme][LBL]).toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    }
    function paint() {
      var nbSet = null;
      if (selected !== null) { nbSet = {}; nbSet[selected] = 1; adj[selected].forEach(function (j) { nbSet[j] = 1; }); }
      var shown = 0;
      nodes.forEach(function (n, i) {
        var ok = matches(n.p);
        n.hidden = !ok;
        if (ok) shown++;
        n.el.classList.toggle("pg-dim", !ok || (nbSet && !nbSet[i]));
        n.circle.setAttribute("stroke", i === selected ? "var(--accent)" : "var(--surface)");
        n.circle.setAttribute("stroke-width", i === selected ? 3.5 : 2);
        n.lab.style.display = ok ? "" : "none";
        n.lab.textContent = n.p.title.length > 46 ? n.p.title.slice(0, 44) + "…" : n.p.title;
      });
      links.forEach(function (l, i) {
        var vis = !l.a.hidden && !l.b.hidden;
        var hot = nbSet && (l.a.i === selected || l.b.i === selected);
        edgeEls[i].classList.toggle("pg-dim", !vis || (nbSet && !hot));
        edgeEls[i].setAttribute("stroke", hot ? "var(--accent)" : "var(--line)");
        edgeEls[i].setAttribute("stroke-width", hot ? 1.9 : 1.2);
      });
      count.innerHTML = "<b>" + shown + "</b> " + t.of + " <b>" + N + "</b> " + t.works + " · " + t.color;
      renderTable();
      draw();
    }

    /* ---------- tabla ---------- */
    /* Se redibuja en cada paint(): muestra exactamente lo mismo que el grafo. */
    function renderTable() {
      var html = "", total = 0;
      ordered.forEach(function (key) {
        var rows = PAPERS.map(function (p, i) { return [p, i]; })
          .filter(function (r) { return r[0].theme === key && matches(r[0]); })
          .sort(function (a, b) { return b[0].cites - a[0].cites; });
        if (!rows.length) return;
        total += rows.length;
        html += "<h4>" + esc(THEMES[key][LBL]) + " · " + rows.length + "</h4><table><thead><tr><th>" +
          esc(t.colWork) + "</th><th>" + esc(t.colVenue) + '</th><th style="text-align:right">' +
          esc(t.colCites) + "</th><th>" + esc(t.colLinks) + "</th></tr></thead><tbody>";
        rows.forEach(function (r) {
          var p = r[0], i = r[1];
          html += '<tr><td><button type="button" class="t" data-go2="' + i + '">' + esc(p.title) + "</button>" +
            '<div class="s">' + esc(p.authors) + "</div></td><td>" + esc(p.venue) + " " + p.year +
            '</td><td class="c">' + p.cites + "</td><td>" + linksFor(p).map(function (l) {
              return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener" style="font-size:12px;white-space:nowrap">' + esc(l[0]) + "</a>";
            }).join("<br>") + "</td></tr>";
        });
        html += "</tbody></table>";
      });
      if (!total) html = '<p class="pg-empty">' + esc(t.empty) + "</p>";
      var keep = tableView.scrollTop;
      tableView.innerHTML = html;
      tableView.scrollTop = keep;
      Array.prototype.forEach.call(tableView.querySelectorAll("[data-go2]"), function (b) {
        b.onclick = function () { toggleTable(false); select(+b.getAttribute("data-go2")); };
      });
    }
    function toggleTable(on) {
      tableView.classList.toggle("on", on);
      tableBtn.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) tableView.scrollTop = 0;
    }
    tableBtn.onclick = function () { toggleTable(!tableView.classList.contains("on")); };

    root.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { if (tableView.classList.contains("on")) toggleTable(false); else deselect(); }
    });

    deselect();

    /* arranca cuando entra en pantalla, para no cargar la CPU al abrir la página */
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
      }, { rootMargin: "200px" });
      io.observe(root);
    } else start();
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll(".pgraph[data-pg]"), build);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
