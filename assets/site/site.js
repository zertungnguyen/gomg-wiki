/* site.js - behaviour every page shares: theme choice, navigation, table hints,
   and a few helpers (GMG.*) that the search and tool pages build on. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var THEME_KEY = "gmg-theme", NAV_KEY = "gmg-nav";

  function store(key, value) {
    try {
      if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    } catch (e) { /* private mode: the choice lasts for this page only */ }
  }
  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  /* ---- theme: "auto" follows the system through CSS; a stored choice sets data-theme ---- */
  var systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  function themeChoice() {
    var t = root.getAttribute("data-theme");
    return t === "light" || t === "dark" ? t : "auto";
  }
  function effectiveTheme() {
    var c = themeChoice();
    return c === "auto" ? (systemDark.matches ? "dark" : "light") : c;
  }
  function syncThemeUi() {
    var choice = themeChoice();
    doc.querySelectorAll('input[name="gmg-theme"]').forEach(function (r) { r.checked = r.value === choice; });
    var meta = doc.querySelector('meta[name="theme-color"][data-live]');
    if (meta) meta.setAttribute("content", getComputedStyle(root).getPropertyValue("--sunken").trim());
  }
  function setTheme(choice) {
    if (choice === "light" || choice === "dark") { root.setAttribute("data-theme", choice); store(THEME_KEY, choice); }
    else { root.removeAttribute("data-theme"); store(THEME_KEY, null); }
    syncThemeUi();
    doc.dispatchEvent(new CustomEvent("gmg:theme", { detail: { theme: effectiveTheme() } }));
  }
  systemDark.addEventListener("change", function () {
    if (themeChoice() === "auto") {
      syncThemeUi();
      doc.dispatchEvent(new CustomEvent("gmg:theme", { detail: { theme: effectiveTheme() } }));
    }
  });
  /* Another tab changed the choice: follow it. */
  window.addEventListener("storage", function (e) {
    if (e.key !== THEME_KEY) return;
    if (e.newValue === "light" || e.newValue === "dark") root.setAttribute("data-theme", e.newValue);
    else root.removeAttribute("data-theme");
    syncThemeUi();
    doc.dispatchEvent(new CustomEvent("gmg:theme", { detail: { theme: effectiveTheme() } }));
  });

  /* ---- navigation: a drawer on narrow screens, hideable on wide ones ---- */
  var narrow = window.matchMedia("(max-width: 60rem)");
  function navEls() {
    return { nav: doc.getElementById("sitenav"), open: doc.getElementById("navOpen"), scrim: doc.getElementById("navScrim") };
  }
  function setDrawer(open) {
    var el = navEls();
    if (!el.nav) return;
    if (open) root.setAttribute("data-drawer", "open"); else root.removeAttribute("data-drawer");
    if (el.scrim) el.scrim.hidden = !open;
    if (el.open) el.open.setAttribute("aria-expanded", String(open));
    if (open) {
      var first = el.nav.querySelector("a, button");
      if (first) first.focus();
    } else if (el.open && doc.activeElement && el.nav.contains(doc.activeElement)) {
      el.open.focus();
    }
  }
  function setCollapsed(collapsed) {
    if (collapsed) { root.setAttribute("data-nav", "collapsed"); store(NAV_KEY, "collapsed"); }
    else { root.removeAttribute("data-nav"); store(NAV_KEY, null); }
    var el = navEls();
    if (el.open) el.open.setAttribute("aria-expanded", String(!collapsed));
  }

  /* ---- tables: a wrapper that really scrolls sideways becomes keyboard-reachable ----
     A table's width changes after the page script has filled it: sprites get their size when
     they load, a hidden box is shown, the window is resized. So every wrapper and its table are
     watched, and the wrapper is measured again whenever either changes size. */
  var tableWatch = null, watched = typeof WeakSet === "function" ? new WeakSet() : null;
  function watchTable(el) {
    if (!tableWatch || !watched || !el || watched.has(el)) return;
    watched.add(el);
    tableWatch.observe(el);
  }
  function markScrollable() {
    doc.querySelectorAll(".table-wrap").forEach(function (w) {
      watchTable(w); watchTable(w.querySelector("table"));
      w.classList.remove("is-fitting");                      // measure it as a scrolling box
      if (!w.clientWidth) return;                             // not shown: nothing to measure yet
      var scrolls = w.scrollWidth > w.clientWidth + 1;
      if (!scrolls && w.classList.contains("table-wrap--long")) w.classList.add("is-fitting");
      if (scrolls) {
        w.setAttribute("tabindex", "0");
        if (!w.hasAttribute("role")) { w.setAttribute("role", "region"); }
        if (!w.hasAttribute("aria-label")) {
          var cap = w.querySelector("caption");
          w.setAttribute("aria-label", cap ? cap.textContent.trim() : "Table, scrolls sideways");
        }
      } else if (w.getAttribute("aria-label") === "Table, scrolls sideways") {
        w.removeAttribute("tabindex"); w.removeAttribute("role"); w.removeAttribute("aria-label");
      }
    });
  }

  /* ---- helpers for pages ---- */
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var GMG = window.GMG = window.GMG || {};
  /** Escape text for use inside HTML, including attribute values. */
  GMG.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); };
  /** Lower-case and strip accents so "nymphe" finds "Nymphé". */
  GMG.fold = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
  GMG.debounce = function (fn, ms) {
    var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms || 200); };
  };
  /** Rarity letter (SS/S/A/B/C) -> badge modifier class. */
  GMG.rarityClass = function (step) {
    var k = String(step || "").toLowerCase();
    return /^(ss|s|a|b|c)$/.test(k) ? "badge--" + k : "";
  };
  GMG.badge = function (step) { return '<span class="badge ' + GMG.rarityClass(step) + '">' + GMG.esc(step) + "</span>"; };
  /** Element name -> dot + word. */
  GMG.element = function (name) {
    var k = String(name || "").toLowerCase();
    var known = /^(light|dark|fire|water|wind|earth)$/.test(k);
    return '<span class="el' + (known ? " el--" + k : "") + '">' + GMG.esc(name) + "</span>";
  };
  /**
   * Toggle pills that keep keyboard focus: the buttons are built once and only
   * their pressed state changes afterwards.
   *   GMG.pills(container, values, selectedSet, onChange, labelFn?, { limit }?)
   * `limit` folds a long row: only the first `limit` values (and any picked ones) show until "+N more" is pressed.
   * Returns { sync, each } to repaint after the set is changed from outside, and to reach each button.
   */
  GMG.pills = function (container, values, selected, onChange, labelFn, opts) {
    var limit = opts && opts.limit, expanded = false, more = null;
    function fold() {
      if (!more) return;
      buttons.forEach(function (p, i) { p[1].hidden = !expanded && i >= limit && !selected.has(p[0]); });
      more.textContent = expanded ? "Show fewer" : "+" + (values.length - limit) + " more";
      more.setAttribute("aria-expanded", String(expanded));
    }
    container.textContent = "";
    var buttons = values.map(function (v) {
      var b = doc.createElement("button");
      b.type = "button"; b.className = "pill";
      b.setAttribute("aria-pressed", String(selected.has(v)));
      if (labelFn) b.innerHTML = labelFn(v); else b.textContent = v;
      b.addEventListener("click", function () {
        if (selected.has(v)) selected.delete(v); else selected.add(v);
        b.setAttribute("aria-pressed", String(selected.has(v)));
        onChange();
      });
      container.appendChild(b);
      return [v, b];
    });
    if (limit && values.length > limit + 2) {
      more = doc.createElement("button");
      more.type = "button"; more.className = "pill pill--more";
      more.addEventListener("click", function () { expanded = !expanded; fold(); });
      container.appendChild(more);
      fold();
    }
    return {
      sync: function () {
        buttons.forEach(function (p) { p[1].setAttribute("aria-pressed", String(selected.has(p[0]))); });
        fold();
      },
      each: function (fn) { buttons.forEach(function (p) { fn(p[0], p[1]); }); }
    };
  };
  /**
   * Tabs: buttons with role="tab" and aria-controls inside `tablist`; panels are shown with [hidden].
   * Arrow keys move between tabs. onChange(panelId) runs after a switch. Returns { select(panelId) }.
   */
  GMG.tabs = function (tablist, onChange) {
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = doc.getElementById(t.getAttribute("aria-controls"));
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      if (onChange) onChange(tab.getAttribute("aria-controls"));
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t, false); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (e.key === "Home") { e.preventDefault(); select(tabs[0], true); }
        else if (e.key === "End") { e.preventDefault(); select(tabs[tabs.length - 1], true); }
        else if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    return { select: function (panelId) {
      var t = tabs.filter(function (x) { return x.getAttribute("aria-controls") === panelId; })[0];
      if (t) select(t, false);
    } };
  };
  /** Write "<b>12</b> of 230 units" and let screen readers hear the change. */
  GMG.count = function (el, shown, total, noun) {
    if (!el) return;
    el.setAttribute("role", "status");
    el.innerHTML = shown === total
      ? "<strong>" + total.toLocaleString("en") + "</strong> " + GMG.esc(noun)
      : "<strong>" + shown.toLocaleString("en") + "</strong> of " + total.toLocaleString("en") + " " + GMG.esc(noun);
  };
  /** Filters in the address bar: read once, write without adding history entries. */
  GMG.params = {
    get: function (key) { return new URLSearchParams(location.search).getAll(key); },
    set: function (state) {
      var p = new URLSearchParams();
      Object.keys(state).forEach(function (k) {
        var v = state[k];
        (Array.isArray(v) ? v : v instanceof Set ? Array.from(v) : v ? [v] : []).forEach(function (x) { p.append(k, x); });
      });
      var q = p.toString();
      history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
    }
  };
  /** Read a token's current value, for canvas drawing. Listen to "gmg:theme" to redraw. */
  /** Compare two names for sorting. Text that has no English yet ("[CN: ...]") goes after real names. */
  GMG.byName = function (a, b) {
    a = String(a == null ? "" : a); b = String(b == null ? "" : b);
    return (a.lastIndexOf("[CN:", 0) === 0) - (b.lastIndexOf("[CN:", 0) === 0) || a.localeCompare(b);
  };
  GMG.token = function (name) { return getComputedStyle(root).getPropertyValue("--" + name).trim(); };
  GMG.theme = effectiveTheme;
  /** Call after filling a table, so a wrapper that now scrolls sideways can be reached by keyboard. */
  GMG.markScrollable = markScrollable;

  /* ---- images ----
     <img data-px="2">      pixel art shown at a whole multiple of its real size
     <img data-fallback="…"> swap to another file if this one is missing
     <img data-optional>     hide it if the file is missing */
  function fitSprite(img) {
    var k = parseInt(img.getAttribute("data-px"), 10);
    if (k && img.naturalWidth) { img.width = img.naturalWidth * k; img.height = img.naturalHeight * k; }
  }
  doc.addEventListener("load", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && t.hasAttribute("data-px")) fitSprite(t);
  }, true);
  doc.addEventListener("error", function (e) {
    var t = e.target;
    if (!t || t.tagName !== "IMG") return;
    var next = t.getAttribute("data-fallback");
    if (next) { t.removeAttribute("data-fallback"); t.src = next; }
    else if (t.hasAttribute("data-optional")) t.hidden = true;
  }, true);

  function init() {
    doc.querySelectorAll("img[data-px]").forEach(function (img) { if (img.complete) fitSprite(img); });
    doc.querySelectorAll('input[name="gmg-theme"]').forEach(function (r) {
      r.addEventListener("change", function () { if (r.checked) setTheme(r.value); });
    });
    syncThemeUi();

    var el = navEls();
    if (el.open) {
      el.open.setAttribute("aria-expanded", String(!narrow.matches && root.getAttribute("data-nav") !== "collapsed"));
      el.open.addEventListener("click", function () {
        if (narrow.matches) setDrawer(root.getAttribute("data-drawer") !== "open");
        else setCollapsed(false);
      });
    }
    var hide = doc.getElementById("navHide");
    if (hide) hide.addEventListener("click", function () { if (narrow.matches) setDrawer(false); else setCollapsed(true); });
    if (el.scrim) el.scrim.addEventListener("click", function () { setDrawer(false); });
    if (el.nav) el.nav.addEventListener("click", function (e) { if (narrow.matches && e.target.closest("a")) setDrawer(false); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && root.getAttribute("data-drawer") === "open") setDrawer(false); });
    narrow.addEventListener("change", function () { setDrawer(false); });

    /* Filter panels start closed on phones, so the results are the first thing on screen. */
    if (window.matchMedia("(max-width: 40rem)").matches) {
      doc.querySelectorAll("details[data-narrow-closed]").forEach(function (d) { d.open = false; });
    }

    if (typeof ResizeObserver === "function") tableWatch = new ResizeObserver(GMG.debounce(markScrollable, 60));
    markScrollable();
    window.addEventListener("resize", GMG.debounce(markScrollable, 150));
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})();
