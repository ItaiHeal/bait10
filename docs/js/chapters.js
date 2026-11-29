// Single source of truth for Bait10.co.il navigation, chapters, and "Did you know?" tips.
// Exact order and category colors preserved from the original bait10.co.il site.

export const NAV_GROUPS = [
  {
    id: "bayit-kayam",
    title: "בית קיים",
    color: "#008000",
    hoverColor: "#006600",
    chapters: [
      { slug: "sdakim", title: "סדקים", file: "pdfs/sdakim.pdf", downloadName: "סדקים.pdf" },
      { slug: "nezilot", title: "נזילות", file: "pdfs/nezilot.pdf", downloadName: "נזילות.pdf" },
      { slug: "tosfot-bniya", title: "תוספות בניה", file: "pdfs/tosfot-bniya.pdf", downloadName: "תוספות בניה.pdf" },
      { slug: "asbest", title: "אסבסט", file: "pdfs/asbest.pdf", downloadName: "אסבסט.pdf" },
    ],
  },
  {
    id: "bayit-chadash",
    title: "בית חדש",
    color: "#1677a8",
    hoverColor: "#115e86",
    chapters: [
      { slug: "avodot-sheled", title: "עבודות שלד", file: "pdfs/avodot-sheled.pdf", downloadName: "עבודות שלד בטון ובניה.pdf" },
      { slug: "mamad", title: 'ממ"ד', file: "pdfs/mamad.pdf", downloadName: "ממד.pdf" },
      { slug: "itumim", title: "איטומים", file: "pdfs/itumim.pdf", downloadName: "איטומים.pdf" },
      { slug: "dlatot", title: "דלתות", file: "pdfs/dlatot.pdf", downloadName: "דלתות.pdf" },
      { slug: "instalatzia", title: "אינסטלציה", file: "pdfs/instalatzia.pdf", downloadName: "אינסטלציה וביוב.pdf" },
      { slug: "chashmal", title: "חשמל", file: "pdfs/chashmal.pdf", downloadName: "עבודות חשמל.pdf" },
    ],
  },
  {
    id: "bayit-chadash-hemshech",
    title: "בית חדש המשך",
    color: "#1677a8",
    hoverColor: "#115e86",
    chapters: [
      { slug: "tiach", title: "טיח", file: "pdfs/tiach.pdf", downloadName: "טיח.pdf" },
      { slug: "ritzuf", title: "ריצוף", file: "pdfs/ritzuf.pdf", downloadName: "ריצוף.pdf" },
      { slug: "shaish-mitbach", title: "שיש מטבח", file: "pdfs/shaish-mitbach.pdf", downloadName: "שיש מטבח.pdf" },
      { slug: "tzeva", title: "צבע", file: "pdfs/tzeva.pdf", downloadName: "עבודות צבע.pdf" },
      { slug: "aluminium", title: "אלומיניום", file: "pdfs/aluminium.pdf", downloadName: "אלומיניום.pdf" },
      { slug: "mazganim", title: "מזגנים", file: "pdfs/mazganim.pdf", downloadName: "מזגנים.pdf" },
    ],
  },
  {
    id: "nispachim",
    title: "נספחים",
    color: "#1677a8",
    hoverColor: "#115e86",
    chapters: [
      { slug: "kirot-geves", title: "קירות גבס", file: "pdfs/kirot-geves.pdf", downloadName: "קירות גבס.pdf" },
      { slug: "nikuz-sviv-habayit", title: "ניקוז סביב הבית", file: "pdfs/nikuz-sviv-habayit.pdf", downloadName: "ניקוז סביב לבית.pdf" },
      { slug: "gag-reafim", title: "גג רעפים", file: "pdfs/gag-reafim.pdf", downloadName: "גג_רעפים.pdf" },
      { slug: "bniya-kala", title: "בניה קלה", file: "pdfs/bniya-kala.pdf", downloadName: "בנייה קלה.pdf" },
      { slug: "mishtach-mirpeset", title: "משטח מרפסת", file: "pdfs/mishtach-mirpeset.pdf", downloadName: "משטח מרפסת.pdf" },
    ],
  },
  {
    id: "mechir",
    title: "איך מקבלים את המחיר הטוב ביותר",
    color: "#dd1919",
    hoverColor: "#b81414",
    directChapter: true,
    chapters: [
      {
        slug: "mechir-hatov-beyoter",
        title: "איך מקבלים את המחיר הטוב ביותר",
        file: "pdfs/mechir-hatov-beyoter.pdf",
        downloadName: "איך מקבלים את המחיר הטוב ביותר.pdf",
      },
    ],
  },
  {
    id: "hatnaat-habniya-group",
    title: "התנעת הבניה",
    color: "#2c9b86",
    hoverColor: "#227d6c",
    directChapter: true,
    chapters: [
      {
        slug: "hatnaat-habniya",
        title: "התנעת הבניה",
        file: "pdfs/hatnaat-habniya.pdf",
        downloadName: "איך מתניעים את התחלת הבניה.pdf",
      },
    ],
  },
  {
    id: "maslulei-bniya-group",
    title: "מסלולי בניה",
    color: "#b43e3e",
    hoverColor: "#933030",
    chapters: [
      { slug: "maslulei-bniya", title: "מסלולי הבניה", file: "pdfs/maslulei-bniya.pdf", downloadName: "מסלולי בניה.pdf" },
      { slug: "shlavei-habniya", title: "שלבי הבניה", file: "pdfs/shlavei-habniya.pdf", downloadName: "שלבי הבניה.pdf" },
    ],
  },
  {
    id: "guestbook",
    title: "ספר אורחים למבקרי האתר",
    color: "#f99705",
    hoverColor: "#d98200",
    href: "guestbook.html",
    chapters: [],
  },
];

