import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/merriweather/latin-700.css';
import '@fontsource-variable/source-sans-3/wght.css';
import './admin.css';
import { firebaseConfig } from '../firebase-config.js';

const root = createRoot(document.getElementById('root'));
if (firebaseConfig?.apiKey) import('./AdminApp.jsx').then(({ default: AdminApp }) => root.render(<StrictMode><AdminApp /></StrictMode>));
else {
  root.render(
    <div className="adm"><main className="alogin__panel"><div className="alogin__card">
      <h1 className="alogin__title">Admin non relié</h1>
      <p className="alogin__lead">La base Firebase de la boutique n’est pas encore branchée. La connexion s’affichera ici dès qu’elle le sera.</p>
    </div></main></div>,
  );
}
