// EMBERFALL bestiary: eight regular foes, two elites and the boss, all
// original. Each has an intent pattern — a weighted list of moves the
// combat engine rolls from, never repeating a buff twice in a row.
// Sprites are hand-drawn inline SVG (shapes only, no external art).

export const ENEMIES = {
  'ash-rat': {
    name: 'Ash Rat', hp: [14, 18], tier: 'normal', hue: '#9a8f85',
    moves: [
      { kind: 'attack', dmg: 5, w: 5 },
      { kind: 'attack', dmg: 3, hits: 2, w: 3 },
      { kind: 'buff', str: 1, w: 2 },
    ],
  },
  'cinder-imp': {
    name: 'Cinder Imp', hp: [18, 24], tier: 'normal', hue: '#e2703a',
    moves: [
      { kind: 'attack', dmg: 7, w: 5 },
      { kind: 'debuff', weak: 1, w: 2 },
      { kind: 'block', amt: 6, w: 3 },
    ],
  },
  'slag-golem': {
    name: 'Slag Golem', hp: [34, 42], tier: 'normal', hue: '#7d7468',
    moves: [
      { kind: 'attack', dmg: 10, w: 4 },
      { kind: 'block', amt: 10, w: 3 },
      { kind: 'buff', str: 2, w: 2 },
    ],
  },
  'veil-wraith': {
    name: 'Veil Wraith', hp: [22, 28], tier: 'normal', hue: '#8f7fd6',
    moves: [
      { kind: 'attack', dmg: 6, hits: 2, w: 4 },
      { kind: 'debuff', vuln: 2, w: 3 },
      { kind: 'attack', dmg: 11, w: 3 },
    ],
  },
  'thorn-beast': {
    name: 'Thorn Beast', hp: [28, 36], tier: 'normal', hue: '#5f9e5a',
    moves: [
      { kind: 'attack', dmg: 8, w: 5 },
      { kind: 'attack', dmg: 4, hits: 3, w: 3 },
      { kind: 'buff', str: 1, w: 2 },
    ],
  },
  'pyre-cultist': {
    name: 'Pyre Cultist', hp: [24, 30], tier: 'normal', hue: '#c94f4f',
    moves: [
      { kind: 'buff', str: 2, w: 3 },
      { kind: 'attack', dmg: 9, w: 5 },
      { kind: 'block', amt: 8, w: 2 },
    ],
  },
  'glass-serpent': {
    name: 'Glass Serpent', hp: [26, 32], tier: 'normal', hue: '#6fc3c9',
    moves: [
      { kind: 'attack', dmg: 7, w: 4 },
      { kind: 'debuff', weak: 2, w: 3 },
      { kind: 'attack', dmg: 5, hits: 2, w: 3 },
    ],
  },
  'bone-warden': {
    name: 'Bone Warden', hp: [38, 46], tier: 'normal', hue: '#d8d2c4',
    moves: [
      { kind: 'attack', dmg: 12, w: 4 },
      { kind: 'block', amt: 12, w: 3 },
      { kind: 'debuff', vuln: 1, w: 2 },
    ],
  },
  'magma-brute': {
    name: 'Magma Brute', hp: [72, 84], tier: 'elite', hue: '#e2542e',
    moves: [
      { kind: 'attack', dmg: 14, w: 4 },
      { kind: 'attack', dmg: 7, hits: 2, w: 3 },
      { kind: 'buff', str: 2, w: 2 },
      { kind: 'block', amt: 14, w: 2 },
    ],
  },
  'dusk-oracle': {
    name: 'Dusk Oracle', hp: [62, 72], tier: 'elite', hue: '#7a5fd0',
    moves: [
      { kind: 'debuff', vuln: 2, weak: 1, w: 3 },
      { kind: 'attack', dmg: 10, hits: 2, w: 4 },
      { kind: 'buff', str: 2, w: 2 },
      { kind: 'block', amt: 12, w: 2 },
    ],
  },
  'ashen-sovereign': {
    name: 'The Ashen Sovereign', hp: [150, 150], tier: 'boss', hue: '#f0b429',
    moves: [
      { kind: 'attack', dmg: 16, w: 4 },
      { kind: 'attack', dmg: 8, hits: 3, w: 3 },
      { kind: 'buff', str: 2, w: 2 },
      { kind: 'block', amt: 18, w: 2 },
      { kind: 'debuff', weak: 2, vuln: 1, w: 2 },
    ],
  },
};

