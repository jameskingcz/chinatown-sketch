// Text helpers shared by the pages and the tests. No DOM in here.
// In the content file a string may hold {name} (a figure from numbers, or a Thai line), **bold** and *italic*.
// Figures live once, in the numbers block, so a receipt can never disagree with the lesson.

export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const HOLE = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
const THAI_RUN = /[฀-๿]+/g;

export function placeholders(str) { return [...String(str).matchAll(HOLE)].map((m) => m[1]); }

// What a {name} stands for: { kind: 'number', value } or { kind: 'thai', line } or null.
export function lookup(name, content) {
  if (Object.hasOwn(content.numbers || {}, name)) return { kind: 'number', value: content.numbers[name] };
  if (Object.hasOwn(content.thai || {}, name)) return { kind: 'thai', line: content.thai[name] };
  return null;
}

// Plain text, for tests and for alt text. A Thai line reads: script, then how to say it.
export function fillText(str, content) {
  return String(str).replace(HOLE, (m, name) => {
    const hit = lookup(name, content);
    if (!hit) throw new Error('no such figure or Thai line: ' + m);
    return hit.kind === 'number' ? String(hit.value) : `${hit.line.thai} (${hit.line.roman})`;
  }).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1');
}

const thaiSpan = (s) => `<span class="th" lang="th">${s}</span>`;
// A Thai line on the page: the script, how to say it, and the label until someone has checked it.
export function thaiHtml(line, content) {
  const label = line.checked ? '' : ` <span class="unchecked">${esc(content.labels.unchecked)}</span>`;
  return `${thaiSpan(esc(line.thai))} <span class="roman">${esc(line.roman)}</span>${label}`;
}

// HTML for the page: everything escaped first, then the three kinds of markup.
export function fillHtml(str, content) {
  let out = esc(str);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  out = out.replace(THAI_RUN, (run) => thaiSpan(run));
  return out.replace(HOLE, (m, name) => {
    const hit = lookup(name, content);
    if (!hit) throw new Error('no such figure or Thai line: ' + m);
    return hit.kind === 'number' ? String(hit.value) : thaiHtml(hit.line, content);
  });
}

// Every string in a piece of data, with the path to it (for the tests).
export function strings(node, at = '', out = []) {
  if (typeof node === 'string') out.push([at, node]);
  else if (Array.isArray(node)) node.forEach((v, i) => strings(v, `${at}[${i}]`, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) strings(v, at ? `${at}.${k}` : k, out);
  return out;
}
