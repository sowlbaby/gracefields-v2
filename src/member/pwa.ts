import { useSyncExternalStore } from 'react';

/**
 * Installing and updating the app. The service worker waits with a new version until the person
 * taps Refresh, so the app never reloads during check in, a payment or a form.
 */
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: InstallEvent | null = null;
let waiting: ServiceWorker | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    emit();
  });
}

/** Called once the service worker is registered. */
export function watchForUpdates(reg: ServiceWorkerRegistration) {
  const found = (w: ServiceWorker | null) => {
    if (w && navigator.serviceWorker.controller) {
      waiting = w;
      emit();
    }
  };
  found(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => w.state === 'installed' && found(w));
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

export const useUpdateReady = () => useSyncExternalStore(subscribe, () => !!waiting, () => false);
export function applyUpdate() {
  waiting?.postMessage({ type: 'SKIP_WAITING' });
}

export type InstallWay = 'installed' | 'prompt' | 'iphone' | 'menu';
export function installWay(): InstallWay {
  if (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone) return 'installed';
  if (installEvent) return 'prompt';
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iphone' : 'menu';
}
export const useInstallWay = () => useSyncExternalStore(subscribe, installWay, () => 'menu' as InstallWay);
export async function promptInstall() {
  if (!installEvent) return false;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  emit();
  return outcome === 'accepted';
}
