/* Mizavo — two small rules for the game's keyboard shortcuts (build 112). */

/** A browser or system shortcut (Ctrl+2 to switch tabs, Cmd+1, Alt+D): never an answer. */
export const isShortcut = (e: KeyboardEvent): boolean => e.ctrlKey || e.metaKey || e.altKey;

/* Did the person move to the selected button with the keyboard? A button that was only clicked stays selected too,
   and there Enter must keep meaning "start", "reveal" or "next". */
let byKeyboard = false;
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') byKeyboard = true; }, true);
document.addEventListener('pointerdown', () => { byKeyboard = false; }, true);

/** Enter while a button or link is selected with Tab: let it press that button instead. */
export function enterPressesButton(e: KeyboardEvent): boolean {
  const t = e.target instanceof Element ? e.target.closest('button,a[href],summary') : null;
  return byKeyboard && !!t && !t.closest('.opts.locked');   // an answer that can't change any more has nothing to press
}
