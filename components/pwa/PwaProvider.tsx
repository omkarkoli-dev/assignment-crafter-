'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { requestPersistentStorage } from '@/lib/storage/db';
import { Button } from '@/components/ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaContextValue {
  isOffline: boolean;
  offlineReady: boolean;
  canInstall: boolean;
  isIosSafari: boolean;
  promptInstall: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  isOffline: false,
  offlineReady: false,
  canInstall: false,
  isIosSafari: false,
  promptInstall: async () => undefined,
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [isOffline, setIsOffline] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    setIsIosSafari(isIos && !isStandalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    void requestPersistentStorage();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.active) setOfflineReady(true);
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed') {
                if (navigator.serviceWorker.controller) {
                  setWaitingWorker(installing);
                } else {
                  setOfflineReady(true);
                }
              }
            });
          });
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  };

  return (
    <PwaContext.Provider
      value={{
        isOffline,
        offlineReady,
        canInstall: Boolean(deferredPrompt),
        isIosSafari,
        promptInstall,
      }}
    >
      {isOffline && (
        <div
          role="status"
          className="no-print w-full bg-[var(--warn)] text-white text-center text-[13px] font-medium py-1.5 px-4"
        >
          You are offline. Editing and export still work.
        </div>
      )}
      {waitingWorker && (
        <div className="no-print w-full bg-[var(--accent)] text-white flex items-center justify-center gap-3 text-[13px] py-2 px-4">
          <span>A new version of AssignCraft is ready.</span>
          <Button variant="secondary" onClick={applyUpdate} className="min-h-[32px] py-1 px-3 text-[12px]">
            Update now
          </Button>
        </div>
      )}
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa(): PwaContextValue {
  return useContext(PwaContext);
}
