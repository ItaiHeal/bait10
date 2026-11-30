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
    float strength = mask * mix(0.35, 1.0, depth);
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

function canalLeftEdge(y) {
  const t = Math.max(0, Math.min(1, (y - 0.586) / 0.414));
  return 0.34 + (0.315 - 0.34) * t;
}

function canalRightEdge(y) {
  if (y < 0.626) return 0.54;
  const t = Math.max(0, Math.min(1, (y - 0.626) / 0.374));
  return 0.54 + (0.716 - 0.54) * t;
}

// Shared gentle swimming simulation for 1 mother duck + 2 trailing ducklings
function createDuckSimulation() {
  const state = {
    x: 0.47,
    y: 0.72,
    vx: 0.008,
    vy: 0.002,
    heading: 0.2,
    facing: 1, // +1 right, -1 left
    targetX: 0.53,
    targetY: 0.78,
    pauseTimer: 0,
    waypointCount: 0,
    trail: [],
    wakes: [],
    wakeAcc: 0,
    time: 0,
  };

  // Seed initial trail behind mother so ducklings start naturally in formation
  for (let i = 0; i < 60; i++) {
    state.trail.push({
      x: state.x - i * 0.00085,
      y: state.y - i * 0.00018,
      facing: 1,
    });
  }

  function pickNextWaypoint() {
    state.waypointCount += 1;
    // Every 4th waypoint, gently drift below the bottom edge (below nav pills) and swim back in
    const dipBelow = state.waypointCount % 4 === 0;
    let ty;
    if (dipBelow) {
      ty = 0.99 + Math.random() * 0.045;
    } else {
      ty = 0.635 + Math.random() * 0.225; // mostly visible in frame [0.635..0.86]
    }
    const clampedY = Math.min(0.99, Math.max(0.61, ty));
    const left = canalLeftEdge(clampedY) + 0.032;
    const right = canalRightEdge(clampedY) - 0.032;
    state.targetX = left + Math.random() * Math.max(0.02, right - left);
    state.targetY = ty;
  }

  function step(dt) {
    const clampedDt = Math.min(dt, 0.08);
    state.time += clampedDt;

    if (state.pauseTimer > 0) {
      state.pauseTimer -= clampedDt;
      state.vx *= Math.pow(0.25, clampedDt);
      state.vy *= Math.pow(0.25, clampedDt);
    } else {
      const dx = state.targetX - state.x;
      const dy = state.targetY - state.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 0.014) {
        // Brief calm float before choosing next direction (shorter if dipped below edge)
        state.pauseTimer = state.y > 0.95 ? 0.6 + Math.random() * 0.8 : 1.0 + Math.random() * 2.2;
        pickNextWaypoint();
      } else {
        const desiredSpeed = 0.0115;
        const desiredVx = (dx / dist) * desiredSpeed;
        const desiredVy = (dy / dist) * desiredSpeed * 0.72;
        const steer = 1 - Math.exp(-clampedDt * 1.4);
        state.vx += (desiredVx - state.vx) * steer;
        state.vy += (desiredVy - state.vy) * steer;
      }
    }

    state.x += state.vx * clampedDt;
    state.y += state.vy * clampedDt;

    // Softly keep inside canal banks
    const safeY = Math.min(0.995, Math.max(0.615, state.y));
    const minX = canalLeftEdge(safeY) + 0.022;
    const maxX = canalRightEdge(safeY) - 0.022;
    if (state.x < minX) {
      state.x = minX;
      state.vx = Math.abs(state.vx) * 0.5;
    } else if (state.x > maxX) {
      state.x = maxX;
      state.vx = -Math.abs(state.vx) * 0.5;
    }
    if (state.y < 0.612) {
      state.y = 0.612;
      state.vy = Math.abs(state.vy) * 0.5;
    } else if (state.y > 1.05) {
      state.y = 1.05;
      state.vy = -Math.abs(state.vy) * 0.5;
    }

    const speed = Math.hypot(state.vx, state.vy);
    if (speed > 0.0012) {
      state.heading = Math.atan2(state.vy, state.vx);
      if (Math.abs(state.vx) > 0.0015) {
        state.facing = state.vx >= 0 ? 1 : -1;
      }
    }

    // Record trail point when moved enough
    const head = state.trail[0];
    if (!head || Math.hypot(state.x - head.x, state.y - head.y) > 0.0014) {
      state.trail.unshift({ x: state.x, y: state.y, facing: state.facing });
      if (state.trail.length > 90) state.trail.pop();
    }

    // Emit subtle V-wake ripples behind moving mother duck
    state.wakeAcc += clampedDt;
    if (speed > 0.0025 && state.wakeAcc > 0.24) {
      state.wakeAcc = 0;
      state.wakes.push({
        x: state.x,
        y: state.y,
        age: 0,
        maxAge: 2.2,
      });
      if (state.wakes.length > 18) state.wakes.shift();
    }
    for (let i = state.wakes.length - 1; i >= 0; i--) {
      state.wakes[i].age += clampedDt;
      if (state.wakes[i].age >= state.wakes[i].maxAge) {
        state.wakes.splice(i, 1);
      }
    }
  }

  function getBirds() {
    const t = state.time;
    const d1 = state.trail[Math.min(14, state.trail.length - 1)] || state;
    const d2 = state.trail[Math.min(26, state.trail.length - 1)] || state;
    return [
      {
        x: state.x,
        y: state.y,
        facing: state.facing,
        scale: 1.0,
        isDuckling: false,
        bob: Math.sin(t * 2.6) * 0.45,
      },
      {
        x: d1.x + Math.sin(t * 1.9 + 1.1) * 0.0018,
        y: d1.y + Math.cos(t * 1.7) * 0.0012,
        facing: d1.facing,
        scale: 0.5,
        isDuckling: true,
        bob: Math.sin(t * 3.4 + 1.2) * 0.35,
      },
      {
        x: d2.x + Math.sin(t * 2.1 + 2.7) * 0.0022,
        y: d2.y + Math.cos(t * 1.5 + 1.8) * 0.0014,
        facing: d2.facing,
        scale: 0.45,
        isDuckling: true,
        bob: Math.sin(t * 3.7 + 2.5) * 0.35,
      },
    ];
  }

  return { step, getBirds, state };
}

