// ============ Frog cursor ============
// A frog follows the mouse. It faces the direction of travel and shows the
// "sitting" gif when the pointer is idle. On touch screens it follows the
// finger while pressed and stays where the finger lifts, like a parked mouse.
const cursor = document.getElementById("frogCursor");

if (cursor) {
  const IDLE_GIF = 'url("assets/cursor-stationary.gif")';
  const MOVE_GIF = 'url("assets/cursor-left.gif")';
  const TOUCH_LIFT = 45; // px above the fingertip so the finger doesn't hide it
  let idleTimer;
  let lastTouchX = null;
  let frogX = 0;
  let frogY = 0;
  let facing = 1; // 1 = art's natural (left-facing), -1 = mirrored
  let moving = false;
  let frameQueued = false;
  let overEmbed = false;

  // At most one style write per frame, however fast pointer events arrive.
  const renderFrog = () => {
    frameQueued = false;
    cursor.style.opacity = overEmbed ? "0" : "1";
    cursor.style.transform = `translate3d(${frogX}px, ${frogY}px, 0) translate(-50%, -50%) scaleX(${facing})`;
  };

  const moveFrog = (x, y, dx) => {
    frogX = x;
    frogY = y;
    // face the direction of horizontal travel
    if (dx > 0) facing = -1;
    else if (dx < 0) facing = 1;
    if (!frameQueued) {
      frameQueued = true;
      requestAnimationFrame(renderFrog);
    }

    if (!moving) {
      moving = true;
      cursor.style.backgroundImage = MOVE_GIF;
    }
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      moving = false;
      cursor.style.backgroundImage = IDLE_GIF;
    }, 150);
  };

  // Mouse, trackpad and pen only: touch is handled below, and the emulated
  // mouse events browsers send after a tap would yank the frog onto the finger.
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    // Embeds (the map) swallow pointer events once entered, so the frog would
    // freeze at their edge; hide it until the pointer comes back out.
    overEmbed = event.target.tagName === "IFRAME";
    if (overEmbed) {
      cursor.style.opacity = "0";
      return;
    }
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
// The entrance animation plays once and holds its last frame, which is
// identical to the blink loop's first frame. Swapping late is invisible;
// swapping early would cut the entrance short. Uses whichever format (WebP or
// GIF) the browser picked for the entrance.
const ostrich = document.getElementById("ostrichImg");
const ostrichSource = document.getElementById("ostrichSource");

if (ostrich) {
  const ENTER_MS = 1500; // full length of the entrance animation (pose settles ~1.1s)

  const startBlinking = () => {
    const ext = ostrich.currentSrc.endsWith(".webp") ? "webp" : "gif";
    const blink = new Image();
    // Loaded only after the entrance so it doesn't compete with it, and
    // swapped in only once downloaded so there's never a blank frame. (Not
    // img.decode(): Chrome can leave that promise pending forever.)
    const ready = new Promise((resolve) => {
      blink.onload = blink.onerror = resolve;
    });
    blink.src = `assets/ostrich-blinking.${ext}`;
    const entered = new Promise((resolve) => setTimeout(resolve, ENTER_MS));
    Promise.all([ready, entered]).then(() => {
      if (ostrichSource) ostrichSource.remove();
      ostrich.src = blink.src;
    });
  };

  if (ostrich.complete) {
    startBlinking();
  } else {
    ostrich.addEventListener("load", startBlinking, { once: true });
  }
}

// ============ Magnifier speech bubble (just for fun) ============
// Hovering (or keyboard-focusing) the magnifier reveals the ostrich's speech
// bubble and the glass's mouth starts moving; otherwise the glass is a still
// frame. On touch screens each tap toggles it, and it stays up in between.
// A gif only restarts from frame 0 under a new URL, so both gifs are replayed
// from a fresh blob: URL of an in-memory copy (no network); until that copy is
// ready, a cache-busting query does the same job.
const magnifier = document.getElementById("magnifierBtn");
const quote = document.getElementById("quote");
const quoteImg = document.getElementById("quoteImg");
const glassImg = magnifier && magnifier.querySelector("img");

