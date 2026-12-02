// Subtle flowing-water cinemagraph for the Giethoorn canal banner (WebGL)
// + peaceful full-photo memorial lightbox when clicking the banner background.

const IMG_SRC = "assets/images/header-banner.jpg";
const IMG_NODUCK_SRC = "assets/images/header-banner-noduck.jpg";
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
uniform float uDuckCalm;   // 1.0 when original static duck is shown, 0.0 when animated ducks are active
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
    // Calm the tiny spot around the original static duck at (0.498, 0.664) when active
    vec2 duckD = (uv - vec2(0.498, 0.664)) * vec2(1.0, 1.8);
    float duckCalm = mix(1.0, smoothstep(0.012, 0.036, length(duckD)), uDuckCalm);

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

function canalLeftEdge(y) {
  const t = Math.max(0, Math.min(1, (y - 0.586) / 0.414));
  return 0.34 + (0.315 - 0.34) * t;
}

function canalRightEdge(y) {
  if (y < 0.626) return 0.54;
  const t = Math.max(0, Math.min(1, (y - 0.626) / 0.374));
  return 0.54 + (0.716 - 0.54) * t;
}

// Shared gentle swimming simulation for 1 mother duck + 2 continuously-steered ducklings
function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function createDuckSimulation() {
  const state = {
    x: 0.498,
    y: 0.664,
    vx: -0.006,
    vy: 0.0025,
    heading: 2.75,
    speed: 0.007,
    facing: Math.cos(2.75),
    targetX: 0.42,
    targetY: 0.74,
    pauseTimer: 0,
    waypointCount: 0,
    ducklings: [
      { x: 0.522, y: 0.656, vx: -0.005, vy: 0.002, heading: 2.75, speed: 0.006, facing: Math.cos(2.75), followDist: 0.025, scale: 0.52, phase: 1.1, bobFreq: 3.3 },
      { x: 0.541, y: 0.651, vx: -0.005, vy: 0.002, heading: 2.75, speed: 0.006, facing: Math.cos(2.75), followDist: 0.019, scale: 0.48, phase: 2.7, bobFreq: 3.7 },
    ],
    wakes: [],
    wakeAcc: 0,
    time: 0,
  };

  function clampToCanal(obj) {
    const safeY = Math.min(0.995, Math.max(0.615, obj.y));
    const minX = canalLeftEdge(safeY) + 0.022;
    const maxX = canalRightEdge(safeY) - 0.022;
    if (obj.x < minX) {
      obj.x = minX;
    } else if (obj.x > maxX) {
      obj.x = maxX;
    }
    if (obj.y < 0.612) {
      obj.y = 0.612;
    } else if (obj.y > 1.05) {
      obj.y = 1.05;
    }
  }

  function pickNextWaypoint() {
    state.waypointCount += 1;
    // Every 4th waypoint, gently drift below the bottom edge (below nav pills) and swim back in
    const dipBelow = state.waypointCount % 4 === 0;
    const ty = dipBelow ? 0.99 + Math.random() * 0.045 : 0.635 + Math.random() * 0.225;
    const clampedY = Math.min(0.99, Math.max(0.61, ty));
    const left = canalLeftEdge(clampedY) + 0.036;
    const right = canalRightEdge(clampedY) - 0.036;
    state.targetX = left + Math.random() * Math.max(0.02, right - left);
    state.targetY = ty;
  }

  function reset() {
    state.x = 0.498;
    state.y = 0.664;
    state.heading = 2.75;
    state.speed = 0.007;
    state.vx = Math.cos(state.heading) * state.speed;
    state.vy = Math.sin(state.heading) * state.speed * 0.72;
    state.facing = Math.cos(state.heading);
    state.targetX = 0.42;
    state.targetY = 0.74;
    state.pauseTimer = 0;
    state.waypointCount = 0;
    state.wakes.length = 0;
    state.wakeAcc = 0;
    state.ducklings[0].x = 0.522;
    state.ducklings[0].y = 0.656;
    state.ducklings[0].heading = 2.75;
    state.ducklings[0].speed = 0.006;
    state.ducklings[0].vx = Math.cos(2.75) * 0.006;
    state.ducklings[0].vy = Math.sin(2.75) * 0.006 * 0.72;
    state.ducklings[0].facing = Math.cos(2.75);
    state.ducklings[1].x = 0.541;
    state.ducklings[1].y = 0.651;
    state.ducklings[1].heading = 2.75;
    state.ducklings[1].speed = 0.006;
    state.ducklings[1].vx = Math.cos(2.75) * 0.006;
    state.ducklings[1].vy = Math.sin(2.75) * 0.006 * 0.72;
    state.ducklings[1].facing = Math.cos(2.75);
  }

  function step(dt) {
    const clampedDt = Math.min(dt, 0.06);
    if (clampedDt <= 0) return;
    state.time += clampedDt;

    if (state.pauseTimer > 0) {
      state.pauseTimer -= clampedDt;
      state.speed *= Math.pow(0.28, clampedDt);
    } else {
      const dx = state.targetX - state.x;
      const dy = state.targetY - state.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 0.018) {
        state.pauseTimer = state.y > 0.95 ? 0.5 + Math.random() * 0.7 : 0.9 + Math.random() * 1.8;
        pickNextWaypoint();
      } else {
        const desiredHeading = Math.atan2(dy / 0.72, dx);
        const diff = normalizeAngle(desiredHeading - state.heading);
        // Smooth circular turning (max ~0.85 rad/s => gentle curved arc, never instant 180 flip)
        const maxTurn = 0.85 * clampedDt;
        const turn = Math.max(-maxTurn, Math.min(maxTurn, diff * Math.min(1, clampedDt * 2.2)));
        state.heading = normalizeAngle(state.heading + turn);

        const turnSlowdown = 0.55 + 0.45 * Math.max(0, Math.cos(diff));
        const desiredSpeed = 0.0115 * turnSlowdown;
        const speedLerp = 1 - Math.exp(-clampedDt * 2.0);
        state.speed += (desiredSpeed - state.speed) * speedLerp;
      }
    }

    state.vx = Math.cos(state.heading) * state.speed;
    state.vy = Math.sin(state.heading) * state.speed * 0.72;
    state.x += state.vx * clampedDt;
    state.y += state.vy * clampedDt;
    clampToCanal(state);
    state.facing = Math.cos(state.heading);

    // Continuous circular steering for each trailing duckling
    const t = state.time;
    for (let i = 0; i < state.ducklings.length; i++) {
      const d = state.ducklings[i];
      const leader = i === 0 ? state : state.ducklings[i - 1];
      const swayX = Math.sin(t * 1.35 + d.phase) * 0.0022;
      const swayY = Math.cos(t * 1.15 + d.phase) * 0.0014;
      const dx = leader.x + swayX - d.x;
      const dy = leader.y + swayY - d.y;
      const dist = Math.hypot(dx, dy);

      if (dist > d.followDist) {
        const desiredHeading = Math.atan2(dy / 0.72, dx);
        const diff = normalizeAngle(desiredHeading - d.heading);
        const maxTurn = (1.15 - i * 0.1) * clampedDt;
        const turn = Math.max(-maxTurn, Math.min(maxTurn, diff * Math.min(1, clampedDt * 2.8)));
        d.heading = normalizeAngle(d.heading + turn);

        const pull = Math.min(0.014, (dist - d.followDist) * 1.3 + 0.0025);
        const turnSlowdown = 0.55 + 0.45 * Math.max(0, Math.cos(diff));
        const desiredSpeed = pull * turnSlowdown;
        const speedLerp = 1 - Math.exp(-clampedDt * (2.6 - i * 0.3));
        d.speed += (desiredSpeed - d.speed) * speedLerp;
      } else {
        // Gently align heading with leader while idling
        const diff = normalizeAngle(leader.heading - d.heading);
        const maxTurn = 0.75 * clampedDt;
        d.heading = normalizeAngle(d.heading + Math.max(-maxTurn, Math.min(maxTurn, diff * clampedDt * 1.5)));
        d.speed *= Math.pow(0.22, clampedDt);
      }

      d.vx = Math.cos(d.heading) * d.speed;
      d.vy = Math.sin(d.heading) * d.speed * 0.72;
      d.x += d.vx * clampedDt;
      d.y += d.vy * clampedDt;
      clampToCanal(d);
      d.facing = Math.cos(d.heading);
    }

    // Emit subtle expanding water ripples behind moving mother duck
    const speed = Math.hypot(state.vx, state.vy);
    state.wakeAcc += clampedDt;
    if (speed > 0.0022 && state.wakeAcc > 0.24) {
      state.wakeAcc = 0;
      state.wakes.push({
        x: state.x,
        y: state.y,
        age: 0,
        maxAge: 2.4,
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
    return [
      {
        x: state.x,
        y: state.y,
        heading: state.heading,
        scale: 1.0,
        isDuckling: false,
        bob: Math.sin(t * 2.6) * 0.45,
      },
      ...state.ducklings.map((d) => ({
        x: d.x,
        y: d.y,
        heading: d.heading,
        scale: d.scale,
        isDuckling: true,
        bob: Math.sin(t * d.bobFreq + d.phase) * 0.32,
      })),
    ];
  }

  return { step, getBirds, reset, state };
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

  function drawBird(ctx2d, px, py, lenPx, heading, isDuckling, bob) {
    const r = lenPx * 0.5; // half-length
    const h = lenPx * 0.44;
    const cosH = Math.cos(heading);
    const sinH = Math.sin(heading);
    const absCos = Math.abs(cosH);
    const absSin = Math.abs(sinH);
    const towardCamera = sinH >= 0;

    // 3D-to-2D projection helpers (duck local axes: fwd along beak, lat to duck's right, up vertical)
    const projX = (fwd, lat = 0) => fwd * cosH - lat * sinH;
    const projY = (fwd, up, lat = 0) => up + (fwd * sinH + lat * cosH) * 0.14;

    ctx2d.save();
    ctx2d.translate(px, py + bob);

    if (isDuckling) {
      // --- Volumetric downy duckling (full 360-degree view) ---
      const bodyRx = Math.hypot(r * 0.86 * cosH, r * 0.58 * sinH);
      const bodyRy = h * 0.42;
      const headX = projX(r * 0.52);
      const headY = projY(r * 0.52, -h * 0.56);
      const headRx = Math.hypot(r * 0.36 * cosH, r * 0.33 * sinH);
      const headRy = h * 0.41;

      const drawTail = () => {
        const baseX = projX(-r * 0.7);
        const baseY = projY(-r * 0.7, -h * 0.08);
        const tipX = projX(-r * 1.0);
        const tipY = projY(-r * 1.0, -h * 0.18);
        const halfW = r * 0.18 * absSin + r * 0.06;
        ctx2d.fillStyle = "#7a6639";
        ctx2d.beginPath();
        ctx2d.moveTo(baseX - halfW * 0.6, baseY + h * 0.08);
        ctx2d.lineTo(tipX, tipY);
        ctx2d.lineTo(baseX + halfW * 0.6, baseY - h * 0.08);
        ctx2d.closePath();
        ctx2d.fill();
      };

      const drawBody = () => {
        const bodyGrad = ctx2d.createLinearGradient(0, -h * 0.62, 0, h * 0.22);
        bodyGrad.addColorStop(0, "#b89f63");
        bodyGrad.addColorStop(0.55, "#937c48");
        bodyGrad.addColorStop(1, "#5c4d2d");
        ctx2d.fillStyle = bodyGrad;
        ctx2d.beginPath();
        ctx2d.ellipse(0, -h * 0.14, bodyRx, bodyRy, 0, Math.PI, Math.PI * 2);
        ctx2d.quadraticCurveTo(bodyRx * 0.95, h * 0.18, 0, h * 0.2);
        ctx2d.quadraticCurveTo(-bodyRx * 0.95, h * 0.18, -bodyRx, -h * 0.14);
        ctx2d.closePath();
        ctx2d.fill();

        // Soft dark-olive dorsal down patch
        const patchX = projX(-r * 0.14);
        const patchY = projY(-r * 0.14, -h * 0.32);
        const patchRx = Math.hypot(r * 0.48 * cosH, r * 0.36 * sinH);
        ctx2d.fillStyle = "rgba(74, 60, 34, 0.52)";
        ctx2d.beginPath();
        ctx2d.ellipse(patchX, patchY, patchRx, h * 0.19, -0.08 * cosH, 0, Math.PI * 2);
        ctx2d.fill();
      };

      const drawBill = () => {
        const baseX = projX(r * 0.8);
        const baseY = projY(r * 0.8, -h * 0.52);
        const tipX = projX(r * 1.12);
        const tipY = projY(r * 1.12, -h * 0.47);
        const wHalf = r * 0.11 * absSin + r * 0.03;
        ctx2d.fillStyle = "#594b30";
        ctx2d.beginPath();
        ctx2d.moveTo(baseX - wHalf, baseY - h * 0.07);
        ctx2d.quadraticCurveTo(tipX, tipY - h * 0.07, tipX, tipY);
        ctx2d.quadraticCurveTo(tipX, tipY + h * 0.06, baseX + wHalf, baseY + h * 0.06);
        ctx2d.closePath();
        ctx2d.fill();
      };

      const drawHead = () => {
        const headGrad = ctx2d.createRadialGradient(
          headX - r * 0.05 * cosH,
          headY - h * 0.14,
          r * 0.05,
          headX,
          headY,
          Math.max(headRx, headRy) * 1.15
        );
        headGrad.addColorStop(0, "#cab274");
        headGrad.addColorStop(0.7, "#a38b52");
        headGrad.addColorStop(1, "#7b673b");
        ctx2d.fillStyle = headGrad;
        ctx2d.beginPath();
        ctx2d.ellipse(headX, headY, headRx, headRy, 0, 0, Math.PI * 2);
        ctx2d.fill();

        // Tiny dark cap on crown
        ctx2d.fillStyle = "rgba(68, 54, 30, 0.55)";
        ctx2d.beginPath();
        ctx2d.ellipse(headX - r * 0.03 * cosH, headY - headRy * 0.65, headRx * 0.66, h * 0.13, 0, 0, Math.PI * 2);
        ctx2d.fill();

        // Bilateral glossy dark eyes (visible whenever facing camera)
        const eyeR = Math.max(0.75, r * 0.092);
        for (const side of [-1, 1]) {
          const normalZ = 0.35 * sinH + side * 0.94 * cosH;
          if (normalZ > 0.08) {
            const ex = projX(r * 0.66, side * r * 0.25);
            const ey = projY(r * 0.66, -h * 0.64, side * r * 0.25);
            ctx2d.fillStyle = "#181510";
            ctx2d.beginPath();
            ctx2d.arc(ex, ey, eyeR, 0, Math.PI * 2);
            ctx2d.fill();
          }
        }
      };

      if (towardCamera) {
        drawTail();
        drawBody();
        drawHead();
        drawBill();
      } else {
        drawBill();
        drawHead();
        drawBody();
        drawTail();
      }

      // Delicate pale water meniscus glint matching current projected body width
      ctx2d.strokeStyle = "rgba(232, 242, 236, 0.26)";
      ctx2d.lineWidth = Math.max(0.65, h * 0.06);
      ctx2d.beginPath();
      ctx2d.moveTo(-bodyRx * 0.85, h * 0.13);
      ctx2d.quadraticCurveTo(0, h * 0.21, bodyRx * 0.85, h * 0.12);
      ctx2d.stroke();
    } else {
      // --- Volumetric natural Giethoorn mallard mother duck (full 360-degree view) ---
      const bodyRx = Math.hypot(r * 0.92 * cosH, r * 0.56 * sinH);
      const bodyRy = h * 0.43;
      const headX = projX(r * 0.62);
      const headY = projY(r * 0.62, -h * 0.76);
      const headRx = Math.hypot(r * 0.29 * cosH, r * 0.24 * sinH);
      const headRy = h * 0.27;

      const drawTail = () => {
        const baseX = projX(-r * 0.72);
        const baseY = projY(-r * 0.72, -h * 0.16);
        const tipX = projX(-r * 1.14);
        const tipY = projY(-r * 1.14, -h * 0.34);
        const spread = r * 0.22 * absSin;
        ctx2d.fillStyle = "#362e26";
        ctx2d.beginPath();
        ctx2d.moveTo(baseX - spread, baseY - h * 0.1);
        ctx2d.lineTo(tipX, tipY);
        ctx2d.lineTo(baseX + spread + r * 0.08 * cosH, baseY + h * 0.16);
        ctx2d.closePath();
        ctx2d.fill();

        // Pale tail-covert edge
        ctx2d.fillStyle = "rgba(214, 204, 186, 0.48)";
        ctx2d.beginPath();
        ctx2d.moveTo(projX(-r * 0.85) - spread * 0.6, projY(-r * 0.85, -h * 0.04));
        ctx2d.lineTo(projX(-r * 1.07), projY(-r * 1.07, -h * 0.18));
        ctx2d.lineTo(projX(-r * 0.82) + spread * 0.6, projY(-r * 0.82, h * 0.08));
        ctx2d.closePath();
        ctx2d.fill();
      };

      const drawBody = () => {
        const bodyGrad = ctx2d.createLinearGradient(0, -h * 0.66, 0, h * 0.24);
        bodyGrad.addColorStop(0, "#6d5e4d");
        bodyGrad.addColorStop(0.48, "#4d4236");
        bodyGrad.addColorStop(1, "#2b251f");
        ctx2d.fillStyle = bodyGrad;
        ctx2d.beginPath();
        ctx2d.ellipse(0, -h * 0.14, bodyRx, bodyRy, 0, Math.PI, Math.PI * 2);
        ctx2d.quadraticCurveTo(bodyRx * 0.96, h * 0.18, 0, h * 0.22);
        ctx2d.quadraticCurveTo(-bodyRx * 0.96, h * 0.18, -bodyRx, -h * 0.14);
        ctx2d.closePath();
        ctx2d.fill();

        // Warm chestnut breast tint (front of body)
        if (sinH > -0.65) {
          const breastX = projX(r * 0.44);
          const breastY = projY(r * 0.44, -h * 0.12);
          const breastRx = Math.hypot(r * 0.34 * cosH, r * 0.38 * sinH);
          ctx2d.fillStyle = "rgba(116, 74, 52, 0.56)";
          ctx2d.beginPath();
          ctx2d.ellipse(breastX, breastY, breastRx, h * 0.27, 0.15 * cosH, 0, Math.PI * 2);
          ctx2d.fill();
        }

        // Folded wing / dorsal mantle
        const wingX = projX(-r * 0.14);
        const wingY = projY(-r * 0.14, -h * 0.23);
        const wingRx = Math.hypot(r * 0.56 * cosH, r * 0.42 * sinH);
        const wingGrad = ctx2d.createLinearGradient(wingX - wingRx, -h * 0.45, wingX + wingRx, -h * 0.02);
        wingGrad.addColorStop(0, "rgba(154, 140, 120, 0.58)");
        wingGrad.addColorStop(0.65, "rgba(104, 92, 76, 0.45)");
        wingGrad.addColorStop(1, "rgba(44, 38, 32, 0.5)");
        ctx2d.fillStyle = wingGrad;
        ctx2d.beginPath();
        ctx2d.ellipse(wingX, wingY, wingRx, h * 0.21, -0.06 * cosH, 0, Math.PI * 2);
        ctx2d.fill();
      };

      const drawNeck = () => {
        const botX = projX(r * 0.5);
        const botY = projY(r * 0.5, -h * 0.22);
        const topX = headX;
        const topY = headY + headRy * 0.42;
        const neckHalfW = Math.max(r * 0.16, r * 0.18 * absSin + r * 0.15 * absCos);
        ctx2d.fillStyle = "#22362c";
        ctx2d.beginPath();
        ctx2d.moveTo(botX - neckHalfW * 1.05, botY);
        ctx2d.quadraticCurveTo(
          (botX + topX) * 0.5 - neckHalfW * 0.9,
          (botY + topY) * 0.5,
          topX - neckHalfW * 0.78,
          topY
        );
        ctx2d.lineTo(topX + neckHalfW * 0.78, topY);
        ctx2d.quadraticCurveTo(
          (botX + topX) * 0.5 + neckHalfW * 0.9,
          (botY + topY) * 0.5,
          botX + neckHalfW * 1.05,
          botY
        );
        ctx2d.closePath();
        ctx2d.fill();

        // Subtle white mallard neck collar
        const midX = (botX + topX) * 0.5;
        const midY = (botY + topY) * 0.52;
        ctx2d.strokeStyle = "rgba(235, 232, 224, 0.72)";
        ctx2d.lineWidth = Math.max(0.8, h * 0.08);
        ctx2d.beginPath();
        ctx2d.moveTo(midX - neckHalfW * 0.88, midY - h * 0.02);
        ctx2d.quadraticCurveTo(midX, midY + h * 0.06, midX + neckHalfW * 0.88, midY - h * 0.02);
        ctx2d.stroke();
      };

      const drawBill = () => {
        const baseX = projX(r * 0.84);
        const baseY = projY(r * 0.84, -h * 0.71);
        const tipX = projX(r * 1.22);
        const tipY = projY(r * 1.22, -h * 0.65);
        const halfW = r * 0.13 * absSin + r * 0.02;
        ctx2d.fillStyle = "#b0994d";
        ctx2d.beginPath();
        ctx2d.moveTo(baseX - halfW, baseY - h * 0.08);
        ctx2d.quadraticCurveTo(tipX, tipY - h * 0.09, tipX, tipY);
        ctx2d.quadraticCurveTo(tipX, tipY + h * 0.08, baseX + halfW, baseY + h * 0.07);
        ctx2d.closePath();
        ctx2d.fill();

        // Darker bill tip
        ctx2d.fillStyle = "#5a4d28";
        ctx2d.beginPath();
        ctx2d.arc(projX(r * 1.18), projY(r * 1.18, -h * 0.67), Math.max(0.7, r * 0.055), 0, Math.PI * 2);
        ctx2d.fill();
      };

      const drawHead = () => {
        const headGrad = ctx2d.createRadialGradient(
          headX - r * 0.04 * cosH,
          headY - h * 0.1,
          r * 0.04,
          headX,
          headY,
          Math.max(headRx, headRy) * 1.25
        );
        headGrad.addColorStop(0, "#355a47");
        headGrad.addColorStop(0.6, "#213a2e");
        headGrad.addColorStop(1, "#16261f");
        ctx2d.fillStyle = headGrad;
        ctx2d.beginPath();
        ctx2d.ellipse(headX, headY, headRx, headRy, 0, 0, Math.PI * 2);
        ctx2d.fill();

        // Bilateral glossy dark eyes + pinpoint light catch
        const eyeR = Math.max(0.85, r * 0.068);
        for (const side of [-1, 1]) {
          const normalZ = 0.35 * sinH + side * 0.94 * cosH;
          if (normalZ > 0.08) {
            const eyeX = projX(r * 0.72, side * r * 0.2);
            const eyeY = projY(r * 0.72, -h * 0.8, side * r * 0.2);
            ctx2d.fillStyle = "#111210";
            ctx2d.beginPath();
            ctx2d.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
            ctx2d.fill();
            ctx2d.fillStyle = "rgba(255, 255, 255, 0.75)";
            ctx2d.beginPath();
            ctx2d.arc(eyeX + eyeR * 0.28, eyeY - eyeR * 0.28, eyeR * 0.35, 0, Math.PI * 2);
            ctx2d.fill();
          }
        }
      };

      if (towardCamera) {
        drawTail();
        drawBody();
        drawNeck();
        drawHead();
        drawBill();
      } else {
        drawBill();
        drawHead();
        drawNeck();
        drawBody();
        drawTail();
      }

      // Delicate pale water meniscus glint matching current projected body width
      ctx2d.strokeStyle = "rgba(232, 242, 236, 0.26)";
      ctx2d.lineWidth = Math.max(0.65, h * 0.06);
      ctx2d.beginPath();
      ctx2d.moveTo(-bodyRx * 0.85, h * 0.13);
      ctx2d.quadraticCurveTo(0, h * 0.21, bodyRx * 0.85, h * 0.12);
      ctx2d.stroke();
    }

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
      const rx = (0.0065 + progress * 0.021) * pxPerImgU * persp;
      const ry = rx * 0.36;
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
      if (by < -32 || by > rect.height + 32) continue;
      // Ducklings (~0.52x / 0.48x) match the original static duck size (~0.009 * pxPerImgU),
      // and the mother duck is ~2x larger with gentle perspective scaling by depth.
      const depth = Math.max(0, Math.min(1, (b.y - 0.586) / 0.414));
      const persp = 0.88 + 0.52 * depth;
      const motherBase = Math.max(15.5, 0.0175 * pxPerImgU);
      const lenPx = motherBase * persp * b.scale;
      drawBird(ctx, bx, by, lenPx, b.heading, b.isDuckling, b.bob);
    }

    ctx.restore();
  }

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return { render, clear };
}

function createWaterRenderer(canvas, img, { focusY = 0.74, vignette = true, duckCalm = true, onFrame = null } = {}) {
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
  const uDuckCalm = gl.getUniformLocation(prog, "uDuckCalm");

  gl.uniform2f(uImgSize, img.naturalWidth, img.naturalHeight);
  gl.uniform1f(uFocusY, focusY);
  gl.uniform1f(uVignette, vignette ? 1.0 : 0.0);
  gl.uniform1f(uDuckCalm, duckCalm ? 1.0 : 0.0);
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

  function onContextLost(e) {
    e.preventDefault();
    stop();
    canvas.classList.remove("is-ready");
  }
  canvas.addEventListener("webglcontextlost", onContextLost);

  resize();
  start();

  function setTexture(newImg, nextDuckCalm) {
    if (!newImg || !newImg.complete || !newImg.naturalWidth || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, newImg);
    gl.uniform2f(uImgSize, newImg.naturalWidth, newImg.naturalHeight);
    gl.uniform1f(uDuckCalm, nextDuckCalm ? 1.0 : 0.0);
  }

  return {
    pause() { stop(); },
    resume() { if (!gl.isContextLost()) start(); },
    setTexture,
    destroy() {
      stop();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      if (!gl.isContextLost()) {
        gl.deleteTexture(tex);
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    },
  };
}

function setupMemorialLightbox(header, getActiveImg, isDucksActive, reducedMotion, headerWater, duckSim) {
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
    const ducksOn = isDucksActive();
    const activeImg = getActiveImg();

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
    fullImg.src = ducksOn ? IMG_NODUCK_SRC : IMG_SRC;
    fullImg.alt = "חיטהורן - תמונת השער של האתר";
    media.appendChild(fullImg);

    if (!reducedMotion && activeImg && activeImg.complete && activeImg.naturalWidth > 0) {
      const c = document.createElement("canvas");
      c.className = "banner-lightbox-water";
      c.setAttribute("aria-hidden", "true");
      media.appendChild(c);

      let ducksOverlay = null;
      if (ducksOn && duckSim) {
        const ducksCanvas = document.createElement("canvas");
        ducksCanvas.className = "banner-lightbox-ducks";
        ducksCanvas.setAttribute("aria-hidden", "true");
        media.appendChild(ducksCanvas);
        ducksOverlay = createDucksOverlay(ducksCanvas, activeImg, duckSim, { focusY: -1.0 });
      }

      requestAnimationFrame(() => {
        if (!modal) return;
        modalWater = createWaterRenderer(c, activeImg, {
          focusY: -1.0,
          vignette: false,
          duckCalm: !ducksOn,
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
    if (e.target.closest("a, button, nav, .site-nav, .site-logo-link, .header-home-chip, .stream-player")) return;
    openLightbox();
  });
}

function wireSecretCopyrightTrigger(onToggle) {
  const copyrightEl = document.querySelector(".site-footer .copyright");
  if (!copyrightEl || copyrightEl.querySelector(".secret-ducks-trigger")) return;

  const text = copyrightEl.textContent || "";
  const idx = text.lastIndexOf("©");
  if (idx === -1) return;

  const before = text.slice(0, idx);
  const after = text.slice(idx + 1);
  copyrightEl.textContent = "";
  copyrightEl.appendChild(document.createTextNode(before));

  const trigger = document.createElement("span");
  trigger.className = "secret-ducks-trigger";
  trigger.setAttribute("role", "button");
  trigger.setAttribute("tabindex", "0");
  trigger.setAttribute("aria-pressed", "false");
  trigger.textContent = "©";

  const activate = (e) => {
    e.preventDefault();
    const nextState = onToggle();
    trigger.setAttribute("aria-pressed", String(Boolean(nextState)));
  };

  trigger.addEventListener("click", activate);
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") activate(e);
  });

  copyrightEl.appendChild(trigger);
  if (after) copyrightEl.appendChild(document.createTextNode(after));
}

export function initHeaderWater() {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const img = new Image();
  img.decoding = "async";

  let noduckImg = null;
  let ducksActive = false;
  let ducksReady = false;
  let headerWater = null;
  let ducksOverlay = null;
  const duckSim = !reducedMotion ? createDuckSimulation() : null;

  function loadNoDuckImage(cb) {
    if (noduckImg && noduckImg.complete && noduckImg.naturalWidth > 0) {
      cb(noduckImg);
      return;
    }
    if (!noduckImg) {
      noduckImg = new Image();
      noduckImg.decoding = "async";
      noduckImg.src = IMG_NODUCK_SRC;
    }
    noduckImg.addEventListener("load", () => cb(noduckImg), { once: true });
  }

  function toggleDucks() {
    if (reducedMotion || !headerWater || !duckSim) return false;
    ducksActive = !ducksActive;
    if (ducksActive) {
      ducksReady = false;
      duckSim.reset();
      loadNoDuckImage((cleanImg) => {
        if (!ducksActive) return;
        headerWater.setTexture(cleanImg, false);
        ducksReady = true;
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      ducksReady = false;
      headerWater.setTexture(img, true);
      ducksOverlay?.clear();
    }
    return ducksActive;
  }

  img.onload = () => {
    if (!reducedMotion) {
      const canvas = document.createElement("canvas");
      canvas.className = "header-water-canvas";
      canvas.setAttribute("aria-hidden", "true");
      header.insertBefore(canvas, header.firstChild);

      const ducksCanvas = document.createElement("canvas");
      ducksCanvas.className = "header-ducks-canvas";
      ducksCanvas.setAttribute("aria-hidden", "true");
      header.insertBefore(ducksCanvas, canvas.nextSibling);

      ducksOverlay = createDucksOverlay(ducksCanvas, img, duckSim, { focusY: 0.74 });

      headerWater = createWaterRenderer(canvas, img, {
        focusY: 0.74,
        vignette: true,
        duckCalm: true,
        onFrame: (dt) => {
          if (!ducksActive || !ducksReady) return;
          duckSim.step(dt);
          ducksOverlay?.render();
        },
      });
      if (headerWater) {
        requestAnimationFrame(() => canvas.classList.add("is-ready"));
      } else {
        canvas.remove();
        ducksCanvas.remove();
        ducksOverlay = null;
      }
    }

    wireSecretCopyrightTrigger(toggleDucks);
    setupMemorialLightbox(
      header,
      () => (ducksActive && noduckImg && noduckImg.complete ? noduckImg : img),
      () => ducksActive && ducksReady,
      reducedMotion,
      headerWater,
      duckSim
    );
  };

  img.onerror = () => {
    setupMemorialLightbox(header, () => null, () => false, true, null, null);
  };
  img.src = IMG_SRC;
}