function createDucksOverlay(canvas, img, sim, { focusY = 0.74 } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const imgAR = img.naturalWidth / Math.max(1, img.naturalHeight);

  function getTransform(cw, ch) {
    if (focusY < 0) {
      return {
        toPx: (u, v) => [u * cw, v * ch],
        pxPerImgU: cw,
      };
    }
    const canvasAR = cw / Math.max(1, ch);
    if (canvasAR > imgAR) {
      const visH = imgAR / canvasAR;
      const startY = (1 - visH) * focusY;
      return {
        toPx: (u, v) => [u * cw, ((v - startY) / visH) * ch],
        pxPerImgU: cw,
      };
    }
    const visW = canvasAR / imgAR;
    const startX = (1 - visW) * 0.5;
    return {
      toPx: (u, v) => [((u - startX) / visW) * cw, v * ch],
      pxPerImgU: cw / visW,
    };
  }

  function drawBird(ctx2d, px, py, lenPx, facing, isDuckling, bob) {
    const r = lenPx * 0.5; // half-length
    const h = lenPx * 0.42;

    ctx2d.save();
    ctx2d.translate(px, py + bob);
    ctx2d.scale(facing, 1);

    // 1. Subtle rippled water reflection underneath
    ctx2d.save();
    ctx2d.globalAlpha = 0.22;
    ctx2d.fillStyle = isDuckling ? "#3e3726" : "#1f201b";
    ctx2d.beginPath();
    ctx2d.ellipse(0, h * 0.55, r * 0.95, h * 0.48, 0, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();

    // 2. Soft waterline contact shadow
    ctx2d.save();
    ctx2d.globalAlpha = 0.28;
    ctx2d.fillStyle = "#161914";
    ctx2d.beginPath();
    ctx2d.ellipse(0, h * 0.14, r * 1.05, h * 0.24, 0, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.restore();

    // 3. Body (photorealistic muted mallard / duckling tones)
    const bodyGrad = ctx2d.createLinearGradient(0, -h * 0.7, 0, h * 0.25);
    if (isDuckling) {
      bodyGrad.addColorStop(0, "#8f7b52");
      bodyGrad.addColorStop(0.55, "#74623f");
      bodyGrad.addColorStop(1, "#4e422b");
    } else {
      bodyGrad.addColorStop(0, "#5c5042");
      bodyGrad.addColorStop(0.55, "#42392f");
      bodyGrad.addColorStop(1, "#2a241e");
    }
    ctx2d.fillStyle = bodyGrad;
    ctx2d.beginPath();
    ctx2d.moveTo(-r * 1.05, -h * 0.12); // tail tip
    ctx2d.quadraticCurveTo(-r * 0.45, -h * 0.65, r * 0.35, -h * 0.45); // back
    ctx2d.quadraticCurveTo(r * 0.85, -h * 0.3, r * 0.82, h * 0.1); // chest
    ctx2d.quadraticCurveTo(0, h * 0.22, -r * 0.88, h * 0.1); // waterline
    ctx2d.closePath();
    ctx2d.fill();

    // Subtle wing highlight
    if (!isDuckling) {
      ctx2d.fillStyle = "rgba(145, 132, 114, 0.38)";
      ctx2d.beginPath();
      ctx2d.ellipse(-r * 0.12, -h * 0.2, r * 0.48, h * 0.18, -0.08, 0, Math.PI * 2);
      ctx2d.fill();
    }

    // 4. Neck & Head
    ctx2d.fillStyle = isDuckling ? "#9a8559" : "#2b382f";
    ctx2d.beginPath();
    ctx2d.ellipse(r * 0.64, -h * 0.62, r * 0.34, h * 0.42, -0.12, 0, Math.PI * 2);
    ctx2d.fill();

    // Tiny beak
    ctx2d.fillStyle = isDuckling ? "#5a4d34" : "#968249";
    ctx2d.beginPath();
    ctx2d.moveTo(r * 0.9, -h * 0.68);
    ctx2d.lineTo(r * 1.24, -h * 0.56);
    ctx2d.lineTo(r * 0.88, -h * 0.46);
    ctx2d.closePath();
    ctx2d.fill();

    ctx2d.restore();
  }

  function render() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const { toPx, pxPerImgU } = getTransform(rect.width, rect.height);

    // Clip strictly to the Giethoorn canal banks (matching canalMask in shader)
    ctx.save();
    ctx.beginPath();
    const poly = [
      [0.34, 0.592],
      [0.54, 0.592],
      [0.54, 0.626],
      [0.716, 1.0],
      [0.315, 1.0],
    ];
    poly.forEach(([u, v], idx) => {
      const [x, y] = toPx(u, v);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.clip();

    // Draw faint expanding water wake rings
    for (const wake of sim.state.wakes) {
      const progress = wake.age / wake.maxAge;
      const alpha = (1 - progress) * 0.16;
      if (alpha <= 0.005) continue;
      const [wx, wy] = toPx(wake.x, wake.y);
      const depth = Math.max(0, Math.min(1, (wake.y - 0.586) / 0.414));
      const persp = 0.88 + 0.52 * depth;
      const rx = (0.004 + progress * 0.014) * pxPerImgU * persp;
      const ry = rx * 0.34;
      ctx.strokeStyle = `rgba(235, 244, 240, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(wx, wy + 1.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw birds back-to-front by y so nearer birds overlap farther ones
    const birds = sim.getBirds().sort((a, b) => a.y - b.y);
    for (const b of birds) {
      const [bx, by] = toPx(b.x, b.y);
      if (by < -24 || by > rect.height + 24) continue;
      // Exact size reference: original duck at y=0.664 was ~0.0085 of image width
      const depth = Math.max(0, Math.min(1, (b.y - 0.586) / 0.414));
      const persp = 0.88 + 0.52 * depth;
      const lenPx = Math.max(5.5, 0.009 * pxPerImgU * persp * b.scale);
      drawBird(ctx, bx, by, lenPx, b.facing, b.isDuckling, b.bob);
    }

    ctx.restore();
  }

  return { render };
}

function createWaterRenderer(canvas, img, { focusY = 0.74, vignette = true, onFrame = null } = {}) {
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
  let lastTs = startTs;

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
    const dt = Math.max(0, (now - lastTs) * 0.001);
    lastTs = now;
    gl.uniform1f(uTime, (now - startTs) * 0.001);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (onFrame) onFrame(dt);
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

function setupMemorialLightbox(header, loadedImg, reducedMotion, headerWater, duckSim) {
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

      const ducksCanvas = document.createElement("canvas");
      ducksCanvas.className = "banner-lightbox-ducks";
      ducksCanvas.setAttribute("aria-hidden", "true");
      media.appendChild(ducksCanvas);

      const ducksOverlay = duckSim
        ? createDucksOverlay(ducksCanvas, loadedImg, duckSim, { focusY: -1.0 })
        : null;

      requestAnimationFrame(() => {
        if (!modal) return;
        modalWater = createWaterRenderer(c, loadedImg, {
          focusY: -1.0,
          vignette: false,
          onFrame: ducksOverlay
            ? (dt) => {
                duckSim.step(dt);
                ducksOverlay.render();
              }
            : null,
        });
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
    const duckSim = !reducedMotion ? createDuckSimulation() : null;
    if (!reducedMotion) {
      const canvas = document.createElement("canvas");
      canvas.className = "header-water-canvas";
      canvas.setAttribute("aria-hidden", "true");
      header.insertBefore(canvas, header.firstChild);

      const ducksCanvas = document.createElement("canvas");
      ducksCanvas.className = "header-ducks-canvas";
      ducksCanvas.setAttribute("aria-hidden", "true");
      header.insertBefore(ducksCanvas, canvas.nextSibling);

      const ducksOverlay = createDucksOverlay(ducksCanvas, img, duckSim, { focusY: 0.74 });

      headerWater = createWaterRenderer(canvas, img, {
        focusY: 0.74,
        vignette: true,
        onFrame: ducksOverlay
          ? (dt) => {
              duckSim.step(dt);
              ducksOverlay.render();
            }
          : null,
      });
      if (headerWater) {
        requestAnimationFrame(() => canvas.classList.add("is-ready"));
      } else {
        canvas.remove();
        ducksCanvas.remove();
      }
    }
    setupMemorialLightbox(header, img, reducedMotion, headerWater, duckSim);
  };

  img.onerror = () => {
    setupMemorialLightbox(header, null, true, null);
  };
  img.src = IMG_SRC;
}
