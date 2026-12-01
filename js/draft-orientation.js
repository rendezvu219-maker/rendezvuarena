const PORTRAIT_DRAFT_QUERY = '(max-width: 900px) and (orientation: portrait)';

export function requestDraftLandscapeFromGesture({ requestFullscreen = false } = {}) {
  if (!window.matchMedia(PORTRAIT_DRAFT_QUERY).matches) return Promise.resolve(true);
  const orientation = globalThis.screen?.orientation;
  if (typeof orientation?.lock !== 'function') return Promise.resolve(false);

  let fullscreenRequest = null;
  if (requestFullscreen && !document.fullscreenElement && document.documentElement.requestFullscreen) {
    try {
      fullscreenRequest = document.documentElement.requestFullscreen().catch(() => null);
    } catch {
      fullscreenRequest = Promise.resolve(null);
    }
  }

  return Promise.resolve(fullscreenRequest).then(async () => {
    try {
      await orientation.lock('landscape');
      return true;
    } catch {
      if (requestFullscreen && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      return false;
    }
  });
}

export function releaseDraftLandscape() {
  try {
    globalThis.screen?.orientation?.unlock?.();
  } catch {
    // Orientation may be unavailable or already unlocked.
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  } catch {
    // Fullscreen may already be closing during navigation.
  }
}

function bootDraftOrientation() {
  if (!document.body.hasAttribute('data-draft-orientation')) return;

  const gate = document.getElementById('draft-orientation-gate');
  const message = document.getElementById('draft-orientation-message');
  const button = document.getElementById('draft-orientation-button');
  if (!gate || !message || !button) return;

  const portraitQuery = window.matchMedia(PORTRAIT_DRAFT_QUERY);
  let leavingDraft = false;

  const updateGate = () => {
    gate.hidden = leavingDraft || !portraitQuery.matches;
  };

  const tryLandscape = ({ requestFullscreen = false } = {}) => requestDraftLandscapeFromGesture({ requestFullscreen });

  updateGate();
  void tryLandscape().then(updateGate);
  portraitQuery.addEventListener?.('change', updateGate);

  button.addEventListener('click', async () => {
    button.disabled = true;
    message.textContent = 'Requesting landscape mode…';
    const locked = await tryLandscape({ requestFullscreen:true });
    if (!locked) message.textContent = 'This browser cannot lock the screen automatically. Rotate your phone sideways to continue.';
    button.disabled = false;
    updateGate();
  });

  const releaseDraftOrientation = () => {
    leavingDraft = true;
    releaseDraftLandscape();
  };

  window.addEventListener('pagehide', releaseDraftOrientation, { once:true });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    leavingDraft = false;
    updateGate();
    void tryLandscape().then(updateGate);
  });
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const link = target?.closest('a[href]');
    if (!link || link.target === '_blank' || event.defaultPrevented) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin === location.origin && destination.pathname !== location.pathname) releaseDraftOrientation();
  }, { capture:true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootDraftOrientation, { once:true });
} else {
  bootDraftOrientation();
}
