// EMBERFALL — entry point and run flow. Owns the run state, screen
// transitions (title → map → combat/reward/rest/shop/event → boss →
// summary), input (mouse + keyboard), reward/shop/event generation,
// combat-event playback (floaters, shake, sound), and the ?shot=
// screenshot staging used for the entry's screenshots.

import {
  makeCard, starterDeck, rewardPool, RARITY_WEIGHT, RARITY_PRICE,
  RELICS, POTIONS, cardDef,
} from './cards.js';
import { encounterFor } from './enemies.js';
import { makeRng, shuffle, pickWeighted, generateMap, FLOORS } from './map.js';
import {
  startCombat, playCard, endTurn, usePotion, canPlay, cardNeedsTarget,
  aliveEnemies, healPlayer,
} from './combat.js';
import { render } from './render.js';
import { sfx, setMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  screen: 'title',
  seed: Number(params.get('seed')) || Math.floor(1 + Math.random() * 999999),
  rng: null,
  player: { hp: 75, maxHp: 75, block: 0, str: 0, dex: 0, vuln: 0, weak: 0, energy: 3, maxEnergy: 3, retainBlock: false },
  deck: [], gold: 99, relics: [], potions: [],
  map: null, currentNodeId: null, floor: 0,
  combat: null, reward: null, shop: null, shopMode: null,
  restMode: null, event: null, eventResult: null,
  overlay: null, message: '', muted: false, won: false,
  stats: { fights: 0, kills: 0, cardsPlayed: 0 },
  events: [], startedAt: Date.now(), endTimer: null,
};

function toast(text) {
  state.message = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { state.message = ''; draw(); }, 2600);
}

function draw() {
  render(state);
  playEvents();
}

// Drain combat presentation events into floaters / shake / sound.
function playEvents() {
  const events = state.events.splice(0);
  const layer = document.getElementById('floaters');
  let floaterIndex = {};
  for (const e of events) {
    if (e.type === 'sfx') { if (!shotMode) sfx[e.name]?.(); continue; }
    const el = document.querySelector(`[data-target="${e.target}"]`);
    if (!el) continue;
    if (e.type === 'shake') {
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    } else if (e.type === 'floater' && layer) {
      const rect = el.getBoundingClientRect();
      const n = floaterIndex[e.target] = (floaterIndex[e.target] || 0) + 1;
      const div = document.createElement('div');
      div.className = `floater ${e.cls || ''}`;
      div.textContent = e.text;
      div.style.left = `${rect.left + rect.width / 2 + (n % 3 - 1) * 34}px`;
      div.style.top = `${rect.top + 26 - n * 6}px`;
      layer.appendChild(div);
      setTimeout(() => div.remove(), 1700);
    }
  }
}

function newRun(seed) {
  state.seed = seed;
  state.rng = makeRng(seed);
  state.player = { hp: 75, maxHp: 75, block: 0, str: 0, dex: 0, vuln: 0, weak: 0, energy: 3, maxEnergy: 3, retainBlock: false };
  state.deck = starterDeck();
  state.gold = 99;
  state.relics = [];
  state.potions = [];
  state.map = generateMap(state.rng);
  state.currentNodeId = null;
  state.floor = 0;
  state.combat = null; state.reward = null; state.shop = null;
  state.shopMode = null; state.restMode = null;
  state.event = null; state.eventResult = null;
  state.overlay = null; state.message = ''; state.won = false;
  state.stats = { fights: 0, kills: 0, cardsPlayed: 0 };
  state.events = [];
  state.startedAt = Date.now();
  state.screen = 'map';
}

function randomRewardCard() {
  const pool = rewardPool();
  const rarity = pickWeighted(state.rng, Object.entries(RARITY_WEIGHT));
  const ofRarity = pool.filter(c => c.rarity === rarity);
  const def = ofRarity[Math.floor(state.rng() * ofRarity.length)];
  return makeCard(def.id, state.floor >= 5 && state.rng() < 0.25);
}

function unownedRelic() {
  const left = RELICS.filter(r => !state.relics.includes(r.id));
  return left.length ? left[Math.floor(state.rng() * left.length)].id : null;
}

function gainRelic(id) {
  if (!id || state.relics.includes(id)) return;
  state.relics.push(id);
  if (id === 'giant-heart') { state.player.maxHp += 12; healPlayer(state, 12); }
}

