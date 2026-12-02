import { NAV_GROUPS, ALL_CHAPTERS, getChapterBySlug } from "./chapters.js";
import { initNavigation } from "./nav.js";
import { registerActiveCleanup } from "./router.js";

let pdfjsLibPromise = null;
function loadPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import("../vendor/pdfjs/pdf.min.mjs").then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = new URL(
        "../vendor/pdfjs/pdf.worker.min.mjs",
        import.meta.url
      ).href;
      return lib;
    });
  }
  return pdfjsLibPromise;
}

export function mountReader() {
  const params = new URLSearchParams(window.location.search);
  const requestedSlug = params.get("chapter") || ALL_CHAPTERS[0].slug;
  const info = getChapterBySlug(requestedSlug) || getChapterBySlug(ALL_CHAPTERS[0].slug);
  const { chapter, prev, next } = info;
  let disposed = false;
  let loadingTask = null;
// Populate title & metadata
document.title = `${chapter.title} | איך לבנות בלי לטעות - יונתן שחר`;
const badgeEl = document.getElementById("reader-cat-badge");
const titleEl = document.getElementById("reader-chapter-title");
const statusPillEl = document.getElementById("reader-page-status");
const bookStatusEl = document.getElementById("book-status");
const bookStatusTextEl = document.getElementById("book-status-text");
const bookPagesEl = document.getElementById("book-pages");
const bookDeskEl = document.getElementById("book-desk");
const pagerEl = document.getElementById("chapter-pager");
const layoutEl = document.getElementById("reader-layout");
const sidebarEl = document.getElementById("reader-sidebar");
const toggleTocBtn = document.getElementById("toggle-toc");
const zoomInBtn = document.getElementById("zoom-in");
const zoomOutBtn = document.getElementById("zoom-out");
const zoomFitBtn = document.getElementById("zoom-fit");

badgeEl.textContent = chapter.groupTitle;
badgeEl.style.setProperty("--cat-color", chapter.color);
titleEl.textContent = chapter.title;

// Build collapsible sidebar table of contents
function renderSidebar() {
  const heading = document.createElement("h2");
  heading.className = "reader-sidebar-title";
  heading.textContent = "תוכן עניינים - פרקי הספר";
  sidebarEl.appendChild(heading);

  for (const group of NAV_GROUPS) {
    if (!group.chapters.length) continue;
    const section = document.createElement("div");
    section.className = "sidebar-group";
    section.style.setProperty("--group-color", group.color);

    const label = document.createElement("div");
    label.className = "sidebar-group-label";
    label.textContent = group.title;
    section.appendChild(label);

    const ul = document.createElement("ul");
    ul.className = "sidebar-chapter-list";
    for (const ch of group.chapters) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "sidebar-chapter-link";
      a.href = `reader.html?chapter=${encodeURIComponent(ch.slug)}`;
      a.textContent = ch.title;
      if (ch.slug === chapter.slug) {
        a.classList.add("is-active");
        a.setAttribute("aria-current", "page");
      }
      li.appendChild(a);
      ul.appendChild(li);
    }
    section.appendChild(ul);
    sidebarEl.appendChild(section);
  }
}

renderSidebar();

// Prev / Next chapter navigation cards
function renderPager() {
  pagerEl.innerHTML = "";
  if (prev) {
    const a = document.createElement("a");
    a.className = "pager-card pager-card--prev";
    a.href = `reader.html?chapter=${encodeURIComponent(prev.slug)}`;
    a.innerHTML = `<span class="pager-kicker">→ הפרק הקודם (${prev.groupTitle})</span><span class="pager-title">${prev.title}</span>`;
    pagerEl.appendChild(a);
  } else {
    pagerEl.appendChild(document.createElement("div"));
  }

  if (next) {
    const a = document.createElement("a");
    a.className = "pager-card pager-card--next";
    a.href = `reader.html?chapter=${encodeURIComponent(next.slug)}`;
    a.innerHTML = `<span class="pager-kicker">הפרק הבא (${next.groupTitle}) ←</span><span class="pager-title">${next.title}</span>`;
    pagerEl.appendChild(a);
  }
  pagerEl.hidden = false;
}

renderPager();

// Toggle sidebar TOC (works on both desktop and mobile)
toggleTocBtn.addEventListener("click", () => {
  const isMobile = window.matchMedia("(max-width: 980px)").matches;
  if (isMobile) {
    const open = layoutEl.classList.toggle("is-mobile-toc-open");
    toggleTocBtn.setAttribute("aria-expanded", String(open));
  } else {
    const collapsed = layoutEl.classList.toggle("is-toc-collapsed");
    toggleTocBtn.setAttribute("aria-expanded", String(!collapsed));
    scheduleRelayout();
  }
});

