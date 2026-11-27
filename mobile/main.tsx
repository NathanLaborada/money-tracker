import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applyTheme, loadData, loadTheme } from './store';
import './mobile.css';

// Storage is async on the phone, so load first (theme applied before the first paint), then render.
Promise.all([loadData(), loadTheme()]).then(([boot, theme]) => {
  applyTheme(theme);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App boot={boot} initialTheme={theme} />
    </StrictMode>,
  );
});
