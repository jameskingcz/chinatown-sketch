// The cheat sheet: how to do this in real life, assembled from what the player did, out of the bible's tip blocks.
// Where-to-stay first, then the order of the day, then at most five behaviour blocks, then the standing footer.
import { any } from './conds.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function longDate(iso) { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; }

const block = (t, kind) => ({ id: t.id, kind, title: t.title, lead: t.lead || null, text: t.text, by: t.by, url: t.url || null, links: t.links });

export function buildCheatSheet(C, sum) {
  const out = [];
  const tips = C.tips;
  const T = (id) => tips.find((t) => t.id === id);
  // 1. where to stay: solo guide if she met the solo traveller, calm version for the lanes and the river, lively otherwise
  const stay = any(T('T03').when, sum) ? T('T03') : any(T('T02').when, sum) ? T('T02') : T('T01');
  out.push(block(stay, 'stay'));
  // 2. the order of the day
  out.push(block(T('T04'), 'order'));
  // 3. behaviour: costly mistakes first, then praise, then gentle nudges
  const behaviour = tips.filter((t) => t.kind === 'behaviour');
  const mistakes = behaviour.filter((t) => any(t.mistake, sum)).sort((a, b) => (b.cost || 0) - (a.cost || 0) || a.id.localeCompare(b.id));
  const real = mistakes.filter((t) => (t.cost || 0) >= 2);
  const nudges = mistakes.filter((t) => (t.cost || 0) < 2);
  const praise = behaviour.filter((t) => !mistakes.includes(t) && any(t.praise, sum));
  const chosen = [...real.map((t) => block(t, 'mistake')), ...praise.map((t) => block(t, 'praise')), ...nudges.map((t) => block(t, 'mistake'))].slice(0, C.maxBehaviour);
  out.push(...chosen);
  // 4. always last: check before you go, with the checked date
  const foot = block(T('T00'), 'footer');
  foot.checked = C.checked;
  foot.text = `${foot.text} Facts last checked on ${longDate(C.checked)}.`;
  out.push(foot);
  return out;
}
