/** The game's words, in its own language and in others: reading them, and changing many at once. */
import { ENGLISH, KNOWN, PARTS, isCode } from '../../src/editor/locales.js';
import { api, str, int, bool, one, arr, obj, wrong } from '../kit.mjs';
import { publish } from './general.mjs';

const PART_LIST = PARTS.map((p) => `${p.id}: ${p.about.toLowerCase()}`).join('; '), LANGUAGE = 'Which language: its number, name or code ("pt-BR"); "English" is the game’s own';
const clean = (s) => String(s ?? '').trim().toLowerCase();
const NEXT = 'Players get it the next time they open or reload the game: nothing has to be restarted.';
/** A language by its number, name or code. */
async function langOf(v) {
  const { languages } = await api('/locale'), want = clean(v), hits = languages.filter((l) => String(l.id) === want || clean(l.code) === want || clean(l.name) === want || clean(KNOWN.find(([c]) => c === l.code)?.[2]) === want);
  if (!hits.length) wrong(`There is no language “${v}”. There are: ${languages.map((l) => `${l.id} ${l.name} (${l.code})`).join(', ')}. make_language begins another.`);
  return hits[0];
}
const say = (s) => JSON.stringify(s);
async function put(x, l, a) { if (x.publish) { const did = await publish('locale', l.id, a); if (did.length) a.line(`${l.name} is published. ${NEXT}`); } else a.note('It is in the draft: publish it (publish, kind locale) for players to have it.'); }

