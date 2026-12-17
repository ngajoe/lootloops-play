import { bagFromPacks,defaultLoadout } from './packs.js';
import { GLYPHS } from './glyphs.js';
// Ports are north, east, south, west. Crossings are two independent wires.
export const PAIRINGS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
export const DELTAS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const ATTRIBUTES = {
  sword: GLYPHS.sword, riposte: GLYPHS.riposte, distract: GLYPHS.distract, swipe: GLYPHS.swipe,
  focus: GLYPHS.focus, panache: GLYPHS.panache, sprint: GLYPHS.sprint, double: GLYPHS.double, exfil: GLYPHS.exfil,
};
export function makeBag(random = Math.random) {
  return bagFromPacks(defaultLoadout(),random);
}
export const WRAP_WIDTH=9;
export const wrapX=x=>x-WRAP_WIDTH*Math.floor((x+4)/WRAP_WIDTH);
export function cellsOf(tile) {
  if(tile.cross)return [{x:tile.x,y:tile.y,tile,index:0,pairs:PAIRINGS[tile.patterns[0]],primary:0}];
  const r = ((tile.rotation % 4) + 4) % 4;
  const offsets = [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [0, 0]], [[0, 1], [0, 0]]][r];
  return offsets.map(([dx, dy], i) => ({ x: tile.wrap?wrapX(tile.x+dx):tile.x+dx, y: tile.y + dy, tile, index: i,
    pairs: PAIRINGS[tile.patterns[i]].map(pair => pair.map(p => (p + r) % 4)),
    primary: PAIRINGS[tile.patterns[i]].findIndex(pair => pair.includes(i === 0 ? 1 : 3)),
  }));
}
export function overlaps(board, tile) {
  const occupied = new Set(board.flatMap(cellsOf).map(c => `${c.x},${c.y}`));
  return cellsOf(tile).some(c => occupied.has(`${c.x},${c.y}`));
}
export function connectedToOrigin(board) {
  const occupied = new Set(board.flatMap(cellsOf).map(c => `${c.x},${c.y}`));
  if (!occupied.size) return true;
  if (!occupied.has('0,0')) return false;
  const seen = new Set(['0,0']), stack = [[0,0]];
  while (stack.length) {
    const [x,y] = stack.pop();
    for (const [dx,dy] of DELTAS) {
      const key = `${board[0].wrap?wrapX(x+dx):x+dx},${y+dy}`;
      if (occupied.has(key) && !seen.has(key)) { seen.add(key); stack.push([x+dx,y+dy]); }
    }
  }
  return seen.size === occupied.size;
}
export function canPlace(board, tile) {
  const next=[...board,tile];
  if(overlaps(board,tile)||!connectedToOrigin(next))return false;
  return !next.some(t=>t.direction||t.altCell!=null)||analyze(next).valid;
}
export function canRemove(board, id) {
  return board.some(t => t.id === id) && connectedToOrigin(board.filter(t => t.id !== id));
}
// Keep legacy arrangements intact within each connected group. If needed,
// translate whole groups to meet the new origin without deleting any pieces.
export function attachToOrigin(board) {
  if (connectedToOrigin(board)) return board;
  const remaining = [...board], groups = [];
  while (remaining.length) {
    const group = [remaining.shift()];
    for (let i=0;i<group.length;i++) {
      const neighbors = new Set(cellsOf(group[i]).flatMap(c => DELTAS.map(([dx,dy]) => `${c.x+dx},${c.y+dy}`)));
      for (let j=remaining.length-1;j>=0;j--) {
        if (cellsOf(remaining[j]).some(c => neighbors.has(`${c.x},${c.y}`))) group.push(...remaining.splice(j,1));
      }
    }
    groups.push(group);
  }
  const attached = [];
  for (const group of groups) {
    // The old crossing may have been the only bridge between groups.
    // Try the smallest translation that also respects gauge and direction.
    const targets = attached.length
      ? attached.flatMap(cellsOf).flatMap(c => DELTAS.map(([dx,dy]) => [c.x+dx,c.y+dy]))
      : [[0,0]];
    const offsets = new Map();
    for (const c of group.flatMap(cellsOf)) for (const [x,y] of targets) {
      const dx=x-c.x, dy=y-c.y;
      offsets.set(`${dx},${dy}`,{dx,dy,distance:Math.abs(dx)+Math.abs(dy)});
    }
    let placed=false;
    for (const {dx,dy} of [...offsets.values()].sort((a,b)=>a.distance-b.distance)) {
      const moved=group.map(t=>({...t,x:t.x+dx,y:t.y+dy}));
      if (moved.some(t=>overlaps(attached,t)) || !analyze([...attached,...moved]).valid) continue;
      attached.push(...moved);
      placed=true;
      break;
    }
    if (!placed) throw Error('Incompatible legacy wiring');
  }
  const byId=new Map(attached.map(t=>[t.id,t]));
  return board.map(t=>byId.get(t.id));
}
export const portKey = (x, y, p) => `${x},${y},${p}`;
// Loading is bonus availability; activation is membership in a closed loop.
// They are independent: a loaded wire can be open, and a closed wire unloaded.
export function wireState(cell, pairIndex, analysis = {}) {
  const loaded = !cell.tile.blank && (!!cell.tile.cross || pairIndex === cell.primary || !!analysis.enabledTiles?.has(cell.tile.id));
  const active = !!analysis.activePorts?.has(portKey(cell.x, cell.y, cell.pairs[pairIndex][0]));
  return { loaded, active, awardsBonus: loaded && active };
}
// Direction is relative to the original domino, +1 from cell 0 to cell 1.
// Only the outside port of a primary pair can change gauge.
export function longEnd(cell) {
  const {tile,index}=cell;
  if(tile.cross)return {alternate:false,flow:0};
  const join=((index===0?1:3)+tile.rotation)%4;
  const port=cell.pairs[cell.primary].find(p=>p!==join);
  return {port,alternate:tile.altCell===index,flow:(tile.direction||0)*(index===0?-1:1)};
}

