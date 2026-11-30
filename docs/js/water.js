// Subtle flowing-water cinemagraph for the Giethoorn canal banner (WebGL)
// + peaceful full-photo memorial lightbox when clicking the banner background.

const IMG_SRC = "assets/images/header-banner.jpg";
const MEMORIAL_CAPTION = "לזכרו האהוב של יונתן שחר";

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vScreen;
void main() {
  vScreen = aPos * 0.5 + 0.5;
  vScreen.y = 1.0 - vScreen.y; // top-down [0..1]
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Renders the Giethoorn photo with gentle perspective-correct downstream ripples
// blended seamlessly ONLY inside the canal water mask (opaque output = zero edge halo).

const FRAG_SRC = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uCanvasSize;
uniform vec2 uImgSize;
uniform float uFocusY;     // 0.74 for header banner cover-crop, -1.0 for full contain view
uniform float uTime;
uniform float uVignette;   // 1.0 in header banner (matches CSS gradient), 0.0 in lightbox
varying vec2 vScreen;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Smooth feathered mask matching the exact Giethoorn canal banks in image UV [0..1]
float canalMask(vec2 uv) {
  if (uv.x < 0.28 || uv.x > 0.75 || uv.y < 0.56) return 0.0;

  float tLeft = clamp((uv.y - 0.586) / 0.414, 0.0, 1.0);
  float leftEdge = mix(0.340, 0.315, tLeft);

  float rightEdge;
  if (uv.y < 0.626) {
    rightEdge = 0.540;
  } else {
    float tRight = clamp((uv.y - 0.626) / 0.374, 0.0, 1.0);
    rightEdge = mix(0.540, 0.716, tRight);
  }

  float mTop = smoothstep(0.584, 0.606, uv.y);
  float mLeft = smoothstep(leftEdge, leftEdge + 0.015, uv.x);
  float mRight = smoothstep(rightEdge, rightEdge - 0.016, uv.x);
  return mTop * mLeft * mRight;
}

void main() {
  vec2 uv;
  if (uFocusY < 0.0) {
    // Full uncropped image (lightbox)
    uv = vScreen;
  } else {
    // Exact CSS background-size: cover; background-position: center (uFocusY*100)%
    float canvasAR = uCanvasSize.x / max(uCanvasSize.y, 1.0);
    float imgAR = uImgSize.x / max(uImgSize.y, 1.0);
    if (canvasAR > imgAR) {
      float visH = imgAR / canvasAR;
      float startY = (1.0 - visH) * uFocusY;
      uv = vec2(vScreen.x, startY + vScreen.y * visH);
    } else {
      float visW = canvasAR / imgAR;
      float startX = (1.0 - visW) * 0.5;
      uv = vec2(startX + vScreen.x * visW, vScreen.y);
    }
  }

  vec3 baseCol = texture2D(uTex, uv).rgb;
  float mask = canalMask(uv);
  vec3 col = baseCol;

  if (mask > 0.002) {
    // Perspective depth: 0 at far wooden edge, 1 at bottom foreground
    float depth = clamp((uv.y - 0.586) / 0.414, 0.0, 1.0);

    // Calm the tiny spot around the little duck at (0.498, 0.664)
    vec2 duckD = (uv - vec2(0.498, 0.664)) * vec2(1.0, 1.8);
    float duckCalm = smoothstep(0.012, 0.036, length(duckD));

    // Perspective-foreshortened stream coordinate flowing gently toward viewer
    float perspY = 1.0 / (0.28 + depth * 0.72);
    float flow = uTime * 0.62;

    // Layered flowing river wavelets (slow current moving forward + gentle cross-drift)
    vec2 p1 = vec2(uv.x * 26.0 + uTime * 0.12, perspY * 5.2 + flow);
    vec2 p2 = vec2(uv.x * 46.0 - uTime * 0.18, perspY * 9.5 + flow * 1.45);
    float n1 = noise(p1) - 0.5;
    float n2 = noise(p2) - 0.5;
    float ripple = sin(perspY * 14.0 + flow * 2.6 + n1 * 3.2) * 0.55 + n2 * 0.9;

    // Displacement grows gently with perspective depth & fades softly to 0 at banks
    float strength = mask * duckCalm * mix(0.35, 1.0, depth);
    vec2 disp = vec2(
      (n1 * 0.0042 + ripple * 0.0019) * strength,
      (ripple * 0.0016 + n2 * 0.0012) * strength
    );

    // Clamp displaced UV inside safe canal interior so bank edges never bleed in
    float tLeft = clamp((uv.y - 0.586) / 0.414, 0.0, 1.0);
    float minX = mix(0.344, 0.320, tLeft);
    float maxX = uv.y < 0.626
      ? 0.536
      : mix(0.536, 0.710, clamp((uv.y - 0.626) / 0.374, 0.0, 1.0));
    vec2 sampleUv = vec2(
      clamp(uv.x + disp.x, minX, maxX),
      clamp(uv.y + disp.y, 0.590, 0.996)
    );

    vec3 waterCol = texture2D(uTex, sampleUv).rgb;

    // Subtle flowing sky-reflection glint riding the wave crests
    float luma = dot(waterCol, vec3(0.299, 0.587, 0.114));
    float crest = smoothstep(0.18, 0.78, ripple) * smoothstep(0.28, 0.85, luma);
    waterCol += vec3(0.058, 0.064, 0.060) * crest * strength;

    col = mix(baseCol, waterCol, mask);
  }

  // Match header banner's CSS top-to-bottom vignette seamlessly
  if (uVignette > 0.5) {
    float topTint = (1.0 - smoothstep(0.0, 0.52, vScreen.y)) * 0.06;
    col = mix(col, vec3(1.0), topTint);
    float vig = smoothstep(0.52, 1.0, vScreen.y);
    col = mix(col, vec3(0.0), vig * 0.44);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

function createWaterRenderer(canvas, img, { focusY = 0.74, vignette = true } = {}) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("Water shader error:", gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

  const uCanvasSize = gl.getUniformLocation(prog, "uCanvasSize");
  const uImgSize = gl.getUniformLocation(prog, "uImgSize");
  const uFocusY = gl.getUniformLocation(prog, "uFocusY");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uVignette = gl.getUniformLocation(prog, "uVignette");

  gl.uniform2f(uImgSize, img.naturalWidth, img.naturalHeight);
  gl.uniform1f(uFocusY, focusY);
  gl.uniform1f(uVignette, vignette ? 1.0 : 0.0);

  let rafId = 0;
  let running = false;
  let visible = true;
  let startTs = performance.now();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uCanvasSize, rect.width || 1, rect.height || 1);
  }

  function frame(now) {
    if (!running || !visible || document.hidden) {
      rafId = 0;
      return;
    }
    resize();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uTime, (now - startTs) * 0.001);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(canvas);

  const io =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => {
          visible = entries[0]?.isIntersecting ?? true;
          if (visible && running && !rafId) rafId = requestAnimationFrame(frame);
        })
      : null;
  if (io) io.observe(canvas);

  function onVis() {
    if (!document.hidden && visible && running && !rafId) {
      rafId = requestAnimationFrame(frame);
    }
  }
  document.addEventListener("visibilitychange", onVis);

  resize();
  start();

  return {
    pause() { stop(); },
    resume() { start(); },
    destroy() {
      stop();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}

function setupMemorialLightbox(header, loadedImg, reducedMotion, headerWater) {
  let modal = null;
  let modalWater = null;

  function closeLightbox() {
    if (!modal) return;
    modalWater?.destroy();
    modalWater = null;
    modal.remove();
    modal = null;
    document.body.classList.remove("is-lightbox-open");
    document.removeEventListener("keydown", onKey);
    headerWater?.resume();
  }

  function onKey(e) {
    if (e.key === "Escape") closeLightbox();
  }

  function openLightbox() {
    if (modal) return;
    headerWater?.pause();
    modal = document.createElement("div");
    modal.className = "banner-lightbox";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", MEMORIAL_CAPTION);

    const frame = document.createElement("figure");
    frame.className = "banner-lightbox-figure";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "banner-lightbox-close";
    closeBtn.setAttribute("aria-label", "סגירה");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", closeLightbox);

    const media = document.createElement("div");
    media.className = "banner-lightbox-media";

    const fullImg = document.createElement("img");
    fullImg.className = "banner-lightbox-img";
    fullImg.src = IMG_SRC;
    fullImg.alt = "חיטהורן - תמונת השער של האתר";
    media.appendChild(fullImg);

    if (!reducedMotion && loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
      const c = document.createElement("canvas");
      c.className = "banner-lightbox-water";
      c.setAttribute("aria-hidden", "true");
      media.appendChild(c);
      requestAnimationFrame(() => {
        if (!modal) return;
        modalWater = createWaterRenderer(c, loadedImg, { focusY: -1.0, vignette: false });
      });
    }

    const caption = document.createElement("figcaption");
    caption.className = "banner-lightbox-caption";
    caption.textContent = MEMORIAL_CAPTION;

    frame.appendChild(closeBtn);
    frame.appendChild(media);
    frame.appendChild(caption);
    modal.appendChild(frame);

    // Click anywhere outside the image (or on the backdrop) to close
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeLightbox();
    });

    document.body.appendChild(modal);
    document.body.classList.add("is-lightbox-open");
    document.addEventListener("keydown", onKey);
    closeBtn.focus();
  }

  header.classList.add("is-expandable");
  header.addEventListener("click", (e) => {
    // Only open when clicking the scenic banner itself, never logo/buttons/nav pills
    if (e.target.closest("a, button, nav, .site-nav, .site-logo-link, .header-home-chip, .stream-player")) return;
    openLightbox();
  });
}

export function initHeaderWater() {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const img = new Image();
  img.decoding = "async";

  img.onload = () => {
    let headerWater = null;
    if (!reducedMotion) {
      const canvas = document.createElement("canvas");
      canvas.className = "header-water-canvas";
      canvas.setAttribute("aria-hidden", "true");
      header.insertBefore(canvas, header.firstChild);

      headerWater = createWaterRenderer(canvas, img, { focusY: 0.74, vignette: true });
      if (headerWater) {
        requestAnimationFrame(() => canvas.classList.add("is-ready"));
      } else {
        canvas.remove();
      }
    }
    setupMemorialLightbox(header, img, reducedMotion, headerWater);
  };

  img.onerror = () => {
    setupMemorialLightbox(header, null, true, null);
  };
  img.src = IMG_SRC;
}
