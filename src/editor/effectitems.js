/** Which items put an effect on who uses them, and the numbers for those of your own (used by the page and by the editor's server). */
export const isEffectItem = (id) => Math.floor(id / 10000) === 501;
export const EFFECT_OWN = [5011000, 5019999];
/** What somebody can be doing when an effect has pictures of its own for it: [key, name, the game's poses]. */
export const MOVES = [
  ['stand', 'Standing', ['stand1', 'stand2']], ['walk', 'Walking', ['walk1', 'walk2']], ['jump', 'Jumping', ['jump']], ['alert', 'After a hit', ['alert']],
  ['attack', 'Attacking', ['swingO1', 'swingO2', 'swingO3', 'swingOF', 'swingT1', 'swingT2', 'swingT3', 'swingTF', 'swingP1', 'swingP2', 'swingPF', 'stabO1', 'stabO2', 'stabOF', 'stabT1', 'stabT2', 'stabTF', 'shoot1', 'shoot2', 'shootF', 'proneStab', 'heal']],
  ['prone', 'Lying down', ['prone']], ['sit', 'Sitting', ['sit']], ['fly', 'Swimming', ['fly']], ['climb', 'Climbing', ['ladder', 'rope']], ['dead', 'Dead', ['dead']],
];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** Where a picture says "the same as that one", the picture itself, so that each can be changed alone. */
export function plainEffect(effect) {
  if (!isObj(effect)) return effect;
  const at = (path) => path.reduce((n, k) => (isObj(n) ? n[k] : undefined), effect);
  const real = (v, path, deep = 0) => {
    if (!isObj(v) || typeof v._uol !== 'string' || deep > 8) return v;
    const p = path.slice(0, -1);
    for (const s of v._uol.split('/')) { if (s === '..') p.pop(); else if (s) p.push(s); }
    const n = at(p);
    return n === undefined || n === v ? v : real(n, p, deep + 1);
  };
  for (const [k, v] of Object.entries(effect)) {
    if (!isObj(v)) continue;
    if (v._uol) { effect[k] = structuredClone(real(v, [k])); continue; }
    for (const [f, n] of Object.entries(v)) if (isObj(n) && n._uol) v[f] = structuredClone(real(n, [k, f]));
  }
  return effect;
}
