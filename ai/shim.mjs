/**
 * What the page's drawing code asks a browser for, on the tools' thread: canvases and pictures (@napi-rs/canvas), and
 * addresses without a host, which are the editor's own. First of what ai/worker.mjs brings in.
 */
import { createCanvas, Image as Picture, GlobalFonts, ImageData as Data, Path2D as Path, loadImage } from '@napi-rs/canvas';
import { workerData } from 'worker_threads';

const out = globalThis.fetch, base = `http://127.0.0.1:${workerData.port}`;
/** The call that is running: its number goes with each request, for the editor to know what it may do and what it changed. */
export const running = { id: 0 };
/** For addresses that aren't the editor's: as it was. */
export const outside = (...a) => out(...a);
/** Done before each request to the editor (pics.mjs: pictures that wait to be sent). */
export const before = { send: async () => {} };
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (!u.startsWith('/')) return out(url, init);
  await before.send(u, init.method || 'GET');
  const how = init.method || 'GET', again = how === 'GET' || how === 'PUT' || u.endsWith('/here');   // (what does no harm twice)
  for (let n = 1; ; n++) {
    try { return await out(base + u, { ...init, headers: { ...init.headers, 'X-Voyage-Ai': `${workerData.secret}.${running.id}` } }); }
    catch (e) { if (!again || n > 3) throw e; console.error(`${how} ${u}: ${e.cause?.code || e.message}, asked again`); await new Promise((r) => setTimeout(r, 100 * n)); }
  }
};
class Img extends Picture {
  set src(v) {
    this.address = v;
    if (typeof v !== 'string' || v.startsWith('data:')) { super.src = v; return; }
    fetch(v).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => { super.src = Buffer.from(b); }).catch((e) => this.onerror?.(e));
  }
  get src() { return this.address; }
}
const nothing = () => {}, element = () => ({ style: { setProperty: nothing }, classList: { add: nothing, remove: nothing, toggle: nothing }, append: nothing, setAttribute: nothing, addEventListener: nothing, dataset: {} });
const set = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
set('Image', Img); set('ImageData', Data); set('Path2D', Path);
set('window', globalThis); set('devicePixelRatio', 1); set('location', { hash: '', href: `${base}/`, origin: base, host: new URL(base).host, search: '', pathname: '/' });
set('document', { createElement: (tag) => (tag === 'canvas' ? createCanvas(1, 1) : element()), createElementNS: element, documentElement: element(), body: null, cookie: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: nothing });
set('addEventListener', nothing); set('removeEventListener', nothing); set('dispatchEvent', nothing);
set('requestAnimationFrame', () => 0); set('cancelAnimationFrame', nothing);
set('ResizeObserver', class { observe() {} disconnect() {} });
set('localStorage', { getItem: () => null, setItem: nothing, removeItem: nothing });
set('OffscreenCanvas', class { constructor(w, h) { return createCanvas(w, h); } });
set('createImageBitmap', async (b) => loadImage(Buffer.from(await b.arrayBuffer())));
set('Audio', class { addEventListener() {} });
// the page's fonts, by what this machine has that is most like them
const have = new Set(GlobalFonts.families.map((f) => f.family)), LIKE = { Arial: ['Liberation Sans', 'Helvetica', 'DejaVu Sans'], Tahoma: ['Liberation Sans', 'DejaVu Sans'], Verdana: ['DejaVu Sans', 'Liberation Sans'], Georgia: ['Liberation Serif', 'DejaVu Serif'], 'Courier New': ['Liberation Mono', 'DejaVu Sans Mono'], Impact: ['Liberation Sans', 'DejaVu Sans'], 'Comic Sans MS': ['Liberation Sans', 'DejaVu Sans'] };
for (const [name, like] of Object.entries(LIKE)) if (!have.has(name)) { const f = like.find((x) => have.has(x)); if (f) GlobalFonts.setAlias(f, name); }
