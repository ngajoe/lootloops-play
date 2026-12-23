import {cellsOf,DELTAS,canPlace,analyze,wrapX} from './engine.js';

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

// Unconnected crossings occupy space but cannot start a new island.
export function circuitTiles({board,field}){
 if(!field)return board;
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
 if(state.field&&cellsOf(state.hand).some(c=>crossingAt(state.field,c.x,c.y)))return false;
 if(!canPlace(circuitTiles(state),state.hand))return false;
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

// Only the confirmed analysis drives moving dots and rewards.
export function ghostPreview(state,confirmed){
 const next=analyze(circuitTiles({...state,board:[...state.board,state.hand]}));
 const added=next.loops.filter(loop=>!confirmed.activePorts.has(loop.startPort));
 if(!added.length)return confirmed;
 next.newPorts=new Set(added.flatMap(loop=>loop.path));
 next.lit=new Set(added.flatMap(loop=>loop.rewards.map(reward=>reward.id)));
 return next;
}
