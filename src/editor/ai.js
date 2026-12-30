/**
 * The AI tab: a key for an AI app and what to copy into it, the keys there are, and what AI apps changed, each with its
 * undo. Also listenAi(), which every tab hears by when an AI changes something (ai/server.mjs sends it).
 */
import { h, fill, toast, openOnTab, savedElsewhere, TAB_OF, copyText } from './ui.js';
import { api } from './api.js';
import { phonePicture } from './phoneshot.js';

const here = new EventTarget();
let source = null;
/** Hears what AI apps do, from signing in until signing out: open things that changed are read again. */
export function listenAi() {
  source?.close();
  source = new EventSource('/api/ai/events');
  source.addEventListener('changed', (e) => {
    const d = JSON.parse(e.data);
    for (const x of d.done || []) if (TAB_OF[x.kind]) savedElsewhere(x.kind, x.id);
    here.dispatchEvent(new CustomEvent('changed', { detail: d }));
  });
  // an AI app wants to see one of the phone's screens, which only a browser can draw
  source.addEventListener('phone', async (e) => {
    const { token } = JSON.parse(e.data); let body;
    try { const want = await api(`/ai/phone/${token}`); body = { png: await phonePicture(want.screen, want.look) }; } catch (err) { body = { error: String(err.message || err).slice(0, 200) }; }
    api(`/ai/phone/${token}`, { method: 'POST', body }).catch(() => {});   // (another page may have been first)
  });
  source.addEventListener('working', (e) => here.dispatchEvent(new CustomEvent('working', { detail: JSON.parse(e.data) })));
}
export const stopAi = () => { source?.close(); source = null; };

/** Copies text, and says so on the button for a moment. */
async function copy(text, button) {
  if (!(await copyText(text))) return;
  const was = button.textContent; button.textContent = 'Copied'; setTimeout(() => { button.textContent = was; }, 1500);
}
const block = (text) => { const b = h('button', { type: 'button', onclick: () => copy(text, b) }, 'Copy'); return h('div', { class: 'ai-copy' }, h('pre', { class: 'script', tabindex: 0 }, text), b); };
const json = (v) => JSON.stringify(v, null, 2);
const when = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'never');

/** The ways apps are told about the editor: [name, what is shown]. */
function ways(key) {
  const at = location.origin, url = `${at}/mcp`, auth = { Authorization: `Bearer ${key}` }, name = 'voyage-editor';
  return [
    ['Let your AI do it', () => [
      h('p', null, 'If your AI can change its own settings (most coding assistants can), paste this into its chat. Then start it again.'),
      block(`Add an MCP server called "${name}" to your own settings. It is a remote server over HTTP.\nAddress: ${url}\nHeader: Authorization: Bearer ${key}\nWhen it is added, tell me whether you have to be started again.`)]],
    ['Settings file', () => [
      h('p', null, 'For Cursor and other apps that keep their MCP servers in a settings file. If the file has an ', h('code', null, 'mcpServers'), ' already, put only the ', h('code', null, name), ' part into it.'),
      block(json({ mcpServers: { [name]: { type: 'http', url, headers: auth } } })),
      h('p', null, 'VS Code keeps them in ', h('code', null, '.vscode/mcp.json'), ' and calls them ', h('code', null, 'servers'), ':'),
      block(json({ servers: { [name]: { type: 'http', url, headers: auth } } }))]],
    ['Address only', () => [
      h('p', null, 'For apps that only ask for an address. The key is in it, so treat the address like a password.'),
      block(`${url}/k/${key}`),
      h('p', { class: 'muted' }, 'An AI on a website connects from its own servers, so it can only reach an editor that is on the internet with https. One on this computer or your network needs an app that runs there.')]],
    ['Desktop app', () => [
      h('p', null, 'For apps that start a program. It needs ', h('a', { href: 'https://nodejs.org', target: '_blank', rel: 'noreferrer' }, 'Node.js'), ' 18 or newer. This way the AI can also use pictures from your computer.'),
      h('ol', null, h('li', null, h('a', { href: '/voyage-mcp.mjs', download: 'voyage-mcp.mjs' }, 'Download voyage-mcp.mjs'), ' and keep it somewhere.'), h('li', null, 'Put this in the app’s settings file, with the place you keep it in.')),
      block(json({ mcpServers: { [name]: { command: 'node', args: ['C:/Users/you/voyage-mcp.mjs', at, key] } } }))]],
  ];
}
const ASK = [
  'Make an NPC called Mira, a red-haired witch in a black robe who lives in Ellinia. Give her three quests about a missing cat, with a hat as the last reward.',
  'Make five potions from weak to strong, each with its own colour, and put them in a shop.',
  'Make a level 40 ice version of Mushmom that drops an ice sword you design.',
  'Make a small jumping map in the clouds with a treasure chest at the top, reached from Orbis.',
  'Turn the whole UI dark purple and move the logo on the login screen to the left.',
];

