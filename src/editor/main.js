/**
 * Voyage-Editor's page: signing in, and the tabs. A tab is made the first time it is opened and kept, so going to
 * another and back loses nothing (a map being edited stays as it was).
 */
import { h, fill, toast, askedKind } from './ui.js';
import { api, whenSignedOut } from './api.js';
import { config } from '../config.js';
import { mapsTab } from './maps.js';
import { worldMapTab } from './worldmapboard.js';
import { thingsTab } from './things.js';
import { looksTab } from './looks.js';
import { cashShopTab } from './cashshop.js';
import { playerTab } from './playertab.js';
import { importTab } from './import.js';
import { localeTab } from './localetab.js';
import { fileBar, filesMoved } from './filebar.js';
import { aiTab, listenAi, stopAi } from './ai.js';

config.sheets = false;   // the editor's server sends every file as it is

/** Maps, and the world map they are on: two pages in one tab, each with the buttons that turn to the other. */
function mapsAndWorld(host) {
  const els = { map: h('div', { class: 'tab tab-maps' }), worldmap: h('div', { class: 'tab', hidden: true }) }, tabs = {}, buttons = [];
  let at = 'map';
  const kinds = () => { const el = h('div', { class: 'segmented kind-pick', role: 'group', 'aria-label': 'What to change' }, [['map', 'Maps', 'The maps themselves'], ['worldmap', 'World map', 'Where each map is on the world map: dots for your own maps, and pages of your own']].map(([k, name, title]) => h('button', { type: 'button', title, 'data-kind': k, onclick: () => turn(k) }, name))); buttons.push(...el.children); return el; };
  const make = (k) => (tabs[k] ??= (k === 'map' ? mapsTab : worldMapTab)(els[k], kinds));
  function turn(k) {
    if (k !== at) tabs[at]?.hide?.();
    at = k; for (const [n, el] of Object.entries(els)) el.hidden = n !== k;
    const tab = make(k); for (const b of buttons) { const on = b.dataset.kind === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    tab.show?.(); filesMoved();
  }
  const asked = () => { const k = askedKind(); if (els[k]) { if (k !== at) turn(k); return true; } return false; };
  host.classList.remove('tab-maps'); host.classList.add('tab-two');
  fill(host, els.map, els.worldmap); make('map');
  window.addEventListener('voyage-open', asked);
  return { show: () => { if (!asked() || at === 'map') turn(at); }, hide: () => tabs[at]?.hide?.(), files: () => tabs[at]?.files?.() || null, unsaved: () => Object.values(tabs).some((t) => t.unsaved?.()) };
}

const TABS = [
  { id: 'login', name: 'Login Screens', make: (el) => looksTab(el, 'login') },
  { id: 'maps', name: 'Maps', make: mapsAndWorld },
  { id: 'items', name: 'Items', make: (el) => thingsTab(el, [['item', 'Items'], ['equip', 'Equips'], ['pet', 'Pets', 'Change one of the game’s pets, or make one of your own, from one picture, from many or from a copy: how it moves, what it obeys and says, what it eats and wears. Try it here before anyone has it.'],
    ['petequip', 'Pet equips', 'What pets wear and use. Change the game’s own, or make one from a picture: put it on once, and it is on every frame of every pet you pick, to move about where it needs it.'],
    ['chair', 'Chairs', 'Change one of the game’s chairs or an imported one, or make one of your own from a picture. Somebody sits on it here while you put it in its place, animate it and say what it gives back.'],
    ['effect', 'Effects', 'What the Cash Shop sells to have hearts, an aura or wings about you. Change one of the game’s or an imported one, or make one of your own: from the ready-made ones, or from your pictures. Somebody has it on here, and walks, jumps and fights while you put it in its place and animate it.'],
    ['throwable', 'Throwables', 'Throwing stars, arrows, bullets and what else is thrown or shot. Change one of the game’s or an imported one, or make one of your own from a picture. Somebody throws it at a monster here while you animate it, and say how strong it is and whether it can be recharged.'],
    ['mount', 'Mounts', 'Change one of the game’s mounts and saddles or an imported one, or make one of your own, from one picture or many. Somebody rides it here while you put it and its rider in their place, animate it and say how fast it goes.']], 'Find an item or an equip by its number or name to change its name, its stats or its icon, or make one of your own from a copy.') },
  { id: 'npcs', name: 'NPCs', make: (el) => thingsTab(el, [['npc', 'NPCs']], 'Find an NPC by its number or name to change it, or make one of your own from a copy or from a picture you brought in.') },
  { id: 'jobs', name: 'Jobs', make: (el) => thingsTab(el, [['job', 'Jobs'], ['gjob', '']], 'Make a class of your own, or change one of the game’s jobs. In a class of yours, a Beginner becomes its 1st job by a questline, and goes on to the 2nd, 3rd and 4th by one each. The quests and the skills of every job are on its board.') },
  { id: 'skills', name: 'Skills', make: (el) => thingsTab(el, [['skill', 'Skills'], ['gskill', '']], 'Change one of the game’s skills, or make one of your own: what it does, its levels, its icon, its sounds and its animations from your pictures. Give it to any job, yours or the game’s.') },
  { id: 'mobs', name: 'Mobs', make: (el) => thingsTab(el, [['mob', 'Monsters'], ['mobskill', 'Skills', 'What monsters can do: curse players, heal and guard themselves, call others, leave a poison cloud. Make one of your own, or find one of the game’s to change it, then give it to a monster: here, or on the monster’s own board under Skills.'], ['reactor', 'Reactors', 'The boxes, plants and rocks of a map: hit, stepped into, or with a skill used or an item dropped on them. Find one of the game’s by its number to change it, or make your own from a picture or a copy: what moves it on, and what it drops or does when it breaks.']], 'Find a monster by its number or name to change its looks, its stats and what it drops, or make one of your own from a copy or from a picture you brought in.') },
  { id: 'player', name: 'Player', make: playerTab },
  { id: 'ui', name: 'UI', make: looksTab },
  { id: 'quests', name: 'Quests', make: (el) => thingsTab(el, [['quest', 'Quests']], 'Find a quest by its number or name to change it, or make one of your own: what it says, which NPC gives it, what it needs and what it gives.') },
  { id: 'shop', name: 'Cash Shop', make: cashShopTab },
  { id: 'locale', name: 'Locale', make: localeTab },
  { id: 'import', name: 'Import/Export', make: importTab },
  { id: 'ai', name: 'AI', make: aiTab },
];
const root = document.getElementById('app');
let session = { in: false, password: false };

async function start() {
  try { session = await api('/session'); } catch (e) { fill(root, h('main', { class: 'signin' }, h('h1', null, 'Voyage editor'), h('p', { class: 'error' }, e.message))); return; }
  if (session.in) shell(); else signIn();
}

function signIn(message = '') {
  const pass = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true, 'aria-label': 'Password' });
  const error = h('p', { class: 'error', role: 'alert' }, message);
  const button = h('button', { class: 'primary', type: 'submit' }, 'Sign in');
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      button.disabled = true; error.textContent = '';
      try { await api('/login', { method: 'POST', body: { password: pass.value } }); session.in = true; if (message) location.reload(); else shell(); } // (signed out by a restart: the page is loaded anew, as the editor may be a newer one)
      catch (err) { error.textContent = err.message; button.disabled = false; pass.select(); }
    },
  }, h('label', null, 'Password', pass), button, error);
  fill(root, h('main', { class: 'signin' }, h('h1', null, 'Voyage editor'), h('p', { class: 'muted' }, 'Sign in with the password set as Editor.Password in conf/editor.conf.'), form));
  pass.focus();
}

