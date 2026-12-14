// Copied unchanged from games/bangkok-day/src/logic/links.js at commit 64011a0.
// The one rule for a link the game may show: her own article pages on thailandwithtereza.com, https, and nothing after
// the path (no query, no fragment: that is where a tracking or booking parameter would ride). The end screen
// (src/ui/end/end.js) and the in-game panels (src/ui/ui.js) hold the same test; tests/exchange.test.mjs keeps the three alike.
export const SITE = 'https://thailandwithtereza.com/';
export const safeLink = (url) => (typeof url === 'string' && url.startsWith(SITE) && !/[?#]/.test(url) ? url : null);