// Returns a function giving a URL that plays `url` from its first frame.
// The copy is fetched after the page has loaded, so it comes from cache (or
// at least doesn't compete with first paint).
const replayable = (url) => {
  let blob = null;
  let blobUrl = null;
  window.addEventListener(
    "load",
    () => {
      fetch(url)
        .then((res) => (res.ok ? res.blob() : null))
        .then((b) => {
          blob = b;
        })
        .catch(() => {});
    },
    { once: true }
  );
  return () => {
    if (!blob) return `${url}?t=${Date.now()}`;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(blob);
    return blobUrl;
  };
};

if (magnifier && quote && quoteImg && glassImg) {
  const IDLE_GIF = "assets/quote-stationary.gif";
  const SCROLL_MS = 1820; // full length of the scroll-in gif (26 frames)
  // The still is the talking gif's first frame, so the swap is seamless.
  const GLASS_STILL = "assets/magnifying-glass-still.png";
  const freshScrollSrc = replayable("assets/quote-scrolling.gif");
  const freshTalkingSrc = replayable("assets/magnifying-glass.gif");
  let swapTimer;

  window.addEventListener("load", () => (new Image().src = IDLE_GIF), { once: true });

  const showQuote = () => {
    quote.hidden = false;
    magnifier.setAttribute("aria-expanded", "true");
    glassImg.src = freshTalkingSrc();
    quoteImg.src = freshScrollSrc();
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
    magnifier.setAttribute("aria-expanded", "false");
    glassImg.src = GLASS_STILL;
  };

  // Pointer events (not mouse events) so the fake hover browsers fire around a
  // tap can be ignored; otherwise tapping anywhere else would close the bubble.
  let pinned = false;
  let lastPointerType = "";

  const setPinned = (value) => {
    pinned = value;
    magnifier.classList.toggle("is-pinned", pinned);
    if (!pinned) hideQuote();
    else if (quote.hidden) showQuote();
  };

  // Older Safari throws on the unknown selector; treat that as "not keyboard".
  const isKeyboardFocus = () => {
    try {
      return magnifier.matches(":focus-visible");
    } catch {
      return false;
    }
  };

  magnifier.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch") showQuote();
  });
  magnifier.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch" && !pinned) hideQuote();
  });
  magnifier.addEventListener("pointerdown", (e) => {
    lastPointerType = e.pointerType;
  });
  // Touch taps and keyboard presses (Enter/Space, detail 0) toggle; mouse
  // clicks don't, since hover already shows it.
  magnifier.addEventListener("click", (e) => {
    if (lastPointerType === "touch" || e.detail === 0) setPinned(!pinned);
    lastPointerType = "";
  });

  // Keyboard only: some mobile browsers focus the button on tap too.
  magnifier.addEventListener("focus", () => {
    if (isKeyboardFocus() && quote.hidden) showQuote();
  });
  magnifier.addEventListener("blur", () => {
    if (!pinned) hideQuote();
  });
}

