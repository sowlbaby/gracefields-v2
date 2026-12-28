import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { watchForUpdates } from './member/pwa';
import { startTheme } from './theme';
import { startStackTables } from './stackTables';

createRoot(document.getElementById('root')!).render(<App />);
startTheme();
startStackTables();

// Installable app: the service worker keeps the app shell for offline use and shows push notifications.
// Only in the built app, so development always loads fresh files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(watchForUpdates).catch(() => {
      // The app works without it; push then falls back to in app and SMS.
    });
  });
}
