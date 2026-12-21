import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { AppProvider } from './state';
import { logError } from './services/logger';
import './styles.css';

try { document.documentElement.dataset.theme = 'fun'; } catch { /* ignore */ }

window.addEventListener('error', e => logError('window', e.error ?? e.message));
window.addEventListener('unhandledrejection', e => logError('promise', e.reason));

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><AppProvider><App /></AppProvider></HashRouter></StrictMode>,
);
