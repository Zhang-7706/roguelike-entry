// EMBERFALL card pool. Every card is an original design: a cost, a type
// (attack / skill / power), a rarity, and an effect descriptor that
// combat.js interprets. `up` holds the upgraded values; the rules text is
// a function of the merged values so upgrades rewrite their own text.
//
// Effect fields combat.js understands:
//   dmg, hits, aoe, block, draw, energy, vuln, weak, str, dex,
//   poison, burn, heal, selfDmg, exhaust, ethereal, retainBlock,
//   dmgPerCard (damage scales with cards played this turn), blockPerEnemy

export const CARDS = [
  // ---- starter deck ----
  { id: 'ember-slash', name: 'Ember Slash', cost: 1, type: 'attack', rarity: 'starter', icon: '⚔',
    fx: { dmg: 6 }, up: { dmg: 9 },
    text: v => `Deal ${v.dmg} damage.` },
  { id: 'ash-guard', name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'starter', icon: '🛡',
    fx: { block: 5 }, up: { block: 8 },
    text: v => `Gain ${v.block} Block.` },
  { id: 'kindle', name: 'Kindle', cost: 0, type: 'skill', rarity: 'starter', icon: '✦',
    fx: { energy: 1, exhaust: true }, up: { energy: 2 },
    text: v => `Gain ${v.energy} Energy. Exhaust.` },

  // ---- common attacks ----
  { id: 'cinder-jab', name: 'Cinder Jab', cost: 0, type: 'attack', rarity: 'common', icon: '✧',
    fx: { dmg: 4 }, up: { dmg: 6 },
    text: v => `Deal ${v.dmg} damage.` },
  { id: 'twin-fangs', name: 'Twin Fangs', cost: 1, type: 'attack', rarity: 'common', icon: '⚔',
    fx: { dmg: 4, hits: 2 }, up: { dmg: 5 },
    text: v => `Deal ${v.dmg} damage twice.` },
  { id: 'slag-hammer', name: 'Slag Hammer', cost: 2, type: 'attack', rarity: 'common', icon: '⚒',
    fx: { dmg: 14 }, up: { dmg: 18 },
    text: v => `Deal ${v.dmg} damage.` },
  { id: 'sweeping-arc', name: 'Sweeping Arc', cost: 1, type: 'attack', rarity: 'common', icon: '☄',
    fx: { dmg: 5, aoe: true }, up: { dmg: 7 },
    text: v => `Deal ${v.dmg} damage to ALL enemies.` },
  { id: 'venom-needle', name: 'Venom Needle', cost: 1, type: 'attack', rarity: 'common', icon: '☠',
    fx: { dmg: 3, poison: 3 }, up: { dmg: 4, poison: 5 },
    text: v => `Deal ${v.dmg} damage. Apply ${v.poison} Poison.` },
  { id: 'brand', name: 'Brand', cost: 1, type: 'attack', rarity: 'common', icon: '♨',
    fx: { dmg: 5, vuln: 2 }, up: { dmg: 7, vuln: 3 },
    text: v => `Deal ${v.dmg} damage. Apply ${v.vuln} Vulnerable.` },
  { id: 'reckless-lunge', name: 'Reckless Lunge', cost: 1, type: 'attack', rarity: 'common', icon: '➤',
    fx: { dmg: 11, selfDmg: 3 }, up: { dmg: 15 },
    text: v => `Deal ${v.dmg} damage. Lose ${v.selfDmg} HP.` },

  // ---- common skills ----
  { id: 'smoke-veil', name: 'Smoke Veil', cost: 1, type: 'skill', rarity: 'common', icon: '☁',
    fx: { block: 4, weak: 1, aoe: true }, up: { block: 6, weak: 2 },
    text: v => `Gain ${v.block} Block. Apply ${v.weak} Weak to ALL enemies.` },
  { id: 'quick-study', name: 'Quick Study', cost: 1, type: 'skill', rarity: 'common', icon: '▤',
    fx: { draw: 2 }, up: { draw: 3 },
    text: v => `Draw ${v.draw} cards.` },
  { id: 'iron-stance', name: 'Iron Stance', cost: 2, type: 'skill', rarity: 'common', icon: '⬢',
    fx: { block: 12 }, up: { block: 16 },
    text: v => `Gain ${v.block} Block.` },
  { id: 'second-wind', name: 'Second Wind', cost: 1, type: 'skill', rarity: 'common', icon: '❋',
    fx: { heal: 4, exhaust: true }, up: { heal: 7 },
    text: v => `Heal ${v.heal} HP. Exhaust.` },
  { id: 'tripwire', name: 'Tripwire', cost: 0, type: 'skill', rarity: 'common', icon: '⌁',
    fx: { weak: 2, exhaust: true }, up: { weak: 3 },
    text: v => `Apply ${v.weak} Weak. Exhaust.` },
  { id: 'glass-dagger', name: 'Glass Dagger', cost: 0, type: 'attack', rarity: 'common', icon: '◆',
    fx: { dmg: 7, exhaust: true }, up: { dmg: 10 },
    text: v => `Deal ${v.dmg} damage. Exhaust.` },

  // ---- uncommon ----
  { id: 'pyre-wave', name: 'Pyre Wave', cost: 2, type: 'attack', rarity: 'uncommon', icon: '♨',
    fx: { dmg: 8, aoe: true, burn: 2 }, up: { dmg: 11, burn: 3 },
    text: v => `Deal ${v.dmg} damage to ALL enemies. Apply ${v.burn} Burn to ALL.` },
  { id: 'flurry', name: 'Flurry of Sparks', cost: 1, type: 'attack', rarity: 'uncommon', icon: '✸',
    fx: { dmg: 2, hits: 4 }, up: { dmg: 3 },
    text: v => `Deal ${v.dmg} damage ${v.hits} times.` },
  { id: 'momentum', name: 'Momentum', cost: 1, type: 'attack', rarity: 'uncommon', icon: '➤',
    fx: { dmg: 4, dmgPerCard: 3 }, up: { dmg: 6, dmgPerCard: 4 },
    text: v => `Deal ${v.dmg} damage, +${v.dmgPerCard} for each card played this turn.` },
  { id: 'bulwark', name: 'Bulwark', cost: 1, type: 'skill', rarity: 'uncommon', icon: '⬣',
    fx: { block: 6, blockPerEnemy: 3 }, up: { block: 8, blockPerEnemy: 4 },
    text: v => `Gain ${v.block} Block, +${v.blockPerEnemy} per enemy.` },
  { id: 'adrenal-rush', name: 'Adrenal Rush', cost: 0, type: 'skill', rarity: 'uncommon', icon: '⚡',
    fx: { energy: 1, draw: 1, exhaust: true }, up: { energy: 1, draw: 2 },
    text: v => `Gain ${v.energy} Energy. Draw ${v.draw}. Exhaust.` },
  { id: 'toxic-cloud', name: 'Toxic Cloud', cost: 2, type: 'skill', rarity: 'uncommon', icon: '☠',
    fx: { poison: 4, aoe: true }, up: { poison: 6 },
    text: v => `Apply ${v.poison} Poison to ALL enemies.` },
  { id: 'expose', name: 'Expose', cost: 1, type: 'skill', rarity: 'uncommon', icon: '◎',
    fx: { vuln: 3, draw: 1 }, up: { vuln: 4, draw: 1 },
    text: v => `Apply ${v.vuln} Vulnerable. Draw ${v.draw}.` },
  { id: 'ember-dance', name: 'Ember Dance', cost: 1, type: 'skill', rarity: 'uncommon', icon: '❈',
    fx: { dex: 2 }, up: { dex: 3 },
    text: v => `Gain ${v.dex} Dexterity this combat.` },

  // ---- powers ----
  { id: 'forge-heart', name: 'Forge Heart', cost: 1, type: 'power', rarity: 'uncommon', icon: '♥',
    fx: { str: 2 }, up: { str: 3 },
    text: v => `Gain ${v.str} Strength this combat.` },
  { id: 'ashen-aegis', name: 'Ashen Aegis', cost: 2, type: 'power', rarity: 'rare', icon: '⬢',
    fx: { retainBlock: true, block: 6 }, up: { block: 10 },
    text: v => `Gain ${v.block} Block. Your Block no longer expires.` },
  { id: 'wildfire', name: 'Wildfire Heart', cost: 2, type: 'power', rarity: 'rare', icon: '♨',
    fx: { burn: 3, aoe: true, str: 1 }, up: { burn: 4, str: 2 },
    text: v => `Apply ${v.burn} Burn to ALL enemies. Gain ${v.str} Strength.` },

  // ---- rares ----
  { id: 'meteor-fall', name: 'Meteor Fall', cost: 3, type: 'attack', rarity: 'rare', icon: '☄',
    fx: { dmg: 22, aoe: true, exhaust: true }, up: { dmg: 30 },
    text: v => `Deal ${v.dmg} damage to ALL enemies. Exhaust.` },
  { id: 'phoenix-surge', name: 'Phoenix Surge', cost: 2, type: 'skill', rarity: 'rare', icon: '✿',
    fx: { heal: 10, draw: 2, exhaust: true }, up: { heal: 14, draw: 3 },
    text: v => `Heal ${v.heal} HP. Draw ${v.draw}. Exhaust.` },
  { id: 'executioner', name: 'Executioner', cost: 2, type: 'attack', rarity: 'rare', icon: '⚔',
    fx: { dmg: 12, vuln: 2 }, up: { dmg: 16, vuln: 3 },
    text: v => `Deal ${v.dmg} damage. Apply ${v.vuln} Vulnerable.` },
  { id: 'time-ember', name: 'Time Ember', cost: 0, type: 'skill', rarity: 'rare', icon: '◷',
    fx: { energy: 2, draw: 2, exhaust: true }, up: { energy: 2, draw: 3 },
    text: v => `Gain ${v.energy} Energy. Draw ${v.draw}. Exhaust.` },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));