export function analyze(board) {
  const cells=board.flatMap(cellsOf);
  const occupied=new Map(cells.map(c=>[`${c.x},${c.y}`,c]));
  const inside=new Map(), across=new Map(), arrows=new Map(), alternate=new Set();
  for(const c of cells){
    const key=p=>portKey(c.x,c.y,p);
    for(const [a,b] of c.pairs){
      inside.set(key(a),key(b));
      inside.set(key(b),key(a));
    }
    const end=longEnd(c);
    if(end?.alternate)alternate.add(key(end.port));
    if(end?.flow)arrows.set(key(end.port),end.flow);
    DELTAS.forEach(([dx,dy],p)=>{
      const x=c.tile.wrap?wrapX(c.x+dx):c.x+dx;
      if(occupied.has(`${x},${c.y+dy}`))across.set(key(p),portKey(x,c.y+dy,(p+2)%4));
    });
  }
  let valid=true;
  const visited=new Set(),loops=[],activePorts=new Set();
  // Walk open chains from a free end first. Each crossing pair is independent.
  function walk(first){
    if(visited.has(first))return;
    let entry=first,orientation=0,conflict=false;
    const path=[];
    do {
      const exit=inside.get(entry);
      path.push(entry,exit);
      visited.add(entry); visited.add(exit);
      const required=arrows.get(exit)||-arrows.get(entry)||0;
      if(required && orientation && orientation!==required)conflict=true;
      if(required)orientation=required;
      entry=across.get(exit);
      if(entry && alternate.has(exit)!==alternate.has(entry))conflict=true;
    }while(entry && entry!==first);
    if(conflict){valid=false;return;}
    if(!entry)return;
    // Both orientations start in the top-left cell. Prefer east if unrestricted.
    const anchor=path.map(k=>k.split(',').map(Number)).sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0];
    const south=portKey(anchor[0],anchor[1],2);
    // A winding loop may have no corner. Enter from the west in that case.
    const anchorPort=path.includes(south)?south:portKey(anchor[0],anchor[1],3);
    const preferExit=path.includes(portKey(anchor[0],anchor[1],1))?1:3;
    if(orientation<0 || (!orientation && path.indexOf(portKey(anchor[0],anchor[1],preferExit))%2===0))path.reverse();
    const start=2*Math.floor(path.indexOf(anchorPort)/2);
    const ordered=path.slice(start).concat(path.slice(0,start));
    for(const key of ordered)activePorts.add(key);
    loops.push({ports:new Set(ordered),path:ordered,startPort:ordered[0],rewards:[]});
  }
  for(const key of inside.keys())if(!across.has(key))walk(key);
  for(const key of inside.keys())walk(key);
  loops.sort((a,b)=>{const [ax,ay]=a.startPort.split(',').map(Number),[bx,by]=b.startPort.split(',').map(Number);return ay-by||ax-bx;});
  // One vote per distinct loop per cell. A loop can visit both pairs itself.
  const owners=new Map();
  for(const loop of loops){
    loop.sharedCells=[];
    loop.nightshades=[];
    for(const port of loop.path){
      const cell=port.slice(0,port.lastIndexOf(','));
      if(!owners.has(cell))owners.set(cell,new Set());
      owners.get(cell).add(loop);
    }
  }
  for(const [cell,users] of owners){
    const flower=occupied.get(cell).tile.nightshade;
    for(const loop of users){
      if(users.size===2)loop.sharedCells.push(cell);
      if(flower)loop.nightshades.push(cell);
    }
  }
  // Resolve the gate across ALL loops before awarding any entries. A long wire
  // can enable short wires in its own circuit or in completely separate ones.
  const enabledTiles = new Set(board.filter(tile => {
    if(tile.blank)return false;
    const c = cellsOf(tile)[0];
    if(tile.cross)return c.pairs.some(([p])=>activePorts.has(portKey(c.x,c.y,p)));
    return activePorts.has(portKey(c.x, c.y, (1 + tile.rotation) % 4));
  }).map(tile => tile.id));
  for (const loop of loops) {
    // Snapshot whole glyph power once per entry. The same domino can pay
    // different values on different loops, so never modify the physical tile.
    const percent=100+20*loop.nightshades.length;
    loop.path.forEach((key, i) => {
      const [x, y, port] = key.split(',').map(Number);
      const [px, py] = loop.path[(i + loop.path.length - 1) % loop.path.length].split(',').map(Number);
      const cell = occupied.get(`${x},${y}`), previous = occupied.get(`${px},${py}`);
      // Only crossing from ANOTHER tile is entry: the join between this tile's
      // two cells is internal, so its long wire awards once rather than twice.
      if (cell.tile.id === previous.tile.id || !enabledTiles.has(cell.tile.id)) return;
      const wire = cell.tile.cross?'cross':cell.pairs[cell.primary].includes(port) ? 'long' : 'short';
      const value=percent===100?cell.tile.value:Math.round(cell.tile.value*percent/100);
      loop.rewards.push({ id: cell.tile.id, attribute: cell.tile.attribute, value, wire, entryPort: key });
    });
    // The anchor may lie halfway through the long wire. Its bonus still
    // starts this lap, once, rather than being delayed until the lap ends.
    const [x,y,port]=loop.startPort.split(',').map(Number),cell=occupied.get(`${x},${y}`);
    if(!cell.tile.cross&&cell.pairs[cell.primary].includes(port)){
      const index=loop.rewards.findIndex(r=>r.id===cell.tile.id&&r.wire==='long');
      if(index>0)loop.rewards=[...loop.rewards.slice(index),...loop.rewards.slice(0,index)];
    }
  }
  const totals = Object.fromEntries(Object.keys(ATTRIBUTES).map(k => [k, 0]));
  loops.forEach(loop => loop.rewards.forEach(r => { totals[r.attribute] += r.value; }));
  return { loops, activePorts, enabledTiles, totals, valid, openEnds: inside.size-across.size };
}
