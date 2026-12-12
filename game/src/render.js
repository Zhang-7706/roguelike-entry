// All DOM rendering. render(state) rebuilds #app from scratch for the
// current screen; interactive elements carry data-action / data-arg and
// main.js owns the single delegated click handler. Floaters and shake
// animations are layered on afterwards from combat events.

import { cardDef, cardText, RELIC_BY_ID, POTION_BY_ID } from './cards.js';
import { enemySprite, heroSprite, intentLabel, intentTitle } from './enemies.js';
import { NODE_META, availableNodes, FLOORS } from './map.js';
import { canPlay, cardNeedsTarget } from './combat.js';

export function esc(s) {
  return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

export function cardHtml(inst, { action = null, arg = '', extra = '', playable = true, selected = false } = {}) {
  const def = cardDef(inst);
  const attrs = action ? `data-action="${action}" data-arg="${arg}" role="button" tabindex="0"` : '';
  return `<div class="card rarity-${def.rarity} type-${def.type} ${playable ? '' : 'unplayable'} ${selected ? 'selected' : ''} ${extra}" ${attrs}
      title="${esc(def.name)} — ${esc(cardText(inst))}">
    <div class="card-cost" title="Energy cost">${def.cost}</div>
    <div class="card-name">${esc(def.name)}${inst.upgraded ? '<span class="plus">+</span>' : ''}</div>
    <div class="card-art">${def.icon}</div>
    <div class="card-type">${def.type}</div>
    <div class="card-text">${esc(cardText(inst))}</div>
  </div>`;
}

function statusPips(e) {
  const pips = [];
  if (e.str) pips.push(`<span class="pip buff" title="Strength: attacks deal +${e.str}">▲${e.str}</span>`);
  if (e.dex) pips.push(`<span class="pip buff" title="Dexterity: Block cards grant +${e.dex}">◆${e.dex}</span>`);
  if (e.vuln) pips.push(`<span class="pip debuff" title="Vulnerable: takes 50% more attack damage">◎${e.vuln}</span>`);
  if (e.weak) pips.push(`<span class="pip debuff" title="Weak: attacks deal 25% less">▼${e.weak}</span>`);
  if (e.poison) pips.push(`<span class="pip poison" title="Poison: takes ${e.poison} damage each turn">☠${e.poison}</span>`);
  if (e.burn) pips.push(`<span class="pip burn" title="Burn: takes ${e.burn} damage each turn">♨${e.burn}</span>`);
  return pips.length ? `<div class="pips">${pips.join('')}</div>` : '';
}

function hpBar(hp, maxHp, block) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar" title="${hp}/${maxHp} HP">
    <div class="hpfill" style="width:${pct}%"></div>
    <span class="hptext">${hp} / ${maxHp}</span>
    ${block > 0 ? `<span class="blockbadge" title="Block absorbs damage">🛡 ${block}</span>` : ''}
  </div>`;
}

export function topBar(state) {
  const p = state.player;
  const relics = state.relics.map(id => {
    const r = RELIC_BY_ID[id];
    return `<span class="relic" title="${esc(r.name)} — ${esc(r.text)}">${r.icon}</span>`;
  }).join('');
  const potions = [0, 1].map(i => {
    const id = state.potions[i];
    if (!id) return '<span class="potion empty" title="Empty potion slot">·</span>';
    const pot = POTION_BY_ID[id];
    const usable = state.screen === 'combat';
    return `<button class="potion" ${usable ? `data-action="potion" data-arg="${i}"` : 'disabled'}
      title="${esc(pot.name)} — ${esc(pot.text)}${usable ? ' (click to drink)' : ''}">${pot.icon}</button>`;
  }).join('');
  return `<header id="topbar">
    <div class="brand">♨ EMBERFALL</div>
    <div class="stat" title="Health">♥ <b>${p.hp}/${p.maxHp}</b></div>
    <div class="stat gold" title="Gold">◉ <b>${state.gold}</b></div>
    <button class="stat btn" data-action="overlay" data-arg="deck" title="View your deck (D)">▤ Deck <b>${state.deck.length}</b></button>
    <div class="stat" title="Floor">Floor <b>${Math.min(state.floor + 1, FLOORS)}/${FLOORS}</b></div>
    <div class="relics">${relics}</div>
    <div class="potions">${potions}</div>
    <div class="spacer"></div>
    <div class="stat dim" title="Run seed">seed ${state.seed}</div>
    <button class="stat btn" data-action="overlay" data-arg="map" title="View map (M)">🗺 Map</button>
    <button class="stat btn" data-action="overlay" data-arg="help" title="How to play (H)">? Help</button>
    <button class="stat btn" data-action="mute" title="Toggle sound">${state.muted ? '🔇' : '🔊'}</button>
  </header>`;
}

function titleScreen(state) {
  return `<div class="screen title-screen">
    <div class="title-embers" aria-hidden="true">${'<span></span>'.repeat(18)}</div>
    <h1 class="game-title">EMBERFALL</h1>
    <p class="subtitle">The Ashen Descent — a roguelike deckbuilder</p>
    <p class="lore">Nine floors of ash stand between you and the Sovereign's throne.
      Draft cards, hoard relics, read every enemy's intent — and do not let the fire go out.</p>
    <button class="big-btn" data-action="start">⚔ &nbsp;Begin the Descent</button>
    <div class="seed-row">
      <label>Seed <input id="seed-input" type="number" value="${state.seed}" min="1" max="999999999"></label>
      <button class="small-btn" data-action="random-seed">🎲 Random</button>
    </div>
    <div class="title-features">
      <span>▤ 31 original cards</span><span>☠ 11 foes with visible intents</span>
      <span>🗺 Branching map: fights, elites, rests, shops, events, boss</span>
      <span>♨ Relics &amp; potions</span><span>⌨ Keys 1–9 play cards · Space ends turn · M map</span>
    </div>
    <button class="small-btn" data-action="overlay" data-arg="help">How to play</button>
  </div>`;
}

export function mapHtml(state, { peek = false } = {}) {
  const map = state.map;
  const avail = peek ? [] : availableNodes(map, state.currentNodeId);
  const H = 612;
  const y = f => H - 72 - f * ((H - 140) / (FLOORS - 1));
  let lines = '';
  for (const row of map.floors) for (const n of row) {
    for (const nextId of n.next) {
      const m = map.nodes[nextId];
      const walked = n.visited && m.visited;
      const open = avail.includes(nextId) && (state.currentNodeId === n.id || !state.currentNodeId);
      lines += `<line x1="${n.x * 1000}" y1="${y(n.floor)}" x2="${m.x * 1000}" y2="${y(m.floor)}"
        class="map-edge ${walked ? 'walked' : ''} ${open ? 'open' : ''}"/>`;
    }
  }
  let nodes = '';
  for (const row of map.floors) for (const n of row) {
    const meta = NODE_META[n.type];
    const isAvail = avail.includes(n.id);
    const isCurrent = state.currentNodeId === n.id;
    nodes += `<button class="map-node type-${n.type} ${isAvail ? 'available' : ''} ${n.visited ? 'visited' : ''} ${isCurrent ? 'current' : ''}"
      style="left:${n.x * 100}%;top:${(y(n.floor) / H) * 100}%;--node:${meta.color}"
      ${isAvail ? `data-action="node" data-arg="${n.id}"` : 'disabled'}
      title="${meta.label} — floor ${n.floor + 1}${isAvail ? ' (click to enter)' : ''}">
      <span class="node-icon">${meta.icon}</span><span class="node-label">${meta.label}</span>
    </button>`;
  }
  return `<div class="map-wrap" style="height:${H}px">
    <svg class="map-edges" viewBox="0 0 1000 ${H}" preserveAspectRatio="none">${lines}</svg>
    ${nodes}
    <div class="map-legend">${Object.values(NODE_META).map(m =>
      `<span style="color:${m.color}">${m.icon} ${m.label}</span>`).join('')}</div>
  </div>`;
}

function mapScreen(state) {
  const started = state.currentNodeId !== null;
  return `<div class="screen">
    <h2 class="screen-title">${started ? 'Choose your next room' : 'The descent begins — pick a first room'}</h2>
    <p class="screen-sub">Glowing rooms are reachable. The ☠ Boss waits at the summit, floor ${FLOORS}.</p>
    ${mapHtml(state)}
  </div>`;
}

function enemyHtml(state, enemy) {
  const c = state.combat;
  const dead = enemy.hp <= 0;
  const targetable = !dead && c.selectedCard >= 0;
  return `<div class="combatant enemy ${dead ? 'dead' : ''} ${targetable ? 'targetable' : ''} ${enemy.tier}"
      data-target="${enemy.uid}" ${targetable ? `data-action="enemy" data-arg="${enemy.uid}" role="button"` : ''}
      title="${esc(enemy.name)}${enemy.tier !== 'normal' ? ` (${enemy.tier})` : ''}">
    ${dead ? '' : `<div class="intent intent-${enemy.intent?.kind || 'none'}" title="${esc(intentTitle(enemy))}">${intentLabel(enemy)}</div>`}
    <div class="sprite-wrap">${enemySprite(enemy.id)}</div>
    <div class="combatant-name">${esc(enemy.name)}</div>
    ${hpBar(enemy.hp, enemy.maxHp, enemy.block)}
    ${statusPips(enemy)}
  </div>`;
}

function combatScreen(state) {
  const c = state.combat, p = state.player;
  const hand = c.hand.map((inst, i) => {
    const playable = canPlay(state, inst);
    const needs = cardNeedsTarget(inst) && c.enemies.filter(e => e.hp > 0).length > 1;
    return `<div class="hand-slot" style="--i:${i};--n:${c.hand.length}">
      ${cardHtml(inst, { action: 'card', arg: i, playable, selected: c.selectedCard === i })}
      <div class="key-hint">${i + 1}${needs ? ' · then click foe' : ''}</div>
    </div>`;
  }).join('');
  const banner = c.over
    ? `<div class="combat-banner">${c.won ? 'Victory!' : 'You fall…'}</div>` : '';
  return `<div class="screen combat-screen">
    ${banner}
    <div class="combat-log">${c.log.map(l => `<div>${esc(l)}</div>`).join('')}</div>
    <div class="arena">
      <div class="combatant hero" data-target="player">
        <div class="intent intent-hero" title="Your Block and statuses">🛡 ${p.block}</div>
        <div class="sprite-wrap">${heroSprite()}</div>
        <div class="combatant-name">You, the Ember Knight</div>
        ${hpBar(p.hp, p.maxHp, p.block)}
        ${statusPips(p)}
      </div>
      <div class="enemies">${c.enemies.map(e => enemyHtml(state, e)).join('')}</div>
    </div>
    <div class="combat-bottom">
      <div class="pile" title="Draw pile"><div class="pile-card">▤</div><b>${c.drawPile.length}</b><span>Draw</span></div>
      <div class="energy-orb" title="Energy: spend it to play cards, refills each turn">
        <span class="energy-num">${p.energy}</span><span class="energy-max">/ ${p.maxEnergy}</span>
        <span class="energy-label">ENERGY</span>
      </div>
      <div class="hand">${hand || '<div class="empty-hand">No cards in hand — end your turn.</div>'}</div>
      <div class="turn-controls">
        <div class="turn-label">Turn ${c.turn}</div>
        <button class="end-turn" data-action="end-turn" ${c.over ? 'disabled' : ''}>End Turn<br><small>Space</small></button>
        <div class="pile small" title="Discard pile"><b>${c.discard.length}</b><span>Discard</span></div>
        <div class="pile small" title="Exhausted cards"><b>${c.exhausted.length}</b><span>Exhaust</span></div>
      </div>
    </div>
    ${c.selectedCard >= 0 ? '<div class="target-prompt">Choose a target enemy (Esc to cancel)</div>' : ''}
  </div>`;
}

function rewardScreen(state) {
  const r = state.reward;
  const extras = [];
  if (r.gold) extras.push(`<span class="loot gold">◉ +${r.gold} gold</span>`);
  if (r.relic) extras.push(`<span class="loot" title="${esc(RELIC_BY_ID[r.relic].text)}">${RELIC_BY_ID[r.relic].icon} Relic: ${esc(RELIC_BY_ID[r.relic].name)}</span>`);
  if (r.potion) extras.push(`<span class="loot" title="${esc(POTION_BY_ID[r.potion].text)}">${POTION_BY_ID[r.potion].icon} Potion: ${esc(POTION_BY_ID[r.potion].name)}</span>`);
  return `<div class="screen center-screen">
    <h2 class="screen-title">🏆 Victory spoils</h2>
    <div class="loot-row">${extras.join('') || '<span class="loot">The ash settles.</span>'}</div>
    <p class="screen-sub">Add one card to your deck (${state.deck.length} cards), or skip.</p>
    <div class="card-row">${r.cards.map((inst, i) =>
      cardHtml(inst, { action: 'reward-card', arg: i, extra: 'big' })).join('')}</div>
    <button class="big-btn secondary" data-action="reward-skip">Skip card →</button>
  </div>`;
}

function deckGrid(state, action) {
  const sorted = [...state.deck].sort((a, b) =>
    cardDef(a).cost - cardDef(b).cost || cardDef(a).name.localeCompare(cardDef(b).name));
  return `<div class="deck-grid">${sorted.map(inst =>
    cardHtml(inst, action ? { action, arg: inst.uid } : {})).join('')}</div>`;
}

function restScreen(state) {
  if (state.restMode === 'upgrade') {
    return `<div class="screen center-screen">
      <h2 class="screen-title">🔨 Forge — choose a card to upgrade</h2>
      <p class="screen-sub">Upgraded cards gain stronger numbers for the rest of the run.</p>
      ${deckGrid(state, 'rest-upgrade')}
      <button class="small-btn" data-action="rest-back">← Back</button>
    </div>`;
  }
  const healAmt = Math.floor(state.player.maxHp * 0.3);
  return `<div class="screen center-screen">
    <h2 class="screen-title">✿ A quiet campfire</h2>
    <p class="screen-sub">Ash drifts. For a moment, nothing is trying to kill you. HP ${state.player.hp}/${state.player.maxHp}.</p>
    <div class="choice-row">
      <button class="choice-card" data-action="rest-heal">
        <div class="choice-icon">✿</div><b>Rest</b><span>Heal ${healAmt} HP (30% of max)</span>
      </button>
      <button class="choice-card" data-action="rest-forge">
        <div class="choice-icon">🔨</div><b>Forge</b><span>Upgrade one card in your deck</span>
      </button>
    </div>
  </div>`;
}

function shopScreen(state) {
  const s = state.shop;
  if (state.shopMode === 'remove') {
    return `<div class="screen center-screen">
      <h2 class="screen-title">✂ Card removal — ${s.removePrice} gold</h2>
      <p class="screen-sub">Choose a card to remove from your deck forever. You have ◉ ${state.gold}.</p>
      ${deckGrid(state, 'shop-remove')}
      <button class="small-btn" data-action="shop-back">← Back to shop</button>
    </div>`;
  }
  const cardSlots = s.cards.map((slot, i) => `
    <div class="shop-slot ${slot.sold ? 'sold' : ''}">
      ${cardHtml(slot.inst, { extra: 'big' })}
      <button class="price-btn" data-action="shop-card" data-arg="${i}"
        ${slot.sold || state.gold < slot.price ? 'disabled' : ''}>
        ${slot.sold ? 'Sold' : `◉ ${slot.price}`}</button>
    </div>`).join('');
  const relicSlot = s.relic ? `
    <div class="shop-slot ${s.relicSold ? 'sold' : ''}">
      <div class="shop-item"><div class="shop-item-icon">${RELIC_BY_ID[s.relic].icon}</div>
        <b>${esc(RELIC_BY_ID[s.relic].name)}</b><span>${esc(RELIC_BY_ID[s.relic].text)}</span></div>
      <button class="price-btn" data-action="shop-relic" ${s.relicSold || state.gold < s.relicPrice ? 'disabled' : ''}>
        ${s.relicSold ? 'Sold' : `◉ ${s.relicPrice}`}</button>
    </div>` : '';
  const potionSlot = s.potion ? `
    <div class="shop-slot ${s.potionSold ? 'sold' : ''}">
      <div class="shop-item"><div class="shop-item-icon">${POTION_BY_ID[s.potion].icon}</div>
        <b>${esc(POTION_BY_ID[s.potion].name)}</b><span>${esc(POTION_BY_ID[s.potion].text)}</span></div>
      <button class="price-btn" data-action="shop-potion" ${s.potionSold || state.gold < s.potionPrice ? 'disabled' : ''}>
        ${s.potionSold ? 'Sold' : `◉ ${s.potionPrice}`}</button>
    </div>` : '';
  return `<div class="screen center-screen">
    <h2 class="screen-title">◉ The Ash Peddler</h2>
    <p class="screen-sub">“Coins for cinders, knight.” You have ◉ <b>${state.gold}</b> gold.</p>
    <div class="card-row shop-row">${cardSlots}${relicSlot}${potionSlot}</div>
    <div class="choice-row">
      <button class="choice-card slim" data-action="shop-remove-mode" ${state.gold < s.removePrice ? 'disabled' : ''}>
        <b>✂ Remove a card</b><span>◉ ${s.removePrice}</span>
      </button>
      <button class="big-btn secondary" data-action="leave">Leave shop →</button>
    </div>
  </div>`;
}

function eventScreen(state) {
  const e = state.event;
  if (state.eventResult) {
    return `<div class="screen center-screen">
      <h2 class="screen-title">${esc(e.title)}</h2>
      <p class="event-text">${esc(state.eventResult)}</p>
      <button class="big-btn" data-action="leave">Continue →</button>
    </div>`;
  }
  return `<div class="screen center-screen">
    <h2 class="screen-title">? ${esc(e.title)}</h2>
    <p class="event-text">${esc(e.text)}</p>
    <div class="choice-row column">
      ${e.choices.map((ch, i) => `
        <button class="choice-card wide" data-action="event-choice" data-arg="${i}" ${ch.disabled ? 'disabled' : ''}>
          <b>${esc(ch.label)}</b><span>${esc(ch.desc)}</span>
        </button>`).join('')}
    </div>
  </div>`;
}

function overScreen(state) {
  const won = state.won;
  const s = state.stats;
  const mins = Math.max(0, Math.round((Date.now() - state.startedAt) / 1000));
  return `<div class="screen center-screen over-screen">
    <h1 class="game-title ${won ? 'win' : 'lose'}">${won ? '👑 THE THRONE IS YOURS' : '☠ THE EMBER DIES'}</h1>
    <p class="lore">${won
      ? 'The Ashen Sovereign crumbles to grey dust. Dawn breaks over a quiet mountain.'
      : `You fell on floor ${Math.min(state.floor + 1, FLOORS)} of ${FLOORS}. The ash keeps what it catches.`}</p>
    <div class="summary-grid">
      <div><b>${s.fights}</b><span>Fights won</span></div>
      <div><b>${s.kills}</b><span>Enemies slain</span></div>
      <div><b>${s.cardsPlayed}</b><span>Cards played</span></div>
      <div><b>${state.deck.length}</b><span>Deck size</span></div>
      <div><b>${state.relics.length}</b><span>Relics</span></div>
      <div><b>◉ ${state.gold}</b><span>Gold held</span></div>
      <div><b>${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}</b><span>Run time</span></div>
      <div><b>${state.seed}</b><span>Seed</span></div>
    </div>
    <button class="big-btn" data-action="start">⚔ &nbsp;New Descent</button>
    <button class="small-btn" data-action="title">Title screen</button>
  </div>`;
}

function overlayHtml(state) {
  if (!state.overlay) return '';
  let body = '';
  if (state.overlay === 'deck') {
    body = `<h2>▤ Your deck (${state.deck.length} cards)</h2>${deckGrid(state, null)}`;
  } else if (state.overlay === 'map') {
    body = `<h2>🗺 The Ashen Descent</h2>${state.map ? mapHtml(state, { peek: true }) : '<p>No run in progress.</p>'}`;
  } else if (state.overlay === 'help') {
    body = `<h2>How to play EMBERFALL</h2>
    <div class="help-text">
      <p><b>Goal.</b> Climb ${FLOORS} floors of the branching map and slay the Ashen Sovereign.
      Death ends the run — every seed builds a different mountain.</p>
      <p><b>Combat.</b> Each turn you draw 5 cards and gain 3 ⚡ Energy. Click a card (or press
      1–9) to play it; targeted cards then ask you to click an enemy. <b>Space</b> ends your turn.</p>
      <p><b>Intents.</b> The label above each enemy shows its next move: ⚔ attack (with damage),
      🛡 block, ▲ buff, ▼ debuff. Block absorbs damage and expires at the start of your turn.</p>
      <p><b>Statuses.</b> ◎ Vulnerable = takes 50% more attack damage. ▼ Weak = deals 25% less.
      ☠ Poison and ♨ Burn tick damage every enemy turn. ▲ Strength adds to every hit.</p>
      <p><b>Build your deck.</b> After each fight draft 1 of 3 cards (or skip). Elites and the
      boss drop relics. Rest to heal or forge an upgrade; spend gold at shops; gamble at events.</p>
      <p><b>Keys.</b> 1–9 play card · Space end turn · M map · D deck · H help · Esc close/cancel.</p>
    </div>`;
  }
  return `<div class="overlay" data-action="overlay-close">
    <div class="overlay-panel" data-action="noop">
      <button class="overlay-x" data-action="overlay-close" title="Close (Esc)">✕</button>
      ${body}
    </div>
  </div>`;
}

export function render(state) {
  const app = document.getElementById('app');
  let html = '';
  if (state.screen !== 'title') html += topBar(state);
  switch (state.screen) {
    case 'title': html += titleScreen(state); break;
    case 'map': html += mapScreen(state); break;
    case 'combat': html += combatScreen(state); break;
    case 'reward': html += rewardScreen(state); break;
    case 'rest': html += restScreen(state); break;
    case 'shop': html += shopScreen(state); break;
    case 'event': html += eventScreen(state); break;
    case 'over': html += overScreen(state); break;
    default: html += titleScreen(state);
  }
  if (state.message) html += `<div class="toast">${esc(state.message)}</div>`;
  html += overlayHtml(state);
  html += '<div id="floaters"></div>';
  app.innerHTML = html;
  const status = document.getElementById('status');
  if (status) {
    status.textContent = state.screen === 'combat'
      ? `Combat turn ${state.combat.turn}. HP ${state.player.hp} of ${state.player.maxHp}, energy ${state.player.energy}. Enemies: ${state.combat.enemies.filter(e => e.hp > 0).map(e => `${e.name} ${e.hp} HP, intent ${intentLabel(e)}`).join('; ')}.`
      : `EMBERFALL, ${state.screen} screen. HP ${state.player.hp} of ${state.player.maxHp}, deck ${state.deck.length} cards.`;
  }
}
