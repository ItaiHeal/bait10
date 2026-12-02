import { initNavigation } from "./nav.js";
import { registerActiveCleanup } from "./router.js";

const FORM_ACTION =
  "https://docs.google.com/forms/d/e/1FAIpQLSc8YItSA6d5QXDh9b_6x2s-j7Ymod6GCkDDUoODwf_YHMObRQ/formResponse";
const ENTRY_NAME = "entry.1683621596";
const ENTRY_MESSAGE = "entry.1306148612";
const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSPdfq_sfb--C9BSRvpHNP00YZ_XUn2swyHboLLkXYJmr9dQCfkboNGIhSDCnKO0Y0mkHORbdZEbSqf/pub?gid=2134230767&single=true&output=csv";

const HIDDEN_VALUES = new Set(["לא", "x", "✗", "false", "0", "no", "n", "hide", "hidden", "הסתר", "נמחק"]);
const UNDO_SECONDS = 5;
const CACHE_KEY = "bait10_guestbook_v1";
const RECENT_KEY = "bait10_guestbook_recent_v1";
const RECENT_TTL_MS = 10 * 60 * 1000;
let cachedEntries = null;

function readCachedEntries() {
  if (cachedEntries) return cachedEntries;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedEntries = parsed;
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedEntries(entries) {
  cachedEntries = entries;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}

function readRecentSubmissions() {
  try {
    const raw = sessionStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - RECENT_TTL_MS;
    const fresh = parsed.filter((e) => e && e.name && e.message && (e.savedAt || 0) > cutoff);
    if (fresh.length !== parsed.length) {
      sessionStorage.setItem(RECENT_KEY, JSON.stringify(fresh));
    }
    return fresh;
  } catch {
    return [];
  }
}

function recordRecentSubmission({ name, message, timestamp }) {
  const current = readRecentSubmissions().filter(
    (e) => !(e.name === name && e.message === message)
  );
  current.unshift({ name, message, timestamp, savedAt: Date.now() });
  try {
    sessionStorage.setItem(RECENT_KEY, JSON.stringify(current.slice(0, 10)));
  } catch {
    // ignore storage errors
  }
}

function mergeWithRecent(entries) {
  const recent = readRecentSubmissions();
  if (!recent.length) return entries;
  const missing = recent.filter(
    (r) => !entries.some((e) => e.name === r.name && e.message === r.message)
  );
  return missing.length ? [...missing, ...entries] : entries;
}

/** RFC-4180 CSV parser supporting quoted fields, escaped quotes, and embedded newlines. */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function formatDate(rawTs) {
  const s = (rawTs || "").trim();
  if (!s) return "";
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }
  // Fallback: extract date portion from DD/MM/YYYY or MM/DD/YYYY
  return s.split(" ")[0];
}

function isHidden(val) {
  return HIDDEN_VALUES.has((val || "").trim().toLowerCase());
}

function createEntryCard({ name, message, dateText }) {
  const card = document.createElement("article");
  card.className = "gb-entry-card";

  const header = document.createElement("div");
  header.className = "gb-entry-header";

  const author = document.createElement("strong");
  author.className = "gb-entry-author";
  author.textContent = name;

  header.appendChild(author);
  if (dateText) {
    const date = document.createElement("time");
    date.className = "gb-entry-date";
    date.textContent = dateText;
    header.appendChild(date);
  }

  const body = document.createElement("p");
  body.className = "gb-entry-body";
  body.textContent = message;

  card.appendChild(header);
  card.appendChild(body);
  return card;
}

