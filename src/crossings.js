import {cellsOf,DELTAS,canPlace,analyze,wrapX} from './engine.js';
import {GARDEN_BONUS} from './unlocks.js';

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
export function slotTile(field,tile){
 if(field?.layout==='garden'&&cellsOf(tile).every(inside))return {...tile,gardenBonus:GARDEN_BONUS};
 return tile;
}

// A covered cell retains its printed routes through the matching player tile.
export function gardenPads(field,board){
 const covered=new Set(board.flatMap(cellsOf).filter(inside).map(indexOfCell));
 return field.tiles.filter((_,i)=>!covered.has(i));
}
export function circuitTiles({board,field}){
 return field?[...gardenPads(field,board),...board]:board;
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
 if(!canPlace(circuitTiles(state),state.hand))return false;
 if(state.coins)return analyze([...state.board,state.hand,...coinAdditions(state)]).valid;
 return true;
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
 const occupied=(x,y)=>placed.has(key(x,y))||(field&&inside({x,y}));
 const checked=new Set(),gaps=[];
 for(const cell of [...cells,...ghost]){
  for(const [dx,dy] of DELTAS){
   const x=normalize(cell.x+dx),y=cell.y+dy,id=key(x,y);
   if(checked.has(id)||placed.has(id)||pending.has(id))continue;
   checked.add(id);
   if(field&&inside({x,y}))continue;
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

export function ghostPreview(state,confirmed,owner){
 // Do not give away the coin wiring through ghost loop highlights.
 const coins=coinAdditions(state).map(({x,y})=>({x,y}));
 const previewTile=slotTile(state.field,state.hand);
 const next=analyze(circuitTiles({...state,board:[...state.board,previewTile]}),[],{owner,previewTile});
 if(coins.length)next.coins=coins;
 const added=next.loops.filter(loop=>!confirmed.activePorts.has(loop.startPort));
 // A matching overlay can light up on an already closed route.
 if(!next.extendedPorts.size&&!added.length&&!coins.length&&!(state.field?.layout==='garden'&&next.enabledTiles.has(state.hand.id)))return confirmed;
 next.newPorts=new Set(added.flatMap(loop=>loop.path));
 next.lit=new Set(added.flatMap(loop=>loop.rewards.map(reward=>reward.id)));
 return next;
}
