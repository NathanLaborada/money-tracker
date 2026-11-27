import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadData } from './store';
import './mobile.css';

// Storage is async on the phone, so load first, then render.
loadData().then((boot) =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App boot={boot} />
    </StrictMode>,
  ),
);
