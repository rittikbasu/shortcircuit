const STORAGE_KEY = "shortcircuitEnabled";

let shortcircuitEnabled = true;

const HIDDEN_ATTR = "data-noshorts-hidden";
const DISPLAY_ATTR = "data-noshorts-display";
const PROCESSED_ATTR = "data-noshorts-processed";
const ORIGINAL_HREF_ATTR = "data-noshorts-original-href";

const $all = (sel, root = document) =>
  root ? Array.from(root.querySelectorAll(sel)) : [];

const asScope = (root) =>
  root && root.nodeType === Node.ELEMENT_NODE ? root : document;

const hideNode = (el) => {
  if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
  if (el.getAttribute(HIDDEN_ATTR) === "1") return;
  const current = el.style.display || "";
  el.setAttribute(HIDDEN_ATTR, "1");
  el.setAttribute(DISPLAY_ATTR, current);
  el.style.display = "none";
};

const restoreHiddenShortsNodes = (root = document) => {
  const scope = asScope(root);
  $all(`[${HIDDEN_ATTR}="1"]`, scope).forEach((el) => {
    const prev = el.getAttribute(DISPLAY_ATTR) || "";
    el.style.display = prev;
    el.removeAttribute(HIDDEN_ATTR);
    el.removeAttribute(DISPLAY_ATTR);
  });
};

const extractShortsId = (urlLike) => {
  try {
    const url =
      urlLike instanceof URL ? urlLike : new URL(urlLike, location.origin);
    const parts = url.pathname.split("/").filter(Boolean);
    return parts[0] === "shorts" ? parts[1] || parts[2] : null;
  } catch {
    return null;
  }
};

const redirectIfShortsUrl = () => {
  if (!shortcircuitEnabled) return;
  const id = extractShortsId(location.href);
  if (!id) return;
  const watch = `/watch?v=${encodeURIComponent(id)}`;
  // replaceState keeps SPA history tidy, location.assign performs navigation
  try {
    history.replaceState(null, "", watch);
  } catch {
    // ignore history errors
  }
  location.assign(watch);
};

const removeShortsNodes = (root = document) => {
  if (!shortcircuitEnabled) return;
  const scope = asScope(root);

  // known shorts shelves/renderers
  [
    "ytd-reel-shelf-renderer",
    "ytd-short-video-renderer",
    "ytd-rich-shelf-renderer[is-shorts]",
    "ytd-rich-section-renderer[is-shorts]",
    "ytd-horizontal-card-list-renderer[is-shorts]",
    "ytd-shelf-renderer[is-shorts]",
    'ytd-rich-item-renderer a[href^="/shorts/"]',
  ].forEach((sel) => {
    $all(sel, scope).forEach(hideNode);
  });

  // any card that links to /shorts
  $all('a[href*="/shorts/"]', scope).forEach((a) => {
    const card = a.closest(
      "ytd-rich-item-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-video-renderer, ytd-rich-shelf-renderer, ytd-reel-shelf-renderer, ytd-thumbnail, ytd-vertical-list-renderer"
    );
    if (card) {
      hideNode(card);
      return;
    }
    if (a.parentElement) hideNode(a.parentElement);
    else hideNode(a);
  });

  // elements whose aria-label clearly marks Shorts (e.g. shelf headers)
  $all("[aria-label*='Shorts' i]", scope).forEach(hideNode);

  // text based shelves like "Latest Shorts from X" / "Shorts"
  $all("grid-shelf-view-model", scope).forEach((sec) => {
    const text = (sec.innerText || "").toLowerCase();
    if (text && text.includes("shorts")) hideNode(sec);
  });

  // Watch-page right-rail "Shorts" shelves that may not use grid-shelf-view-model
  // (e.g. sections inside #secondary / #related with a Shorts header and shorts-style items)
  $all("ytd-item-section-renderer, ytd-shelf-renderer", scope).forEach(
    (sec) => {
      const text = (sec.innerText || "").toLowerCase();
      if (!text || !text.includes("shorts")) return;
      if (
        sec.querySelector(
          'a[href*="/shorts/"], ytd-reel-shelf-renderer, ytm-shorts-lockup-view-model'
        )
      ) {
        hideNode(sec);
      }
    }
  );

  // left sidebar "Shorts" buttons (full and mini guides)
  // Mini guide: anchors that actually navigate to /shorts
  $all('ytd-mini-guide-entry-renderer a[href^="/shorts"]', scope).forEach(
    (a) => {
      const item = a.closest("ytd-mini-guide-entry-renderer");
      hideNode(item || a);
    }
  );

  // full guide: entries labelled "Shorts" (anchor title or text content)
  $all("ytd-guide-entry-renderer", scope).forEach((entry) => {
    const anchor = entry.querySelector("a#endpoint");
    const title =
      (anchor && anchor.getAttribute("title")) ||
      entry.querySelector("yt-formatted-string.title")?.textContent ||
      "";
    if (title && title.trim().toLowerCase() === "shorts") {
      hideNode(entry);
    }
  });

  // channel header navigation "Shorts" tab (e.g. Home / Videos / Shorts / ...)
  $all(
    "tp-yt-paper-tab, yt-tab-shape, a[role='tab'], button[role='tab']",
    scope
  ).forEach((tab) => {
    const text = (tab.innerText || "").trim().toLowerCase();
    if (text === "shorts") {
      const container = tab.closest(
        "yt-tab-shape, tp-yt-paper-tab, a[role='tab'], button[role='tab']"
      );
      hideNode(container || tab);
    }
  });
};

