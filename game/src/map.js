// Seeded RNG (mulberry32) and the branching descent map: nine floors of
// rooms, edges to the floor above, one boss at the summit. The same seed
// always builds the same mountain, so runs are reproducible and the
// screenshot staging (?seed=7) is stable.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickWeighted(rng, entries) {
  // entries: [[value, weight], ...]
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [value, w] of entries) { roll -= w; if (roll <= 0) return value; }
  return entries[entries.length - 1][0];
}

export const NODE_META = {
  fight: { icon: '⚔', label: 'Fight', color: '#e2703a' },
  elite: { icon: '♛', label: 'Elite', color: '#e2542e' },
  rest: { icon: '✿', label: 'Rest', color: '#7fc97f' },
  shop: { icon: '◉', label: 'Shop', color: '#f0b429' },
  event: { icon: '?', label: 'Event', color: '#8f7fd6' },
  boss: { icon: '☠', label: 'Boss', color: '#ff5252' },
};

export const FLOORS = 9;

// Node: { id, floor, col, x (0..1), type, next: [ids], visited }
export function generateMap(rng) {
  const floors = [];
  for (let f = 0; f < FLOORS; f++) {
    if (f === FLOORS - 1) {
      floors.push([{ id: `n${f}-0`, floor: f, col: 0, x: 0.5, type: 'boss', next: [], visited: false }]);
      continue;
    }
    const count = f === 0 ? 3 : 3 + Math.floor(rng() * 2); // 3-4 rooms
    const row = [];
    for (let c = 0; c < count; c++) {
      let type;
      if (f === 0) type = 'fight';
      else if (f === FLOORS - 2) type = c % 2 === 0 ? 'rest' : pickWeighted(rng, [['rest', 3], ['shop', 2], ['fight', 1]]);
      else if (f === 4 && c === 0) type = 'elite'; // guarantee a mid-run elite
      else if (f === 3 && c === count - 1) type = 'shop'; // guarantee a shop
      else if (f === 2 && c === 0) type = 'event'; // guarantee an event
      else type = pickWeighted(rng, [['fight', 52], ['elite', 10], ['rest', 12], ['shop', 9], ['event', 17]]);
      row.push({
        id: `n${f}-${c}`, floor: f, col: c,
        x: count === 1 ? 0.5 : 0.12 + (0.76 * c) / (count - 1) + (rng() - 0.5) * 0.05,
        type, next: [], visited: false,
      });
    }
    floors.push(row);
  }
  // Edges: each node links to the 1-2 nearest nodes on the floor above;
  // then repair so every upper node has at least one incoming edge.
  for (let f = 0; f < FLOORS - 1; f++) {
    const row = floors[f], above = floors[f + 1];
    for (const node of row) {
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next = [sorted[0].id];
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    for (const up of above) {
      if (!row.some(n => n.next.includes(up.id))) {
        const nearest = [...row].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
  }
  const nodes = {};
  for (const row of floors) for (const n of row) nodes[n.id] = n;
  return { floors, nodes };
}

// Which nodes the player may enter next: floor 0 at the start, otherwise
// the outgoing edges of the current node.
export function availableNodes(map, currentId) {
  if (!currentId) return map.floors[0].map(n => n.id);
  return map.nodes[currentId].next;
}