// ============ Wavy nav + per-letter bounce ============
// Each nav letter becomes its own span so we can (1) offset it along a sine
// wave to echo the band, and (2) bounce it on its own the moment the pointer
// or finger moves onto it, so sweeping across ticks the letters one by one.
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
  const BOUNCE_SCALE = 1.4; // how big a letter pops at the top of its bounce
  const BOUNCE_LIFT = 10; // px a letter jumps
  const BOUNCE_MS = 380;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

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
      chars.push({ el: span, left: 0, right: 0, wx: 0, waveY: 0, waveAngle: 0, isDot: false });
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
    chars.push({ el: dot, left: 0, right: 0, wx: 0, waveY: 0, waveAngle: 0, isDot: true });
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
      c.left = rect.left; // viewport x bounds, used to find the letter to bounce
      c.right = rect.right;
      c.wx = rect.left + rect.width / 2 - band.left; // x within the band, for the wave
    });
    chars.forEach((c) => {
      c.waveY = -amp * Math.sin(omega * c.wx);
      const slope = -amp * omega * Math.cos(omega * c.wx);
      c.waveAngle = (Math.atan(slope) * 180) / Math.PI;
      applyWave(c);
    });
  };

  // Pop up, squash slightly on the way down, settle back onto the wave.
  const bounce = (c) => {
    if (reducedMotion.matches) return;
    const at = (dy, scale) =>
      `translateY(${c.waveY + dy}px) rotate(${c.waveAngle}deg) scale(${scale})`;
    if (c.anim) c.anim.cancel();
    c.anim = c.el.animate(
      [
        { transform: at(0, 1) },
        { transform: at(-BOUNCE_LIFT, BOUNCE_SCALE), offset: 0.35 },
        { transform: at(2, 0.96), offset: 0.7 },
        { transform: at(0, 1) },
      ],
      { duration: BOUNCE_MS, easing: "ease-out" }
    );
  };

  // Only fire when the pointer crosses onto a new letter, so resting on one
  // doesn't retrigger it. Spaces and the gaps between links don't bounce.
  let lastHit = null;
  const bounceAt = (pointerX) => {
    const hit = chars.find((c) => !c.isDot && pointerX >= c.left && pointerX < c.right);
    if (hit === lastHit) return;
    lastHit = hit;
    if (hit && hit.el.textContent.trim()) bounce(hit);
  };

  const resetBounce = () => {
    lastHit = null;
  };

  // Touch: pressing bounces the letter under the finger and dragging sideways
  // bounces each letter it crosses (CSS touch-action leaves horizontal drags
  // to us). A drag that ends on a link shouldn't count as tapping it.
  const DRAG_SLOP = 10; // px of travel before a touch counts as a drag
  let touchStartX = 0;
  let touchDragged = false;

  navList.addEventListener("pointerdown", (e) => {
    touchDragged = false;
    if (e.pointerType !== "touch") return;
    touchStartX = e.clientX;
    bounceAt(e.clientX);
  });

  navList.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" && Math.abs(e.clientX - touchStartX) > DRAG_SLOP) {
      touchDragged = true;
    }
    bounceAt(e.clientX);
  });

  navList.addEventListener("pointerleave", resetBounce);
  navList.addEventListener("pointercancel", resetBounce);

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

// ============ Tabs (About) ============
// Chips swap the panel above them. Arrow keys / Home / End move between tabs
// (only the selected tab is in the Tab order).
document.querySelectorAll('[role="tablist"]').forEach((tablist) => {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];

  const select = (tab) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (e) => {
      const next = {
        ArrowRight: tabs[(i + 1) % tabs.length],
        ArrowLeft: tabs[(i - 1 + tabs.length) % tabs.length],
        Home: tabs[0],
        End: tabs[tabs.length - 1],
      }[e.key];
      if (!next) return;
      e.preventDefault();
      next.focus();
      select(next);
    });
  });
});

// ============ Mailing list signup (placeholder) ============
// Not wired to a mailing service yet; just stop the page from reloading.
const signupForm = document.getElementById("signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", (event) => event.preventDefault());
}

// ============ Overscroll color ============
// The canvas color is what shows when bouncing past either end of the page:
// teal in the top half (matches the header), salmon in the bottom half
// (matches the footer).
const root = document.documentElement;
const updateCanvasColor = () => {
  const halfway = (root.scrollHeight - window.innerHeight) / 2;
  root.classList.toggle("is-near-top", window.scrollY < halfway);
};
updateCanvasColor();
window.addEventListener("scroll", updateCanvasColor, { passive: true });
window.addEventListener("resize", updateCanvasColor);

// ============ Footer year ============
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}
