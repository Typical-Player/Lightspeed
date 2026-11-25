// Animated valley background: Canvas API draws, anime.js drives the motion.
// Reuses `animate` (animaciones.js) and respects the global `motion` setting.
(() => {
  const cv = document.getElementById("bg");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0;

  // Values animated by anime.js; the canvas just reads them every frame.
  const sun = { angle: 0, glow: 0 };
  const pan = { x: 0 }; // horizontal slide offset (px), 0 = at rest
  const clouds = [
    { t: 0.1, y: 0.14, s: 1.0, dur: 90000 },
    { t: 0.45, y: 0.26, s: 0.7, dur: 130000 },
    { t: 0.75, y: 0.1, s: 0.85, dur: 110000 },
    { t: 0.3, y: 0.34, s: 0.55, dur: 160000 },
  ];
  const HILLS = [
    { base: 0.62, amp: 0.07, freq: 1.3, phase: 0.5, color: "#9bd3a0" },
    { base: 0.72, amp: 0.06, freq: 1.9, phase: 2.0, color: "#6fbb7c" },
    { base: 0.84, amp: 0.05, freq: 2.4, phase: 4.1, color: "#3f9a5a" },
  ];

  const anims = [
    animate(sun, { angle: 360, duration: 60000, ease: "linear", loop: true }),
    animate(sun, { glow: [0, 1], duration: 3000, ease: "inOutSine", loop: true, alternate: true }),
    ...clouds.map((c) =>
      animate(c, { t: [c.t, c.t + 1], duration: c.dur, ease: "linear", loop: true }),
    ),
  ];

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = innerWidth;
    H = innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function drawSun() {
    const x = W * 0.8 + pan.x * 0.25, y = H * 0.2, r = Math.min(W, H) * 0.07;
    const halo = ctx.createRadialGradient(x, y, r, x, y, r * (2.4 + sun.glow * 0.5));
    halo.addColorStop(0, "rgba(255,210,63,0.55)");
    halo.addColorStop(1, "rgba(255,210,63,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((sun.angle * Math.PI) / 180);
    ctx.strokeStyle = "#ffb703";
    ctx.lineWidth = Math.max(4, r * 0.14);
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const long = i % 2 ? 1.55 : 1.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25);
      ctx.lineTo(Math.cos(a) * r * long, Math.sin(a) * r * long);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = "#ffd23f";
    ctx.strokeStyle = "#172033";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawCloud(c) {
    const u = 140 * c.s;
    const x = ((c.t % 1) * (W + u * 4)) - u * 2 + pan.x * 0.5;
    const y = c.y * H;
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#172033";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, u * 0.28, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(x + u * 0.3, y - u * 0.18, u * 0.3, Math.PI, Math.PI * 2);
    ctx.arc(x + u * 0.62, y - u * 0.02, u * 0.24, Math.PI * 1.3, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawHill(h) {
    ctx.fillStyle = h.color;
    const f = [0.6, 0.8, 1][HILLS.indexOf(h)];
    ctx.save();
    ctx.translate(pan.x * f, 0);
    ctx.beginPath();
    ctx.moveTo(-W, H);
    for (let x = -W; x <= 2 * W; x += 8) {
      const y = H * h.base + Math.sin((x / W) * Math.PI * 2 * h.freq + h.phase) * H * h.amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(2 * W, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.8);
    sky.addColorStop(0, "#8ecbff");
    sky.addColorStop(1, "#e8f5ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    drawSun();
    clouds.forEach(drawCloud);
    HILLS.forEach(drawHill);
  }

  let running = true;
  function frame() {
    // Pause/resume the anime.js animations with the "Animaciones" setting.
    if (motion !== running) {
      running = motion;
      anims.forEach((a) => (running ? a.play() : a.pause()));
    }
    if (running) draw();
    requestAnimationFrame(frame);
  }

  // Called when a game starts: layers come in from the right at different
  // speeds (parallax), then settle.
  window.slideBackground = () =>
    animate(pan, { x: [W, 0], duration: 900, ease: "outCubic" });

  addEventListener("resize", resize);
  resize();
  frame();
})();