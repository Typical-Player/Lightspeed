const { animate, createScope, stagger, utils } = anime;

let scope,
  seen = null,
  prevPhase = null,
  shownPoints = 0;
let motion = localStorage.getItem("motion")
  ? localStorage.getItem("motion") === "on"
  : !matchMedia("(prefers-reduced-motion: reduce)").matches;

function resetMotion() {
  seen = null;
  prevPhase = null;
  shownPoints = 0;
}

function setMotion(on) {
  motion = on;
  localStorage.setItem("motion", on ? "on" : "off");
  resetMotion();
  render(false);
}

function animateScreen(s, entrance) {
  if (scope) scope.revert();
  const before = prevPhase; // phase shown last time, to avoid replaying entrances
  prevPhase = s ? s.phase : null;
  if (!motion) return;
  scope = createScope({ root: app }).add(() => {
    if (settingsOpen || infoOpen) {
      animate(".settings", {
        scale: [0.9, 1],
        opacity: [0, 1],
        duration: 250,
        ease: "outQuad",
      });
    }
    if (settingsOpen)
      animate(".gear", { rotate: [0, 90], duration: 400, ease: "outBack" });
    const screens = {
      move: moveAnimations,
      challenge: challengeAnimations,
      feedback: feedbackAnimations,
      over: overAnimations,
    };
    (s ? screens[s.phase] : startAnimations)(s, entrance, before);
  });
}

function countScore(s) {
  const el = app.querySelector("[data-score]");
  if (!el || shownPoints === s.points[0]) return;
  const counter = { value: shownPoints };
  el.textContent = shownPoints;
  animate(counter, {
    value: s.points[0],
    duration: 700,
    ease: "outQuad",
    onUpdate: () => {
      el.textContent = Math.round(counter.value);
    },
  });
  shownPoints = s.points[0];
}

function startAnimations(_, entrance) {
  animate(".disc", {
    y: [0, -14],
    duration: 1200,
    ease: "inOutSine",
    loop: true,
    alternate: true,
  });
  if (entrance) {
    animate(".title, .menu .btn", {
      opacity: [0, 1],
      delay: stagger(90, { start: 200 }),
      duration: 500,
      ease: "outQuart",
    });
    animate(".title", { y: [24, 0], duration: 600, ease: "outBack" });
  }
}

function moveAnimations(s, _entrance, before) {
  const map = app.querySelector(".map");
  const size = +map.dataset.size;
  const cols = s.layout[0].length;
  const pos = [s.player, ...s.bots];

  if (seen) {
    const gx = (pos[0][1] - seen.pos[0][1]) * size;
    const gy = (pos[0][0] - seen.pos[0][0]) * size;
    if (gx || gy)
      animate(".grid", {
        x: [gx, 0],
        y: [gy, 0],
        duration: 450,
        ease: "outCubic",
      });
    app.querySelectorAll(".tok").forEach((tok) => {
      const id = +tok.dataset.id;
      const dx = (seen.pos[id][1] - pos[id][1]) * size;
      const dy = (seen.pos[id][0] - pos[id][0]) * size;
      if (dx || dy)
        animate(tok, {
          x: [dx, 0],
          y: [dy, 0],
          scale: id ? 1 : [1, 1.3, 1],
          duration: 450,
          ease: "outCubic",
        });
    });
  } else {
    const rows = map.querySelectorAll(".tile").length / cols;
    animate(".tile", {
      scale: [0, 1],
      opacity: [0, 1],
      delay: stagger(12, { grid: [cols, rows], from: "last" }),
      duration: 400,
      ease: "outBack",
    });
  }
  seen = { pos };

  countScore(s);
  animate(".tile.dest", {
    outlineOffset: ["-4px", "-9px"],
    duration: 700,
    ease: "inOutSine",
    loop: true,
    alternate: true,
  });
  if (before !== "move")
    animate(".tutor, .mv", {
      opacity: [0, 1],
      delay: stagger(60),
      duration: 350,
      ease: "outQuad",
    });
  if (before !== "move")
    animate(".tutor .pic, .mv .pic", {
      y: [18, 0],
      delay: stagger(60),
      duration: 450,
      ease: "outBack",
    });
  animate(".mv.sug i", {
    scale: [1, 1.3],
    duration: 600,
    ease: "inOutSine",
    loop: true,
    alternate: true,
  });
}

