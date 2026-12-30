/**
 * A picture of one of the phone's screens (MOBILE UI) as this browser shows it. It is HTML, which only a browser can draw, so
 * when an AI app wants to see one the editor's server asks a page that is open for it (ai.js hears it, ai/server.mjs
 * asks). The phone's tab (looksphone.js) makes its frame with the same words.
 */
import { h } from './ui.js';
import { rulesCss, swapColours } from './mobilecss.js';

/** A screen's page: `data` is ui-mobile.json. Its own sheets are put in by dressPhone. */
export const phonePage = (data, s) => `<!DOCTYPE html><html><head><base href="/"><style>html,body{margin:0;height:100%;overflow:hidden}body{position:relative;background:linear-gradient(#8db9dd,#c9dfc4 62%,#7fa05c 62%,#5c7a40)}*{cursor:default!important;animation-duration:0s!important;pointer-events:auto!important}.mhud,.mh-skins,.mh-toasts,.touch-controls{pointer-events:none!important}</style>${data.css.map((c, i) => `<style class="its" data-i="${i}"></style>`).join('')}</head><body>${data.touch}${s.html}<style id="mobile-look"></style></body></html>`;

/** What the game draws as it runs: the maps are their pictures, a character a plain figure. Done once all are there. */
export function drawPhoneMaps(doc) {
  return Promise.all([...doc.querySelectorAll('canvas[data-pic]')].map((c) => new Promise((done) => {
    const g = c.getContext('2d'), w = c.width, hh = c.height;
    if (c.dataset.pic === 'someone') { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(w / 2, hh * 0.38, w * 0.17, 0, 7); g.fill(); g.beginPath(); g.ellipse(w / 2, hh * 0.86, w * 0.2, hh * 0.27, 0, 0, 7); g.fill(); done(); return; }
    const img = new Image(); img.onerror = done;
    img.onload = () => { const k = Math.max(w / img.width, hh / img.height), whole = c.closest('.mh-wm-stage'); g.imageSmoothingEnabled = !!whole; if (whole) g.drawImage(img, 0, 0, w, hh); else g.drawImage(img, (w - img.width * Math.max(1, k)) / 2, (hh - img.height * Math.max(1, k)) / 2, img.width * Math.max(1, k), img.height * Math.max(1, k)); done(); };
    img.src = `/assets/${c.dataset.pic}`;
  })));
}
/** Puts a look on the page: `m` { rules, colours }, `to` other colours to try in place of its. */
export function dressPhone(doc, data, m, urlOf, to = m.colours) {
  [...doc.querySelectorAll('.its')].forEach((s, i) => { const css = swapColours(data.css[i], to); if (s.textContent !== css) s.textContent = css; });
  doc.getElementById('mobile-look').textContent = rulesCss(m.rules, urlOf);
  for (const n of doc.querySelectorAll('[style*="color:"]')) { n.dataset.ink ??= n.style.color; n.style.color = swapColours(n.dataset.ink, to); }
}

const dataUrl = (blob) => new Promise((res, no) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = no; r.readAsDataURL(blob); });
const inlined = new Map();
const inline = (url) => { if (!inlined.has(url)) inlined.set(url, fetch(url).then((r) => (r.ok ? r.blob().then(dataUrl) : null), () => null)); return inlined.get(url); };
const NONE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/** The picture, as a data: address (PNG): `screen` its id, `look` { rules, colours } or nothing for the game's own. */
export async function phonePicture(screen, look, scale = 1.5) {
  const data = await fetch('/ui-mobile.json').then((r) => r.json()), s = data.screens.find((x) => x.id === screen);
  if (!s) throw new Error(`There is no phone screen ${screen}.`);
  const frame = h('iframe', { tabindex: -1, 'aria-hidden': 'true', style: `position:fixed;left:-9999px;top:0;border:0;width:${data.w}px;height:${data.h}px` });
  const loaded = new Promise((res) => { frame.onload = res; });
  frame.srcdoc = phonePage(data, s);
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    dressPhone(doc, data, look || {}, (pic) => `/assets/UI/${pic}`);
    doc.head.append(Object.assign(doc.createElement('style'), { textContent: '*{scrollbar-width:none!important}' }));   // (a phone shows none)
    await drawPhoneMaps(doc);
    // a picture made from a page can fetch nothing: all it shows goes into it
    for (const c of [...doc.querySelectorAll('canvas')]) { const i = doc.createElement('img'); for (const a of c.attributes) i.setAttribute(a.name, a.value); i.src = c.toDataURL(); c.replaceWith(i); }
    await Promise.all([...doc.querySelectorAll('img')].map(async (i) => { if (!i.src.startsWith('data:')) { i.removeAttribute('srcset'); i.src = (await inline(i.src)) || NONE; } await i.decode().catch(() => {}); }));
    const own = doc.getElementById('mobile-look'), urls = [...new Set([...own.textContent.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]))].filter((u) => !u.startsWith('data:'));
    for (const u of urls) own.textContent = own.textContent.replaceAll(u, (await inline(u)) || NONE);
    for (const b of doc.querySelectorAll('base, script')) b.remove();
    const page = new XMLSerializer().serializeToString(doc.documentElement), W = Math.round(data.w * scale), H = Math.round(data.h * scale);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${data.w} ${data.h}"><foreignObject width="${data.w}" height="${data.h}">${page}</foreignObject></svg>`;
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await img.decode();
    const c = h('canvas', { width: W, height: H }); c.getContext('2d').drawImage(img, 0, 0, W, H);
    return c.toDataURL('image/png');
  } finally { frame.remove(); }
}
