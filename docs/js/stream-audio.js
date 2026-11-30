// Gentle ambient Netherlands/Giethoorn stream audio player (3 selectable looping tracks).
// Drop the 3 audio files into docs/assets/audio/ using the filenames below.

export const STREAM_TRACKS = [
  { id: "stream-1", label: "נחל וברווזים", src: "assets/audio/stream-1.mp3" },
];

const TARGET_VOLUME = 0.25;
const STORAGE_KEY = "bait10_stream_track";
const SESSION_STATE_KEY = "bait10_stream_state";

function fadeVolume(audio, from, to, durationMs, onDone) {
  const start = performance.now();
  audio.volume = from;
  function step(now) {
    const t = Math.min(1, (now - start) / durationMs);
    audio.volume = Math.max(0, Math.min(1, from + (to - from) * t));
    if (t < 1) {
      audio._fadeRaf = requestAnimationFrame(step);
    } else if (onDone) {
      onDone();
    }
  }
  cancelAnimationFrame(audio._fadeRaf);
  audio._fadeRaf = requestAnimationFrame(step);
}

export function initStreamAudio() {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".stream-player")) return;

  // Build left-aligned control stack (aligned identically to the orange guestbook pill)
  const stack = document.createElement("div");
  stack.className = "header-left-stack";

  const homeChip = header.querySelector(".header-home-chip");
  if (homeChip) {
    stack.appendChild(homeChip);
  }

  let savedIdx = 0;
  try {
    const raw = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);
    if (!Number.isNaN(raw) && raw >= 0 && raw < STREAM_TRACKS.length) savedIdx = raw;
  } catch {
    // ignore storage errors
  }

  let trackIndex = savedIdx;
  let isPlaying = false;
  let playToken = 0;
  let savedPos = { src: null, time: 0 };

  const audio = new Audio();
  audio.loop = true;
  audio.preload = "none";
  audio.volume = 0;

  const player = document.createElement("div");
  player.className = "stream-player";
  player.setAttribute("role", "group");
  player.setAttribute("aria-label", "צליל רקע של פלג מים");

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "stream-toggle-btn";
  toggleBtn.setAttribute("aria-pressed", "false");

  const iconSpan = document.createElement("span");
  iconSpan.className = "stream-play-icon";
  iconSpan.setAttribute("aria-hidden", "true");

  const labelSpan = document.createElement("span");
  labelSpan.className = "stream-track-label";

  toggleBtn.appendChild(iconSpan);
  toggleBtn.appendChild(labelSpan);

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "stream-next-btn";
  nextBtn.setAttribute("aria-label", "החלף לצליל פלג הבא");
  nextBtn.innerHTML = `<span aria-hidden="true">‹</span>`;

  player.appendChild(toggleBtn);
  if (STREAM_TRACKS.length > 1) {
    player.appendChild(nextBtn);
  }
  stack.appendChild(player);
  header.appendChild(stack);

  function updateUI() {
    const track = STREAM_TRACKS[trackIndex];
    player.classList.toggle("is-playing", isPlaying);
    toggleBtn.setAttribute("aria-pressed", String(isPlaying));
    toggleBtn.setAttribute(
      "aria-label",
      isPlaying ? `עצור צליל: ${track.label}` : `הפעל צליל: ${track.label}`
    );
    toggleBtn.title = `${track.label} (${trackIndex + 1}/${STREAM_TRACKS.length})`;
    nextBtn.title = `החלף צליל (${trackIndex + 1}/${STREAM_TRACKS.length})`;
    iconSpan.textContent = isPlaying ? "❚❚" : "▶";
    labelSpan.textContent = track.label;
  }

  async function startTrack({ isAutoResume = false } = {}) {
    const token = ++playToken;
    const track = STREAM_TRACKS[trackIndex];
    isPlaying = true;
    updateUI();

    if (audio.dataset.src !== track.src) {
      audio.src = track.src;
      audio.dataset.src = track.src;
      if (savedPos.src === track.src && savedPos.time > 0) {
        const resumeAt = savedPos.time;
        audio.addEventListener(
          "loadedmetadata",
          () => {
            if (playToken === token && resumeAt < audio.duration - 2) {
              audio.currentTime = resumeAt;
            }
          },
          { once: true }
        );
      }
    }

    try {
      audio.volume = 0;
      await audio.play();
      if (playToken !== token || !isPlaying) {
        audio.pause();
        return;
      }
      fadeVolume(audio, 0, TARGET_VOLUME, isAutoResume ? 350 : 600);
    } catch {
      if (playToken !== token) return;
      isPlaying = false;
      updateUI();
      if (!isAutoResume) {
        toggleBtn.title = "קובץ השמע עדיין לא זמין";
      }
    }
  }

  function stopTrack() {
    playToken += 1;
    isPlaying = false;
    updateUI();
    try {
      sessionStorage.removeItem(SESSION_STATE_KEY);
    } catch {
      // ignore storage errors
    }
    const activeSrc = audio.dataset.src;
    const activeTime = audio.currentTime || 0;
    fadeVolume(audio, audio.volume, 0, 300, () => {
      if (!isPlaying) {
        audio.pause();
        savedPos = { src: activeSrc, time: activeTime };
        // Release the media connection so the browser stops buffering the rest of the file
        audio.removeAttribute("src");
        delete audio.dataset.src;
        audio.load();
      }
    });
  }
  audio.addEventListener("error", () => {
    if (!audio.dataset.src) return;
    isPlaying = false;
    updateUI();
    toggleBtn.title = "קובץ השמע עדיין לא זמין";
  });

  toggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isPlaying) stopTrack();
    else startTrack();
  });

  nextBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    trackIndex = (trackIndex + 1) % STREAM_TRACKS.length;
    try {
      localStorage.setItem(STORAGE_KEY, String(trackIndex));
    } catch {
      // ignore storage errors
    }
    updateUI();
    if (isPlaying) startTrack();
  });

  window.addEventListener("pagehide", () => {
    try {
      if (isPlaying) {
        sessionStorage.setItem(
          SESSION_STATE_KEY,
          JSON.stringify({
            playing: true,
            src: STREAM_TRACKS[trackIndex].src,
            time: audio.currentTime || 0,
          })
        );
      } else {
        sessionStorage.removeItem(SESSION_STATE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  });

  updateUI();

  // Option A: resume across page switches if it was playing
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_STATE_KEY) || "null");
    if (saved?.playing) {
      const idx = STREAM_TRACKS.findIndex((t) => t.src === saved.src);
      if (idx !== -1) trackIndex = idx;
      savedPos = { src: STREAM_TRACKS[trackIndex].src, time: Number(saved.time) || 0 };
      startTrack({ isAutoResume: true });
    }
  } catch {
    // ignore storage errors
  }
}
