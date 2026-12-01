// ui/notice.js - notice(): a line of text over the view for a few seconds.
import '../world/country.js'; // (after the country's world, as when drive.html was one script)
export const noticeEl = document.getElementById('notice');
export let noticeOff;
export function notice(text) { // a short line at the top of the view
  noticeEl.textContent = text;
  noticeEl.hidden = false;
  clearTimeout(noticeOff);
  noticeOff = setTimeout(() => noticeEl.hidden = true, 3000);
}