export default [
  {
    name: 'read_language', title: 'Read the game’s words', readOnly: true,
    description: `The game’s text (about 100,000 texts: names, descriptions, quests, what NPCs and the server say, the client’s windows), and what it says in a language. With no arguments: which languages there are, and how much of each part is done. With a language: its texts, a page at a time, each with a key that change_language takes. To translate a part, read it with show "todo" again and again: what is done no longer comes. The parts: ${PART_LIST}.`,
    input: obj({ language: str(LANGUAGE), part: one(PARTS.map((p) => p.id), 'Only this part'), show: one(['all', 'todo', 'done', 'wrong'], 'todo: nothing written yet; done; wrong: may have lost a code or not fit. all when left out'), query: str('Words in the original or the translation, or the number of an item, a map, an NPC'), from: int('Go on from this one', { minimum: 0 }), count: int('How many (100 when left out)', { minimum: 1, maximum: 500 }), unique: bool('Each text once, however many places say it (for show "todo", with change_language’s everywhere)') }),
    async run({ language, part = '', show = 'all', query = '', from = 0, count = 100, unique }, a) {
      if (language === undefined) {
        const s = await api('/locale');
        a.line(`The game has ${s.total} texts. The languages:`, ...s.languages.map((l) => `  ${l.id} ${l.id === ENGLISH ? `English, the game’s own: ${l.done} changed` : `${l.name} (${l.code}): ${l.done} of ${s.total} done`}${l.live ? ', published' : ''}${l.waits ? `, ${l.live ? 'changed since' : 'a draft'}` : ''}${l.first ? ', everybody starts in it' : ''}`), 'The parts:', ...PARTS.map((p) => `  ${p.id} (${p.name}, ${s.parts[p.id] || 0}): ${p.about}`));
        return;
      }
      const l = await langOf(language), got = await api(`/locale/${l.id}/texts?${new URLSearchParams({ part, show, q: query, from, n: unique ? 500 : count })}`), seen = new Set(), rows = [];
      let read = 0;
      for (const r of got.rows) { if (rows.length >= count) break; read++; if (unique && seen.has(r.o)) continue; seen.add(r.o); rows.push(r); }
      const [done, all] = part ? got.parts[part] || [0, 0] : Object.values(got.parts).reduce((x, y) => [x[0] + y[0], x[1] + y[1]], [0, 0]);
      a.line(`${l.id === ENGLISH ? 'English, the game’s own' : `${l.name} (${l.code})`}${part ? `, ${part}` : ''}: ${done} of ${all} ${l.id === ENGLISH ? 'changed' : 'done'}. ${got.total} here, from ${from}${from + read < got.total ? `; go on with from ${from + read}${show === 'todo' ? ' (or 0, once these are written)' : ''}` : ''}.`,
        'Each: key | where | original | what it says in the language', ...rows.map((r) => `${say(r.f === 'Server.img' || r.f === 'Client.img' ? r.f : `${r.f}|${r.p}`)} | ${r.at}${r.more ? ` (+${r.more} the same)` : ''} | ${say(r.o)}${r.t !== undefined ? ` | ${say(r.t)}` : ''}${r.wrong ? ` | CHECK: ${r.wrong.join(' ')}` : ''}`));
    },
  },
  {
    name: 'make_language', title: 'Begin a language, or change what it is called', idempotent: false,
    description: 'Begins a translation of the game, or changes a language’s name or code, or makes it the one everybody starts in. Then read_language and change_language write it.',
    input: obj({ language: str(`${LANGUAGE}. Left out: a new one`), name: str('What players see it called, in the language itself ("Português (Brasil)")'), code: str('What browsers call it: "fr", "pt-BR"'), like: str('A new one: the language it begins as a copy of'), first: bool('Everybody starts in it, unless they picked another (once it is published); false: whose browser is in it does'), publish: bool('Put it in the game too') }),
    async run(x, a) {
      if (x.code !== undefined && !isCode(x.code)) wrong('A code is two or three small letters, and a country if need be: "pt", "pt-BR".');
      let l;
      if (x.language === undefined) {
        const known = KNOWN.find(([c, n, e]) => c === x.code || clean(n) === clean(x.name) || clean(e) === clean(x.name)), code = x.code || known?.[0] || wrong('Give its code: "fr", "pt-BR".'), name = x.name && !(known && clean(known[2]) === clean(x.name)) ? x.name : known?.[1] || wrong('Give its name.');
        const was = (await api('/locale')).languages.find((o) => o.code === code);
        if (was) a.note(`There was a language with that code already: ${was.id} ${was.name}.`);
        const { id } = await api('/free/locale'), from = x.like ? await api(`/c/locale/${(await langOf(x.like)).id}`) : null;
        await api(`/c/locale/${id}`, { method: 'PUT', body: { words: { name }, tree: { locale: { code, name }, texts: from?.tree.texts || {} } } });
        l = { id, name, code }; a.line(`Begun: language ${id}, ${name} (${code}).`).did(`Began the language ${name}`);
      } else {
        l = await langOf(x.language);
        if (l.id === ENGLISH) { if (x.name || x.code) wrong('The game’s own language is English: only its words can be changed.'); } else if (x.name || x.code) {
          const rec = await api(`/c/locale/${l.id}`), name = x.name || rec.words.name, code = x.code || rec.tree.locale.code;
          await api(`/c/locale/${l.id}`, { method: 'PUT', body: { ...rec, words: { name }, tree: { ...rec.tree, locale: { code, name } } } });
          a.line(`Language ${l.id} is ${name} (${code}).`).did(`Changed what language ${l.id} is called`); l = { ...l, name, code };
        }
      }
      if (x.first !== undefined) {
        if (!a.may.publish) wrong('This key may not publish, and which language players start in counts at once.');
        await api('/locale/first', { method: 'POST', body: { id: x.first ? l.id : 0 } }); a.line(x.first ? `Everybody starts in ${l.name} once it is published.` : 'Everybody starts in their browser’s language.').did(`Changed which language players start in`);
      }
      await put(x, l, a);
    },
  },
  {
    name: 'change_language', title: 'Write many of the game’s words', idempotent: true,
    description: 'Writes texts of a language, up to 2,000 in one call; in English it changes what the game says itself. Keep the codes of each text as they are ({1} and {2} stand for what changes, #b #k #e #n colours, #t2000000# an item’s name, #o a monster’s, #p an NPC’s, #m a map’s, #h # the player, #L0#...#l a choice, \\n and \\r\\n ends of lines): only their place may change. Names stay short: they have to fit where the original did. The answer says which lost something. One call can be undone as a whole (undo).',
    input: obj({
      language: str(LANGUAGE), texts: arr(obj({ key: str('As read_language gave it ("String/Mob.img|100100/name"). For Server.img and Client.img, original has to be there too'), original: str('What it says in the original: without a key, everything that says exactly this is written'), text: str('What it says in the language. Empty: nothing, so the original again') }, ['text']), 'What to write', { minItems: 1, maxItems: 2000 }),
      everywhere: bool('Others that say the same in the original, and have nothing yet, get it too (yes when left out, but not in English)'), publish: bool('Put it in the game too'),
    }, ['language', 'texts']),
    async run(x, a) {
      const l = await langOf(x.language), set = x.texts.map((t) => {
        const i = (t.key || '').indexOf('|');
        if (i > 0) return [t.key.slice(0, i), t.key.slice(i + 1), t.text || null];
        if (t.original === undefined) return wrong(`Give the original of ${t.key ? `a ${t.key} text` : 'each text without a key'} (“${t.text.slice(0, 60)}”).`);
        return [t.key || null, t.original, t.text || null];
      });
      const got = await api(`/locale/${l.id}/texts`, { method: 'POST', body: { set, same: x.everywhere ?? l.id !== ENGLISH } });
      a.line(`${got.changed} text${got.changed === 1 ? '' : 's'} changed in ${l.name}.${got.unknown ? ` ${got.unknown} of what was sent isn’t in the game: check its keys and originals.` : ''}`).did(`Wrote ${got.changed} texts in ${l.name}`);
      if (got.changed) {
        const wrote = new Set(got.was.map(([f, p]) => `${f}\n${p}`)), bad = (await api(`/locale/${l.id}/texts?show=wrong&n=500`)).rows.filter((r) => wrote.has(`${r.f}\n${r.p}`));
        if (bad.length) a.note(`${bad.length} of them may not be right:\n${bad.slice(0, 40).map((r) => `  ${say(r.f === 'Server.img' || r.f === 'Client.img' ? r.o : `${r.f}|${r.p}`)}: ${r.wrong.join(' ')}`).join('\n')}`);
        await put(x, l, a);
      }
    },
  },
  {
    name: 'replace_in_language', title: 'Find and replace in the game’s words', idempotent: true,
    description: 'Finds words and puts others in their place, in everything a language says or one part of it ("Mushroom" by "Shroom" in the whole game). In English it goes through all the game says; in another language, through what has been translated. Look first (look: true): it says how many texts change, and shows some.',
    input: obj({ language: str(LANGUAGE), find: str('The words to find'), put: str('What goes in their place (empty: they are taken out)'), part: one(PARTS.map((p) => p.id), 'Only in this part'), whole_words: bool('Not inside longer words (yes when left out)'), exact_case: bool('Only with the same capitals (yes when left out)'), look: bool('Only say what would change'), publish: bool('Put it in the game too') }, ['language', 'find', 'put']),
    async run(x, a) {
      const l = await langOf(x.language), got = await api(`/locale/${l.id}/replace`, { method: 'POST', body: { find: x.find, put: x.put, part: x.part || '', words: x.whole_words ?? true, exact: x.exact_case ?? true, dry: !!x.look } });
      a.line(got.found ? `${x.look ? `${got.found} texts would change` : `${got.changed} texts changed`} in ${l.name}:` : `“${x.find}” is nowhere there.`, ...got.some.map(([from, to, at]) => `  ${at}: ${say(from)} -> ${say(to)}`), got.found > got.some.length ? `  and ${got.found - got.some.length} more` : null);
      if (got.changed) { a.did(`Put “${x.put}” for “${x.find}” in ${got.changed} texts of ${l.name}`); await put(x, l, a); }
    },
  },
];
