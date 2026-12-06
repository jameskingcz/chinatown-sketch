// One tap to share the postcard. The picture is made in the browser and handed to the phone's own share sheet.
// Nothing is uploaded and nothing about the player is read or stored.
// The file is made BEFORE the tap (when the postcard is drawn), so navigator.share is called straight from the tap:
// iOS Safari refuses a share that arrives after an await. This module only ever reports what actually happened.

export const FILE_NAME = 'one-day-in-chinatown.png';

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png');
    else reject(new Error('no image'));
  });
}
export const makeFile = (blob) => (typeof File === 'function' ? new File([blob], FILE_NAME, { type: 'image/png' }) : null);

// What can this browser do? Decided without sharing anything. nav is injectable for tests.
export function shareMode(file, nav = globalThis.navigator) {
  try { if (file && nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) return 'share'; } catch { /* fall through */ }
  return 'save';
}

export function saveBlob(blob, name = FILE_NAME, doc = globalThis.document) {
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Call this directly inside the click handler, with a file made earlier. No awaits before nav.share.
// Resolves to what happened:
//   'shared'      the share sheet took it
//   'cancelled'   the player closed the share sheet
//   'downloading' a download was started (a desk browser); we cannot know where it went, so we do not say "saved"
//   'hold'        nothing was done: on a touch screen the honest advice is to press and hold the picture
export function shareNow({ file, blob, result, nav = globalThis.navigator, touch = false, doc = globalThis.document }) {
  const fallback = () => { if (touch) return 'hold'; try { saveBlob(blob, FILE_NAME, doc); return 'downloading'; } catch { return 'hold'; } };
  if (shareMode(file, nav) !== 'share') return Promise.resolve(fallback());
  let started;
  try { started = nav.share({ files: [file], title: result.title, text: result.shareText }); } catch { return Promise.resolve(fallback()); }
  return Promise.resolve(started).then(() => 'shared', (e) => (e && e.name === 'AbortError' ? 'cancelled' : fallback()));
}
export const SHARE_WORDS = { shared: 'Shared', cancelled: null, downloading: 'The picture is downloading', hold: 'Press and hold the picture to save it' };

export async function copyText(text, nav = globalThis.navigator, doc = globalThis.document) {
  try { if (nav && nav.clipboard && nav.clipboard.writeText) { await nav.clipboard.writeText(text); return true; } } catch { /* fall through */ }
  try {
    const t = doc.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    doc.body.appendChild(t); t.select(); const ok = doc.execCommand('copy'); t.remove(); return !!ok;
  } catch { return false; }
}
