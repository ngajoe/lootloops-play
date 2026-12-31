import { bagFromPacks,defaultLoadout } from './packs.js';
import {affinityPower} from './unlocks.js';
import {roundPoints,BASE_SNEAK,EXFIL_COST,RUSH_COST} from './progression.js';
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
export const soupTarget=(x,y)=>(x-3*y-5)%10===0;
export function soupRecipe(board=[]){
  return board.filter(tile=>tile.attribute&&cellsOf(tile).some(c=>soupTarget(c.x,c.y)))
    .map(({attribute,value})=>({attribute,value}));
}
export function cellsOf(tile) {
  const r = (((tile.rotation??0) % 4) + 4) % 4;
  if(tile.cross){
    const pairs=PAIRINGS[tile.patterns[0]];
    return [{x:tile.x,y:tile.y,tile,index:0,pairs:r?pairs.map(pair=>pair.map(p=>(p+r)%4)):pairs,primary:0}];
  }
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

// Each mark identifies a bidirectional link. The second disc starts opposite
// the first, so an unrotated pair preserves travel direction.
export const passageMarks=[[0,2,1,3],[1,3,0,2]];
export function tilePower(tile){
  return Math.round(tile.value*(100+(tile.gardenBonus??0)+(tile.finishingTouch?100:0))/100);
}
// Compare marginal Focus gains in units of a standard glyph. A run can
// continue across the lap boundary, just as it does during an expedition.
function focusGain(actions,owner){
  const units={sword:BASE_SNEAK,riposte:.75*BASE_SNEAK,distract:.75*BASE_SNEAK,
    swipe:.7*BASE_SNEAK,exfil:EXFIL_COST,sprint:RUSH_COST,panache:100};
  let gain=0;
  for(const [i,focus] of actions.entries()){
    if(focus.attribute!=='focus')continue;
    const percent=roundPoints(affinityPower(owner,focus));
    const key=actions[(i+1)%actions.length].attribute;
    if(!units[key])continue;
    for(let j=1;j<actions.length;j++){
      const action=actions[(i+j)%actions.length];
      if(action.attribute!==key)break;
      const value=affinityPower(owner,action);
      const bonus=roundPoints(value*(1+percent/100))-roundPoints(value);
      // Estimate coin activations without consulting a future roll.
      gain+=bonus/units[key]*(focus.coin ? .5 : 1)*(action.coin ? .5 : 1);
    }
  }
  return gain;
}
export function analyze(board,passages=[],{owner,previewTile,previewPassage=false}={}) {
  const cells=board.flatMap(cellsOf);
  const occupied=new Map(cells.map(c=>[`${c.x},${c.y}`,c]));
  const seam=new Map();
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
      if(x!==c.x+dx)seam.set(key(p),dx);
      if(occupied.has(`${x},${c.y+dy}`))across.set(key(p),portKey(x,c.y+dy,(p+2)%4));
    });
  }

  const stations=new Map();
  for(const [i,site] of passages.entries()){
    if(!site)continue;
    const key=site.x+','+site.y,tile=occupied.get(key)?.tile;
    if(i>1||!tile||tile.cross||tile.direction||tile.altCell!=null||stations.has(key)||
       !Number.isInteger(site.rotation)||site.rotation<0||site.rotation>3)return {valid:false};
    stations.set(key,{...site,index:i});
  }
  const links=new Set();
  if(stations.size===2){
    const ports=passages.map(({x,y,rotation},i)=>passageMarks[i].map((_,mark)=>
      portKey(x,y,(passageMarks[i].indexOf(mark)+rotation)%4)));
    for(let mark=0;mark<4;mark++){
      const a=ports[0][mark],b=ports[1][mark];
      inside.set(a,b);inside.set(b,a);
      links.add(a);links.add(b);
    }
  }
  let valid=true;
  const visited=new Set(),loops=[],activePorts=new Set();
  const extendedPorts=new Set(),openTips=new Set();
  const held=previewTile&&new Set(cellsOf(previewTile).flatMap(c=>
    [0,1,2,3].map(p=>portKey(c.x,c.y,p))));
  // Walk open chains from a free end first. Each crossing pair is independent.
  function walk(first){
    if(visited.has(first))return;
    let entry=first,orientation=0,conflict=false;
    const path=[];
    let winding=0;
    do {
      const exit=inside.get(entry);
      path.push(entry,exit);
      visited.add(entry); visited.add(exit);
      const required=arrows.get(exit)||-arrows.get(entry)||0;
      if(required && orientation && orientation!==required)conflict=true;
      if(required)orientation=required;
      // Opposite seam crossings cancel. Count internal domino joins too.
      if(seam.size)winding+=seam.get(exit)??0;
      entry=across.get(exit);
      if(entry && alternate.has(exit)!==alternate.has(entry))conflict=true;
    }while(entry && entry!==first);
    if(conflict){valid=false;return;}
    if(!entry){
      const extended=held&&path.some(k=>held.has(k))&&path.some(k=>!held.has(k));
      if(extended||(previewPassage&&path.some(k=>links.has(k)))){
        for(const key of path)extendedPorts.add(key);
        openTips.add(first);openTips.add(path.at(-1));
      }
      return;
    }
    // Both orientations start in the top-left cell. Prefer east if unrestricted.
    const anchor=path.map(k=>k.split(',').map(Number)).sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0];
    // A winding loop may have no corner. Enter from the west in that case.
    const anchorPort=[2,3,0,1].map(p=>portKey(anchor[0],anchor[1],p)).find(key=>path.includes(key));
    const preferExit=path.includes(portKey(anchor[0],anchor[1],1))?1:3;
    if(orientation<0 || (!orientation && path.indexOf(portKey(anchor[0],anchor[1],preferExit))%2===0))path.reverse();
    const start=2*Math.floor(path.indexOf(anchorPort)/2);
    const ordered=path.slice(start).concat(path.slice(0,start));
    for(const key of ordered)activePorts.add(key);
    const passage=links.size>0&&ordered.some(port=>links.has(port));
    loops.push({directed:!!orientation,passage,wrapped:winding!==0,ports:new Set(ordered),path:ordered,startPort:ordered[0],rewards:[]});
  }
  for(const key of inside.keys())if(!across.has(key))walk(key);
  for(const key of inside.keys())walk(key);
  loops.sort((a,b)=>{const [ax,ay]=a.startPort.split(',').map(Number),[bx,by]=b.startPort.split(',').map(Number);return ay-by||ax-bx;});
  // Resolve the gate across ALL loops before awarding any entries. A long wire
  // can enable short wires in its own circuit or in completely separate ones.
  const enabledTiles = new Set(board.filter(tile => {
    if(tile.blank)return false;
    const c = cellsOf(tile)[0];
    if(tile.cross)return c.pairs.some(([p])=>activePorts.has(portKey(c.x,c.y,p)));
    return activePorts.has(portKey(c.x, c.y, (1 + tile.rotation) % 4));
  }).map(tile => tile.id));
  function collectRewards(loop){
    loop.path.forEach((key, i) => {
      const [x, y, port] = key.split(',').map(Number);
      const [px, py] = loop.path[(i + loop.path.length - 1) % loop.path.length].split(',').map(Number);
      const cell = occupied.get(`${x},${y}`), previous = occupied.get(`${px},${py}`);
      // Only crossing from ANOTHER tile is entry: the join between this tile's
      // two cells is internal, so its long wire awards once rather than twice.
      if (cell.tile.id===previous.tile.id||!enabledTiles.has(cell.tile.id))return;
      // The far end of a passage can itself enter a tile. Only its shared
      // edge is still part of the long wire on an overlaid cell.
      const long=links.has(key)?port===(1+cell.index*2+cell.tile.rotation)%4:cell.pairs[cell.primary].includes(port);
      const wire = cell.tile.cross?'cross':long ? 'long' : 'short';
      const value=tilePower(cell.tile);
      loop.rewards.push({ id: cell.tile.id, attribute: cell.tile.attribute, value, wire, entryPort: key,
        ...(loop.wrapped?{wrapped:true}:{}),
        ...(loop.passage?{passage:true}:{}),
        ...(cell.tile.coin?{coin:true,ordinal:cell.tile.ordinal}:{}) });
    });
    // The anchor may lie halfway through the long wire. Its bonus still
    // starts this lap, once, rather than being delayed until the lap ends.
    const [x,y,port]=loop.startPort.split(',').map(Number),cell=occupied.get(`${x},${y}`);
    if(!links.has(loop.startPort)&&!cell.tile.cross&&cell.pairs[cell.primary].includes(port)){
      const index=loop.rewards.findIndex(r=>r.id===cell.tile.id&&r.wire==='long');
      if(index>0)loop.rewards=[...loop.rewards.slice(index),...loop.rewards.slice(0,index)];
    }
  }
  for(const loop of loops){
    collectRewards(loop);
    if(loop.directed||!loop.rewards.some(r=>r.attribute==='focus'))continue;
    // Reverse through the same anchor strand. Re-entering a domino from
    // its other end changes the reward port as well as the action order.
    const [a,b,...rest]=loop.path;
    const reverse={...loop,path:[b,a,...rest.reverse()],startPort:b,rewards:[]};
    collectRewards(reverse);
    if(focusGain(reverse.rewards,owner)>focusGain(loop.rewards,owner)+1e-9){
      Object.assign(loop,reverse);
    }
  }
  const totals = Object.fromEntries(Object.keys(ATTRIBUTES).map(k => [k, 0]));
  for(const loop of loops){
    for(const r of loop.rewards)if(r.attribute in totals)totals[r.attribute]+=r.value;
  }
  return { loops, activePorts, enabledTiles, totals, valid, stations, extendedPorts, openTips, openEnds: inside.size-across.size };
}
