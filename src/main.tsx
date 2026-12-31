import './ui/kit/theme.css';
import { render } from 'preact';
import { App, initApp } from './app/app';
import { initLanguage } from './i18n';
import { registerServiceWorker } from './pwa';

initLanguage();
initApp();
void registerServiceWorker();

const root = document.getElementById('app');
if (root) render(<App />, root);
