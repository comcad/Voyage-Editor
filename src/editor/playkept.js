/**
 * A game that runs in a frame (lookplay.js, mapplay.js) is never taken off the page while it isn't looked at, in Edit or on
 * another tab: Safari draws a frame that was, on a page that is zoomed, too small when it comes back, with white beside it.
 * It stays as large as it was, out of sight (editor.css), and is told to rest: then it draws nothing and makes no sound.
 */
export const isSeen = (el) => !el.closest('[hidden]');
/** `el`: what the frame is in; `rest(on)` tells the game. Gives back a function that tells it again how it is (when it has just begun). */
export function keepDrawn(el, rest) {
  let was = null;
  const tell = (again = false) => { const on = !isSeen(el); if (!again && on === was) return; was = on; rest(on); };
  new MutationObserver(() => tell()).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  return () => tell(true);
}