function gainPotion(id) {
  if (id && state.potions.length < 2) state.potions.push(id);
}

function makeReward(kind) {
  const goldBase = kind === 'boss' ? 120 : kind === 'elite' ? 55 : 18 + Math.floor(state.rng() * 14);
  let gold = goldBase + state.floor * 3;
  if (state.relics.includes('greed-coin')) gold = Math.round(gold * 1.25);
  state.gold += gold;
  const cards = [];
  const seen = new Set();
  while (cards.length < 3) {
    const card = randomRewardCard();
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    cards.push(card);
  }
  const relic = (kind === 'elite' || kind === 'boss') ? unownedRelic() : null;
  if (relic) gainRelic(relic);
  let potion = null;
  if (state.potions.length < 2 && state.rng() < 0.4) {
    potion = POTIONS[Math.floor(state.rng() * POTIONS.length)].id;
    gainPotion(potion);
  }
  state.reward = { cards, gold, relic, potion };
}

function enterNode(nodeId) {
  const node = state.map.nodes[nodeId];
  if (!node) return;
  node.visited = true;
  state.currentNodeId = nodeId;
  state.floor = node.floor;
  state.restMode = null; state.shopMode = null; state.eventResult = null;
  sfx.click();
  if (node.type === 'fight' || node.type === 'elite' || node.type === 'boss') {
    const ids = encounterFor(state.rng, node.floor, node.type);
    startCombat(state, ids, node.type, node.floor);
    state.screen = 'combat';
  } else if (node.type === 'rest') {
    state.screen = 'rest';
  } else if (node.type === 'shop') {
    state.shop = makeShop();
    state.screen = 'shop';
  } else if (node.type === 'event') {
    state.event = makeEvent();
    state.screen = 'event';
  }
  draw();
}

function makeShop() {
  const cards = [];
  const seen = new Set();
  while (cards.length < 3) {
    const inst = randomRewardCard();
    if (seen.has(inst.id)) continue;
    seen.add(inst.id);
    const price = Math.round(RARITY_PRICE[cardDef(inst).rarity] * (0.85 + state.rng() * 0.4));
    cards.push({ inst, price, sold: false });
  }
  return {
    cards,
    relic: unownedRelic(), relicPrice: 160, relicSold: false,
    potion: POTIONS[Math.floor(state.rng() * POTIONS.length)].id,
    potionPrice: 40, potionSold: false,
    removePrice: 75,
  };
}

const EVENTS = [
  {
    title: 'The Whispering Statue',
    text: 'A soot-black statue of a forgotten knight hums when you pass. Its outstretched hand is cupped, waiting. The humming sounds almost like a price being named.',
    choices: () => [
      { label: 'Offer 40 gold', desc: 'Gain a random relic.', disabled: state.gold < 40,
        apply: () => { state.gold -= 40; const r = unownedRelic(); gainRelic(r); return r ? 'The statue\'s eyes flare. A relic settles into your pack, warm as a coal.' : 'The statue hums, satisfied, but has nothing left to give.'; } },
      { label: 'Offer blood', desc: 'Lose 8 HP. Upgrade a random card.', disabled: state.player.hp <= 8,
        apply: () => { state.player.hp -= 8; const c = state.deck[Math.floor(state.rng() * state.deck.length)]; c.upgraded = true; return `You press your palm to the stone. It drinks, and your ${cardDef(c).name} burns brighter.`; } },
      { label: 'Walk away', desc: 'Nothing happens.', apply: () => 'The humming fades behind you. Probably wise.' },
    ],
  },
  {
    title: 'A Merchant of Smoke',
    text: '“Cards, knight? Fresh from a dead hero\'s deck. No refunds, no questions.” The figure\'s grin is mostly teeth and candlelight.',
    choices: () => [
      { label: 'Buy a mystery card — 35 gold', desc: 'Add a random card to your deck.', disabled: state.gold < 35,
        apply: () => { state.gold -= 35; const c = randomRewardCard(); state.deck.push(c); return `You unwrap the oilcloth: ${cardDef(c).name}. The merchant is already smoke.`; } },
      { label: 'Sell a memory', desc: 'Lose 5 Max HP. Gain 90 gold.',
        apply: () => { state.player.maxHp -= 5; state.player.hp = Math.min(state.player.hp, state.player.maxHp); state.gold += 90; return 'You cannot recall your mother\'s face, but your purse is heavy.'; } },
      { label: 'Refuse', desc: 'Nothing happens.', apply: () => '“Suit yourself,” the smoke sighs.' },
    ],
  },
  {
    title: 'The Ember Spring',
    text: 'A spring bubbles with water so warm it steams in the cold ash-fall. Golden fish circle slowly, unbothered by the end of the world.',
    choices: () => [
      { label: 'Bathe', desc: 'Heal 18 HP.', apply: () => { healPlayer(state, 18); return 'Warmth seeps into old wounds. You feel almost new.'; } },
      { label: 'Catch a golden fish', desc: 'Gain a potion and 30 gold.',
        apply: () => { gainPotion(POTIONS[Math.floor(state.rng() * POTIONS.length)].id); state.gold += 30; return 'The fish dissolves into a flask and a handful of coins. Mountain magic.'; } },
    ],
  },
  {
    title: 'Cracked Anvil Shrine',
    text: 'An anvil split clean in two, still ringing faintly. Whoever forged here made things that outlived their makers.',
    choices: () => [
      { label: 'Reforge your deck', desc: 'Upgrade 2 random cards.',
        apply: () => { const pool = shuffle(state.rng, state.deck.filter(c => !c.upgraded)); pool.slice(0, 2).forEach(c => { c.upgraded = true; }); return 'Sparks fly. Two of your cards come away sharper than they went in.'; } },
      { label: 'Take the hammer', desc: 'Gain 60 gold worth of scrap.',
        apply: () => { state.gold += 60; return 'Heavy, honest scrap. The peddler will pay well for it.'; } },
    ],
  },
];

