import './style.css';
import { ptBR as t } from './i18n/pt-BR';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('Elemento raiz ausente.');
root.innerHTML = `
  <main class="landing">
    <header><a class="brand" href="#" aria-label="${t.name}"><span class="sprout" aria-hidden="true">✦</span> DEVS<span>FARM</span></a><span class="version">${t.phase}</span></header>
    <section class="intro" aria-labelledby="title"><span class="eyebrow">${t.eyebrow}</span><h1 id="title">Grandes histórias.<br /><em>Pequenas sementes.</em></h1><p>${t.description}</p></section>
    <div class="landscape" role="img" aria-label="${t.scene}"><div id="farm"></div><span class="scene-label">UM COMEÇO TRANQUILO <span aria-hidden="true">✦</span></span></div>
    <section class="status" aria-labelledby="status-title"><span class="status-icon" aria-hidden="true">+</span><div><h2 id="status-title">${t.status}</h2><p>${t.foundation}</p></div><span class="status-tag">EM CULTIVO</span></section>
    <footer><span>${t.note}</span><p>${t.about}</p><span aria-hidden="true">✦ &nbsp; ✦ &nbsp; ✦</span></footer>
  </main>`;

void import('./game/WelcomeScene').then(({ createWelcome }) =>
  createWelcome('farm'),
);
