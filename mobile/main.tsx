import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Fonts are bundled into the APK so the app works fully offline.
import '@fontsource-variable/geist';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/unifrakturmaguntia';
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