function makeEvent() {
  const def = EVENTS[Math.floor(state.rng() * EVENTS.length)];
  return { title: def.title, text: def.text, choices: def.choices() };
}

function afterCombat() {
  const c = state.combat;
  if (!c || !c.over) return;
  clearTimeout(state.endTimer);
  state.endTimer = setTimeout(() => {
    if (!c.won) {
      state.won = false;
      state.screen = 'over';
    } else if (c.kind === 'boss') {
      state.stats.fights++;
      state.won = true;
      state.screen = 'over';
      sfx.victory();
    } else {
      state.stats.fights++;
      makeReward(c.kind);
      state.screen = 'reward';
      sfx.gold();
    }
    draw();
  }, shotMode ? 0 : 1000);
}

function tryPlayCard(handIdx) {
  const c = state.combat;
  if (!c || c.over) return;
  const inst = c.hand[handIdx];
  if (!inst) return;
  if (!canPlay(state, inst)) { toast('Not enough Energy for that card.'); draw(); return; }
  const living = aliveEnemies(state);
  if (cardNeedsTarget(inst) && living.length > 1) {
    c.selectedCard = c.selectedCard === handIdx ? -1 : handIdx;
    sfx.click();
    draw();
    return;
  }
  playCard(state, handIdx, living[0]?.uid);
  draw();
  afterCombat();
}

