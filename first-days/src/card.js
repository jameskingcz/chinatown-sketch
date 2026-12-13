// The pocket card page: one phone screen, built from the same content file, to be saved as a screenshot.
import { cardHtml } from './views.js';

const app = document.getElementById('app');
async function start() {
  try {
    const res = await fetch(new URL('../data/content.json', import.meta.url));
    const content = await res.json();
    app.innerHTML = cardHtml(content);
  } catch (err) {
    console.error(err);
    app.textContent = 'This page could not load. Please try again.';
  }
}
start();
