// The page side of the mission: the eight checkboxes, the count line, the finish line and Start again.
// Every word on screen is in index.html; this file only shows, hides and counts.
import { toggle, allDone, count, countLine, load, save, empty, getStorage } from './ticks.js';

const store = getStorage(window);
let ticks = load(store);

const boxes = [...document.querySelectorAll('.task input[type=checkbox]')];
const tally = document.getElementById('tally');
const bar = document.getElementById('progress');
const finish = document.getElementById('finish');
const again = document.getElementById('again');
const ask = document.getElementById('confirm');
const yes = document.getElementById('yes');
const no = document.getElementById('no');
const heading = document.getElementById('mission-h');

function render() {
  boxes.forEach((box, i) => {
    box.checked = ticks[i];
    box.closest('li').classList.toggle('ticked', ticks[i]);
  });
  tally.textContent = countLine(ticks);
  if (bar) bar.style.width = `${(count(ticks) / boxes.length) * 100}%`;
  finish.classList.toggle('done', allDone(ticks));
  if (ask.hidden) again.hidden = count(ticks) === 0;
}

function closeAsk(focus) {
  ask.hidden = true;
  again.hidden = count(ticks) === 0;
  if (focus) (again.hidden ? heading : again).focus();
}

boxes.forEach((box) => box.addEventListener('change', () => {
  ticks = toggle(ticks, Number(box.dataset.i) - 1);
  save(store, ticks);
  render();
}));

again.addEventListener('click', () => {
  again.hidden = true;
  ask.hidden = false;
  no.focus();
});
no.addEventListener('click', () => closeAsk(true));
yes.addEventListener('click', () => {
  ticks = empty();
  save(store, ticks);
  closeAsk(false);
  render();
  heading.focus();   // not task 1: a focused task looks ticked or selected
});

render();
