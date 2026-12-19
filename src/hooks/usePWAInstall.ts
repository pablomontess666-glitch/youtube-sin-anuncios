import { useCallback, useEffect, useState } from 'react';

export type PWAPlatform = 'ios' | 'android' | 'desktop';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  bannerDismissed: boolean;
}

const BANNER_DISMISS_KEY = 'psmtube_install_banner_dismissed_at';
const BANNER_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

function readBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(BANNER_DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < BANNER_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectEnvironment(): {
  platform: PWAPlatform;
  isMacOS: boolean;
  isSafariIOS: boolean;
  isInAppBrowser: boolean;
  isEmbeddedIframe: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      platform: 'desktop',
      isMacOS: false,
      isSafariIOS: false,
      isInAppBrowser: false,
      isEmbeddedIframe: false,
    };
  }

  const ua = window.navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const isIPadOSDesktopUA =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(uaLower) || isIPadOSDesktopUA;
  const isAndroid = /android/.test(uaLower);
  const platform: PWAPlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  const isMacOS = !isIOS && /macintosh|mac os x/.test(uaLower);

  const isInAppBrowser =
    /fban|fbav|instagram|whatsapp|line\/|tiktok|musical_ly|snapchat|twitter|gsa\/|wv\)|micromessenger/.test(
      uaLower
    );

  const isSafariIOS =
    isIOS &&
    /safari/.test(uaLower) &&
    !/crios|fxios|edgios|opios|duckduckgo/.test(uaLower) &&
    !isInAppBrowser;

  let isEmbeddedIframe = false;
  try {
    isEmbeddedIframe = window.self !== window.top;
  } catch {
    isEmbeddedIframe = true;
  }

  return {
    platform,
    isMacOS,
    isSafariIOS,
    isInAppBrowser,
    isEmbeddedIframe,
  };
}

// Module-level shared store so beforeinstallprompt is captured immediately and shared by all components.
const listeners = new Set<() => void>();
let initialized = false;
let state: PWAState = {
  deferredPrompt: null,
  isInstalled: false,
  bannerDismissed: false,
};

function notify() {
  listeners.forEach((fn) => fn());
}

function initListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  state = {
    deferredPrompt: null,
    isInstalled: detectStandalone(),
    bannerDismissed: readBannerDismissed(),
  };

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    state = { ...state, deferredPrompt: e as BeforeInstallPromptEvent };
    notify();
  });

  window.addEventListener('appinstalled', () => {
    state = { ...state, isInstalled: true, deferredPrompt: null, bannerDismissed: true };
    notify();
  });

  const mql = window.matchMedia('(display-mode: standalone)');
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', (ev) => {
      if (ev.matches) {
        state = { ...state, isInstalled: true, deferredPrompt: null };
        notify();
      }
    });
  }
}

initListeners();

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [env] = useState(detectEnvironment);

  useEffect(() => {
    initListeners();
    const update = () => setTick((t) => t + 1);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  const install = useCallback(async () => {
    const promptEvent = state.deferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      state = { ...state, isInstalled: true, deferredPrompt: null, bannerDismissed: true };
      notify();
      return true;
    }
    return false;
  }, []);

  const dismissBanner = useCallback(() => {
    state = { ...state, bannerDismissed: true };
    try {
      window.localStorage.setItem(BANNER_DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    notify();
  }, []);

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalled: state.isInstalled,
    isIOS: env.platform === 'ios',
    isAndroid: env.platform === 'android',
    isDesktop: env.platform === 'desktop',
    platform: env.platform,
    isMacOS: env.isMacOS,
    isSafariIOS: env.isSafariIOS,
    isInAppBrowser: env.isInAppBrowser,
    isEmbeddedIframe: env.isEmbeddedIframe,
    bannerDismissed: state.bannerDismissed,
    install,
    dismissBanner,
  };
}