export function aiTab(host) {
  let keys = [], history = [], fresh = null, way = 0, running = new Map();
  const making = h('section', { class: 'ai-box' }), mine = h('section', { class: 'ai-box' }), did = h('section', { class: 'ai-box' }), now = h('p', { class: 'ai-now', role: 'status', hidden: true });
  const fail = (e) => toast(e.message, true);
  const load = async () => { try { ({ keys, history } = await api('/ai')); drawKeys(); drawDid(); } catch (e) { if (e.message !== 'Signed out.') fail(e); } };

  function drawMaking() {
    if (fresh) {
      const all = ways(fresh.key), tabs = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Which kind of app' }, all.map(([n], i) => h('button', { type: 'button', class: i === way ? 'on' : null, 'aria-pressed': i === way, onclick: () => { way = i; drawMaking(); } }, n)));
      fill(making, h('h2', null, `Connect ${fresh.name}`), h('p', null, h('strong', null, 'This is the only time the key is shown.'), ' Copy what your app needs now. If you lose it, make another.'), tabs, h('div', { class: 'ai-way' }, all[way][1]()),
        h('div', { class: 'dialog-foot' }, h('button', { type: 'button', class: 'primary', onclick: () => { fresh = null; drawMaking(); } }, 'Done')));
      return;
    }
    const name = h('input', { type: 'text', maxLength: 60, placeholder: 'My AI app' }), publish = h('input', { type: 'checkbox', checked: true }), scripts = h('input', { type: 'checkbox' }), go = h('button', { class: 'primary', type: 'submit' }, 'Make a key');
    fill(making, h('h2', null, 'Connect an AI app'),
      h('p', null, 'Give your own AI app a key to this editor, then tell it what you want in plain words: an NPC with quests, a new sword, a map, a class, a new look for the UI. It can do everything the editor can, and shows itself pictures of what it makes. You need an app that supports MCP servers.'),
      h('form', { class: 'form', onsubmit: async (e) => { e.preventDefault(); go.disabled = true; try { fresh = await api('/ai/keys', { method: 'POST', body: { name: name.value, publish: publish.checked, scripts: scripts.checked } }); way = 0; drawMaking(); await load(); } catch (err) { go.disabled = false; fail(err); } } },
        h('label', null, 'Name', name),
        h('label', { class: 'check' }, publish, 'It may publish (put things in the game). Without this it only makes drafts.'),
        h('label', { class: 'check' }, scripts, 'It may write server scripts. These run on your game server, so only allow it for an AI you watch.'),
        h('div', null, go)));
  }
  function drawKeys() {
    const tick = (k, what) => h('input', { type: 'checkbox', checked: k[what], 'aria-label': `${k.name} may ${what === 'publish' ? 'publish' : 'write scripts'}`, onchange: async (e) => { try { await api(`/ai/keys/${k.id}`, { method: 'POST', body: { [what]: e.target.checked } }); k[what] = e.target.checked; } catch (err) { e.target.checked = k[what]; fail(err); } } });
    mine.hidden = !keys.length;
    fill(mine, h('h2', null, 'Keys'), h('div', { class: 'table-scroll' }, h('table', null, h('thead', null, h('tr', null, ['Name', 'Last used', 'Publish', 'Scripts', ''].map((t) => h('th', null, t)))), h('tbody', null, keys.map((k) => h('tr', null,
      h('td', null, k.name, h('span', { class: 'muted' }, ` ...${k.end}`)), h('td', null, when(k.used), k.app ? h('span', { class: 'muted' }, ` by ${k.app}`) : null), h('td', null, tick(k, 'publish')), h('td', null, tick(k, 'scripts')),
      h('td', null, h('button', { type: 'button', class: 'quiet danger', onclick: async () => { if (!confirm(`Take away the key ${k.name}? The app that has it can’t get in any more. What it made stays.`)) return; try { await api(`/ai/keys/${k.id}`, { method: 'DELETE' }); await load(); } catch (e) { fail(e); } } }, 'Take away'))))))));
  }
  async function undo(e, force = false) {
    try {
      const r = await api('/ai/undo', { method: 'POST', body: { ids: [e.id], force } });
      if (r.undone.length) { toast('Undone.'); await load(); return; }
      if (/^Changed again/.test(r.left[0]?.why || '') && !force) { if (confirm(`${r.left[0].why}\n\nUndo it anyway? What was changed since is lost.`)) await undo(e, true); return; }
      toast(r.left[0]?.why || 'There was nothing to undo.', true);
    } catch (err) { fail(err); }
  }
  function drawDid() {
    fill(did, h('h2', null, 'What AI apps changed'), history.length ? h('ul', { class: 'ai-list' }, history.map((e) => {
      const things = (e.done || []).filter((d) => TAB_OF[d.kind]).slice(0, 6), say = e.says[0].toUpperCase() + e.says.slice(1);
      return h('li', { class: e.undone ? 'off' : null }, h('div', null, h('span', { class: 'ai-says' }, say), h('span', { class: 'muted small' }, `${when(e.at)}, ${e.who}${e.undone ? ', undone' : ''}`)),
        h('div', { class: 'ai-do' }, e.undone ? null : things.filter((d) => d.did !== 'discarded').slice(0, 3).map((d) => h('button', { type: 'button', class: 'quiet', onclick: () => openOnTab(d.kind, d.id) }, things.length > 1 ? `Open ${d.kind === 'gskill' ? 'skill' : d.kind === 'gjob' ? 'job' : d.kind} ${d.id}` : 'Open')), e.undone ? null : h('button', { type: 'button', onclick: () => undo(e) }, 'Undo')));
    })) : h('p', { class: 'empty' }, 'Nothing yet. What an AI app changes is listed here, and each change can be undone.'));
  }
  here.addEventListener('changed', () => { if (host.isConnected) load(); });
  here.addEventListener('working', ({ detail: d }) => {
    if (d.over) running.delete(d.id); else running.set(d.id, d);
    const w = [...running.values()].pop();
    now.hidden = !w; if (w) now.textContent = `${w.who} is working: ${w.tool.replace(/_/g, ' ')}...`;
  });
  fill(host, h('div', { class: 'ai' }, now, making, mine,
    h('section', { class: 'ai-box' }, h('h2', null, 'Things to ask for'), h('p', { class: 'muted small' }, 'Click one to copy it.'), h('ul', { class: 'ai-ask' }, ASK.map((t) => h('li', null, h('button', { type: 'button', class: 'quiet', title: 'Copy it', onclick: (e) => copy(t, e.currentTarget) }, t))))), did));
  drawMaking(); drawKeys(); drawDid(); load();
  return { show: load };
}
