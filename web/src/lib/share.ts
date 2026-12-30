/* Mizavo — sharing. Phones: the phone's own share menu. Computers: text is copied, and a picture opens a small window
   to copy or save it. */
import { el } from './dom';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export async function shareText(text: string): Promise<ShareOutcome> {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && typeof navigator.share === 'function') {
    try { await navigator.share({ text }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; /* else fall back to copying */ }
  }
  try { await navigator.clipboard.writeText(text); return 'copied'; }
  catch { return 'failed'; }
}

/** Share a picture together with its text. Falls back to the text alone where a phone can't share pictures. */
export async function sharePicture(file: File, text: string, title: string): Promise<ShareOutcome> {
  if (!window.matchMedia('(pointer: coarse)').matches) { pictureSheet(file, text, title); return 'shared'; }
  const data = { files: [file], text };
  if (typeof navigator.share === 'function' && navigator.canShare?.(data)) {
    try { await navigator.share(data); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; }
  }
  return shareText(text);
}

function pictureSheet(file: File, text: string, title: string): void {
  const dlg = el('dialog', 'appSheet shareSheet'), url = URL.createObjectURL(file), img = el('img'), row = el('div', 'shareRow');
  dlg.setAttribute('aria-label', title); img.src = url; img.alt = title;
  const button = (label: string, cls: string, act: () => Promise<void>, done: string) => {
    const b = el('button', 'btn ' + cls, label); b.type = 'button';
    b.onclick = async () => { try { await act(); b.textContent = done; } catch { b.textContent = "Couldn't copy"; } setTimeout(() => (b.textContent = label), 2200); };
    row.append(b); return b;
  };
  const canCopy = typeof ClipboardItem === 'function' && !!navigator.clipboard?.write;
  if (canCopy) button('Copy picture', 'primary', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]), 'Copied');
  button('Save picture', canCopy ? 'ghost' : 'primary', async () => { const a = el('a'); a.href = url; a.download = file.name; a.click(); }, 'Saved');
  button('Copy text', 'ghost', () => navigator.clipboard.writeText(text), 'Copied');
  const close = el('button', 'btn ghost', 'Close'); close.type = 'button'; close.onclick = () => dlg.close(); row.append(close);
  dlg.append(img, row);
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };   // a click outside
  dlg.onclose = () => { dlg.remove(); URL.revokeObjectURL(url); };
  document.body.append(dlg); dlg.showModal();
}
