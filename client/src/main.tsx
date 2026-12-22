/** Browser entry point: fonts, styles, saved theme, then the React app. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Fonts are bundled from npm (@fontsource), so the app works offline (docs/adr/0006).
import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource-variable/unbounded/wght.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles/index.css';
import { App } from './app/App.tsx';
import { applyStoredAppearance } from './lib/preferences.ts';
import { registerServiceWorker } from './lib/pwa.ts';
import { setupPortugueseErrors } from '../../shared/schemas/locale.ts';

setupPortugueseErrors();
// Applies the last theme before the first paint, so there is no flash of the wrong colors.
applyStoredAppearance();
registerServiceWorker();

const container = document.getElementById('root');
if (!container) throw new Error('Elemento #root não encontrado em index.html');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
