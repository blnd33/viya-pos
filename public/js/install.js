/** The browser's "install" offer, kept until the person presses our own button. */
let offer = null;
const refresh = () => document.querySelectorAll('[data-do=install]').forEach((b) => { b.hidden = !offer; });

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; refresh(); });
addEventListener('appinstalled', () => { offer = null; refresh(); });

export const canInstall = () => Boolean(offer);
export async function install() {
  const current = offer;
  offer = null; // The browser allows each offer to be used once.
  refresh();
  await current?.prompt();
}

export function startWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((err) => console.warn('Offline start is not available:', err));
}
