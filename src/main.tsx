import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './lib/ugsot-api-connector';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker optional in restricted preview sandboxes
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
