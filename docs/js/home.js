import { NAV_GROUPS, TIP_CARDS } from "./chapters.js";
import { initNavigation } from "./nav.js";

initNavigation(null, "home");

// Practical Hebrew keywords to help visitors find the right chapter fast
const CHAPTER_KEYWORDS = {
  sdakim: "סדק קירות שקיעה תיקון",
  nezilot: "רטיבות עובש מים מקלחת גג מרפסת טפטוף",
  "tosfot-bniya": "הרחבה תוספת שיפוץ",
  asbest: "גג סכנה פינוי",
  "avodot-sheled": "בטון יסודות כלונסאות בלוקים עמודים תקרה יציקה ויברציה ברזל השקיה",
  mamad: "ממד מקלט חדר ביטחון בטחון דלת חלון",
  itumim: "איטום חגורה קורות יסוד מקלחת גג יריעות ביטומניות רטיבות",
  dlatot: "דלת משקוף משקוף עיוור נגרות",
  instalatzia: "ביוב צנרת מים כיור אסלה מקלחת ניקוז חסם ריח ברז",
  chashmal: "חשמלאי הארקה לוח שקעים",
  tiach: "טיח תרמי קיר חוץ פנים",
  ritzuf: "רצפה ריצפה קרמיקה גרניט פורצלן פנלים",
  "shaish-mitbach": "מטבח כיור ארון נזילה",
  tzeva: "צביעה עובש פטריות אקרינול טמבור",
  aluminium: "חלונות תריסים זכוכית תריס גלילה ארגז",
  mazganim: "מזגן מיזוג ניקוז",
  "kirot-geves": "גבס מחיצה רצועת איטום",
  "nikuz-sviv-habayit": "ניקוז גשם חצר מרזב שיפועים",
  "gag-reafim": "גגות רעפים עץ איטום מרזב",
  "bniya-kala": "בית מעץ שלד פלדה",
  "mishtach-mirpeset": "מרפסת איטום שיפועים ריצוף",
  "mechir-hatov-beyoter": "הצעת מחיר קבלן קבלנים משא ומתן זול טריקים חוזה",
  "hatnaat-habniya": "התחלה היתר אדריכל מהנדס תכנון",
  "maslulei-bniya": "קבלן מפתח ניהול ביצוע עצמי יזם",
  "shlavei-habniya": "סדר שלבים תהליך",
};

// Render the full book chapter index on the homepage with live Hebrew search
const tocGrid = document.getElementById("home-toc-grid");
const tocSearch = document.getElementById("toc-search");
const tocClear = document.getElementById("toc-search-clear");
const tocEmpty = document.getElementById("toc-empty");

function renderToc(query = "") {
  if (!tocGrid) return;
  const q = query.trim().toLowerCase().replace(/["״׳']/g, "");
  tocGrid.innerHTML = "";
  let shown = 0;

  for (const group of NAV_GROUPS) {
    if (!group.chapters.length) continue;

    const matching = group.chapters.filter((ch) => {
      if (!q) return true;
      const hay = `${group.title} ${ch.title} ${CHAPTER_KEYWORDS[ch.slug] || ""}`
        .toLowerCase()
        .replace(/["״׳']/g, "");
      return hay.includes(q);
    });

    if (!matching.length) continue;
    shown += matching.length;

    const card = document.createElement("div");
    card.className = "toc-group";
    card.style.setProperty("--group-color", group.color);

    const title = document.createElement("h3");
    title.className = "toc-group-title";
    title.textContent = group.title;
    card.appendChild(title);

    const ul = document.createElement("ul");
    ul.className = "toc-chapter-list";
    for (const ch of matching) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "toc-chapter-link";
      a.href = `reader.html?chapter=${encodeURIComponent(ch.slug)}`;
      a.innerHTML = `<span>${ch.title}</span><span class="toc-chapter-arrow" aria-hidden="true">←</span>`;
      li.appendChild(a);
      ul.appendChild(li);
    }
    card.appendChild(ul);
    tocGrid.appendChild(card);
  }

  if (tocEmpty) tocEmpty.hidden = shown > 0;
  if (tocClear) tocClear.hidden = !query.length;
}

renderToc();

if (tocSearch) {
  tocSearch.addEventListener("input", () => renderToc(tocSearch.value));
}
if (tocClear && tocSearch) {
  tocClear.addEventListener("click", () => {
    tocSearch.value = "";
    renderToc("");
    tocSearch.focus();
  });
}

// Render the 9 "Did you know?" pinned note cards with classic red pushpins
const RED_PIN_SVG = `
<svg class="tip-pin-svg" viewBox="0 0 36 38" width="32" height="34" aria-hidden="true">
  <ellipse cx="21" cy="31" rx="8" ry="3.2" fill="rgba(0,0,0,0.18)" />
  <path d="M18 22 L18 31" stroke="#6c757d" stroke-width="2.2" stroke-linecap="round" />
  <circle cx="18" cy="31" r="1.4" fill="#3a3f44" />
  <ellipse cx="18" cy="21.5" rx="9.5" ry="4" fill="#a81818" />
  <ellipse cx="18" cy="20.4" rx="9" ry="3.5" fill="#dc2626" />
  <path d="M13 11.5 L23 11.5 L21 20.4 L15 20.4 Z" fill="#b91c1c" />
  <ellipse cx="18" cy="10.5" rx="8.2" ry="4.2" fill="#dc2626" />
  <ellipse cx="18" cy="9.5" rx="7.4" ry="3.5" fill="#ef4444" />
  <ellipse cx="15.2" cy="8.6" rx="3.1" ry="1.3" fill="rgba(255,255,255,0.58)" />
</svg>`;

const tipsRoot = document.getElementById("tips-sidebar");
if (tipsRoot) {
  for (const tip of TIP_CARDS) {
    const a = document.createElement("a");
    a.className = "tip-card-link";
    a.href = `reader.html?chapter=${encodeURIComponent(tip.chapter)}`;
    a.setAttribute("aria-label", `${tip.alt} - לקריאת הפרק המתאים`);

    a.innerHTML = RED_PIN_SVG;

    const p = document.createElement("p");
    p.className = "tip-card-text";
    if (tip.alt.startsWith("הידעתם")) {
      const lead = document.createElement("strong");
      lead.textContent = "הידעתם";
      p.appendChild(lead);
      p.appendChild(document.createTextNode(tip.alt.slice("הידעתם".length)));
    } else {
      p.textContent = tip.alt;
    }

    const cta = document.createElement("span");
    cta.className = "tip-card-cta";
    cta.textContent = "לקריאה בפרק ←";

    a.appendChild(p);
    a.appendChild(cta);
    tipsRoot.appendChild(a);
  }
}
