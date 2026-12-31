import { render } from 'preact';
import { App } from './app/app';
import { initLanguage } from './i18n';
import './ui/kit/theme.css';

initLanguage();

const root = document.getElementById('app');
if (root) render(<App />, root);
