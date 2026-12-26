import {cellsOf,DELTAS,canPlace,analyze,wrapX} from './engine.js';
import {GARDEN_BONUS} from './unlocks.js';

// One arm starts north. Leave three two-cell gaps between its fixed pieces.
// Reverse the terminal bend on the north and south arms.
export const PINWHEEL=Object.freeze({layout:'pinwheel'});
function pinwheel(){
 const cells=new Map();
 for(let arm=0;arm<4;arm++){
  function add(x,y,pattern,nightshade=false){
   for(let i=0;i<arm;i++)[x,y]=[-y,x];
   if(arm%2)pattern=2-pattern;
   const key=x+','+y;
   cells.set(key,{id:'pin-'+key,cross:true,blank:true,nightshade,x,y,rotation:0,patterns:[pattern]});
  }
  add(0,-2,1);
  add(0,-5,2);
  add(3,-5,0,true);
  add(3,-2,2);
  add(2,-2,arm%2?2:0);
 }
 return {cells,tiles:[...cells.values()]};
}
const fixed=pinwheel();

// The saved garden is immutable. Its row-major cells remain the pattern
// reference even after player tiles cover them.
export function nightshadeField(random=Math.random){
 const tiles=Array.from({length:25},(_,i)=>({
  id:'garden-'+i,x:i%5-2,y:Math.floor(i/5)-2,rotation:0,patterns:[i%3],cross:true,blank:true
 }));
 const patterns=tiles.map(t=>t.patterns[0]);
 patterns[24]=Math.floor(random()*3);
 for(let attempt=0;attempt<32;attempt++){
  for(let i=24;i>0;i--){
   const j=Math.floor(random()*(i+1));
   [patterns[i],patterns[j]]=[patterns[j],patterns[i]];
  }
  tiles.forEach((t,i)=>t.patterns[0]=patterns[i]);
  if(!analyze(tiles).loops.length)return {layout:'garden',tiles};
 }
 // A repeating sequence of all three pairings has no closed routes.
 tiles.forEach((t,i)=>t.patterns[0]=i%3);
 return {layout:'garden',tiles};
}
const inside=({x,y})=>Math.abs(x)<=2&&Math.abs(y)<=2;
const indexOfCell=({x,y})=>(y+2)*5+x+2;
export function matchesGarden(field,tile){
 return cellsOf(tile).every(c=>{
  if(!inside(c))return true;
  // All three pairings are identified by the exit paired with north.
  const pair=c.pairs.find(p=>p.includes(0));
  return pair[0]+pair[1]===field.tiles[indexOfCell(c)].patterns[0]+1;
 });
}
export function gardenMatches(state){
 const {hand,field}=state;
 // An alternate port can face out of the garden or meet a placed alternate.
 if(!hand||field?.layout!=='garden')return [];
 const matches=[];
 for(const {x,y} of field.tiles){
  const tile={...hand,x,y};
  if(cellsOf(tile).every(inside)&&legalGhost({...state,hand:tile}))matches.push(tile);
 }
 return matches;
}
export function fitsSlot(field,tile){
 return field?.slots?.some(s=>tile.x===s.x&&tile.y===s.y&&tile.rotation%2===s.dy);
}
export function slotTile(field,tile){
 if(field?.layout==='garden'&&cellsOf(tile).every(inside))return {...tile,gardenBonus:GARDEN_BONUS};
 return fitsSlot(field,tile)?{...tile,boosted:true}:tile;
}

// Preserve boards already built around the old seeded signature crossings.
const fields=new WeakMap();
function generator(field){
 let seed=field.seed;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const cells=new Map(),tiles=[];
 let radius=2,deck=[];
 function nextSignature(){
  if(!deck.length)deck=field.signatures.slice();
  return deck.splice(Math.floor(random()*deck.length),1)[0];
 }
 function extend(limit){
  while(radius<limit){
   const r=++radius,length=8*r,count=Math.floor(length/12),start=Math.floor(random()*length);
   for(let i=0;i<count;i++){
    const p=(start+Math.floor(i*length/count))%length;
    const side=Math.floor(p/(2*r)),offset=p%(2*r)-r;
    const [x,y]=[[offset,-r],[r,offset],[-offset,r],[-r,-offset]][side];
    const tile={id:`cross-${x}-${y}`,cross:true,x,y,rotation:0,patterns:[1],...nextSignature()};
    tiles.push(tile);
    cells.set(x+','+y,tile);
   }
  }
 }
 return {cells,tiles,extend};
}
function fieldAt(field,radius){
 if(field.layout===PINWHEEL.layout)return fixed;
 if(field.layout==='nightshade'||field.layout==='garden'){
  if(!fields.has(field))fields.set(field,{tiles:field.tiles,cells:new Map(field.tiles.map(t=>[t.x+','+t.y,t]))});
  return fields.get(field);
 }
 if(!fields.has(field))fields.set(field,generator(field));
 const cache=fields.get(field);
 cache.extend(radius);
 return cache;
}
export function crossingsInView(field,left,top,right,bottom){
 if(!field)return [];
 const radius=Math.max(-left,-top,right,bottom);
 return fieldAt(field,radius).tiles.filter(t=>t.x>=left&&t.x<=right&&t.y>=top&&t.y<=bottom);
}
function crossingAt(field,x,y){
 return fieldAt(field,Math.max(Math.abs(x),Math.abs(y))).cells.get(x+','+y);
}