function challengeAnimations(s) {
  countScore(s);
  if (s.feedback === "retry") {
    animate(".opt.tried .pic", {
      x: [0, -12, 12, -8, 8, 0],
      duration: 450,
      ease: "inOutSine",
    });
    animate(".soft", {
      scale: [0.8, 1],
      opacity: [0, 1],
      duration: 350,
      ease: "outBack",
    });
    return;
  }
  animate(".lockchip", {
    x: [-60, 0],
    opacity: [0, 1],
    duration: 500,
    ease: "outQuart",
  });
  animate(".panel .tile-p, .panel .sym, .panel .slot", {
    scale: [0, 1],
    opacity: [0, 1],
    delay: stagger(70, { start: 150 }),
    duration: 450,
    ease: "outBack",
  });
  animate(".opt", {
    opacity: [0, 1],
    delay: stagger(80, { start: 400 }),
    duration: 300,
    ease: "outQuad",
  });
  animate(".opt .pic", {
    y: [40, 0],
    delay: stagger(80, { start: 400 }),
    duration: 500,
    ease: "outBack",
  });
}

function feedbackAnimations(s) {
  countScore(s);
  if (s.feedback === "ok") {
    animate(".stars .star", {
      scale: [0, 1],
      rotate: [-180, 0],
      delay: stagger(130),
      duration: 800,
      ease: "outElastic(1, .6)",
    });
    animate(".big", {
      y: [-30, 0],
      opacity: [0, 1],
      duration: 500,
      ease: "outBack",
    });
    animate(".slot .check", {
      scale: [0, 1],
      delay: 450,
      duration: 500,
      ease: "outBack",
    });
    animate(".plus", {
      y: [24, 0],
      opacity: [0, 1],
      delay: 600,
      duration: 500,
      ease: "outQuart",
    });
  } else {
    animate(".soft", {
      scale: [0.8, 1],
      opacity: [0, 1],
      duration: 400,
      ease: "outBack",
    });
    animate(".slot.shown", {
      rotateY: [90, 0],
      delay: 250,
      duration: 500,
      ease: "outQuart",
    });
  }
  animate(".btn.go", {
    opacity: [0, 1],
    delay: 700,
    duration: 400,
    ease: "outQuad",
  });
  animate(".btn.go .tile-p", {
    scale: [0, 1],
    delay: 700,
    duration: 500,
    ease: "outBack",
  });
}

function overAnimations(s) {
  animate(".trophy", {
    scale: [0, 1],
    rotate: [-25, 0],
    duration: 1000,
    ease: "outElastic(1, .5)",
  });
  animate(".big, .win", {
    y: [20, 0],
    opacity: [0, 1],
    delay: stagger(120, { start: 300 }),
    duration: 500,
    ease: "outQuart",
  });
  animate(".rk", {
    x: [-80, 0],
    opacity: [0, 1],
    delay: stagger(120, { start: 600 }),
    duration: 500,
    ease: "outBack",
  });
  animate(".btn.go", {
    opacity: [0, 1],
    delay: 1200,
    duration: 400,
    ease: "outQuad",
  });
  if (s.ranking[0].id === 0) confetti();
}

function confetti() {
  for (let i = 0; i < 40; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.background = COLORS[i % COLORS.length];
    app.appendChild(piece);
    animate(piece, {
      x: utils.random(-170, 170),
      y: [-20, utils.random(260, 520)],
      rotate: utils.random(-540, 540),
      opacity: [1, 0],
      duration: utils.random(1200, 2200),
      ease: "outQuad",
      onComplete: () => piece.remove(),
    });
  }
}