'use client';
import { useEffect } from 'react';

/** Registra o service worker do PWA. Não faz nada se o navegador não suportar. */
export function RegistroServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }
  }, []);
  return null;
}
