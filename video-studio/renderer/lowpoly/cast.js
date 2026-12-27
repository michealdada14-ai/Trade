// The regulars. The same people in every video, so viewers recognise them: import them, never retype or recolour them.
// Usage: export const cast = pick('you', 'mom', 'suit', { greg: { ...LOOK, skin: '#eab68c', hair: '#c98a3a', style: 'short', top: '#7d4fc4' } }, 4);   // 4 = background people x0..x3
export const LOOK = { dot: 1 };   // small calm dark eyes and heavy brows: every character has them
export const REGULARS = {
  you: { dot: 1, skin: '#f0c49c', hair: '#4a2c1a', style: 'mop', top: '#f2b134', pants: '#46618f', shoe: '#f4f1ea' },
  mom: { dot: 1, skin: '#eebb94', hair: '#8f3f22', style: 'bun', lips: '#b8404a', top: '#b83a5c', long: 1, pants: '#3a3550', shoe: '#f2dcb0' },
  dad: { dot: 1, skin: '#eab68c', hair: '#5a3a26', brow: '#4a2e1e', style: 'ring', stache: 1, top: '#3c8a5a', stripe: '#f4ead8', pants: '#8a7454', shoe: '#6a4630' },
  sis: { dot: 1, kid: 1, skin: '#f3c6a0', hair: '#d9903a', brow: '#a8641e', style: 'pigs', top: '#8a5fc9', pants: '#e27a9a', shoe: '#ffffff' },
  nei: { dot: 1, skin: '#d9a07a', hair: '#c4c0c8', brow: '#8a8690', style: 'bob', lips: '#a83a4a', glasses: 1, top: '#6fc0b8', long: 1, skirt: '#6fc0b8', shoe: '#f29ab0' },
  suit: { dot: 1, skin: '#8a5636', hair: '#17110f', style: 'short', top: '#23263a', long: 1, open: '#f7f3ea', tie: '#c9253a', pants: '#23263a', shoe: '#17131a' },
};
// The lead's race changes from video to video: the story's "lead" recolours 'you' and the family, in both styles. Everyone else stays as written.
export const LEADS = {
  white: { skin: '#f0c49c', hair: '#6b4022', kin: { mom: '#8f3f22', dad: '#5a3a26', sis: '#d9903a' }, big: 'mop' },
  black: { skin: '#8a5230', hair: '#231512', big: 'puffs' },
  south_asian: { skin: '#b87a4e', hair: '#1c1210', big: 'mop' },
  east_asian: { skin: '#eec095', hair: '#14100f', big: 'short' },
  latino: { skin: '#cf9467', hair: '#2e1b12', big: 'curly' },
};
export const recast = (id, s, lead) => {
  const L = LEADS[lead]; if (!L || !['you', 'mom', 'dad', 'sis'].includes(id)) return s;
  const o = { ...s, skin: L.skin, hair: L.kin?.[id] || L.hair }; delete o.brow;
  if (id === 'you' && s.big) o.style = L.big;   // style A wears its hair big
  return o;
};
export const extra = (i, o) => ({ dot: 1, skin: ['#f3cfae', '#8a5636', '#e2ad80', '#5f3a26'][i % 4], hair: ['#3b2414', '#120d0b', '#c9964a', '#8a4b22', '#9a9aa2'][i % 5], style: ['short', 'curly', 'bob', 'mop', 'pony'][i % 5], top: ['#4c9ed9', '#7d4fc4', '#3fa07a', '#e6a03c', '#d9658f', '#f4ead8'][i % 6], long: i % 2, pants: '#3b3f55', ...(i % 5 === 2 || i % 5 === 4 ? { lips: '#b0484a' } : {}), ...o });
export const pick = (...a) => { const o = {}; for (const x of a) if (typeof x === 'string') { if (!REGULARS[x]) throw new Error('no regular called ' + x); o[x] = REGULARS[x]; } else if (typeof x === 'number') for (let i = 0; i < x; i++) o['x' + i] = extra(i); else for (const k in x) o[k] = { ...LOOK, ...x[k] }; return o; };