export function mountGuestbook() {
  const form = document.getElementById("guestbook-form");
  const nameInput = document.getElementById("gb-name");
  const msgInput = document.getElementById("gb-message");
  const feedbackEl = document.getElementById("gb-feedback");
  const composeCol = document.getElementById("gb-compose-col");
  const wallEl = document.getElementById("gb-wall");
  const entriesRoot = document.getElementById("gb-entries");
  const overflowRoot = document.getElementById("gb-entries-overflow");
  let allCards = [];
  let disposed = false;
  let loaded = false;

function showEmptyState() {
  if (!entriesRoot) return;
  entriesRoot.innerHTML = "";
  if (overflowRoot) {
    overflowRoot.innerHTML = "";
    overflowRoot.hidden = true;
  }
  const empty = document.createElement("p");
  empty.className = "gb-empty";
  empty.textContent = "היו הראשונים לכתוב הודעה בספר האורחים.";
  entriesRoot.appendChild(empty);
}

function layoutEntries() {
  if (disposed || !entriesRoot) return;
  if (!allCards.length) {
    if (loaded) showEmptyState();
    return;
  }
  entriesRoot.innerHTML = "";
  if (overflowRoot) {
    overflowRoot.innerHTML = "";
    overflowRoot.hidden = true;
  }

  const isDesktop = window.innerWidth > 900 && composeCol && wallEl && overflowRoot;
  if (!isDesktop) {
    for (const card of allCards) entriesRoot.appendChild(card);
    return;
  }

  const targetHeight = composeCol.offsetHeight;
  let overflowStart = allCards.length;

  for (let i = 0; i < allCards.length; i++) {
    entriesRoot.appendChild(allCards[i]);
    if (i > 0 && wallEl.offsetHeight > targetHeight) {
      entriesRoot.removeChild(allCards[i]);
      overflowStart = i;
      break;
    }
  }

  if (overflowStart < allCards.length) {
    for (let i = overflowStart; i < allCards.length; i++) {
      overflowRoot.appendChild(allCards[i]);
    }
    overflowRoot.hidden = false;
  }
}

let layoutRaf = 0;
function scheduleLayout() {
  cancelAnimationFrame(layoutRaf);
  layoutRaf = requestAnimationFrame(layoutEntries);
}

const composeObserver =
  typeof ResizeObserver !== "undefined" && composeCol ? new ResizeObserver(scheduleLayout) : null;
composeObserver?.observe(composeCol);
window.addEventListener("resize", scheduleLayout);
async function loadMessages() {
  if (!entriesRoot) return;
  try {
    const res = await fetch(`${SHEET_CSV_URL}&_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const csvText = await res.text();
    if (disposed) return;
    const rows = parseCSV(csvText);

    // Skip header row (Timestamp, שם, הודעה, optional hide column)
    const entries = rows
      .slice(1)
      .map((r) => ({
        timestamp: (r[0] || "").trim(),
        name: (r[1] || "").trim(),
        message: (r[2] || "").trim(),
        hidden: isHidden(r[3]),
      }))
      .filter((e) => !e.hidden && e.name && e.message)
      .reverse(); // newest first

    const merged = mergeWithRecent(entries);
    writeCachedEntries(merged);
    loaded = true;

    const fetchedCards = merged.map((entry) =>
      createEntryCard({
        name: entry.name,
        message: entry.message,
        dateText: formatDate(entry.timestamp),
      })
    );
    allCards = pendingSubmit ? [pendingSubmit.card, ...fetchedCards] : fetchedCards;
    layoutEntries();
  } catch (err) {
    console.error("Failed loading guestbook messages:", err);
    if (!disposed && !allCards.length) {
      entriesRoot.innerHTML = `<p class="gb-empty">לא ניתן לטעון את ההודעות כרגע. נסו לרענן את העמוד.</p>`;
    }
  }
}

let pendingSubmit = null;

function postToGoogleForm(name, message) {
  const data = new URLSearchParams();
  data.append(ENTRY_NAME, name);
  data.append(ENTRY_MESSAGE, message);
  return fetch(FORM_ACTION, {
    method: "POST",
    mode: "no-cors",
    keepalive: true,
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: data.toString(),
  });
}

async function flushPendingSubmit({ silent = false } = {}) {
  if (!pendingSubmit) return;
  const current = pendingSubmit;
  pendingSubmit = null;
  clearInterval(current.intervalId);

  try {
    await postToGoogleForm(current.name, current.message);
    recordRecentSubmission({
      name: current.name,
      message: current.message,
      timestamp: current.dateText,
    });
    if (!silent && !disposed) {
      feedbackEl.className = "gb-feedback gb-feedback--ok";
      feedbackEl.textContent = "תודה רבה! ההודעה שלכם נוספה לספר האורחים.";
      feedbackEl.hidden = false;
    }
  } catch (err) {
    console.error("Guestbook submit error:", err);
    if (!silent) {
      allCards = allCards.filter((c) => c !== current.card);
      layoutEntries();
      feedbackEl.textContent = "אירעה שגיאה בשליחה. נסו שוב או השתמשו בקישור הישיר לטופס למטה.";
      feedbackEl.hidden = false;
    }
  }
}

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const message = msgInput.value.trim();
    if (!name || !message) return;

    if (pendingSubmit) {
      await flushPendingSubmit({ silent: true });
      if (disposed) return;
    }
    const todayText = new Date().toLocaleDateString("he-IL", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const card = createEntryCard({ name, message, dateText: todayText });
    allCards.unshift(card);
    layoutEntries();

    form.reset();

    let remaining = UNDO_SECONDS;
    feedbackEl.className = "gb-feedback gb-feedback--ok gb-feedback--undo";
    feedbackEl.innerHTML = `<span class="gb-undo-text">ההודעה נוספה! ניתן לבטל שליחה בתוך <strong class="gb-undo-sec">${remaining}</strong> שניות.</span><button type="button" class="gb-undo-btn">ביטול שליחה</button>`;
    feedbackEl.hidden = false;

    const secEl = feedbackEl.querySelector(".gb-undo-sec");
    const undoBtn = feedbackEl.querySelector(".gb-undo-btn");

    const intervalId = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        flushPendingSubmit();
      } else if (secEl) {
        secEl.textContent = String(remaining);
      }
    }, 1000);

    pendingSubmit = { name, message, dateText: todayText, card, intervalId };

    undoBtn.addEventListener("click", () => {
      if (!pendingSubmit || pendingSubmit.intervalId !== intervalId) return;
      clearInterval(intervalId);
      pendingSubmit = null;
      allCards = allCards.filter((c) => c !== card);
      layoutEntries();
      nameInput.value = name;
      msgInput.value = message;
      feedbackEl.className = "gb-feedback gb-feedback--ok";
      feedbackEl.textContent = "השליחה בוטלה. ניתן לערוך את ההודעה או למחוק אותה.";
      feedbackEl.hidden = false;
      msgInput.focus();
    });
  });
}

function onPageHide() {
  if (pendingSubmit) {
    const { name, message, dateText, intervalId } = pendingSubmit;
    pendingSubmit = null;
    clearInterval(intervalId);
    recordRecentSubmission({ name, message, timestamp: dateText });
    postToGoogleForm(name, message);
  }
}
window.addEventListener("pagehide", onPageHide);

const initialCached = mergeWithRecent(readCachedEntries() || []);
if (initialCached.length > 0) {
  allCards = initialCached.map((entry) =>
    createEntryCard({
      name: entry.name,
      message: entry.message,
      dateText: formatDate(entry.timestamp),
    })
  );
  layoutEntries();
}

loadMessages();

return () => {
  disposed = true;
  cancelAnimationFrame(layoutRaf);
  composeObserver?.disconnect();
  window.removeEventListener("resize", scheduleLayout);
  window.removeEventListener("pagehide", onPageHide);
  onPageHide();
};
}

if (!window.__bait10ShellReady) {
  initNavigation(null, "guestbook");
  registerActiveCleanup(mountGuestbook());
}