// Flat ordered list of all 25 book chapters with group metadata
export const ALL_CHAPTERS = NAV_GROUPS.flatMap((group) =>
  group.chapters.map((ch) => ({
    ...ch,
    groupId: group.id,
    groupTitle: group.title,
    color: group.color,
  }))
);

export function getChapterBySlug(slug) {
  const index = ALL_CHAPTERS.findIndex((c) => c.slug === slug);
  if (index === -1) return null;
  return {
    chapter: ALL_CHAPTERS[index],
    index,
    prev: index > 0 ? ALL_CHAPTERS[index - 1] : null,
    next: index < ALL_CHAPTERS.length - 1 ? ALL_CHAPTERS[index + 1] : null,
  };
}

// Practical Hebrew keywords to help visitors find the right chapter fast
export const CHAPTER_KEYWORDS = {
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

export function normalizeSearchQuery(query = "") {
  return query.trim().toLowerCase().replace(/["״׳']/g, "");
}

export function chapterMatchesQuery(group, ch, normalizedQuery) {
  if (!normalizedQuery) return true;
  const hay = `${group.title} ${ch.title} ${CHAPTER_KEYWORDS[ch.slug] || ""}`
    .toLowerCase()
    .replace(/["״׳']/g, "");
  return hay.includes(normalizedQuery);
}

// 9 unique original pinned "Did you know?" sidebar tip cards, each linked to its chapter
export const TIP_CARDS = [
  {
    img: "assets/images/tips/012.png",
    chapter: "mechir-hatov-beyoter",
    alt: "הידעתם שהצעות הקבלנים שנראות זולות - לרוב בסיום הבניה מתברר שהתשלום יקר? איך הם עושים את זה? איך מזהים את זה? איך מונעים את זה?",
  },
  {
    img: "assets/images/tips/011.png",
    chapter: "avodot-sheled",
    alt: "הידעתם שבכל יציקה יש לתת ויברציה אחרת ישארו חורים בבטון הגורמים להחלדת הברזל? כמו כן יש להשקות את הבטון למשך 10 ימים לפחות כדי לשמור על חוזקו",
  },
  {
    img: "assets/images/tips/003.png",
    chapter: "itumim",
    alt: "הידעתם שכדי להבטיח שהמקלחת לא תהפוך למקור של נזילות בכל הדירה יש לבצע יציקת חגורה שעלותה שולית",
  },
  {
    img: "assets/images/tips/013.png",
    chapter: "avodot-sheled",
    alt: "הידעתם שחשמלאים נוטים לחסוך בברזל בהארקת יסודות דבר העלול לגרום להחלדת כל הברזל בקורות היסוד ולהתפוררות הבטון?",
  },
  {
    img: "assets/images/tips/005.png",
    chapter: "itumim",
    alt: "הידעתם שאי ביצוע אטום של קורות היסוד עלול לגרום להופעת רטיבויות, עובש והתקלפויות טיח בכל הדירה?",
  },
  {
    img: "assets/images/tips/014.png",
    chapter: "instalatzia",
    alt: "הידעתם שבניקוז רשת פתוחה בריצפה, עם הזמן חסם הריח מתייבש ומסריח? כדי למנוע זאת יש לחבר אותו לכיור פעיל. גם מזגן המנוקז לביוב יש לחבר לחסם ריח כזה",
  },
  {
    img: "assets/images/tips/008.png",
    chapter: "tzeva",
    alt: "הידעתם שכדי למנוע עובש פטריות והתקלפות במקלחת צריך לצבוע את הקירות והתקרה בצבע מיוחד דוגמת אקרינול?",
  },
  {
    img: "assets/images/tips/015.png",
    chapter: "dlatot",
    alt: 'הידעתם שבנאי שמתעצל לבנות או לצקת קיר באורך 5 ס"מ בחלקו האחורי של משקוף הדלת יגרום למשקוף להתעקם ולהיסדק?',
  },
  {
    img: "assets/images/tips/010.png",
    chapter: "kirot-geves",
    alt: "הידעתם שקירות גבס צריך להניח על רצועת איטום מיוחדת - אחרת שטיפת הריצפה עוברת תחת לקירות מחדר לחדר?",
  },
];
