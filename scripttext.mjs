/**
 * The words in program source: the texts of a script (JavaScript) or of the server's own code (Java) that somebody
 * playing gets to read. Texts joined with + are one line, with a place ({1}, {2}) for each thing between them that
 * changes as it runs: "You have " + n + " coins." is "You have {1} coins.". So Voyage-Client can tell the line when it
 * comes in (its data/locale.js), and a translation can put its places where its own language has them.
 */
import { core } from './src/editor/localewords.js';

const ID = /[A-Za-z_$\u00a1-\uffff]/, IDS = /[A-Za-z0-9_$\u00a1-\uffff]/, OPEN = { '(': ')', '[': ']', '{': '}' };
const ESC = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' };

/** Source as a tree of tokens: { t: 'str' | 'tpl' | 'id' | 'num' | 're' | 'p' | 'group', v, parts, kids, by }. */
function treeOf(s) {
  let i = 0;
  const readString = (q) => {
    let v = '';
    for (i++; i < s.length && s[i] !== q && s[i] !== '\n'; i++) {
      if (s[i] !== '\\') { v += s[i]; continue; }
      const c = s[++i];
      if (c === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 1, i + 5))) { v += String.fromCharCode(parseInt(s.slice(i + 1, i + 5), 16)); i += 4; }
      else if (c === 'x' && /^[0-9a-fA-F]{2}$/.test(s.slice(i + 1, i + 3))) { v += String.fromCharCode(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
      else if (c === '\r') { if (s[i + 1] === '\n') i++; } else if (c !== '\n') v += ESC[c] ?? c;
    }
    i++;
    return v;
  };
  const readAll = (end) => {
    const out = [];
    while (i < s.length) {
      const c = s[i], last = out[out.length - 1];
      if (c === end) { i++; return out; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
      if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; continue; }
      if (c === '"' && s.startsWith('"""', i)) { const e = s.indexOf('"""', i + 3); out.push({ t: 'str', v: s.slice(i + 3, e < 0 ? s.length : e).replace(/^\s*\n/, '') }); i = e < 0 ? s.length : e + 3; continue; }
      if (c === '"' || c === "'") { out.push({ t: 'str', v: readString(c) }); continue; }
      if (c === '`') {
        const parts = [], kids = [];
        let v = '';
        for (i++; i < s.length && s[i] !== '`';) {
          if (s[i] === '\\') { const e = s[i + 1]; if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) { v += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16)); i += 6; } else { v += e === '\n' ? '' : ESC[e] ?? e; i += 2; } } else if (s[i] === '$' && s[i + 1] === '{') { i += 2; parts.push(v); v = ''; kids.push({ t: 'group', v: '${', kids: readAll('}') }); } else v += s[i++];
        }
        i++; parts.push(v); out.push({ t: 'tpl', parts, kids }); continue;
      }
      if (c === '/' && (!last || (last.t === 'p' && last.v !== ')') || (last.t === 'id' && /^(return|typeof|case|in|of)$/.test(last.v)))) {
        let set = false;
        for (i++; i < s.length && (set || s[i] !== '/') && s[i] !== '\n'; i++) { if (s[i] === '\\') i++; else if (s[i] === '[') set = true; else if (s[i] === ']') set = false; }
        for (i++; IDS.test(s[i] || ''); i++);
        out.push({ t: 're' }); continue;
      }
      if (OPEN[c]) { i++; const by = c === '(' && last?.t === 'id' ? last.v : ''; out.push({ t: 'group', v: c, by, kids: readAll(OPEN[c]) }); continue; }
      if (ID.test(c)) { let e = i + 1; while (IDS.test(s[e] || '')) e++; out.push({ t: 'id', v: s.slice(i, e) }); i = e; continue; }
      if (/[0-9]/.test(c)) { let e = i + 1; while (/[0-9a-zA-Z_.]/.test(s[e] || '')) e++; out.push({ t: 'num', v: s.slice(i, e) }); i = e; continue; }
      const p = /^(?:===|!==|==|!=|\+=|\+\+|=>|&&|\|\||\?\?|\?\.|<=|>=)/.exec(s.slice(i, i + 3))?.[0] || c;
      out.push({ t: 'p', v: p }); i += p.length;
    }
    return out;
  };
  const out = [];
  while (i < s.length) out.push(...readAll(null));
  return out;
}

const ENDS = new Set([',', ';', '?', ':', '=', '+=', '==', '===', '!=', '!==', '&&', '||', '??', '=>', '<', '>', '<=', '>=', '!']), SAME = new Set(['==', '===', '!=', '!==']);
const WORDS = new Set(['return', 'case', 'throw', 'new', 'typeof', 'else', 'in', 'of', 'yield', 'await', 'const', 'let', 'var']);

