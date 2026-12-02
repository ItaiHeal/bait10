// Lightweight persistent-shell router (Option B):
// Swaps page content between #site-nav and .site-footer on internal navigation
// so the header banner, WebGL water, and ambient stream <audio> stay uninterrupted
// across all pages on desktop (Brave, Safari, Chrome, Firefox) and mobile.

import { ALL_CHAPTERS, getChapterBySlug } from "./chapters.js";
import { updateNavigationState } from "./nav.js";

const templateCache = new Map();
let activeCleanup = null;
let routerInitialized = false;
let navSeq = 0;

export function registerActiveCleanup(fn) {
  activeCleanup = typeof fn === "function" ? fn : null;
}

function classifyUrl(url) {
  if (url.origin !== window.location.origin) return null;
  const path = url.pathname;
  if (path.endsWith("/guestbook.html")) return { page: "guestbook", fetchPath: "guestbook.html" };
  if (path.endsWith("/reader.html")) return { page: "reader", fetchPath: "reader.html" };
  if (path.endsWith("/index.html") || path.endsWith("/")) {
    // Only intercept root directory index of this site
    const curDir = window.location.pathname.replace(/[^/]*$/, "");
    const targetDir = path.replace(/[^/]*$/, "");
    if (curDir === targetDir) return { page: "home", fetchPath: "index.html" };
  }
  return null;
}

async function getPageTemplate(route) {
  if (templateCache.has(route.page)) return templateCache.get(route.page);
  const res = await fetch(route.fetchPath, { cache: "default" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const nav = doc.getElementById("site-nav");
  const footer = doc.querySelector(".site-footer");
  if (!nav || !footer) throw new Error("Unexpected page structure");

  const nodes = [];
  let cur = nav.nextSibling;
  while (cur && cur !== footer) {
    nodes.push(cur);
    cur = cur.nextSibling;
  }

  const tpl = { title: doc.title, nodes };
  templateCache.set(route.page, tpl);
  return tpl;
}

function swapBodyNodes(nodes) {
  const nav = document.getElementById("site-nav");
  const footer = document.querySelector(".site-footer");
  if (!nav || !footer) return false;

  let cur = nav.nextSibling;
  while (cur && cur !== footer) {
    const next = cur.nextSibling;
    cur.remove();
    cur = next;
  }

  const frag = document.createDocumentFragment();
  for (const node of nodes) {
    frag.appendChild(document.importNode(node, true));
  }
  footer.parentNode.insertBefore(frag, footer);
  return true;
}

async function navigateTo(targetUrl, { push = true } = {}) {
  const url = new URL(targetUrl, window.location.href);
  const route = classifyUrl(url);
  if (!route) {
    window.location.href = url.href;
    return;
  }

  const seq = ++navSeq;

  try {
    const tpl = await getPageTemplate(route);
    if (seq !== navSeq) return;

    // Tear down previous page observers/timers/PDF document
    if (activeCleanup) {
      const cleanup = activeCleanup;
      activeCleanup = null;
      cleanup();
    }

    if (push) {
      history.pushState({ url: url.href }, "", url.href);
    }

    if (!swapBodyNodes(tpl.nodes)) {
      window.location.href = url.href;
      return;
    }

    document.title = tpl.title;

    let activeSlug = null;
    if (route.page === "reader") {
      const params = new URLSearchParams(url.search);
      const req = params.get("chapter") || ALL_CHAPTERS[0].slug;
      const info = getChapterBySlug(req) || getChapterBySlug(ALL_CHAPTERS[0].slug);
      activeSlug = info.chapter.slug;
    }

    updateNavigationState(activeSlug, route.page);

    if (route.page === "home") {
      const mod = await import("./home.js?v=5");
      if (seq === navSeq) registerActiveCleanup(mod.mountHome());
    } else if (route.page === "reader") {
      const mod = await import("./reader.js?v=3");
      if (seq === navSeq) registerActiveCleanup(mod.mountReader());
    } else if (route.page === "guestbook") {
      const mod = await import("./guestbook.js?v=5");
      if (seq === navSeq) registerActiveCleanup(mod.mountGuestbook());
    }

    if (url.hash) {
      const target = document.getElementById(url.hash.slice(1));
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, 0);
    }
  } catch (err) {
    console.error("Soft navigation failed, falling back to full load:", err);
    window.location.href = url.href;
  }
}

export function initRouter() {
  if (routerInitialized) return;
  routerInitialized = true;

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const a = e.target.closest("a[href]");
    if (!a) return;
    if (a.target && a.target !== "_self") return;
    if (a.hasAttribute("download")) return;

    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;

    const url = new URL(a.href, window.location.href);
    const route = classifyUrl(url);
    if (!route) return;

    // Same URL & query? Only scroll to hash/top
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      e.preventDefault();
      if (url.hash) {
        document.getElementById(url.hash.slice(1))?.scrollIntoView();
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    e.preventDefault();
    navigateTo(url.href, { push: true });
  });

  window.addEventListener("popstate", () => {
    navigateTo(window.location.href, { push: false });
  });
}