// A covered cell retains its printed routes through the matching player tile.
export function gardenPads(field,board){
 const covered=new Set(board.flatMap(cellsOf).filter(inside).map(indexOfCell));
 return field.tiles.filter((_,i)=>!covered.has(i));
}
// Unconnected legacy crossings occupy space but cannot start a new island.
export function circuitTiles({board,field}){
 if(!field)return board;
 if(field.layout==='garden')return [...gardenPads(field,board),...board];
 if(field.layout==='nightshade')return [...field.tiles,...board];
 const attached=new Set(),queue=board.flatMap(cellsOf);
 for(const {x,y} of queue){
  for(const [dx,dy] of DELTAS){
   const tile=crossingAt(field,x+dx,y+dy);
   if(!tile||attached.has(tile))continue;
   attached.add(tile);queue.push(tile);
  }
 }
 return [...board,...attached];
}
export function legalGhost(state){
 if(!state.hand)return false;
 if(state.field?.layout==='garden'){
  const {board,hand,field}=state;
  if(!matchesGarden(field,hand))return false;
  // Remove only the underlying print. Keep every player tile for collision checks.
  const pads=gardenPads(field,[...board,hand]);
  return canPlace([...pads,...board],hand);
 }
 if(state.field?.slots&&cellsOf(state.hand).some(c=>Math.max(Math.abs(c.x),Math.abs(c.y))<=2)&&!fitsSlot(state.field,state.hand))return false;
 if(state.field&&cellsOf(state.hand).some(c=>crossingAt(state.field,c.x,c.y)))return false;
 if(!canPlace(circuitTiles(state),state.hand))return false;
 if(state.coins)return analyze([...state.board,state.hand,...coinAdditions(state)]).valid;
 // Newly reached crossings also expose standard-gauge ports.
 return !state.field||analyze(circuitTiles({...state,board:[...state.board,state.hand]})).valid;
}

// Only a cell next to a player piece can become newly enclosed. Fixed
// crossings count as walls even before they connect to a player's circuit.
export function enclosedGaps({board,field,wrap},preview=null){
 const normalize=x=>wrap?wrapX(x):x;
 const key=(x,y)=>normalize(x)+','+y;
 const cells=board.flatMap(cellsOf);
 const placed=new Set(cells.map(c=>key(c.x,c.y)));
 const ghost=preview?cellsOf(preview):[];
 const pending=new Set(ghost.map(c=>key(c.x,c.y)));
 const occupied=(x,y)=>placed.has(key(x,y))||(field&&crossingAt(field,x,y));
 const checked=new Set(),gaps=[];
 for(const cell of [...cells,...ghost]){
  for(const [dx,dy] of DELTAS){
   const x=normalize(cell.x+dx),y=cell.y+dy,id=key(x,y);
   if(checked.has(id)||placed.has(id)||pending.has(id))continue;
   checked.add(id);
   if(field?.slots&&Math.max(Math.abs(x),Math.abs(y))<=3)continue;
   if(field&&crossingAt(field,x,y))continue;
   let provisional=false;
   const closed=DELTAS.every(([a,b])=>{
    if(occupied(x+a,y+b))return true;
    if(!pending.has(key(x+a,y+b)))return false;
    provisional=true;
    return true;
   });
   if(closed)gaps.push({x,y,preview:provisional});
  }
 }
 return gaps;
}

// Preview and commit must choose identical coins, without consuming Stash packs.
export function coinAdditions(state){
 if(!state.coins)return [];
 const count=state.board.filter(t=>t.coin).length;
 return enclosedGaps(state,state.hand).filter(g=>g.preview).map(({x,y},i)=>{
  const ordinal=count+i;
  const seed=Math.imul(state.seed^Math.imul(ordinal+1,2654435761),2246822519)>>>0;
  const face=state.coins[ordinal]??{attribute:'rest',value:0,patterns:[seed%3]};
  return {...face,id:'coin-'+ordinal,coin:true,ordinal,cross:true,x,y,rotation:0};
 });
}

// Only the confirmed analysis drives moving dots and rewards.
export function ghostPreview(state,confirmed){
 // Do not give away the coin wiring through ghost loop highlights.
 const coins=coinAdditions(state).map(({x,y})=>({x,y}));
 const next=analyze(circuitTiles({...state,board:[...state.board,slotTile(state.field,state.hand)]}));
 if(coins.length)next.coins=coins;
 const added=next.loops.filter(loop=>!confirmed.activePorts.has(loop.startPort));
 // A matching overlay can light up on an already closed route.
 if(!added.length&&!coins.length&&!(state.field?.layout==='garden'&&next.enabledTiles.has(state.hand.id)))return confirmed;
 next.newPorts=new Set(added.flatMap(loop=>loop.path));
 next.lit=new Set(added.flatMap(loop=>loop.rewards.map(reward=>reward.id)));
 return next;
}
