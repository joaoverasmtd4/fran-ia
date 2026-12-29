import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './index.css';
import { aplicarClasseTema, temaSalvo } from './lib/tema';

aplicarClasseTema(temaSalvo());
registerSW({ immediate: true });

const raiz = document.getElementById('root');
if (!raiz) {
  throw new Error('Elemento #root não encontrado.');
}

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