// Scrollable Book PDF Engine
let pdfDoc = null;
let numPages = 0;
let zoomFactor = 1.0; // relative to fit-width
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.0;
const pageSlots = []; // { pageNum, wrap, sheet, placeholder, canvas, renderedZoom, rendering, baseViewport }
let renderObserver = null;
let activePageObserver = null;
let currentVisiblePage = 1;

function getTargetSheetWidth() {
  const deskStyle = getComputedStyle(bookDeskEl);
  const pad = parseFloat(deskStyle.paddingLeft) + parseFloat(deskStyle.paddingRight);
  const available = Math.max(260, bookDeskEl.clientWidth - pad);
  // Comfortable book reading width on wide screens (~860px at 100%)
  const fitWidth = Math.min(available, 860);
  return Math.round(fitWidth * zoomFactor);
}

function updateStatusPill() {
  if (!numPages) return;
  statusPillEl.textContent = `עמוד ${currentVisiblePage} מתוך ${numPages}`;
  zoomFitBtn.textContent = zoomFactor === 1 ? "100%" : `${Math.round(zoomFactor * 100)}%`;
  zoomOutBtn.disabled = zoomFactor <= MIN_ZOOM + 0.01;
  zoomInBtn.disabled = zoomFactor >= MAX_ZOOM - 0.01;
}

function sizeSlot(slot, targetWidth) {
  const ratio = slot.baseViewport.height / slot.baseViewport.width;
  const h = Math.round(targetWidth * ratio);
  slot.sheet.style.width = `${targetWidth}px`;
  slot.sheet.style.height = `${h}px`;
}

async function renderPage(slot) {
  if (disposed || !pdfDoc) return;
  const targetWidth = getTargetSheetWidth();
  if (slot.rendering) {
    slot.needsRerender = true;
    return;
  }
  if (slot.renderedWidth === targetWidth && slot.canvas) return;

  slot.rendering = true;
  slot.needsRerender = false;
  try {
    const page = await pdfDoc.getPage(slot.pageNum);
    const baseVp = page.getViewport({ scale: 1 });
    const cssScale = targetWidth / baseVp.width;
    const maxDpr = window.innerWidth <= 600 ? 2.0 : 2.25;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const renderVp = page.getViewport({ scale: cssScale * dpr });

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(renderVp.width);
    canvas.height = Math.ceil(renderVp.height);
    canvas.style.width = `${targetWidth}px`;
    canvas.style.height = `${Math.round(targetWidth * (baseVp.height / baseVp.width))}px`;

    const ctx = canvas.getContext("2d", { alpha: false });
    await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
    if (disposed) return;

    slot.sheet.innerHTML = "";
    slot.sheet.appendChild(canvas);
    slot.sheet.style.width = `${targetWidth}px`;
    slot.sheet.style.height = "auto";
    slot.canvas = canvas;
    slot.renderedWidth = targetWidth;
  } catch (err) {
    console.error(`Failed rendering page ${slot.pageNum}:`, err);
    slot.sheet.innerHTML = `<div class="book-sheet-placeholder">שגיאה בטעינת עמוד ${slot.pageNum}</div>`;
  } finally {
    slot.rendering = false;
  }

  if (!disposed && pdfDoc && (slot.needsRerender || getTargetSheetWidth() !== targetWidth)) {
    renderPage(slot);
  }
}

function setupObservers() {
  if (renderObserver) renderObserver.disconnect();
  if (activePageObserver) activePageObserver.disconnect();

  // Render pages smoothly ahead of scrolling
  renderObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const pageNum = Number(entry.target.dataset.page);
        const slot = pageSlots[pageNum - 1];
        if (slot) renderPage(slot);
      }
    },
    { rootMargin: "700px 0px 900px 0px", threshold: 0.01 }
  );

  // Track which page is currently being read
  activePageObserver = new IntersectionObserver(
    (entries) => {
      let best = null;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!best || entry.intersectionRatio > best.intersectionRatio) {
            best = entry;
          }
        }
      }
      if (best) {
        currentVisiblePage = Number(best.target.dataset.page);
        updateStatusPill();
      }
    },
    { threshold: [0.2, 0.5, 0.8] }
  );

  for (const slot of pageSlots) {
    renderObserver.observe(slot.wrap);
    activePageObserver.observe(slot.wrap);
  }
}

let relayoutTimer = null;
function scheduleRelayout() {
  clearTimeout(relayoutTimer);
  relayoutTimer = setTimeout(() => {
    if (!pageSlots.length) return;
    const targetWidth = getTargetSheetWidth();
    for (const slot of pageSlots) {
      slot.renderedWidth = 0;
      if (slot.canvas) {
        slot.canvas.style.width = `${targetWidth}px`;
        slot.canvas.style.height = "auto";
        slot.sheet.style.width = `${targetWidth}px`;
      } else {
        sizeSlot(slot, targetWidth);
      }
    }
    updateStatusPill();
    // Re-render pages currently near viewport
    const vh = window.innerHeight;
    for (const slot of pageSlots) {
      const rect = slot.wrap.getBoundingClientRect();
      if (rect.bottom > -500 && rect.top < vh + 700) {
        renderPage(slot);
      }
    }
  }, 120);
}

