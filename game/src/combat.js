// Turn-based combat engine. Pure state transitions on the run state:
// every function mutates state and appends presentation events
// ({type:'floater'|'sfx'|'shake'|'log'}) that render.js / main.js play
// back, so the rules never touch the DOM directly.

import { cardDef, cardFx } from './cards.js';
import { spawnEnemy, rollIntent } from './enemies.js';
import { shuffle } from './map.js';

export function hasRelic(state, id) { return state.relics.includes(id); }

function ev(state, event) { state.events.push(event); }
function floater(state, target, text, cls) { ev(state, { type: 'floater', target, text, cls }); }
function log(state, text) {
  state.combat.log.unshift(text);
  if (state.combat.log.length > 6) state.combat.log.pop();
}

export function aliveEnemies(state) {
  return state.combat.enemies.filter(e => e.hp > 0);
}

export function startCombat(state, enemyIds, kind, floor) {
  const p = state.player;
  p.block = 0; p.str = 0; p.dex = 0; p.vuln = 0; p.weak = 0;
  p.retainBlock = false;
  p.energy = p.maxEnergy;
  const enemies = enemyIds.map(id => spawnEnemy(state.rng, id, floor));
  for (const e of enemies) rollIntent(state.rng, e);
  state.combat = {
    kind, floor, enemies,
    drawPile: shuffle(state.rng, state.deck),
    hand: [], discard: [], exhausted: [],
    turn: 0, cardsPlayedThisTurn: 0, over: false, won: false,
    log: [], selectedCard: -1, selectedEnemy: enemies[0]?.uid ?? null,
  };
  if (hasRelic(state, 'ember-idol')) { p.block += 6; log(state, 'Ember Idol grants 6 Block.'); }
  if (hasRelic(state, 'war-banner')) { p.str += 1; log(state, 'War Banner grants 1 Strength.'); }
  startPlayerTurn(state, true);
  log(state, kind === 'boss' ? 'The Ashen Sovereign rises!' : 'Combat begins.');
}

export function drawCards(state, n) {
  const c = state.combat;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= 10) return;
    if (c.drawPile.length === 0) {
      if (c.discard.length === 0) return;
      c.drawPile = shuffle(state.rng, c.discard);
      c.discard = [];
      log(state, 'Discard pile shuffled into the draw pile.');
    }
    c.hand.push(c.drawPile.pop());
  }
  ev(state, { type: 'sfx', name: 'draw' });
}

export function startPlayerTurn(state, first = false) {
  const c = state.combat, p = state.player;
  c.turn++;
  c.cardsPlayedThisTurn = 0;
  c.selectedCard = -1;
  if (!p.retainBlock) p.block = 0;
  p.energy = p.maxEnergy + (first && hasRelic(state, 'spark-coil') ? 1 : 0);
  if (p.vuln > 0) p.vuln--;
  if (p.weak > 0) p.weak--;
  drawCards(state, 5 + (first && hasRelic(state, 'swift-boots') ? 1 : 0));
  log(state, `— Turn ${c.turn} —`);
}

function damageEnemy(state, enemy, raw, { ignoreBlock = false } = {}) {
  if (enemy.hp <= 0) return;
  let dmg = raw;
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let blocked = 0;
  if (!ignoreBlock && enemy.block > 0) {
    blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    dmg -= blocked;
  }
  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.flash = Date.now();
  floater(state, enemy.uid, dmg > 0 ? `-${dmg}` : 'Blocked', dmg > 0 ? 'dmg' : 'block');
  if (blocked > 0 && dmg > 0) floater(state, enemy.uid, `🛡${blocked}`, 'block');
  ev(state, { type: 'shake', target: enemy.uid });
  ev(state, { type: 'sfx', name: dmg >= 12 ? 'heavyHit' : 'hit' });
  if (enemy.hp <= 0) {
    floater(state, enemy.uid, '☠', 'death');
    ev(state, { type: 'sfx', name: 'death' });
    log(state, `${enemy.name} is destroyed.`);
    state.stats.kills++;
  }
}

