/**
 * What the Locale tab, the store and the tools for AI apps share: the parts the game's text is in, where each text is
 * from, and what is checked of a translation.
 *
 * A language is a record of kind 'locale': tree { locale: { code, name }, texts: { <file>: { <path>: text } } }.
 * <file> is an asset file with words (String/Mob.img) and <path> where in it ("100100/name"); for the lines that are in
 * no file it is Server.img or Client.img, and the "path" the line in English. Number 1 is the game's own English,
 * changed: any other language falls back on it where it says nothing.
 */
export const LOCALE_DIR = 'Locale', LOCALE_INDEX = `${LOCALE_DIR}/languages.img`, ENGLISH = 1;
export const SERVER = 'Server.img', CLIENT = 'Client.img';
export const isLineFile = (rel) => rel === SERVER || rel === CLIENT;

const some = (...keys) => (k) => keys.includes(k);
/**
 * [id, name, what it is, [[file, which of its texts: by the last name of the path and all of them]]]. A part whose
 * words come from the lines (`from`) lists which of them.
 */
export const PARTS = [
  ['equips', 'Equips', 'Names and descriptions of what is worn', [['String/Eqp.img', (k, p) => p[1] !== 'Face' && p[1] !== 'Hair']]],
  ['use', 'Use items', 'Potions, scrolls, stars, arrows', [['String/Consume.img']]],
  ['setup', 'Set-up items', 'Chairs and the like', [['String/Ins.img']]],
  ['etc', 'Etc items', 'What monsters drop, what quests need', [['String/Etc.img']]],
  ['cash', 'Cash items', 'What the Cash Shop sells to use, and its categories', [['String/Cash.img'], ['Etc/Category.img', some('Name')]]],
  ['pets', 'Pets', 'Their names, and what they say', [['String/Pet.img'], ['String/PetDialog.img']]],
  ['looks', 'Hair and faces', 'What they are called', [['String/Eqp.img', (k, p) => p[1] === 'Face' || p[1] === 'Hair']]],
  ['skills', 'Skills', 'Names, descriptions, and each level', [['String/Skill.img']]],
  ['maps', 'Maps', 'Names of maps and streets', [['String/Map.img']]],
  ['mobs', 'Monsters', 'Names, and the Monster Book', [['String/Mob.img'], ['String/MonsterBook.img', some('episode')]]],
  ['npcs', 'NPCs', 'Names, what they say as you walk by, and the lines you pick when they offer more than one thing', [['String/Npc.img'], ['Etc/ScriptInfo.img']]],
  ['quests', 'Quests', 'The quest log: names and what is to be done', [['Quest/QuestInfo.img', (k) => !['showLayerTag', 'timerUI'].includes(k)], ['Etc/QuestCategory.img']]],
  ['questtalk', 'Quest talk', 'What NPCs say as a quest is given and handed in', [['Quest/Say.img']]],
  ['talk', 'NPC talk', 'What NPCs, portals and events say, from the server’s scripts', [[SERVER]], 'scripts'],
  ['messages', 'Server messages', 'Notices, answers to commands, warnings', [[SERVER]], 'server'],
  ['client', 'Windows and messages', 'The client’s own words: questions, buttons, notices', [[CLIENT]], 'client'],
  ['hints', 'Hints and tips', 'What shows under the mouse, and the tips in the chat', [['String/ToolTipHelp.img'], ['Etc/Tips.img', (k) => /^\d+$/.test(k)]]],
  ['events', 'Events', 'Monster Carnival’s skills, the OX quiz, Maple Life', [['Skill/MCSkill.img', some('name', 'desc')], ['Skill/MCGuardian.img', some('name', 'desc')], ['Etc/OXQuiz.img', some('q', 'd')], ['String/GLcloneC.img']]],
  ['papers', 'Rules and agreements', 'Terms of use, changing a name or a world, a blocked account', [['Etc/BlockReason.img', some('msg')], ['String/EULA.img'], ['String/NameChange.img'], ['String/TransferWorld.img']]],
].map(([id, name, about, files, from]) => ({ id, name, about, files, from }));
export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
export const FILES = [...new Set(PARTS.flatMap((p) => p.files.map(([f]) => f)))];