// Encounter tables by map depth (floor index 0..8).
export function encounterFor(rng, floor, kind) {
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  if (kind === 'boss') return ['ashen-sovereign'];
  if (kind === 'elite') return [pick(['magma-brute', 'dusk-oracle'])];
  if (floor <= 1) return [pick(['ash-rat', 'cinder-imp', 'ash-rat'])];
  if (floor <= 3) return pick([
    ['cinder-imp', 'ash-rat'], ['veil-wraith'], ['thorn-beast'],
    ['pyre-cultist'], ['glass-serpent'], ['ash-rat', 'ash-rat'],
  ]);
  return pick([
    ['slag-golem'], ['bone-warden'], ['veil-wraith', 'cinder-imp'],
    ['thorn-beast', 'glass-serpent'], ['pyre-cultist', 'ash-rat'],
    ['bone-warden', 'veil-wraith'],
  ]);
}

let nextEnemyUid = 1;
export function spawnEnemy(rng, id, floor) {
  const def = ENEMIES[id];
  // Regular foes toughen as you climb; elites a little; the boss is
  // already tuned for a full deck, so it never scales.
  const scale = def.tier === 'boss' ? 1 : def.tier === 'elite' ? 1 + floor * 0.02 : 1 + floor * 0.04;
  const hp = Math.round((def.hp[0] + rng() * (def.hp[1] - def.hp[0])) * scale);
  return {
    uid: nextEnemyUid++, id, name: def.name, tier: def.tier, hue: def.hue,
    hp, maxHp: hp, block: 0, str: 0, vuln: 0, weak: 0, poison: 0, burn: 0,
    intent: null, lastMoveKind: null, flash: 0,
  };
}

// Roll the enemy's next intent. Buffs/debuffs never repeat back to back,
// and a lone enemy below half HP leans into attacking.
export function rollIntent(rng, enemy) {
  const moves = ENEMIES[enemy.id].moves;
  let pool = moves.filter(m => !(m.kind === enemy.lastMoveKind && (m.kind === 'buff' || m.kind === 'debuff')));
  if (pool.length === 0) pool = moves;
  const total = pool.reduce((s, m) => s + m.w, 0);
  let roll = rng() * total;
  let chosen = pool[pool.length - 1];
  for (const m of pool) { roll -= m.w; if (roll <= 0) { chosen = m; break; } }
  enemy.intent = { ...chosen };
  return enemy.intent;
}

export function intentLabel(enemy) {
  const it = enemy.intent;
  if (!it) return '…';
  const dmg = (it.dmg || 0) + enemy.str;
  switch (it.kind) {
    case 'attack': return it.hits > 1 ? `⚔ ${dmg}×${it.hits}` : `⚔ ${dmg}`;
    case 'block': return `🛡 ${it.amt}`;
    case 'buff': return `▲ +${it.str} Str`;
    case 'debuff': {
      const parts = [];
      if (it.weak) parts.push(`Weak ${it.weak}`);
      if (it.vuln) parts.push(`Vuln ${it.vuln}`);
      return `▼ ${parts.join(' · ')}`;
    }
    default: return '?';
  }
}

