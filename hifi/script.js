// ============ Frog cursor ============
// A frog follows the mouse. It faces the direction of travel and shows the
// "sitting" gif when the pointer is idle. On touch screens it follows the
// finger while pressed and stays where the finger lifts, like a parked mouse.
const cursor = document.getElementById("frogCursor");

if (cursor) {
  const IDLE_GIF = 'url("assets/cursor-stationary.gif")';
  const MOVE_GIF = 'url("assets/cursor-left.gif")';
  const TOUCH_LIFT = 70; // px above the fingertip so the finger doesn't hide it
  let idleTimer;
  let lastTouchX = null;

  const moveFrog = (x, y, dx) => {
    cursor.style.opacity = "1";
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;

    // face the direction of horizontal travel
    if (dx > 0) {
      cursor.style.transform = "translate(-50%, -50%) scaleX(-1)";
    } else if (dx < 0) {
      cursor.style.transform = "translate(-50%, -50%) scaleX(1)";
    }

    if (cursor.style.backgroundImage !== MOVE_GIF) {
      cursor.style.backgroundImage = MOVE_GIF;
    }

    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      cursor.style.backgroundImage = IDLE_GIF;
    }, 150);
  };

  // Mouse, trackpad and pen only: touch is handled below, and the emulated
  // mouse events browsers send after a tap would yank the frog onto the finger.
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    moveFrog(event.clientX, event.clientY, event.movementX);
  });

  // Touch events (not pointer events) because they keep firing while the
  // finger scrolls the page, so the frog can ride along.
  const followFinger = (event) => {
    const touch = event.touches[0];
    if (!touch) return;
    const dx = lastTouchX === null ? 0 : touch.clientX - lastTouchX;
    lastTouchX = touch.clientX;
    moveFrog(touch.clientX, touch.clientY - TOUCH_LIFT, dx);
  };

  document.addEventListener(
    "touchstart",
    (event) => {
      lastTouchX = null;
      followFinger(event);
    },
    { passive: true }
  );
  document.addEventListener("touchmove", followFinger, { passive: true });
}

// ============ Ostrich entrance ============
// The entrance gif plays once and holds its last frame, which is identical to
// the blink gif's first frame. Swapping late is invisible; swapping early would
// cut the entrance short.
const ostrich = document.getElementById("ostrichImg");

if (ostrich) {
  const BLINK_GIF = "assets/ostrich-blinking.gif";
  const ENTER_MS = 1500; // full length of the entrance gif (pose settles ~1.1s)
  new Image().src = BLINK_GIF; // preload so the swap is instant

  const startBlinking = () => {
    setTimeout(() => {
      ostrich.src = BLINK_GIF;
    }, ENTER_MS);
  };

  if (ostrich.complete) {
    startBlinking();
  } else {
    ostrich.addEventListener("load", startBlinking, { once: true });
  }
}

// ============ Magnifier speech bubble (just for fun) ============
// Hovering (or focusing) the magnifier reveals the ostrich's speech bubble.
// Re-setting the gif src with a cache-busting query restarts its scroll-in.
const magnifier = document.getElementById("magnifierBtn");
const quote = document.getElementById("quote");
const quoteImg = document.getElementById("quoteImg");

if (magnifier && quote && quoteImg) {
  const SCROLL_GIF = "assets/quote-scrolling.gif";
  const IDLE_GIF = "assets/quote-stationary.gif";
  const SCROLL_MS = 1820; // full length of the scroll-in gif (26 frames)
  let swapTimer;

  const showQuote = () => {
    quote.hidden = false;
    // Restart the scroll-in from frame 0 (cache-bust forces a replay).
    quoteImg.src = `${SCROLL_GIF}?t=${Date.now()}`;
    // Once it has played through once, switch to the idle gif so the
    // scroll-in doesn't loop.
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      quoteImg.src = IDLE_GIF;
    }, SCROLL_MS);
  };
  const hideQuote = () => {
    clearTimeout(swapTimer);
    quote.hidden = true;
  };

  magnifier.addEventListener("mouseenter", showQuote);
  magnifier.addEventListener("focus", showQuote);
  magnifier.addEventListener("mouseleave", hideQuote);
  magnifier.addEventListener("blur", hideQuote);
}

// ============ Wavy nav + dock-style hover magnification ============
// Each nav letter becomes its own span so we can (1) offset it along a sine
// wave to echo the band, and (2) scale it based on cursor proximity on hover
// (like the macOS dock). No library needed — just distance math + a falloff.
const navList = document.querySelector(".nav__list");
const navBand = document.querySelector(".nav-band");
const navWave = document.querySelector(".nav-band__wave");

const waveTopPath = document.querySelector(".nav-band__wave--top path");
// The nav band's bottom edge plus every section divider share one shape.
const waveBottomPaths = document.querySelectorAll(
  ".nav-band__wave--bottom path, .section__wave path"
);

// Rebuild a band wave path with a given number of humps so the band can carry
// fewer, gentler waves on narrow screens (and match the text wave exactly).
const buildWavePath = (periods, isTop) => {
  const W = 1440;
  const MID = 40;
  const AMP = 32;
  const step = W / (2 * periods);
  const start = isTop ? `M0,0 L${W},0 L${W},${MID}` : `M0,80 L${W},80 L${W},${MID}`;
  let d = `${start} Q${W - step / 2},${MID + AMP} ${W - step},${MID}`;
  for (let x = W - 2 * step; x >= -0.001; x -= step) {
    d += ` T${Math.round(x)},${MID}`;
  }
  return `${d} Z`;
};