const rewriteShortsLinks = (root = document) => {
  if (!shortcircuitEnabled) return;
  $all(`a[href*="/shorts/"]:not([${PROCESSED_ATTR}="1"])`, root).forEach(
    (a) => {
      const id = extractShortsId(a.href);
      if (!id) return;
      const originalHref = a.getAttribute("href") || "";
      a.setAttribute(ORIGINAL_HREF_ATTR, originalHref);
      a.setAttribute(PROCESSED_ATTR, "1");
      a.href = `/watch?v=${encodeURIComponent(id)}`;
      a.removeAttribute("target");
    }
  );
};

const restoreShortsLinks = (root = document) => {
  const scope = asScope(root);
  $all(`a[${PROCESSED_ATTR}="1"]`, scope).forEach((a) => {
    const original = a.getAttribute(ORIGINAL_HREF_ATTR);
    if (original) {
      a.setAttribute("href", original);
    }
    a.removeAttribute(PROCESSED_ATTR);
    a.removeAttribute(ORIGINAL_HREF_ATTR);
  });
};

document.addEventListener(
  "click",
  (ev) => {
    const target = ev.target;
    if (!target || !target.closest) return;
    const a = target.closest('a[href*="/shorts/"]');
    if (!a) return;
    if (!shortcircuitEnabled) return;
    ev.preventDefault();
    ev.stopPropagation();
    const id = extractShortsId(a.href) || extractShortsId(location.href);
    if (!id) return;
    location.assign(`/watch?v=${encodeURIComponent(id)}`);
  },
  true
);

(() => {
  const dispatchLocationChange = () =>
    window.dispatchEvent(new Event("locationchange"));

  const { pushState, replaceState } = history;
  history.pushState = function pushStatePatched(...args) {
    pushState.apply(this, args);
    dispatchLocationChange();
  };
  history.replaceState = function replaceStatePatched(...args) {
    replaceState.apply(this, args);
    dispatchLocationChange();
  };

  window.addEventListener("popstate", dispatchLocationChange);
  window.addEventListener("locationchange", () => {
    // small delay so youtube has rendered the new page
    setTimeout(() => {
      redirectIfShortsUrl();
      removeShortsNodes();
      rewriteShortsLinks();
    }, 50);
  });
})();

(() => {
  let pending = false;
  const run = () => {
    pending = false;
    removeShortsNodes();
    rewriteShortsLinks();
  };

  const observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    // batch multiple mutations into a single cleanup in the next frame
    requestAnimationFrame(run);
  });

  observer.observe(document.documentElement || document, {
    childList: true,
    subtree: true,
  });
})();

(() => {
  if (!chrome?.storage) {
    redirectIfShortsUrl();
    rewriteShortsLinks();
    removeShortsNodes();
    return;
  }

  chrome.storage.sync.get({ [STORAGE_KEY]: true }, (result) => {
    shortcircuitEnabled = Boolean(result[STORAGE_KEY]);
    if (!shortcircuitEnabled) {
      restoreShortsLinks();
      restoreHiddenShortsNodes();
      return;
    }
    redirectIfShortsUrl();
    rewriteShortsLinks();
    removeShortsNodes();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (
      area !== "sync" ||
      !Object.prototype.hasOwnProperty.call(changes, STORAGE_KEY)
    ) {
      return;
    }
    shortcircuitEnabled = Boolean(changes[STORAGE_KEY].newValue);
    if (shortcircuitEnabled) {
      redirectIfShortsUrl();
      rewriteShortsLinks();
      removeShortsNodes();
    } else {
      restoreShortsLinks();
      restoreHiddenShortsNodes();
    }
  });
})();