export function intentTitle(enemy) {
  const it = enemy.intent;
  if (!it) return 'Unknown intent';
  const dmg = (it.dmg || 0) + enemy.str;
  switch (it.kind) {
    case 'attack': return `Intends to attack for ${dmg}${it.hits > 1 ? ` damage ${it.hits} times` : ' damage'}`;
    case 'block': return `Intends to gain ${it.amt} Block`;
    case 'buff': return `Intends to gain ${it.str} Strength`;
    case 'debuff': return 'Intends to weaken you';
    default: return '';
  }
}

// ---- original SVG sprites: simple layered shapes, one silhouette each ----
const SPRITES = {
  'ash-rat': h => `
    <ellipse cx="60" cy="78" rx="38" ry="24" fill="${h}"/>
    <circle cx="92" cy="64" r="16" fill="${h}"/>
    <circle cx="84" cy="50" r="8" fill="${h}"/><circle cx="84" cy="50" r="4" fill="#e8a0a0"/>
    <path d="M24 84 Q2 78 6 58" stroke="${h}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="97" cy="62" r="3" fill="#1a1208"/>
    <path d="M104 70 l8 3 l-8 3 z" fill="#f2ead8"/>
    <path d="M40 100 l-4 8 M78 100 l4 8" stroke="${h}" stroke-width="6" stroke-linecap="round"/>`,
  'cinder-imp': h => `
    <path d="M60 22 L38 8 L46 34 Z" fill="${h}"/><path d="M60 22 L82 8 L74 34 Z" fill="${h}"/>
    <circle cx="60" cy="44" r="24" fill="${h}"/>
    <ellipse cx="60" cy="86" rx="22" ry="24" fill="${h}"/>
    <circle cx="51" cy="42" r="4" fill="#ffe08a"/><circle cx="69" cy="42" r="4" fill="#ffe08a"/>
    <path d="M48 56 Q60 64 72 56" stroke="#5a2410" stroke-width="3" fill="none"/>
    <path d="M40 78 L20 96 M80 78 L100 96" stroke="${h}" stroke-width="7" stroke-linecap="round"/>
    <path d="M60 108 q-6 -12 4 -18 q10 8 2 18 q-3 4 -6 0" fill="#ffb347"/>`,
  'slag-golem': h => `
    <rect x="34" y="34" width="52" height="58" rx="10" fill="${h}"/>
    <rect x="44" y="14" width="32" height="26" rx="6" fill="${h}"/>
    <circle cx="54" cy="27" r="3.5" fill="#ffb347"/><circle cx="66" cy="27" r="3.5" fill="#ffb347"/>
    <path d="M34 44 L14 78 M86 44 L106 78" stroke="${h}" stroke-width="14" stroke-linecap="round"/>
    <path d="M46 92 L44 110 M74 92 L76 110" stroke="${h}" stroke-width="13" stroke-linecap="round"/>
    <path d="M44 52 l14 10 l-8 12 M76 48 l-10 14" stroke="#ffb347" stroke-width="3" fill="none"/>
    <circle cx="60" cy="66" r="7" fill="#ff8c42"/>`,
  'veil-wraith': h => `
    <path d="M60 8 C34 8 28 36 30 62 L24 112 L40 98 L52 112 L62 98 L74 112 L86 98 L96 112 L90 62 C92 36 86 8 60 8 Z" fill="${h}" opacity="0.92"/>
    <ellipse cx="48" cy="42" rx="5" ry="8" fill="#17102e"/><ellipse cx="72" cy="42" rx="5" ry="8" fill="#17102e"/>
    <ellipse cx="60" cy="62" rx="6" ry="10" fill="#17102e"/>
    <path d="M32 66 Q14 78 10 94 M88 66 Q106 78 110 94" stroke="${h}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
  'thorn-beast': h => `
    <ellipse cx="58" cy="76" rx="40" ry="27" fill="${h}"/>
    <circle cx="94" cy="62" r="17" fill="${h}"/>
    <path d="M34 56 L26 34 L46 48 M58 50 L56 26 L72 44 M80 52 L88 32 L94 52" fill="#3d6b38"/>
    <circle cx="99" cy="58" r="3.5" fill="#ffe08a"/>
    <path d="M104 70 q10 2 6 8 q-8 2 -12 -2" fill="#2c4a29"/>
    <path d="M36 100 l-3 10 M80 100 l3 10" stroke="${h}" stroke-width="8" stroke-linecap="round"/>
    <path d="M20 70 q-14 -4 -16 -18" stroke="#3d6b38" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  'pyre-cultist': h => `
    <path d="M60 6 L84 46 L92 112 L28 112 L36 46 Z" fill="${h}"/>
    <path d="M60 6 L84 46 L36 46 Z" fill="#8f3535"/>
    <ellipse cx="60" cy="40" rx="13" ry="15" fill="#2a1414"/>
    <circle cx="55" cy="38" r="2.6" fill="#ffb347"/><circle cx="65" cy="38" r="2.6" fill="#ffb347"/>
    <path d="M40 74 Q60 64 80 74" stroke="#ffb347" stroke-width="4" fill="none"/>
    <circle cx="60" cy="84" r="6" fill="#ffb347"/>`,
  'glass-serpent': h => `
    <path d="M26 104 Q20 72 48 66 Q82 60 78 38 Q76 20 92 16" stroke="${h}" stroke-width="15" fill="none" stroke-linecap="round"/>
    <path d="M26 104 Q20 72 48 66 Q82 60 78 38" stroke="#bdeef2" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>
    <ellipse cx="94" cy="17" rx="13" ry="10" fill="${h}"/>
    <circle cx="98" cy="14" r="3" fill="#123a3e"/>
    <path d="M106 18 l12 -3 M106 18 l11 5" stroke="#e2542e" stroke-width="3" stroke-linecap="round"/>
    <path d="M52 58 l6 -14 l6 12 M36 74 l-4 -14 l12 8" fill="#bdeef2" opacity="0.85"/>`,
  'bone-warden': h => `
    <path d="M38 44 L82 44 L88 112 L32 112 Z" fill="#4a4438"/>
    <circle cx="60" cy="30" r="19" fill="${h}"/>
    <rect x="50" y="42" width="20" height="9" rx="3" fill="${h}"/>
    <circle cx="53" cy="29" r="4.5" fill="#191510"/><circle cx="67" cy="29" r="4.5" fill="#191510"/>
    <path d="M54 46 v6 M60 46 v6 M66 46 v6" stroke="#191510" stroke-width="2"/>
    <path d="M84 52 L104 30" stroke="${h}" stroke-width="7" stroke-linecap="round"/>
    <path d="M104 30 l8 -14 l4 16 z" fill="#c9cfd6"/>
    <path d="M36 54 L20 76" stroke="${h}" stroke-width="7" stroke-linecap="round"/>
    <path d="M46 66 h28 M46 78 h28 M46 90 h28" stroke="${h}" stroke-width="4"/>`,
  'magma-brute': h => `
    <ellipse cx="60" cy="72" rx="38" ry="40" fill="${h}"/>
    <circle cx="60" cy="30" r="20" fill="${h}"/>
    <path d="M42 18 L34 2 L52 12 M78 18 L86 2 L68 12" fill="#8f2f16"/>
    <circle cx="52" cy="29" r="4" fill="#ffe08a"/><circle cx="68" cy="29" r="4" fill="#ffe08a"/>
    <path d="M48 42 Q60 36 72 42 l-4 8 l-6 -5 l-5 6 l-5 -6 l-6 5 z" fill="#5a1c0c"/>
    <path d="M26 62 L8 92 M94 62 L112 92" stroke="${h}" stroke-width="15" stroke-linecap="round"/>
    <path d="M40 58 q10 14 4 30 M80 54 q-8 16 0 32 M60 76 v22" stroke="#ffd166" stroke-width="4" fill="none"/>`,
  'dusk-oracle': h => `
    <path d="M60 4 L88 40 L96 112 L24 112 L32 40 Z" fill="${h}"/>
    <path d="M60 4 L88 40 L32 40 Z" fill="#4c3785"/>
    <ellipse cx="60" cy="36" rx="14" ry="16" fill="#1d1433"/>
    <circle cx="60" cy="34" r="5" fill="#cdbcf5"/>
    <circle cx="60" cy="72" r="15" fill="#2a1c4d" stroke="#cdbcf5" stroke-width="3"/>
    <path d="M52 66 q8 -8 16 0 q-8 10 -16 0" fill="#cdbcf5"/>
    <path d="M34 60 L14 44 M86 60 L106 44" stroke="${h}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="13" cy="42" r="5" fill="#cdbcf5"/><circle cx="107" cy="42" r="5" fill="#cdbcf5"/>`,
  'ashen-sovereign': h => `
    <path d="M60 26 L96 52 L104 114 L16 114 L24 52 Z" fill="#3a2c1c"/>
    <path d="M60 26 L96 52 L24 52 Z" fill="#57432a"/>
    <path d="M38 24 L44 4 L54 18 L60 0 L66 18 L76 4 L82 24 Z" fill="${h}"/>
    <ellipse cx="60" cy="40" rx="15" ry="17" fill="#241a10"/>
    <circle cx="54" cy="38" r="3" fill="#ffd166"/><circle cx="66" cy="38" r="3" fill="#ffd166"/>
    <path d="M50 52 Q60 47 70 52" stroke="#ffd166" stroke-width="3" fill="none"/>
    <path d="M28 62 L8 88 M92 62 L112 88" stroke="#57432a" stroke-width="13" stroke-linecap="round"/>
    <circle cx="60" cy="80" r="11" fill="#ff8c42"/><circle cx="60" cy="80" r="6" fill="#ffd166"/>
    <path d="M34 100 h52" stroke="${h}" stroke-width="4"/>`,
};

