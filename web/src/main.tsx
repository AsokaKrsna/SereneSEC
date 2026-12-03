import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { isAiLibrary } from './library';
import '@fontsource-variable/newsreader';
import './index.css';

if (isAiLibrary) {
  document.documentElement.classList.add('library-ai');
  document.title = 'SereneAI | AI research, tools and releases';
  document.querySelector('meta[name="description"]')?.setAttribute(
    'content', 'A calm, local-first reader for AI projects, release notes, and research tools.'
  );
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