function shell() {
  const made = new Map();
  let current = null;
  const body = h('div', { class: 'tab-body' });
  const links = TABS.map((t) => h('a', { href: `#${t.id}`, role: 'tab', id: `tab-${t.id}` }, t.name));
  const open = () => {
    const tab = TABS.find((t) => t.id === location.hash.slice(1)) || TABS[0];
    if (current === tab) return;
    if (current) { const was = made.get(current.id); was.el.hidden = true; was.tab.hide?.(); }
    current = tab;
    let m = made.get(tab.id);
    if (!m) {
      const el = h('div', { class: `tab tab-${tab.id}`, role: 'tabpanel', 'aria-labelledby': `tab-${tab.id}` });
      body.append(el);
      m = { el, tab: tab.make(el) };
      made.set(tab.id, m);
    }
    m.el.hidden = false;
    m.tab.show?.();
    filesMoved();
    links.forEach((a, i) => { const on = TABS[i] === tab; a.classList.toggle('on', on); a.setAttribute('aria-selected', on); });
    document.title = `${tab.name} - Voyage editor`;
  };
  // leaving the page with a map not yet saved asks first
  addEventListener('beforeunload', (e) => { if ([...made.values()].some((m) => m.tab.unsaved?.())) { e.preventDefault(); e.returnValue = ''; } });
  whenSignedOut(() => { stopAi(); removeEventListener('hashchange', open); for (const m of made.values()) m.tab.hide?.(); signIn('You were signed out. Sign in again.'); });
  const out = session.password ? h('button', { class: 'quiet', onclick: async () => { try { await api('/logout', { method: 'POST' }); } catch { /* signed out either way */ } location.reload(); } }, 'Sign out') : null;
  fill(root,
    h('header', { class: 'top' }, h('div', { class: 'brand' }, 'Voyage editor'), h('nav', { role: 'tablist', 'aria-label': 'Sections' }, links), h('div', { class: 'top-right' }, out)),
    body, fileBar(root, () => made.get(current?.id)?.tab.files?.() || null));
  addEventListener('hashchange', open);
  open();
  listenAi();
}

addEventListener('unhandledrejection', (e) => { if (e.reason?.message && e.reason.message !== 'Signed out.') toast(e.reason.message, true); });
start();
