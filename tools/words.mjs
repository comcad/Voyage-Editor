/**
 * Writes own/words.json: every line the game says that is in no asset file, for the Locale tab to translate. It reads
 * the source of Voyage-Server (its scripts, and what its code sends to players) and of Voyage-Client (the words it
 * draws itself), which have to be beside this folder, or where is said:
 *   node tools/words.mjs [Voyage-Server] [Voyage-Client]
 * To be run again when either of them says something new. [[line, where it is from]] for each.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { textsIn, linesIn, linesOfScript } from '../scripttext.mjs';

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [server = path.join(here, '../Voyage-Server'), client = path.join(here, '../Voyage-Client')] = process.argv.slice(2);
function* files(dir, end, at = '') {
  for (const e of fs.readdirSync(path.join(dir, at), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const r = at ? `${at}/${e.name}` : e.name;
    if (e.isDirectory()) yield* files(dir, end, r); else if (r.endsWith(end)) yield [r, fs.readFileSync(path.join(dir, r), 'utf8')];
  }
}
const gather = () => { const m = new Map(); return { m, add: (l, at) => { if (!m.has(l)) m.set(l, at); } }; };

// ---------------------------------------------------------------- the scripts
const scripts = gather();
for (const [r, s] of files(path.join(server, 'scripts'), '.js')) if (/^(npc|quest|event|portal|reactor|item|map)\//.test(r)) for (const l of linesOfScript(s)) scripts.add(l, r.slice(0, -3));

// ---------------------------------------------------------------- the server's own code
const SENT = /^(?:dropMessage|message|yellowMessage|serverNotice|showHint|sendHint|sendYellowTip|earnTitleMessage|mapMessage|broadcastMessage|broadcastNotice|getNPCTalk\w*|send(?:Ok|Next|Prev|NextPrev|YesNo|Simple|AcceptDecline|Default|PlayerToNpc|PlayerOk|GetText|GetNumber)|showInfoText|sendPolice|announce|messageDark|partyMessage|dropMessageParty|showGuideText|guideHint|talkGuide|sendServerMessage|setServerMessage|startMapEffect|getScrollingMessage|giveCharacterStatus|sendMessage|notice|worldMessage|sendNote|putNpcText|addText|setDescription)$/;
const NOT = /^(?:info|warn|error|debug|trace|fatal|prepareStatement|execute\w*|getLogger|println|printf|\w*Exception|\w*Error|getInt|getString|getProperty|setProperty|getChildByPath|getData|equals\w*|startsWith|endsWith|contains|split|replace\w*|matches|getProvider\w*|getLong|setString|of|compile)$/;
const words = gather();
for (const [r, s] of files(path.join(server, 'src/main/java'), '.java')) {
  if (/^(?:net\/server\/admin|provider|database|config|tools\/mapletools)/.test(r)) continue;
  const talks = /^(?:client\/command|scripting)\//.test(r);
  for (const t of textsIn(s)) {
    if (t.same || t.by.some((b) => NOT.test(b)) || /^\s*(?:SELECT|INSERT|UPDATE|DELETE|REPLACE|CREATE)\b/.test(t.text)) continue;
    const sent = t.by.some((b) => SENT.test(b));
    if (!sent && !(talks && /\s\S+\s/.test(t.text))) continue;
    let n = 50;   // (what String.format puts in is a place too)
    for (const l of linesIn(t.text.replace(/%[-,.\d]*[sdf]/g, () => `{${n++}}`))) if (/\s/.test(l) || /^[A-Z].*[.!?]$/.test(l)) words.add(l, r.split('/').pop().slice(0, -5));
  }
}

// ---------------------------------------------------------------- the client's own words
const DRAWN = /^(?:uiText|text|tipText|small|label|title|notice|say|line|wrapText|richText|wrap|modal|toast|confirm|ask|alert|button|row|head|note|tell|chat|addLine|error|status|log|classed|el|h|overlayText|sheet|item|btn|check|choice|section|field|tab|message|sys|system|warn|fail|ok|msg|print|show\w*|draw\w*|open\w*|start\w*|add\w*|push|set\w*)$/i;
const KEYS = /^(?:title|label|body|text|buttons|name|names|desc|hint|msg|message|tip|head|note|placeholder|says?|lines?|words|ok|no|yes|help|about)$/i;
const DEAF = /^(?:querySelector\w*|getElementById|addEventListener|removeEventListener|json|fetch|createElement|setAttribute|getContext|RegExp|import|emit|on|expect|debug|URL|matchMedia|play|image|closest|getItem|setItem|readKept|writeKept|keep|load\w*|test|exec|includes|startsWith|endsWith|indexOf|split|replace\w*|match\w*|font|sprite|anim|sound|getAttribute|toggle|contains|dispatchEvent|register|defineProperty|spent)$/;
const drawn = gather();
for (const [r, s] of files(path.join(client, 'src'), '.js')) {
  if (/^(?:debug|ui\/gm|net|app\/(?:try|build|config)|data\/locale|social\/emoji|ui\/kit\/look)/.test(r)) continue;
  for (const t of textsIn(s)) {
    if (t.same || t.by.some((b, i) => i < 2 && DEAF.test(b))) continue;
    let n = 0;   // (what the client puts in the place of a %s or a %d is one more thing that changes)
    const v = /%[sd]/.test(t.text) && !/\{\d+\}/.test(t.text) ? t.text.replace(/%[sd]/g, () => `{${++n}}`) : t.text;
    if (/<svg|<path|<rect|viewport-fit|gradient\(|\bopacity=|^\((?:pointer|orientation|display-mode)|\d+ ?px |\}px |^\[assets\]/.test(v)) continue;
    if (/\.img|\.(?:png|js|json|mp3)\b|^[a-z]+[A-Z(]|\bpx\b|sans-serif|rgba?\(|^#[0-9a-f]{3,8}$|^\/|https?:|\bmh-|Max-Age|^Tahoma$|^[\w-]+\/[\w/{}.-]*$|[{};]\s*$|^[.#@][a-z-]+[ .:>{]|^--|=>/.test(v.replace(/\{\d+\}/g, 'X'))) continue;
    for (const l of (/<\w+[^>]*>/.test(v) ? v.split(/<\/?\w+[^>]*>/) : [v]).flatMap(linesIn)) {
      const phrase = /\p{L}{2,}[^\p{L}{}]*\s+\p{L}/u.test(l) || (/\{\d+\}/.test(l) && /\s/.test(l)), said = t.by.some((b) => DRAWN.test(b)) || KEYS.test(t.key);
      // (words in small letters alone are classes and ids; one word by itself has to be drawn, or called a text)
      if (phrase ? /[A-Z.!?,:%]/.test(l) || said : said && /^[A-Z][A-Za-z.!?' ]+[:.!?]?$/.test(l) && !/^[A-Z]?[a-z]+[A-Z]/.test(l)) if (!/^[a-z][\w-]*(?: [a-z][\w-]*)*$/.test(l) && !/^(?:Arial|Bt[A-Z]|Escape|Enter|Shift|Control|Tab|Backspace|Arrow\w+|Key[A-Z]|Digit\d|Space)/.test(l)) drawn.add(l, r.slice(0, -3));
    }
  }
}

const out = { scripts: [...scripts.m], server: [...words.m], client: [...drawn.m] };
fs.writeFileSync(path.join(here, 'own', 'words.json'), `{\n${Object.entries(out).map(([k, l]) => `${JSON.stringify(k)}: [\n${l.map((e) => JSON.stringify(e)).join(',\n')}\n]`).join(',\n')}\n}\n`);
console.log(Object.entries(out).map(([k, l]) => `${k}: ${l.length}`).join(', '), `(${(fs.statSync(path.join(here, 'own', 'words.json')).size / 1024).toFixed(0)} KB)`);
