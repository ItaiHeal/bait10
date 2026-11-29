import { NAV_GROUPS, TIP_CARDS } from "./chapters.js";
import { initNavigation } from "./nav.js";

initNavigation(null, "home");

// Render the full book chapter index on the homepage
const tocGrid = document.getElementById("home-toc-grid");
if (tocGrid) {
  for (const group of NAV_GROUPS) {
    if (!group.chapters.length) continue;

    const card = document.createElement("div");
    card.className = "toc-group";
    card.style.setProperty("--group-color", group.color);

    const title = document.createElement("h3");
    title.className = "toc-group-title";
    title.textContent = group.title;
    card.appendChild(title);

    const ul = document.createElement("ul");
    ul.className = "toc-chapter-list";
    for (const ch of group.chapters) {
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
}

// Render the original pinned "Did you know?" tip cards in the left sidebar
const tipsRoot = document.getElementById("tips-sidebar");
if (tipsRoot) {
  TIP_CARDS.forEach((tip, index) => {
    const a = document.createElement("a");
    a.className = "tip-card-link";
    a.href = `reader.html?chapter=${encodeURIComponent(tip.chapter)}`;
    a.setAttribute("aria-label", `${tip.alt} — לקריאת הפרק המתאים`);

    const img = document.createElement("img");
    img.className = "tip-card-img";
    img.src = tip.img;
    img.alt = tip.alt;
    if (index < 4) img.decoding = "sync";
    else img.loading = "lazy";
    a.appendChild(img);
    tipsRoot.appendChild(a);
  });
}