zoomInBtn.addEventListener("click", () => {
  zoomFactor = Math.min(MAX_ZOOM, Math.round((zoomFactor + 0.15) * 100) / 100);
  scheduleRelayout();
});

zoomOutBtn.addEventListener("click", () => {
  zoomFactor = Math.max(MIN_ZOOM, Math.round((zoomFactor - 0.15) * 100) / 100);
  scheduleRelayout();
});

zoomFitBtn.addEventListener("click", () => {
  zoomFactor = 1.0;
  scheduleRelayout();
});

window.addEventListener("resize", scheduleRelayout);

async function loadBook() {
  try {
    bookStatusTextEl.textContent = `טוען את הפרק "${chapter.title}"...`;
    const pdfjsLib = await loadPdfJs();
    if (disposed) return;
    loadingTask = pdfjsLib.getDocument({
      url: chapter.file,
      cMapPacked: true,
    });
    loadingTask.onProgress = ({ loaded, total }) => {
      if (disposed) return;
      if (total && total > 0) {
        const pct = Math.min(100, Math.round((loaded / total) * 100));
        bookStatusTextEl.textContent = `טוען את הפרק "${chapter.title}" (${pct}%)...`;
      }
    };

    const doc = await loadingTask.promise;
    if (disposed) {
      doc.destroy();
      return;
    }
    pdfDoc = doc;
    numPages = pdfDoc.numPages;
    updateStatusPill();
    const firstPage = await pdfDoc.getPage(1);
    const defaultVp = firstPage.getViewport({ scale: 1 });
    const targetWidth = getTargetSheetWidth();

    bookPagesEl.innerHTML = "";
    pageSlots.length = 0;

    for (let i = 1; i <= numPages; i++) {
      const wrap = document.createElement("section");
      wrap.className = "book-page-wrap";
      wrap.dataset.page = String(i);
      wrap.setAttribute("aria-label", `עמוד ${i} מתוך ${numPages}`);

      const sheet = document.createElement("div");
      sheet.className = "book-sheet";

      const placeholder = document.createElement("div");
      placeholder.className = "book-sheet-placeholder";
      placeholder.textContent = `טוען עמוד ${i}...`;
      sheet.appendChild(placeholder);

      const caption = document.createElement("div");
      caption.className = "book-page-caption";
      caption.textContent = `- ${i} / ${numPages} -`;

      wrap.appendChild(sheet);
      wrap.appendChild(caption);
      bookPagesEl.appendChild(wrap);

      const slot = {
        pageNum: i,
        wrap,
        sheet,
        placeholder,
        canvas: null,
        renderedWidth: 0,
        rendering: false,
        baseViewport: defaultVp,
      };
      sizeSlot(slot, targetWidth);
      pageSlots.push(slot);
    }

    bookStatusEl.hidden = true;

    // Immediately render the opening pages so the reader appears crisp right away
    const eagerCount = Math.min(2, numPages);
    for (let i = 0; i < eagerCount; i++) {
      await renderPage(pageSlots[i]);
    }

    setupObservers();
  } catch (err) {
    if (disposed) return;
    console.error("Error loading PDF:", err);
    statusPillEl.textContent = "שגיאה בטעינה";
    bookStatusEl.hidden = false;
    bookStatusEl.innerHTML = `
      <p><strong>לא ניתן להציג את הפרק כרגע.</strong></p>
      <p>נסו לרענן את העמוד או לבדוק את החיבור לאינטרנט.</p>
      <p><button class="tool-btn tool-btn--primary" type="button" onclick="location.reload()">רענון העמוד</button></p>
    `;
  }
}

loadBook();

return () => {
  disposed = true;
  clearTimeout(relayoutTimer);
  window.removeEventListener("resize", scheduleRelayout);
  renderObserver?.disconnect();
  activePageObserver?.disconnect();
  loadingTask?.destroy?.();
  pdfDoc?.destroy?.();
  pdfDoc = null;
};
}

if (!window.__bait10ShellReady) {
  const params = new URLSearchParams(window.location.search);
  const req = params.get("chapter") || ALL_CHAPTERS[0].slug;
  const info = getChapterBySlug(req) || getChapterBySlug(ALL_CHAPTERS[0].slug);
  initNavigation(info.chapter.slug, "reader");
  registerActiveCleanup(mountReader());
}
