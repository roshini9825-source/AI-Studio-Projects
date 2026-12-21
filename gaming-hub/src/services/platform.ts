import { Capacitor } from '@capacitor/core';

export interface DesktopBridge {
  version: () => Promise<string>;
  toggleFullscreen: () => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  backupSaves: (json: string) => Promise<boolean>;
  importGameFolder: () => Promise<{ ok: boolean; id?: string; error?: string }>;
  removeUserGame: (id: string) => Promise<boolean>;
  listUserGames: () => Promise<Array<Record<string, unknown>>>;
  setWindowSize: (w: number, h: number) => Promise<boolean>;
  quit: () => Promise<void>;
}
declare global { interface Window { gameverseDesktop?: DesktopBridge } }

export const isDesktop = (): boolean => typeof window !== 'undefined' && !!window.gameverseDesktop;
export const isNative = (): boolean => Capacitor.isNativePlatform();
export const platformName = (): 'windows' | 'android' | 'web' => (isDesktop() ? 'windows' : isNative() ? 'android' : 'web');

export async function lockLandscape(on: boolean): Promise<void> {
  if (!isNative()) return;
  try {
    const { ScreenOrientation } = await import('@capacitor/screen-orientation');
    if (on) await ScreenOrientation.lock({ orientation: 'landscape' }); else await ScreenOrientation.unlock();
  } catch { /* plugin missing: ignore */ }
}
export async function setImmersive(on: boolean): Promise<void> {
  if (!isNative()) return;
  try { const { StatusBar } = await import('@capacitor/status-bar'); if (on) await StatusBar.hide(); else await StatusBar.show(); } catch { /* ignore */ }
}
/** Android hardware back button. Returns an unsubscribe fn. */
export async function onBackButton(handler: () => void): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const { App } = await import('@capacitor/app');
    const h = await App.addListener('backButton', handler);
    return () => { void h.remove(); };
  } catch { return () => {}; }
}
export async function hideNativeSplash(): Promise<void> {
  if (!isNative()) return;
  try { const { SplashScreen } = await import('@capacitor/splash-screen'); await SplashScreen.hide(); } catch { /* ignore */ }
}
export async function exitApp(): Promise<void> {
  if (isDesktop()) return window.gameverseDesktop!.quit();
  if (isNative()) { try { const { App } = await import('@capacitor/app'); await App.exitApp(); } catch { /* ignore */ } }
}