const actions = {
  'start': () => {
    const input = document.getElementById('seed-input');
    const seed = input ? Math.max(1, Number(input.value) || state.seed) : state.seed;
    sfx.click();
    newRun(seed);
    draw();
  },
  'random-seed': () => {
    state.seed = Math.floor(1 + Math.random() * 999999);
    draw();
  },
  'title': () => { state.screen = 'title'; draw(); },
  'node': arg => enterNode(arg),
  'card': arg => tryPlayCard(Number(arg)),
  'enemy': arg => {
    const c = state.combat;
    if (c && c.selectedCard >= 0) {
      playCard(state, c.selectedCard, Number(arg));
      draw();
      afterCombat();
    }
  },
  'end-turn': () => {
    if (state.screen !== 'combat') return;
    endTurn(state);
    draw();
    afterCombat();
  },
  'potion': arg => {
    const idx = Number(arg);
    const id = state.potions[idx];
    if (!id || state.screen !== 'combat') return;
    if (usePotion(state, id)) state.potions.splice(idx, 1);
    draw();
    afterCombat();
  },
  'reward-card': arg => {
    const inst = state.reward.cards[Number(arg)];
    if (inst) { state.deck.push(inst); toast(`${cardDef(inst).name} added to your deck.`); }
    sfx.card();
    state.reward = null;
    state.screen = 'map';
    draw();
  },
  'reward-skip': () => { state.reward = null; state.screen = 'map'; draw(); },
  'rest-heal': () => {
    healPlayer(state, Math.floor(state.player.maxHp * 0.3));
    state.screen = 'map';
    draw();
  },
  'rest-forge': () => { state.restMode = 'upgrade'; draw(); },
  'rest-back': () => { state.restMode = null; draw(); },
  'rest-upgrade': arg => {
    const inst = state.deck.find(c => c.uid === Number(arg));
    if (inst) { inst.upgraded = true; toast(`${cardDef(inst).name} upgraded!`); sfx.buff(); }
    state.restMode = null;
    state.screen = 'map';
    draw();
  },
  'shop-card': arg => {
    const slot = state.shop.cards[Number(arg)];
    if (slot && !slot.sold && state.gold >= slot.price) {
      state.gold -= slot.price; slot.sold = true;
      state.deck.push(slot.inst);
      toast(`${cardDef(slot.inst).name} added to your deck.`);
      sfx.gold();
    }
    draw();
  },
  'shop-relic': () => {
    const s = state.shop;
    if (s.relic && !s.relicSold && state.gold >= s.relicPrice) {
      state.gold -= s.relicPrice; s.relicSold = true;
      gainRelic(s.relic); sfx.gold();
    }
    draw();
  },
  'shop-potion': () => {
    const s = state.shop;
    if (s.potion && !s.potionSold && state.gold >= s.potionPrice && state.potions.length < 2) {
      state.gold -= s.potionPrice; s.potionSold = true;
      gainPotion(s.potion); sfx.gold();
    } else if (state.potions.length >= 2) toast('Your potion belt is full (2).');
    draw();
  },
  'shop-remove-mode': () => { state.shopMode = 'remove'; draw(); },
  'shop-back': () => { state.shopMode = null; draw(); },
  'shop-remove': arg => {
    const s = state.shop;
    const idx = state.deck.findIndex(c => c.uid === Number(arg));
    if (idx >= 0 && state.gold >= s.removePrice) {
      const [gone] = state.deck.splice(idx, 1);
      state.gold -= s.removePrice;
      toast(`${cardDef(gone).name} removed from your deck.`);
      sfx.click();
    }
    state.shopMode = null;
    draw();
  },
  'event-choice': arg => {
    const choice = state.event.choices[Number(arg)];
    if (choice && !choice.disabled) {
      state.eventResult = choice.apply();
      sfx.click();
    }
    draw();
  },
  'leave': () => {
    state.shop = null; state.event = null; state.eventResult = null;
    state.screen = 'map';
    draw();
  },
  'overlay': arg => {
    state.overlay = state.overlay === arg ? null : arg;
    draw();
  },
  'overlay-close': () => { state.overlay = null; draw(); },
  'noop': () => {},
  'mute': () => {
    state.muted = !state.muted;
    setMuted(state.muted);
    draw();
  },
};

document.getElementById('app').addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = actions[el.dataset.action];
  if (action) action(el.dataset.arg);
});

document.addEventListener('keydown', event => {
  if (event.target.tagName === 'INPUT') return;
  const key = event.key.toLowerCase();
  if (key === 'escape') {
    if (state.overlay) { state.overlay = null; draw(); }
    else if (state.combat && state.combat.selectedCard >= 0) { state.combat.selectedCard = -1; draw(); }
    return;
  }
  if (key === 'm') { actions.overlay('map'); return; }
  if (key === 'd') { actions.overlay('deck'); return; }
  if (key === 'h') { actions.overlay('help'); return; }
  if (state.screen === 'combat' && !state.overlay) {
    if (event.key === ' ') { event.preventDefault(); actions['end-turn'](); }
    else if (/^[1-9]$/.test(event.key)) tryPlayCard(Number(event.key) - 1);
  } else if (state.screen === 'title' && event.key === 'Enter') {
    actions.start();
  }
});