// A card instance in a deck: { uid, id, upgraded }
let nextUid = 1;
export function makeCard(id, upgraded = false) {
  return { uid: nextUid++, id, upgraded };
}

export function cardDef(inst) { return CARD_BY_ID[inst.id]; }

export function cardFx(inst) {
  const def = cardDef(inst);
  return inst.upgraded ? { ...def.fx, ...(def.up || {}) } : { ...def.fx };
}

export function cardText(inst) {
  return cardDef(inst).text(cardFx(inst));
}

export function starterDeck() {
  const deck = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('ember-slash'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('ash-guard'));
  deck.push(makeCard('kindle'));
  return deck;
}

// Reward pool: everything except starters, weighted by rarity.
export function rewardPool() {
  return CARDS.filter(c => c.rarity !== 'starter');
}

export const RARITY_WEIGHT = { common: 62, uncommon: 30, rare: 8 };
export const RARITY_PRICE = { common: 45, uncommon: 75, rare: 150 };

export const RELICS = [
  { id: 'ember-idol', name: 'Ember Idol', icon: '♨', text: 'Start each combat with 6 Block.' },
  { id: 'swift-boots', name: 'Swift Boots', icon: '➤', text: 'Draw 1 extra card on turn 1.' },
  { id: 'blood-chalice', name: 'Blood Chalice', icon: '♥', text: 'Heal 3 HP after each combat.' },
  { id: 'greed-coin', name: 'Greed Coin', icon: '◉', text: 'Gain 25% more gold.' },
  { id: 'thorn-mail', name: 'Thorn Mail', icon: '✸', text: 'Attackers take 3 damage back.' },
  { id: 'war-banner', name: 'War Banner', icon: '⚑', text: 'Start each combat with 1 Strength.' },
  { id: 'giant-heart', name: 'Giant Heart', icon: '♥', text: '+12 Max HP. Heal 12 now.' },
  { id: 'spark-coil', name: 'Spark Coil', icon: '⚡', text: 'Gain 1 Energy on turn 1.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map(r => [r.id, r]));

export const POTIONS = [
  { id: 'fire-flask', name: 'Fire Flask', icon: '♨', text: 'Deal 12 damage to a random enemy.' },
  { id: 'iron-tonic', name: 'Iron Tonic', icon: '🛡', text: 'Gain 12 Block.' },
  { id: 'vigor-draught', name: 'Vigor Draught', icon: '⚡', text: 'Gain 2 Energy.' },
  { id: 'mending-salve', name: 'Mending Salve', icon: '✿', text: 'Heal 10 HP.' },
];
export const POTION_BY_ID = Object.fromEntries(POTIONS.map(p => [p.id, p]));
