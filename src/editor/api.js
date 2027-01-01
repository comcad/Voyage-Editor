/** The editor page talking to its server: JSON both ways. */

let onSignedOut = () => {};
/** What to do when the server says the page isn't signed in any more. */
export function whenSignedOut(fn) { onSignedOut = fn; }

/** GET (or `method` with a `body`) /api<path>; the answer as JSON, or an Error with the server's own words. */
export async function api(path, { method = 'GET', body, raw = false } = {}) {
  const res = await fetch(`/api${path}`, {
    method, credentials: 'same-origin',
    headers: { ...(method !== 'GET' ? { 'X-Voyage-Admin': '1' } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && path !== '/login') { onSignedOut(); throw new Error('Signed out.'); }
  if (raw && res.ok) return res;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `The server answered ${res.status}.`);
  return data;
}

/** Sends a picture (a PNG blob) to /api<path>; the server's answer as JSON. */
export const sendPicture = (path, blob) => sendFile(path, blob, 'image/png');
/** Files the server sent as one (store.mjs framed()): [[name, bytes]]. */
export async function unframed(res) {
  const all = await res.arrayBuffer(), n = new DataView(all).getUint32(0), list = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))), out = [];
  let at = 4 + n;
  for (const [name, size] of list) { out.push([name, new Uint8Array(all, at, size)]); at += size; }
  return out;
}
/** Pictures of yours for looks, by name: [[name, bytes]], those that are there. */
export async function lookPictures(names) {
  if (!names.length) return [];
  const { keys } = await api('/picture-parcels/ui', { method: 'POST', body: { names } });
  return (await Promise.all(keys.map(async (k) => unframed(await api(`/picture-batch/ui/${k}`, { raw: true }))))).flat();
}
/** Sends many pictures, for looks unless `kind` says ([{ name, label, folder, blob }]), a few hundred at a time; `say(done, all)` as they go. */
export async function sendLookPictures(list, say = () => {}, kind = 'ui') {
  for (let i = 0; i < list.length;) {
    const some = [];
    let size = 0;
    while (i < list.length && some.length < 400 && (!some.length || size + list[i].blob.size < 24 * 1024 * 1024)) { size += list[i].blob.size; some.push(list[i++]); }
    const head = new TextEncoder().encode(JSON.stringify(some.map((p) => ({ name: p.name, label: p.label, folder: p.folder, size: p.blob.size })))), n = new DataView(new ArrayBuffer(4));
    n.setUint32(0, head.length);
    await sendFile(`/picture-batch/${kind}`, new Blob([n.buffer, head, ...some.map((p) => p.blob)]), 'application/octet-stream');
    say(i, list.length);
  }
}
/** Sends a file (a blob of `type`) to /api<path>; the server's answer as JSON. */
export async function sendFile(path, blob, type) {
  const res = await fetch(`/api${path}`, { method: 'PUT', credentials: 'same-origin', headers: { 'X-Voyage-Admin': '1', 'Content-Type': type }, body: blob });
  if (res.status === 401) { onSignedOut(); throw new Error('Signed out.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `The server answered ${res.status}.`);
  return data;
}
