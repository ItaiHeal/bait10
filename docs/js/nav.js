import { NAV_GROUPS, chapterMatchesQuery, normalizeSearchQuery } from "./chapters.js";
import { initHeaderWater } from "./water.js";
import { initStreamAudio } from "./stream-audio.js";
import { initRouter } from "./router.js";

let navBuilt = false;
let navController = null;
let logoCycleStarted = false;

const LOGO_CYCLE = [
  "assets/images/logo.png?v=3",
  "assets/images/logo-v1.png",
  "assets/images/logo-v2.png",
  "assets/images/logo-v3.png",
];

function initLogoCycle() {
  if (logoCycleStarted) return;
  const link = document.querySelector(".site-logo-link");
  const baseImg = link?.querySelector(".site-logo");
  if (!link || !baseImg) return;
  logoCycleStarted = true;

  // Preload all variants so crossfades are seamless
  LOGO_CYCLE.forEach((src) => {
    const img = new Image();
    img.src = src;
  });

  const overlay = document.createElement("img");
  overlay.className = "site-logo site-logo--overlay";
  overlay.alt = "";
  overlay.setAttribute("aria-hidden", "true");
  link.appendChild(overlay);

  let currentIndex = 0;
  let swapping = false;

  window.setInterval(() => {
    if (swapping || document.hidden) return;
    swapping = true;
    const nextIndex = (currentIndex + 1) % LOGO_CYCLE.length;
    const nextSrc = LOGO_CYCLE[nextIndex];

    const runFade = () => {
      overlay.style.transition = "";
      overlay.src = nextSrc;
      // Force reflow so opacity transition always fires cleanly
      void overlay.offsetWidth;
      overlay.classList.add("is-visible");

      window.setTimeout(() => {
        baseImg.src = nextSrc;
        overlay.style.transition = "none";
        overlay.classList.remove("is-visible");
        void overlay.offsetWidth;
        overlay.style.transition = "";
        currentIndex = nextIndex;
        swapping = false;
      }, 1350);
    };

    const probe = new Image();
    probe.onload = runFade;
    probe.onerror = () => {
      swapping = false;
    };
    probe.src = nextSrc;
  }, 15000);
}
export function updateNavigationState(activeSlug = null, activePage = "home") {
  const header = document.querySelector(".site-header");
  if (header) {
    header.classList.toggle("site-header--compact", activePage !== "home");
    const homeChip = header.querySelector(".header-home-chip");
    if (homeChip) {
      homeChip.hidden = activePage === "home";
    }
  }
  if (navController) {
    navController.setActive(activeSlug, activePage);
  }
}

/**
 * Renders the faithful color-coded RTL pill navigation bar inside #site-nav,
 * supporting desktop hover, touch/click toggling, Escape/outside-click closing,
 * and a clean mobile accordion menu.
 */