function damagePlayer(state, raw, source) {
  const p = state.player;
  let dmg = raw;
  if (p.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let blocked = 0;
  if (p.block > 0) {
    blocked = Math.min(p.block, dmg);
    p.block -= blocked;
    dmg -= blocked;
  }
  p.hp = Math.max(0, p.hp - dmg);
  floater(state, 'player', dmg > 0 ? `-${dmg}` : 'Blocked', dmg > 0 ? 'hurt' : 'block');
  if (blocked > 0 && dmg > 0) floater(state, 'player', `🛡${blocked}`, 'block');
  ev(state, { type: 'shake', target: 'player' });
  ev(state, { type: 'sfx', name: dmg > 0 ? 'hurt' : 'block' });
  if (source && dmg >= 0 && hasRelic(state, 'thorn-mail') && source.hp > 0) {
    log(state, 'Thorn Mail bites back for 3.');
    damageEnemy(state, source, 3, { ignoreBlock: true });
  }
}

export function healPlayer(state, amount) {
  const p = state.player;
  const healed = Math.min(amount, p.maxHp - p.hp);
  p.hp += healed;
  if (healed > 0) {
    floater(state, 'player', `+${healed} HP`, 'heal');
    ev(state, { type: 'sfx', name: 'heal' });
  }
  return healed;
}

export function cardNeedsTarget(inst) {
  const def = cardDef(inst);
  const fx = cardFx(inst);
  if (fx.aoe) return false;
  return def.type === 'attack' || fx.vuln || fx.weak || fx.poison || fx.burn;
}

export function canPlay(state, inst) {
  return !state.combat.over && state.player.energy >= cardDef(inst).cost;
}

// Play hand[handIdx] at targetUid (defaults to the first living enemy).
export function playCard(state, handIdx, targetUid = null) {
  const c = state.combat, p = state.player;
  const inst = c.hand[handIdx];
  if (!inst || c.over) return false;
  const def = cardDef(inst);
  const fx = cardFx(inst);
  if (p.energy < def.cost) {
    floater(state, 'player', 'Not enough Energy', 'warn');
    return false;
  }
  p.energy -= def.cost;
  c.hand.splice(handIdx, 1);
  c.selectedCard = -1;
  const playedBefore = c.cardsPlayedThisTurn;
  c.cardsPlayedThisTurn++;
  state.stats.cardsPlayed++;
  ev(state, { type: 'sfx', name: 'card' });
  log(state, `Played ${def.name}${inst.upgraded ? '+' : ''}.`);

  const living = aliveEnemies(state);
  const target = living.find(e => e.uid === targetUid) || living[0] || null;
  const targets = fx.aoe ? living : (target ? [target] : []);

  if (fx.dmg) {
    let per = fx.dmg + p.str + (fx.dmgPerCard ? fx.dmgPerCard * playedBefore : 0);
    if (p.weak > 0) per = Math.floor(per * 0.75);
    const hits = fx.hits || 1;
    for (const t of targets) for (let h = 0; h < hits; h++) damageEnemy(state, t, per);
  }
  for (const t of targets) {
    if (fx.vuln) { t.vuln += fx.vuln; floater(state, t.uid, `Vulnerable ${fx.vuln}`, 'debuff'); }
    if (fx.weak) { t.weak += fx.weak; floater(state, t.uid, `Weak ${fx.weak}`, 'debuff'); }
    if (fx.poison) { t.poison += fx.poison; floater(state, t.uid, `☠ Poison ${fx.poison}`, 'poison'); ev(state, { type: 'sfx', name: 'poison' }); }
    if (fx.burn) { t.burn += fx.burn; floater(state, t.uid, `♨ Burn ${fx.burn}`, 'burn'); }
  }
  if (fx.block || fx.blockPerEnemy) {
    const gain = (fx.block || 0) + p.dex + (fx.blockPerEnemy ? fx.blockPerEnemy * living.length : 0);
    p.block += gain;
    floater(state, 'player', `🛡 +${gain}`, 'block');
    ev(state, { type: 'sfx', name: 'block' });
  }
  if (fx.str) { p.str += fx.str; floater(state, 'player', `+${fx.str} Strength`, 'buff'); ev(state, { type: 'sfx', name: 'buff' }); }
  if (fx.dex) { p.dex += fx.dex; floater(state, 'player', `+${fx.dex} Dexterity`, 'buff'); ev(state, { type: 'sfx', name: 'buff' }); }
  if (fx.retainBlock) { p.retainBlock = true; floater(state, 'player', 'Block retained', 'buff'); }
  if (fx.energy) { p.energy += fx.energy; floater(state, 'player', `⚡ +${fx.energy}`, 'energy'); }
  if (fx.heal) healPlayer(state, fx.heal);
  if (fx.selfDmg) { p.hp = Math.max(0, p.hp - fx.selfDmg); floater(state, 'player', `-${fx.selfDmg}`, 'hurt'); }
  if (fx.draw) drawCards(state, fx.draw);

  if (def.type === 'power' || fx.exhaust) c.exhausted.push(inst);
  else c.discard.push(inst);

  checkCombatEnd(state);
  return true;
}

export function usePotion(state, potionId) {
  const c = state.combat, p = state.player;
  if (!c || c.over) return false;
  const living = aliveEnemies(state);
  switch (potionId) {
    case 'fire-flask': {
      const t = living[Math.floor(state.rng() * living.length)];
      if (t) damageEnemy(state, t, 12);
      break;
    }
    case 'iron-tonic': p.block += 12; floater(state, 'player', '🛡 +12', 'block'); break;
    case 'vigor-draught': p.energy += 2; floater(state, 'player', '⚡ +2', 'energy'); break;
    case 'mending-salve': healPlayer(state, 10); break;
    default: return false;
  }
  ev(state, { type: 'sfx', name: 'potion' });
  log(state, 'Drank a potion.');
  checkCombatEnd(state);
  return true;
}

function enemyAct(state, enemy) {
  const it = enemy.intent;
  if (!it || enemy.hp <= 0) return;
  enemy.lastMoveKind = it.kind;
  const p = state.player;
  switch (it.kind) {
    case 'attack': {
      let dmg = it.dmg + enemy.str;
      if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
      const hits = it.hits || 1;
      log(state, `${enemy.name} attacks for ${dmg}${hits > 1 ? ` ×${hits}` : ''}.`);
      for (let h = 0; h < hits && p.hp > 0; h++) damagePlayer(state, dmg, enemy);
      break;
    }
    case 'block':
      enemy.block += it.amt;
      floater(state, enemy.uid, `🛡 +${it.amt}`, 'block');
      ev(state, { type: 'sfx', name: 'block' });
      log(state, `${enemy.name} gains ${it.amt} Block.`);
      break;
    case 'buff':
      enemy.str += it.str;
      floater(state, enemy.uid, `+${it.str} Strength`, 'buff');
      ev(state, { type: 'sfx', name: 'buff' });
      log(state, `${enemy.name} grows stronger (+${it.str} Str).`);
      break;
    case 'debuff':
      if (it.weak) { p.weak += it.weak; floater(state, 'player', `Weak ${it.weak}`, 'debuff'); }
      if (it.vuln) { p.vuln += it.vuln; floater(state, 'player', `Vulnerable ${it.vuln}`, 'debuff'); }
      ev(state, { type: 'sfx', name: 'debuff' });
      log(state, `${enemy.name} curses you.`);
      break;
  }
}

// End turn: discard hand, enemies act (poison/burn tick first), then a
// fresh player turn with new intents rolled.
export function endTurn(state) {
  const c = state.combat, p = state.player;
  if (c.over) return;
  c.discard.push(...c.hand);
  c.hand = [];
  c.selectedCard = -1;
  log(state, 'You end your turn.');

  for (const enemy of c.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.poison > 0) {
      damageEnemy(state, enemy, enemy.poison, { ignoreBlock: true });
      enemy.poison = Math.max(0, enemy.poison - 1);
      if (enemy.hp <= 0) continue;
    }
    if (enemy.burn > 0) {
      damageEnemy(state, enemy, enemy.burn, { ignoreBlock: true });
      enemy.burn = Math.max(0, enemy.burn - 1);
      if (enemy.hp <= 0) continue;
    }
    enemy.block = 0;
    enemyAct(state, enemy);
    if (enemy.vuln > 0) enemy.vuln--;
    if (enemy.weak > 0) enemy.weak--;
    if (p.hp <= 0) break;
  }

  if (checkCombatEnd(state)) return;
  for (const enemy of aliveEnemies(state)) rollIntent(state.rng, enemy);
  startPlayerTurn(state);
}

export function checkCombatEnd(state) {
  const c = state.combat;
  if (c.over) return true;
  if (state.player.hp <= 0) {
    c.over = true; c.won = false;
    ev(state, { type: 'sfx', name: 'defeat' });
    return true;
  }
  if (aliveEnemies(state).length === 0) {
    c.over = true; c.won = true;
    ev(state, { type: 'sfx', name: 'victory' });
    if (hasRelic(state, 'blood-chalice')) healPlayer(state, 3);
    return true;
  }
  return false;
}