/**
 * Every text of a source: { text, by (what it is given to: the names of the calls round it, the nearest first), key
 * (the name it is under: { title: "..." }), joined }.
 */
export function textsIn(source) {
  const out = [];
  const textOf = (operands) => {   // (one line of the joined ones, with places)
    let n = 0, v = '';
    for (const o of operands) {
      if (o.length === 1 && o[0].t === 'str') v += o[0].v;
      else if (o.length === 1 && o[0].t === 'tpl') o[0].parts.forEach((p, i) => { v += p; if (i < o[0].parts.length - 1) v += `{${++n}}`; });
      else v += `{${++n}}`;
    }
    return v;
  };
  const isText = (o) => o.length === 1 && (o[0].t === 'str' || o[0].t === 'tpl');
  const walk = (list, by) => {
    let seg = [], before = '', key = '';
    const close = (after) => {
      const ops = [[]];
      for (const t of seg) if (t.t === 'p' && t.v === '+') ops.push([]); else ops[ops.length - 1].push(t);
      const some = ops.filter((o) => o.length);
      if (some.some(isText)) out.push({ text: textOf(some), by, key, joined: some.length > 1, same: SAME.has(before) || SAME.has(after), named: after === ':' && before !== '?' });
      for (const t of seg) { if (t.t === 'group') walk(t.kids, t.by ? [t.by, ...by] : t.v === '(' ? by : t.v === '[' ? by : by); if (t.t === 'tpl') for (const k of t.kids) walk(k.kids, by); }
      key = after === ':' && seg.length === 1 && seg[0].t === 'id' ? seg[0].v : after === '=' && seg.length ? seg[seg.length - 1].v || '' : after === ',' || after === ';' ? '' : key;
      before = after; seg = [];
    };
    for (const t of list) {
      if (t.t === 'p' && ENDS.has(t.v)) close(t.v);
      else if (t.t === 'id' && WORDS.has(t.v)) close(t.v);
      else { seg.push(t); if (t.t === 'group' && t.v === '{') close(';'); }
    }
    close('');
  };
  walk(treeOf(source), []);
  return out;
}

const letters = (s) => s.replace(/\{\d+\}/g, ' ').replace(/#[a-zA-Z]\d*:?#?/g, ' ');
/** Whether a line can be told from others by its words: a word or more of its own. */
const isLine = (s) => { const w = letters(s); return s.includes('{1}') ? /\p{L}{3}/u.test(w) : /\p{L}{2}/u.test(w); };
/** A text as the lines it is told by: the choices of a list one by one, and each without the codes around it. */
export function linesIn(text) {
  const out = [];
  for (const part of text.split(/#L(?:\d+|\{\d+\})#|#l/)) {
    const said = core(part)[1].trim();
    if (!said || !isLine(said)) continue;
    // (its places are counted anew: there may have been others before it)
    const at = new Map();
    out.push(said.replace(/\{(\d+)\}/g, (all, n) => { if (!at.has(n)) at.set(n, at.size + 1); return `{${at.get(n)}}`; }));
  }
  return out;
}

const QUIET = /^(?:getProperty|setProperty|getIntProperty|setIntProperty|getEventManager|getEvent|getInstance|log|debug|error|warn|info|trace|print|println|getLogger|valueOf|equals|equalsIgnoreCase|startsWith|endsWith|contains|indexOf|split|replace|replaceAll|playSound|changeMusic|musicChange|showEffect|mapEffect|environmentChange|showInfo|showIntro|getReactorByName|getPortal|warp|load|importPackage|getStringProperty|spawnMonster|schedule|updateAreaInfo|containsAreaInfo|getQuestProgress|setQuestProgress|openNpc|openShopNPC|require|type|JavaImporter|lockUI|dispose|setDirectionStatus|killMonster|gate|setBossMsg)$/;
const SPEAKS = /^(?:send|say|ask|drop|message|yellow|notice|show|player|broadcast|give|map|add|talk|earn|light|popup)/i;
/** What a script says to players, each line once. */
export function linesOfScript(source) {
  const out = new Set();
  for (const t of textsIn(source)) {
    if (t.same || t.named || (t.by[0] && QUIET.test(t.by[0]))) continue;
    // (one word by itself is a name of something, unless it is said or is a choice)
    const loud = t.by.some((b) => SPEAKS.test(b)) || /#L|#l\b|#b|#k/.test(t.text);
    for (const l of linesIn(t.text)) if ((loud && !/^[a-z]\S*$/.test(l)) || /\s/.test(l) || /[.!?]$/.test(l)) if (!/^[\w./\\-]+\.(?:img|js|png|wav|mp3)|^[A-Za-z]+\/[\w/.]+$/.test(l)) out.add(l);
  }
  return [...out];
}