export function initNavigation(activeSlug = null, activePage = "home") {
  window.__bait10ShellReady = true;
  initHeaderWater();
  initStreamAudio();
  initLogoCycle();
  initRouter();
  if (navBuilt) {
    updateNavigationState(activeSlug, activePage);
    return;
  }
  const navRoot = document.getElementById("site-nav");
  if (!navRoot) return;
  navBuilt = true;
  // Mobile toggle button
  const mobileBar = document.createElement("div");
  mobileBar.className = "mobile-nav-bar";

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "mobile-nav-toggle";
  toggleBtn.setAttribute("aria-expanded", "false");
  toggleBtn.setAttribute("aria-controls", "pill-nav-list");
  toggleBtn.innerHTML = `<span class="mobile-nav-icon" aria-hidden="true">☰</span><span>פרקי הספר והתפריט</span>`;
  mobileBar.appendChild(toggleBtn);
  navRoot.appendChild(mobileBar);

  // Pill list
  const ul = document.createElement("ul");
  ul.id = "pill-nav-list";
  ul.className = "pill-nav";
  ul.setAttribute("role", "menubar");

  const openMenus = new Set();

  function closeAll(exceptLi = null) {
    for (const li of openMenus) {
      if (li === exceptLi) continue;
      li.classList.remove("is-open");
      const btn = li.querySelector(":scope > .pill-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
      openMenus.delete(li);
    }
  }

  for (const group of NAV_GROUPS) {
    const li = document.createElement("li");
    li.className = "pill-item";
    li.style.setProperty("--pill-bg", group.color);
    li.style.setProperty("--pill-hover", group.hoverColor);

    const hasSubmenu = group.chapters.length > 0 && !group.directChapter;
    const isGroupActive =
      (group.id === "guestbook" && activePage === "guestbook") ||
      group.chapters.some((c) => c.slug === activeSlug);

    if (isGroupActive) li.classList.add("is-active");

    if (group.href) {
      // Guestbook direct link
      const a = document.createElement("a");
      a.className = "pill-btn";
      a.href = group.href;
      a.innerHTML = `<span class="pill-icon" aria-hidden="true">📝</span><span>${group.title}</span>`;
      if (activePage === "guestbook") a.setAttribute("aria-current", "page");
      li.appendChild(a);
    } else if (group.directChapter && group.chapters.length === 1) {
      // Single-chapter pill: click opens chapter directly in the book reader
      const ch = group.chapters[0];
      const a = document.createElement("a");
      a.className = "pill-btn";
      a.href = `reader.html?chapter=${encodeURIComponent(ch.slug)}`;
      a.textContent = group.title;
      if (activeSlug === ch.slug) a.setAttribute("aria-current", "page");
      li.appendChild(a);
    } else if (hasSubmenu) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill-btn has-dropdown";
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-haspopup", "true");
      btn.innerHTML = `<span class="pill-label">${group.title}</span><span class="pill-caret" aria-hidden="true">▾</span>`;

      const sub = document.createElement("ul");
      sub.className = "pill-dropdown";
      sub.setAttribute("role", "menu");

      for (const ch of group.chapters) {
        const subLi = document.createElement("li");
        subLi.setAttribute("role", "none");
        const subA = document.createElement("a");
        subA.setAttribute("role", "menuitem");
        subA.className = "pill-sublink";
        subA.href = `reader.html?chapter=${encodeURIComponent(ch.slug)}`;
        subA.textContent = ch.title;
        if (activeSlug === ch.slug) {
          subA.classList.add("is-current");
          subA.setAttribute("aria-current", "page");
        }
        subLi.appendChild(subA);
        sub.appendChild(subLi);
      }

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !li.classList.contains("is-open");
        closeAll(li);
        li.classList.toggle("is-open", willOpen);
        btn.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) openMenus.add(li);
        else openMenus.delete(li);
      });

      li.appendChild(btn);
      li.appendChild(sub);
    }

    ul.appendChild(li);
  }

  // Mobile-only chapter search bar below the guestbook button
  const searchLi = document.createElement("li");
  searchLi.className = "mobile-nav-search-item";
  searchLi.innerHTML = `
    <div class="toc-search-wrap mobile-nav-search-wrap">
      <span class="toc-search-icon" aria-hidden="true">🔍</span>
      <input class="toc-search-input mobile-nav-search-input" type="text" inputmode="search" placeholder="חיפוש נושא - למשל: נזילות, איטום, דלתות, גבס..." aria-label="חיפוש פרק בספר" autocomplete="off" />
      <button class="toc-search-clear mobile-nav-search-clear" type="button" aria-label="ניקוי חיפוש" hidden>✕</button>
    </div>
    <ul class="mobile-nav-search-results" hidden></ul>
    <p class="mobile-nav-search-empty" hidden>לא נמצאו פרקים תואמים לחיפוש.</p>
  `;
  const mSearchInput = searchLi.querySelector(".mobile-nav-search-input");
  const mSearchClear = searchLi.querySelector(".mobile-nav-search-clear");
  const mSearchResults = searchLi.querySelector(".mobile-nav-search-results");
  const mSearchEmpty = searchLi.querySelector(".mobile-nav-search-empty");

  function renderMobileSearch(raw = "") {
    const q = normalizeSearchQuery(raw);
    mSearchClear.hidden = !raw.length;
    mSearchResults.innerHTML = "";
    if (!q) {
      mSearchResults.hidden = true;
      mSearchEmpty.hidden = true;
      return;
    }
    let count = 0;
    for (const group of NAV_GROUPS) {
      for (const ch of group.chapters) {
        if (!chapterMatchesQuery(group, ch, q)) continue;
        count += 1;
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.className = "mobile-nav-search-link";
        link.href = `reader.html?chapter=${encodeURIComponent(ch.slug)}`;
        link.style.setProperty("--result-color", group.color);
        link.innerHTML = `<span class="mobile-nav-search-title">${ch.title}</span><span class="mobile-nav-search-group">${group.title}</span>`;
        item.appendChild(link);
        mSearchResults.appendChild(item);
      }
    }
    mSearchResults.hidden = count === 0;
    mSearchEmpty.hidden = count > 0;
  }

  mSearchInput.addEventListener("input", () => renderMobileSearch(mSearchInput.value));
  mSearchClear.addEventListener("click", () => {
    mSearchInput.value = "";
    renderMobileSearch("");
    mSearchInput.focus();
  });
  ul.appendChild(searchLi);

  navRoot.appendChild(ul);

  toggleBtn.addEventListener("click", () => {
    const open = !ul.classList.contains("is-mobile-open");
    ul.classList.toggle("is-mobile-open", open);
    toggleBtn.setAttribute("aria-expanded", String(open));
  });

  document.addEventListener("click", (e) => {
    if (!navRoot.contains(e.target)) {
      closeAll();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAll();
    }
  });

  navController = {
    setActive(slug, page) {
      closeAll();
      ul.classList.remove("is-mobile-open");
      toggleBtn.setAttribute("aria-expanded", "false");
      if (mSearchInput.value) {
        mSearchInput.value = "";
        renderMobileSearch("");
      }

      const items = ul.querySelectorAll(":scope > .pill-item");
      items.forEach((li, idx) => {
        const group = NAV_GROUPS[idx];
        if (!group) return;
        const isGroupActive =
          (group.id === "guestbook" && page === "guestbook") ||
          group.chapters.some((c) => c.slug === slug);
        li.classList.toggle("is-active", isGroupActive);

        const directLink = li.querySelector(":scope > a.pill-btn");
        if (directLink) {
          const isCurrent =
            (group.id === "guestbook" && page === "guestbook") ||
            (group.directChapter && group.chapters[0]?.slug === slug);
          if (isCurrent) directLink.setAttribute("aria-current", "page");
          else directLink.removeAttribute("aria-current");
        }

        const sublinks = li.querySelectorAll(".pill-sublink");
        sublinks.forEach((subA, sIdx) => {
          const ch = group.chapters[sIdx];
          const isCur = !!ch && ch.slug === slug;
          subA.classList.toggle("is-current", isCur);
          if (isCur) subA.setAttribute("aria-current", "page");
          else subA.removeAttribute("aria-current");
        });
      });
    },
  };

  updateNavigationState(activeSlug, activePage);
}
