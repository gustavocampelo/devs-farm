import './style.css';
import './ui/game.css';
import './ui/theme/tailwind.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Elemento raiz ausente.');
createRoot(root).render(createElement(App));
