import { initNavigation } from "./nav.js";

initNavigation(null, "guestbook");

const FORM_ACTION =
  "https://docs.google.com/forms/d/e/1FAIpQLSc8YItSA6d5QXDh9b_6x2s-j7Ymod6GCkDDUoODwf_YHMObRQ/formResponse";
const ENTRY_NAME = "entry.1683621596";
const ENTRY_MESSAGE = "entry.1306148612";
const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSPdfq_sfb--C9BSRvpHNP00YZ_XUn2swyHboLLkXYJmr9dQCfkboNGIhSDCnKO0Y0mkHORbdZEbSqf/pub?gid=2134230767&single=true&output=csv";

const APPROVED_VALUES = new Set(["כן", "v", "✓", "✔", "true", "1", "yes", "y", "ok", "אושר"]);

const form = document.getElementById("guestbook-form");
const nameInput = document.getElementById("gb-name");
const msgInput = document.getElementById("gb-message");
const submitBtn = document.getElementById("gb-submit");
const feedbackEl = document.getElementById("gb-feedback");
const entriesRoot = document.getElementById("gb-entries");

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

function isApproved(val) {
  return APPROVED_VALUES.has((val || "").trim().toLowerCase());
}

async function loadMessages() {
  if (!entriesRoot) return;
  try {
    const res = await fetch(`${SHEET_CSV_URL}&_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const csvText = await res.text();
    const rows = parseCSV(csvText);

    // Skip header row (Timestamp, שם, הודעה, אושר)
    const entries = rows
      .slice(1)
      .map((r) => ({
        timestamp: (r[0] || "").trim(),
        name: (r[1] || "").trim(),
        message: (r[2] || "").trim(),
        approved: isApproved(r[3]),
      }))
      .filter((e) => e.approved && e.name && e.message)
      .reverse(); // newest first

    entriesRoot.innerHTML = "";
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "gb-empty";
      empty.textContent = "היו הראשונים לכתוב הודעה בספר האורחים.";
      entriesRoot.appendChild(empty);
      return;
    }

    for (const entry of entries) {
      const card = document.createElement("article");
      card.className = "gb-entry-card";

      const header = document.createElement("div");
      header.className = "gb-entry-header";

      const author = document.createElement("strong");
      author.className = "gb-entry-author";
      author.textContent = entry.name;

      const date = document.createElement("time");
      date.className = "gb-entry-date";
      date.textContent = formatDate(entry.timestamp);

      header.appendChild(author);
      if (date.textContent) header.appendChild(date);

      const body = document.createElement("p");
      body.className = "gb-entry-body";
      body.textContent = entry.message;

      card.appendChild(header);
      card.appendChild(body);
      entriesRoot.appendChild(card);
    }
  } catch (err) {
    console.error("Failed loading guestbook messages:", err);
    entriesRoot.innerHTML = `<p class="gb-empty">לא ניתן לטעון את ההודעות כרגע. נסו לרענן את העמוד.</p>`;
  }
}

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const message = msgInput.value.trim();
    if (!name || !message) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "שולח...";
    feedbackEl.hidden = true;

    try {
      const data = new URLSearchParams();
      data.append(ENTRY_NAME, name);
      data.append(ENTRY_MESSAGE, message);

      await fetch(FORM_ACTION, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: data.toString(),
      });

      form.reset();
      feedbackEl.className = "gb-feedback gb-feedback--ok";
      feedbackEl.textContent = "תודה רבה! ההודעה שלכם נשלחה ותוצג בספר האורחים לאחר אישור.";
      feedbackEl.hidden = false;
    } catch (err) {
      console.error("Guestbook submit error:", err);
      feedbackEl.className = "gb-feedback gb-feedback--err";
      feedbackEl.textContent = "אירעה שגיאה בשליחה. נסו שוב או השתמשו בקישור הישיר לטופס למטה.";
      feedbackEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "שליחת הודעה";
    }
  });
}

loadMessages();
