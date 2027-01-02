// Scenes: photographs are listed in data/photos.json and the
// mosaic is built here. Lightbox: smooth transitions, swipe to
// navigate, no zoom.

(function () {
  "use strict";

  var mosaic = document.querySelector(".mosaic");
  var placeLabel = document.querySelector(".place-label");
  var bwToggle = document.querySelector(".bw-toggle");
  var photos = [];
  var tiles = [];
  /* Natural ratio of each photograph, recorded when its
     thumbnail or display variant loads. Used to lock the
     lightbox frame before the photograph appears. */
  var ratios = [];

  /* Half-circle toggle: monochrome mosaic, color lightbox. */
  bwToggle.addEventListener("click", function () {
    var bw = mosaic.classList.toggle("bw");
    bwToggle.setAttribute("aria-pressed", bw ? "true" : "false");
  });
  /* Mobile header: hide while scrolling down, show again on
     scroll up or near the top. Desktop keeps the sticky header.
     Small movements accumulate before toggling, so the header
     does not flicker on jitter. */
  var siteHead = document.querySelector(".site-head");
  var lastScrollY = window.scrollY;
  var headTicking = false;
  var updateHead = function () {
    headTicking = false;
    var y = window.scrollY;
    if (window.innerWidth > 640 ||
        document.body.classList.contains("lightbox-open")) {
      document.body.classList.remove("head-hidden");
      lastScrollY = y;
      return;
    }
    var delta = y - lastScrollY;
    if (y <= 80) {
      document.body.classList.remove("head-hidden");
      lastScrollY = y;
    } else if (delta > 8) {
      document.body.classList.add("head-hidden");
      lastScrollY = y;
    } else if (delta < -8) {
      document.body.classList.remove("head-hidden");
      lastScrollY = y;
    }
  };
  var queueHead = function () {
    if (headTicking) return;
    headTicking = true;
    requestAnimationFrame(updateHead);
  };
  window.addEventListener("scroll", queueHead, { passive: true });
  window.addEventListener("resize", queueHead);
  /* Keyboard or assistive focus inside the header brings it back. */
  siteHead.addEventListener("focusin", function () {
    document.body.classList.remove("head-hidden");
  });

  var defaultPlace = "";

  /* The transparent layer over photographs receives right
     clicks and long presses so the image menu does not appear. */
  ["contextmenu", "dragstart"].forEach(function (type) {
    document.addEventListener(type, function (event) {
      if (event.target.closest &&
          event.target.closest(".tile, .lb-shield")) {
        event.preventDefault();
      }
    });
  });

  /* Mosaic: six-column desktop grid with a repeating
     three-row motif (12 photographs). A 2x2 feature tile starts
     the first row at the left, another starts the second row at
     the right, overlapping with no separator row. Feature
     positions are 1, 8, 13, 20, 25, ... All tiles are 2:3
     portrait. On mobile, feature tiles are full width and small
     tiles pair up in straight order. An incomplete final motif
     is left as is: tail tiles keep their normal pattern size
     and the remaining space stays empty. */
  var isFeature = function (index) {
    var m = index % 12;
    return m === 0 || m === 7;
  };
  /* Position of each photograph in the desktop motif: [column, row]. */
  var motifSpots = [
    [0, 0], [2, 0], [3, 0], [4, 0], [5, 0], [2, 1],
    [3, 1], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2]
  ];
  var layoutQueued = false;
  var layout = function () {
    if (!tiles.length) return;
    var mobile = window.innerWidth <= 640;
    /* Tiles keep their normal size in every state, tail
       included: feature tiles full width on mobile, small tiles
       in portrait pairs. An unpaired remainder stays empty
       beside it instead of stretching. Every tile is 2:3
       portrait (see .tile in style.css), feature tiles included,
       so only position and span are set here. Existing tiles are
       left in place so a resize does not drop keyboard focus. */
    var status = mosaic.querySelector(".mosaic-status");
    if (status) status.remove();
    var x = 0, y = 0;
    tiles.forEach(function (tile, index) {
      var feature = isFeature(index);
      var span = feature ? 2 : 1;
      var spot;
      if (mobile) {
        if (feature && x > 0) { x = 0; y++; }
        spot = { x: x, y: y };
        x += span;
        if (x >= 2) { x = 0; y += span; }
      } else {
        var motif = motifSpots[index % 12];
        spot = { x: motif[0], y: motif[1] + Math.floor(index / 12) * 3 };
      }
      tile.style.gridColumn = (spot.x + 1) + " / span " + span;
      tile.style.gridRow = (spot.y + 1) + " / span " + span;
      if (tile.parentNode !== mosaic) mosaic.appendChild(tile);
    });
  };
  var queueLayout = function () {
    if (layoutQueued) return;
    layoutQueued = true;
    requestAnimationFrame(function () {
      layoutQueued = false;
      layout();
    });
  };

  /* Desktop hover only: other tiles dim and the active
     label shows in the header center. Mobile has neither. */
  var clearHover = function () {
    mosaic.classList.remove("has-hover");
    tiles.forEach(function (tile) {
      tile.classList.remove("in-hover");
    });
    placeLabel.textContent = defaultPlace;
  };
  var bindTile = function (tile, index) {
    var activate = function () {
      if (window.innerWidth <= 640) return;
      mosaic.classList.add("has-hover");
      tiles.forEach(function (other) {
        other.classList.toggle("in-hover", other === tile);
      });
      placeLabel.textContent = photos[index].place;
    };
    tile.addEventListener("mouseenter", activate);
    tile.addEventListener("focus", activate);
    tile.addEventListener("mouseleave", clearHover);
    tile.addEventListener("blur", clearHover);
    tile.addEventListener("click", function () { open(index); });
  };

  /* The repository stores only display WebP variants, not
     originals: 480px for small mosaic tiles
     (thumbs/name-480.webp), 800px for feature tiles
     (thumbs/name.webp, also the src in data/photos.json), and
     1600px for the lightbox (thumbs/name-1600.webp). External
     URLs are used as given. A missing small variant falls back
     to the 800px one. */
  var variantSrc = function (src, suffix) {
    var m = /^thumbs\/([^/]+)\.webp$/i.exec(src);
    return m ? "thumbs/" + m[1] + suffix + ".webp" : src;
  };
  var thumbSrc = function (src, index) {
    return variantSrc(src, isFeature(index) ? "" : "-480");
  };
  var displaySrc = function (src) { return variantSrc(src, "-1600"); };

  var build = function (list) {
    if (!Array.isArray(list)) throw new Error("photos.json is not a list");
    photos = list.map(function (photo) {
      return {
        src: photo.src || "",
        place: photo.place || "",
        description: photo.description || ""
      };
    });
    defaultPlace = (photos[0] || {}).place || "";
    placeLabel.textContent = defaultPlace;
    tiles = photos.map(function (photo, index) {
      var tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.setAttribute("aria-label", photo.description
        ? "View large photograph, " + photo.description
        : "View large photograph");
      var img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.loading = index < 4 ? "eager" : "lazy";
      img.decoding = "async";
      img.addEventListener("load", function () {
        if (img.naturalWidth && img.naturalHeight) {
          ratios[index] = img.naturalWidth / img.naturalHeight;
        }
      });
      img.addEventListener("error", function () {
        /* Fall back -480 -> 800 once. Comparing resolved URLs
           keeps a missing 800px variant from retrying itself
           in an endless error loop; the tile then hides. */
        var fallback = new URL(photo.src, window.location.href).href;
        if (img.src.indexOf("-480.webp") !== -1 && img.src !== fallback) {
          img.src = fallback;
        } else {
          tile.hidden = true;
        }
      });
      img.src = thumbSrc(photo.src, index);
      tile.appendChild(img);
      bindTile(tile, index);
      return tile;
    });
    document.getElementById("photo-count").textContent =
      photos.length + (photos.length === 1 ? " photograph" : " photographs");
    if (!photos.length) {
      var status = mosaic.querySelector(".mosaic-status");
      if (status) status.textContent = "No photographs yet.";
      return;
    }
    layout();
  };

  /* Lightbox: counter tight above the frame, description
     below at the left, social link overlaid bottom center. */
  var lightbox = document.querySelector(".lightbox");
  var lbImg = lightbox.querySelector(".lb-img");
  var lbShield = lightbox.querySelector(".lb-shield");
  var lbCount = lightbox.querySelector(".lb-count");
  var lbDescription = lightbox.querySelector(".lb-description");
  var lbClose = lightbox.querySelector(".lb-close");
  var current = 0;
  var lastFocus = null;

  /* Display sequence number: a late-loading earlier
     photograph must not replace the one now open. */
  var showSeq = 0;

  /* A long description wraps to two lines: the desktop
     photograph shrinks just enough to keep the bottom line on
     screen. Mobile stays full width. */
  var lbFigure = lightbox.querySelector(".lb-figure");
  var fitLightbox = function () {
    /* Inline width is only for two-line descriptions; clear
       it first so CSS sizing applies again on resize or when
       entering full screen. */
    lbImg.style.width = "";
    if (window.innerWidth <= 640 || lightbox.hidden) return;
    /* offsetHeight, not the rect: the scale transition is
       excluded. Width shrinks with the ratio so the whole frame
       scales down instead of being cropped. */
    var excess = lbFigure.offsetHeight - window.innerHeight;
    if (excess > 0 && lbImg.offsetHeight > excess) {
      var ratio = lbImg.offsetWidth / lbImg.offsetHeight;
      lbImg.style.width =
        ((lbImg.offsetHeight - excess) * ratio) + "px";
    }
  };

  var preloadNeighbours = function (index) {
    /* With one or two photographs the neighbours are the current
       photograph or each other; preload each at most once. */
    var seen = {};
    seen[index] = true;
    [index - 1, index + 1].forEach(function (n) {
      var i = (n + photos.length) % photos.length;
      if (seen[i]) return;
      seen[i] = true;
      var photo = photos[i];
      if (!photo) return;
      var img = new Image();
      img.onload = function () {
        if (img.naturalWidth && img.naturalHeight) {
          ratios[i] = img.naturalWidth / img.naturalHeight;
        }
      };
      img.src = displaySrc(photo.src);
    });
  };

  var show = function (index) {
    current = (index + photos.length) % photos.length;
    var shown = current;
    var photo = photos[current];
    var seq = ++showSeq;
    /* Show the already-loaded thumbnail first, then swap in
       the 1600px variant once loaded. If it is unavailable, use
       the 800px variant. */
    var tileImg = tiles[current] &&
      tiles[current].querySelector("img");
    /* Lock the frame ratio before swapping the source:
       thumbnail and 1600px variant share the exact same box,
       square photographs included. Without a recorded ratio,
       the CSS 2:3 portrait default applies. */
    var ratio = ratios[current] ||
      (tileImg && tileImg.naturalWidth && tileImg.naturalHeight
        ? tileImg.naturalWidth / tileImg.naturalHeight
        : 0);
    if (ratio) {
      ratios[current] = ratio;
      lbImg.style.setProperty("--lb-ratio", ratio);
    } else {
      lbImg.style.removeProperty("--lb-ratio");
    }
    lbImg.src = tileImg ? tileImg.src : thumbSrc(photo.src, current);
    var full = new Image();
    full.onload = function () {
      if (full.naturalWidth && full.naturalHeight) {
        ratios[shown] = full.naturalWidth / full.naturalHeight;
      }
      if (seq !== showSeq) return;
      if (ratios[shown]) {
        lbImg.style.setProperty("--lb-ratio", ratios[shown]);
      }
      lbImg.src = full.src;
      fitLightbox();
      preloadNeighbours(current);
    };
    full.onerror = function () {
      if (seq !== showSeq) return;
      /* Fall back to the 800px variant once, never to the URL
         that just failed. */
      var fallback = new URL(photo.src, window.location.href).href;
      if (full.src !== fallback) {
        full.src = fallback;
      } else {
        preloadNeighbours(current);
      }
    };
    full.src = displaySrc(photo.src);
    lbImg.alt = photo.description;
    var lbTotal = document.createElement("span");
    lbTotal.className = "lb-count-total";
    lbTotal.textContent = "/ " + photos.length;
    lbCount.replaceChildren(
      document.createTextNode((current + 1) + " "), lbTotal);
    lbDescription.textContent = photo.description;
    document.title = photo.place
      ? photo.place + " | Unas Aleansa"
      : "Scenes | Unas Aleansa";
    fitLightbox();
  };

  /* Mosaic scroll position is saved when the lightbox opens
     and restored exactly on close: locking body scroll or
     returning focus can shift the page (especially on mobile),
     so neither may decide the final position. */
  var savedScrollX = 0;
  var savedScrollY = 0;

  var open = function (index) {
    lastFocus = document.activeElement;
    savedScrollX = window.scrollX;
    savedScrollY = window.scrollY;
    document.body.classList.remove("head-hidden");
    lastScrollY = savedScrollY;
    show(index);
    document.body.classList.add("lightbox-open");
    lightbox.hidden = false;
    fitLightbox();
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        /* A close within these two frames wins. */
        if (!lightbox.hidden) lightbox.classList.add("open");
      });
    });
    lbClose.focus({ preventScroll: true });
  };

  var close = function () {
    document.title = "Scenes | Unas Aleansa";
    if (document.fullscreenElement) document.exitFullscreen();
    lightbox.classList.remove("open");
    document.body.classList.remove("lightbox-open");
    lightbox.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) {
      lastFocus.focus({ preventScroll: true });
    }
    window.scrollTo(savedScrollX, savedScrollY);
  };

  /* Lightbox full screen: button on desktop, double tap on
     mobile. Icon and label follow the browser's actual state.
     Where element full screen is unsupported (for example
     iPhone Safari), the button is hidden. */
  var lbFullscreen = lightbox.querySelector(".lb-fullscreen");
  var toggleFullscreen = function () {
    if (!lightbox.requestFullscreen) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      var request = lightbox.requestFullscreen();
      if (request && request.catch) request.catch(function () {});
    }
  };
  if (!lightbox.requestFullscreen) {
    lbFullscreen.hidden = true;
  } else {
    var syncFullscreen = function () {
      var active = document.fullscreenElement === lightbox;
      lbFullscreen.setAttribute("aria-pressed", active ? "true" : "false");
      lbFullscreen.setAttribute("aria-label",
        active ? "Exit full screen" : "Full screen");
      fitLightbox();
    };
    lbFullscreen.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", syncFullscreen);
  }

  lbClose.addEventListener("click", close);
  lightbox.querySelector(".lb-prev").addEventListener("click", function () {
    show(current - 1);
  });
  lightbox.querySelector(".lb-next").addEventListener("click", function () {
    show(current + 1);
  });
  lightbox.addEventListener("click", function (event) {
    if (event.target === lightbox) close();
  });

  document.addEventListener("keydown", function (event) {
    if (lightbox.hidden) return;
    if (event.key === "Tab") {
      /* Visible controls only: the full-screen button is hidden
         on mobile and where element full screen is unsupported,
         and must not anchor the trap. */
      var focusable = Array.prototype.filter.call(
        lightbox.querySelectorAll("button, a[href]"),
        function (el) { return el.offsetParent !== null; });
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === "Escape") close();
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });

  /* Touch or mouse swipe navigates. No zoom. On mobile, a
     double tap toggles full screen. */
  var swipeX = null;
  var swipeY = null;
  var lastTap = null;

  lbShield.addEventListener("pointerdown", function (event) {
    swipeX = event.clientX;
    swipeY = event.clientY;
  });
  var endPointer = function (event) {
    if (swipeX !== null) {
      var dx = event.clientX - swipeX;
      var dy = event.clientY - swipeY;
      if (Math.abs(dx) > 48) {
        show(current + (dx < 0 ? 1 : -1));
        lastTap = null;
      } else if (window.innerWidth <= 640 &&
          Math.abs(dx) <= 24 && Math.abs(dy) <= 24) {
        var now = Date.now();
        if (lastTap && now - lastTap.time <= 350 &&
            Math.abs(event.clientX - lastTap.x) <= 48 &&
            Math.abs(event.clientY - lastTap.y) <= 48) {
          lastTap = null;
          toggleFullscreen();
        } else {
          lastTap = { time: now, x: event.clientX, y: event.clientY };
        }
      }
    }
    swipeX = null;
    swipeY = null;
  };
  lbShield.addEventListener("pointerup", endPointer);
  lbShield.addEventListener("pointercancel", function () {
    swipeX = null;
    swipeY = null;
  });

  fetch("data/photos.json", { cache: "no-cache" })
    .then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then(build)
    .catch(function () {
      var status = mosaic.querySelector(".mosaic-status");
      if (status) status.textContent = "Photographs failed to load.";
    });

  var lastWidth = window.innerWidth;
  window.addEventListener("resize", function () {
    if (window.innerWidth !== lastWidth) {
      lastWidth = window.innerWidth;
      queueLayout();
    }
    fitLightbox();
  });
})();