/** Whether a text has words of its own: not only codes ("#i4000018:# #t4000018:#"), numbers or a path. */
export const hasWords = (s) => /\p{L}/u.test(s.replace(/#[fFW][^#\n]*#|#[a-zA-Z@] ?\d*:?#?|\\[rnt]/g, ' ')) && !/^[\w-]+(?:\/[\w.-]+)+$/.test(s);

/** The texts of a tree with words in them: [[path, text]]. */
export function textsOf(tree) {
  const out = [], walk = (n, at) => {
    for (const k of Object.keys(n)) {
      const v = n[k];
      if (k[0] === '_' || k === 'Version') continue;
      if (typeof v === 'string') { if (hasWords(v) && !k.includes('/')) out.push([at + k, v]); } else if (v && typeof v === 'object') walk(v, `${at + k}/`);
    }
  };
  if (tree && typeof tree === 'object') walk(tree, '');
  return out;
}

/** What a language is told by: "pt-BR". */
export const isCode = (c) => /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/.test(c || '');
/** Those offered when one is begun: [code, its own name, its name in English]. */
export const KNOWN = [['es', 'Español', 'Spanish'], ['pt-BR', 'Português (Brasil)', 'Portuguese, Brazil'], ['pt-PT', 'Português (Portugal)', 'Portuguese, Portugal'], ['fr', 'Français', 'French'], ['de', 'Deutsch', 'German'], ['it', 'Italiano', 'Italian'], ['nl', 'Nederlands', 'Dutch'], ['pl', 'Polski', 'Polish'], ['ru', 'Русский', 'Russian'], ['uk', 'Українська', 'Ukrainian'], ['tr', 'Türkçe', 'Turkish'], ['cs', 'Čeština', 'Czech'], ['hu', 'Magyar', 'Hungarian'], ['ro', 'Română', 'Romanian'], ['el', 'Ελληνικά', 'Greek'], ['sv', 'Svenska', 'Swedish'], ['da', 'Dansk', 'Danish'], ['nb', 'Norsk', 'Norwegian'], ['fi', 'Suomi', 'Finnish'], ['ko', '한국어', 'Korean'], ['ja', '日本語', 'Japanese'], ['zh-CN', '简体中文', 'Chinese, simplified'], ['zh-TW', '繁體中文', 'Chinese, traditional'], ['th', 'ไทย', 'Thai'], ['vi', 'Tiếng Việt', 'Vietnamese'], ['id', 'Bahasa Indonesia', 'Indonesian'], ['ms', 'Bahasa Melayu', 'Malay'], ['tl', 'Filipino', 'Filipino']];

const CODES = /#[fFW][^#\n]*#|#[tzopmcivsqyuaRLB@h](?: ?\d+)?:?#?|#[bdegklnr](?![a-z])|\{\d{1,2}\}|%[-,.\d]*[sdf]/g;
const count = (list) => { const m = new Map(); for (const v of list) m.set(v, (m.get(v) || 0) + 1); return m; };
const said = (c) => (/^\{/.test(c) ? `${c}, which stands for something that changes` : /^#t/.test(c) ? `${c}, an item’s name` : /^#[iv]/.test(c) ? `${c}, a picture` : /^#o/.test(c) ? `${c}, a monster’s name` : /^#[p@]/.test(c) ? `${c}, an NPC’s name` : /^#m/.test(c) ? `${c}, a map’s name` : /^#h/.test(c) ? `${c}, the player’s name` : /^#L/.test(c) ? `${c}, the start of a choice` : c === '#l' ? '#l, the end of a choice' : /^#c/.test(c) ? `${c}, how many they have` : c);
/** What a translation has lost, or has too much of, against the text it is of: in words, none when it is fine. */
export function checkText(from, to) {
  const out = [], a = count(from.match(CODES) || []), b = count(to.match(CODES) || []);
  // (colours can move about as they like: only what shows something, or is a choice, has to be there)
  const colour = (c) => /^#[bdegknr]$/.test(c);
  for (const [c] of a) if (!colour(c) && !b.has(c)) out.push(`It has lost ${said(c)}.`);
  for (const [c] of b) if (!colour(c) && !a.has(c)) out.push(`${c} isn’t in the original.`);
  if ((a.get('#l') || 0) !== (b.get('#l') || 0) && a.has('#l') && b.has('#l')) out.push('It has a different number of choices.');
  if (/^\s*$/.test(to)) out.push('It is only spaces.');
  if (!/[\n\r]|\\n/.test(from) && /[\n\r]|\\n/.test(to)) out.push('The original is one line.');
  if (from.length <= 24 && to.length > Math.max(24, from.length * 2.2) && !/[.!?]$/.test(from)) out.push('It is much longer than the original, and may not fit where it is shown.');
  return out;
}

/** A language's tree, made safe: { locale, texts }. Files and paths it can't have are left out. */
export function cleanLocale(tree, id = 0) {
  const o = tree?.locale || {}, texts = {};
  for (const rel of FILES) {
    const list = tree?.texts?.[rel];
    if (!list || typeof list !== 'object' || Array.isArray(list)) continue;
    const out = Object.fromEntries(Object.entries(list).filter(([p, v]) => typeof v === 'string' && v !== '' && v.length <= 20000 && p && !/(?:^|\/)(?:__proto__|constructor|prototype|_[a-z]+)(?:\/|$)/.test(isLineFile(rel) ? '' : p)));
    if (Object.keys(out).length) texts[rel] = out;
  }
  // (the game's own: what each said before it was changed)
  const was = {};
  if (id === ENGLISH) for (const [rel, list] of Object.entries(texts)) { const w = Object.fromEntries(Object.keys(list).filter((p) => typeof tree.was?.[rel]?.[p] === 'string').map((p) => [p, tree.was[rel][p]])); if (Object.keys(w).length) was[rel] = w; }
  const code = id === ENGLISH ? 'en' : isCode(o.code) ? o.code : 'xx';
  return { locale: { code, name: String(o.name || (id === ENGLISH ? 'English' : code)).slice(0, 40), }, texts, ...(Object.keys(was).length ? { was } : {}) };
}
export const howMany = (tree) => Object.values(tree?.texts || {}).reduce((n, l) => n + Object.keys(l).length, 0);

/** Texts as a spreadsheet's rows, and back. One starting like a sum (=, +, -, @) gets a ' before it, or the program would work it out. */
const cell = (v) => { const s = /^['=+\-@\t]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export const toCsv = (rows) => `\ufeff${rows.map((r) => r.map((v) => cell(String(v ?? ''))).join(',')).join('\r\n')}\r\n`;
export function fromCsv(text) {
  const s = text.replace(/^\ufeff/, ''), head = s.slice(0, s.indexOf('\n') < 0 ? s.length : s.indexOf('\n')), by = [',', ';', '\t'].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a)), rows = [];
  let row = [], v = '', quoted = false, was = false;
  const put = () => { row.push(/^'['=+\-@\t]/.test(v) ? v.slice(1) : v); v = ''; was = false; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') v += c; else if (s[i + 1] === '"') { v += '"'; i++; } else quoted = false; } else if (c === '"' && !v && !was) { quoted = was = true; } else if (c === by) put(); else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; put(); rows.push(row); row = []; } else v += c;
  }
  if (v || row.length) { put(); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ''));
}