export function enemySprite(id) {
  const def = ENEMIES[id];
  const body = (SPRITES[id] || SPRITES['ash-rat'])(def.hue);
  return `<svg viewBox="0 0 120 120" class="sprite" aria-hidden="true">${body}</svg>`;
}

// The hero: a hooded ember-knight, drawn the same way.
export function heroSprite() {
  return `<svg viewBox="0 0 120 120" class="sprite" aria-hidden="true">
    <path d="M60 10 L86 44 L94 114 L26 114 L34 44 Z" fill="#31456b"/>
    <path d="M60 10 L86 44 L34 44 Z" fill="#22334f"/>
    <ellipse cx="60" cy="38" rx="14" ry="16" fill="#f0c8a0"/>
    <path d="M46 32 Q60 18 74 32 L74 26 Q60 12 46 26 Z" fill="#22334f"/>
    <circle cx="54" cy="38" r="2.6" fill="#22334f"/><circle cx="66" cy="38" r="2.6" fill="#22334f"/>
    <path d="M54 48 Q60 52 66 48" stroke="#a06a42" stroke-width="2.5" fill="none"/>
    <path d="M88 58 L108 30" stroke="#f0c8a0" stroke-width="8" stroke-linecap="round"/>
    <path d="M108 30 L116 6 L104 26 Z" fill="#dfe6ee"/>
    <path d="M100 36 l10 6" stroke="#f0b429" stroke-width="5" stroke-linecap="round"/>
    <path d="M32 60 L16 78 L30 96 L42 78 Z" fill="#8a5a2e" stroke="#f0b429" stroke-width="3"/>
    <circle cx="60" cy="74" r="8" fill="#ff8c42"/><circle cx="60" cy="74" r="4" fill="#ffd166"/>
    <path d="M42 100 h36" stroke="#f0b429" stroke-width="4"/>
  </svg>`;
}