if (navList) {
  // Keep a roughly constant wavelength instead of a fixed number of humps, so
  // narrow screens get fewer, gentler waves. The band SVG and the per-letter
  // text wave are both derived from this, so they always stay in sync.
  const TARGET_WAVELENGTH = 230; // px per wave
  const WAVE_AMP_RATIO = 0.2;
  const DOCK_MAX_SCALE = 1.65; // biggest a letter grows under the cursor
  const DOCK_RANGE = 95; // px of influence on either side of the cursor
  const DOCK_LIFT = 7; // px a magnified letter rises

  const chars = [];

  document.querySelectorAll(".nav__list a").forEach((link) => {
    const label = link.textContent;
    link.setAttribute("aria-label", label);
    link.textContent = "";

    for (const ch of label) {
      const span = document.createElement("span");
      span.className = "nav__char";
      span.setAttribute("aria-hidden", "true");
      span.textContent = ch === " " ? "\u00A0" : ch;
      link.appendChild(span);
      chars.push({ el: span, cx: 0, wx: 0, waveY: 0, waveAngle: 0, isDot: false });
    }
  });

  // Separator dots as real elements so they ride the wave with the letters.
  const items = [...navList.querySelectorAll("li")];
  items.forEach((li, i) => {
    if (i === items.length - 1) return;
    const dot = document.createElement("span");
    dot.className = "nav__dot";
    dot.setAttribute("aria-hidden", "true");
    li.appendChild(dot);
    chars.push({ el: dot, cx: 0, wx: 0, waveY: 0, waveAngle: 0, isDot: true });
  });

  const applyWave = (c) => {
    c.el.style.transform = `translateY(${c.waveY}px) rotate(${c.waveAngle}deg)`;
  };

  // Measure each letter's resting center, then place it on the same wave the
  // band draws. Rotation follows the wave's local slope so the text reads as a
  // curved ribbon that tracks the crests and troughs behind it.
  const layout = () => {
    const band = navBand
      ? navBand.getBoundingClientRect()
      : { left: 0, width: window.innerWidth };
    const width = band.width || window.innerWidth;
    const periods = Math.max(2, Math.round(width / TARGET_WAVELENGTH));
    if (waveTopPath) waveTopPath.setAttribute("d", buildWavePath(periods, true));
    const bottomWave = buildWavePath(periods, false);
    waveBottomPaths.forEach((path) => path.setAttribute("d", bottomWave));
    const waveHeight = navWave ? navWave.getBoundingClientRect().height : 44;
    const omega = (periods * 2 * Math.PI) / width;
    const amp = WAVE_AMP_RATIO * waveHeight;

    chars.forEach((c) => (c.el.style.transform = "none"));
    chars.forEach((c) => {
      const rect = c.el.getBoundingClientRect();
      c.cx = rect.left + rect.width / 2; // viewport x, used by the dock effect
      c.wx = c.cx - band.left; // x within the band, used by the wave
    });
    chars.forEach((c) => {
      c.waveY = -amp * Math.sin(omega * c.wx);
      const slope = -amp * omega * Math.cos(omega * c.wx);
      c.waveAngle = (Math.atan(slope) * 180) / Math.PI;
      applyWave(c);
    });
  };

  const magnify = (pointerX) => {
    chars.forEach((c) => {
      if (c.isDot) {
        applyWave(c);
        return;
      }
      const t = Math.max(0, 1 - Math.abs(pointerX - c.cx) / DOCK_RANGE);
      const eased = t * t * (3 - 2 * t); // smoothstep falloff
      const scale = 1 + (DOCK_MAX_SCALE - 1) * eased;
      const lift = DOCK_LIFT * eased;
      c.el.style.transform = `translateY(${c.waveY - lift}px) rotate(${c.waveAngle}deg) scale(${scale})`;
    });
  };

  const resetMagnify = () => chars.forEach(applyWave);

  // Touch: pressing shows the wave under the finger and dragging sideways
  // sweeps it along (CSS touch-action leaves horizontal drags to us). A drag
  // that ends on a link shouldn't count as tapping it.
  const DRAG_SLOP = 10; // px of travel before a touch counts as a drag
  let touchStartX = 0;
  let touchDragged = false;

  navList.addEventListener("pointerdown", (e) => {
    touchDragged = false;
    if (e.pointerType !== "touch") return;
    touchStartX = e.clientX;
    magnify(e.clientX);
  });

  navList.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" && Math.abs(e.clientX - touchStartX) > DRAG_SLOP) {
      touchDragged = true;
    }
    magnify(e.clientX);
  });

  navList.addEventListener("pointerleave", resetMagnify);
  navList.addEventListener("pointercancel", resetMagnify);

  navList.addEventListener(
    "click",
    (e) => {
      if (touchDragged) {
        e.preventDefault();
        touchDragged = false;
      }
    },
    true
  );

  let resizeRaf;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(layout);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(layout);
  }
  layout();
}

// ============ Mailing list signup (placeholder) ============
// Not wired to a mailing service yet; just stop the page from reloading.
const signupForm = document.getElementById("signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", (event) => event.preventDefault());
}

// ============ Footer year ============
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}