// ---- screenshot staging: real game states, staged deterministically ----
function stageShot(kind) {
  const seed = Number(params.get('seed')) || 7;
  newRun(seed);
  state.gold = 137;
  if (kind === 'map') {
    // Walk a plausible path up three floors so the map shows progress.
    let node = state.map.floors[0][1];
    for (let f = 0; f < 3 && node; f++) {
      node.visited = true;
      state.currentNodeId = node.id;
      state.floor = node.floor;
      node = state.map.nodes[node.next[Math.min(1, node.next.length - 1)]];
    }
    state.deck.push(makeCard('twin-fangs'), makeCard('pyre-wave'), makeCard('forge-heart', true));
    gainRelic('ember-idol');
    state.screen = 'map';
  } else if (kind === 'reward') {
    state.floor = 3;
    state.deck.push(makeCard('twin-fangs'), makeCard('smoke-veil'), makeCard('brand'), makeCard('quick-study'));
    gainRelic('swift-boots');
    state.reward = {
      cards: [makeCard('meteor-fall'), makeCard('flurry'), makeCard('ashen-aegis')],
      gold: 32, relic: null, potion: 'fire-flask',
    };
    state.potions = ['fire-flask'];
    state.screen = 'reward';
  } else if (kind === 'boss') {
    state.floor = FLOORS - 1;
    state.deck.push(
      makeCard('meteor-fall'), makeCard('pyre-wave', true), makeCard('forge-heart'),
      makeCard('flurry'), makeCard('bulwark'), makeCard('executioner'),
      makeCard('time-ember'), makeCard('toxic-cloud'), makeCard('ember-dance'),
    );
    gainRelic('ember-idol'); gainRelic('war-banner'); gainRelic('thorn-mail'); gainRelic('blood-chalice');
    state.potions = ['fire-flask', 'vigor-draught'];
    state.player.hp = 58;
    startCombat(state, ['ashen-sovereign'], 'boss', FLOORS - 1);
    const boss = state.combat.enemies[0];
    boss.hp = 96; boss.str = 2; boss.vuln = 2; boss.burn = 3;
    boss.intent = { kind: 'attack', dmg: 8, hits: 3 };
    state.combat.hand = [
      makeCard('meteor-fall'), makeCard('ember-slash', true), makeCard('ash-guard'),
      makeCard('time-ember'), makeCard('pyre-wave'),
    ];
    state.combat.turn = 4;
    state.player.block = 11;
    state.player.str = 2;
    state.screen = 'combat';
  } else { // cover: mid-combat, hand + energy + intents all legible
    state.floor = 2;
    state.deck.push(
      makeCard('twin-fangs'), makeCard('pyre-wave'), makeCard('brand'),
      makeCard('quick-study'), makeCard('smoke-veil'), makeCard('forge-heart'),
    );
    gainRelic('ember-idol'); gainRelic('greed-coin');
    state.potions = ['iron-tonic'];
    state.player.hp = 62;
    startCombat(state, ['cinder-imp', 'veil-wraith'], 'fight', 2);
    const [imp, wraith] = state.combat.enemies;
    imp.hp = 13; imp.intent = { kind: 'attack', dmg: 7 };
    wraith.hp = 19; wraith.vuln = 2; wraith.poison = 3;
    wraith.intent = { kind: 'debuff', vuln: 2 };
    state.combat.hand = [
      makeCard('ember-slash', true), makeCard('twin-fangs'), makeCard('pyre-wave'),
      makeCard('ash-guard'), makeCard('kindle'),
    ];
    state.combat.turn = 3;
    state.player.block = 8;
    state.screen = 'combat';
  }
  state.events = [];
  draw();
  // Pinned damage numbers so the still frame reads as mid-action.
  if (kind === 'cover' || kind === 'boss') {
    const layer = document.getElementById('floaters');
    const pin = (target, text, cls, dx = 0) => {
      const el = document.querySelector(`[data-target="${target}"]`);
      if (!el || !layer) return;
      const rect = el.getBoundingClientRect();
      const div = document.createElement('div');
      div.className = `floater pinned ${cls}`;
      div.textContent = text;
      div.style.left = `${rect.left + rect.width / 2 + dx}px`;
      div.style.top = `${rect.top + 74}px`;
      layer.appendChild(div);
    };
    const enemies = state.combat.enemies;
    pin(enemies[0].uid, '-9', 'dmg', 30);
    if (enemies[1]) pin(enemies[1].uid, '☠ -3', 'poison', -36);
    pin('player', '🛡 +8', 'block', 44);
  }
}

if (shotMode) {
  // Freeze entrance/idle animations so screenshots are deterministic.
  document.documentElement.classList.add('no-anim');
  stageShot(shotMode);
} else draw();
