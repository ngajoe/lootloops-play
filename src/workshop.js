import {PINWHEEL,legalGhost} from './crossings.js';
import {analyze,cellsOf,wrapX} from './engine.js';

import {defaultLoadout,validLoadout,bagFromPacks,kitPack} from './packs.js';
export function freshState(packIds=defaultLoadout()) { return { rulesVersion: 3, statsVersion: 1, stage:'construction', packIds:[...packIds], bag: [], board: [], hand: null, committedAt: null }; }
export function startPuzzle(session,random=Math.random,stash=[]){
 const state=session.state;
 if(state.stage!=='construction'||!validLoadout(state.packIds,session.adventurer)||!kitHasExfil(state.packIds,session.adventurer))return false;
 state.bag=bagFromPacks(state.packIds,random,session.adventurer);
 if(session.adventurer==='Flick'||session.adventurer==='Sylvie')state.seed=Math.floor(random()*2**32);
 if(session.adventurer==='Vesper')state.field=PINWHEEL;
 if(session.adventurer==='Sylvie'){
  state.extraPool=stashPool(stash);
  state.extraDraws=0;
 }
 if(session.adventurer==='Willa'){
  state.wrap=true;
  for(const tile of state.bag)tile.wrap=true;
 }
 state.tileCount=state.bag.length;state.stage='puzzle';session.history.length=0;return true;
}
export function migrateWorkshop(state,owner){
 if(!validLoadout(state.packIds,owner)&&!validLoadout(state.packIds))state.packIds=defaultLoadout();
 if(!state.stage){
  if(!state.board.length&&!state.hand)return freshState(state.packIds);
  state.stage='puzzle';state.tileCount=state.bag.length+state.board.length+(state.hand?1:0);
 }
 return state;
}
export const extraAvailable=state=>!!state.extraPool?.length&&!state.bag.length;
// Each pack contributes one entry, including packs with identical signatures.
export function stashPool(stash){
 return [...stash.map(pack=>structuredClone(pack.tiles[0])),
  {blank:true,patterns:[1,1],rotation:0,value:0}];
}
export function workshopComplete(state){return !state.awaitingCommit&&!extraAvailable(state)&&state.stage!=='construction'&&!state.hand&&!state.bag.length&&state.board.length>0;}
export function remember(session) {
  if(!session.state.hand)return;
  session.history.push(structuredClone(session.state.hand));
  if (session.history.length > 50) session.history.shift();
}
// Clockwise from the top. These spaces never participate in board geometry.
export const BROCK_MARKERS=[[-1,-5],[5,-3],[4,4],[-3,5],[-5,-1]];
function confirmTile(session,random){
  const {state,adventurer}=session;
  state.board.push({...state.hand});
  if(adventurer!=='Brock')return;
  const claimed=state.claimedMarkers ??= [];
  if(claimed.length===BROCK_MARKERS.length)return;
  // A new loop may activate a tile that covered a marker many draws ago.
  const {enabledTiles}=analyze(state.board);
  const cells=state.board.flatMap(cellsOf);
  BROCK_MARKERS.forEach(([x,y],index)=>{
    if(claimed.includes(index))return;
    const tile=cells.find(cell=>cell.x===x&&cell.y===y)?.tile;
    if(!tile||!enabledTiles.has(tile.id))return;
    const copy=structuredClone(tile);
    delete copy.x;delete copy.y;
    copy.id='reinforcement-'+index;
    state.bag.splice(Math.floor(random()*(state.bag.length+1)),0,copy);
    state.tileCount++;
    claimed.push(index);
  });
}
export function drawFromBag(session, position, random=Math.random) {
  const state = session.state;
  const extra=extraAvailable(state);
  if(state.stage==='construction'||state.committedAt||(!state.bag.length&&!extra)||(state.hand&&!legalGhost(state)))return false;
  // Confirm before revealing the next tile. Saved bag order is the draw order.
  if(state.hand)confirmTile(session,random);
  if(extra){
    const n=state.extraPool.length;
    const index=Math.floor(random()*n);
    const tile=state.extraPool[index];
    if(!tile.blank)state.extraPool.splice(index,1);
    state.extraDraws++;
    state.tileCount++;
    state.hand={...tile,id:'extra-'+state.extraDraws,...position};
  }else state.hand={...state.bag.pop(),...position};
  session.history.length=0;
  return true;
}
export function discardGhost(session) {
  const state=session.state;
  if(state.stage!=='puzzle'||state.committedAt||!state.hand)return false;
  (state.discarded??=[]).push(state.hand);
  state.hand=null;
  session.history.length=0;
  if(!state.bag.length&&!state.board.length)session.state=freshState(state.packIds);
  else if(!state.bag.length&&!extraAvailable(state))state.awaitingCommit=true;
  return true;
}
export function placeGhost(session,random=Math.random) {
  const state = session.state;
  if(state.committedAt||state.bag.length)return false;
  if(state.hand){
    if(!legalGhost(state))return false;
    confirmTile(session,random);
  }else if((!extraAvailable(state)&&!state.awaitingCommit)||!state.board.length)return false;
  delete state.awaitingCommit;
  delete state.extraPool;
  state.hand=null;session.history.length=0;
  return true;
}
export function rotateGhost(session,pivot) {
  if (!session.state.hand || session.state.committedAt) return false;
  const hand=session.state.hand;
  const anchor=pivot&&cellsOf(hand).find(c=>c.x===(hand.wrap?wrapX(pivot.x):pivot.x)&&c.y===pivot.y);
  if(pivot&&!anchor)return false;
  remember(session);hand.rotation=(hand.rotation+1)%4;
  if(anchor){
    const offset=cellsOf({...hand,x:0,y:0,wrap:false})[anchor.index];
    hand.x=pivot.x-offset.x;hand.y=pivot.y-offset.y;
  }
  return true;
}
export function undoWorkshop(session) {
  if(session.state.committedAt||!session.state.hand||!session.history.length)return false;
  const ghost=session.history.pop();
  if(ghost.id!==session.state.hand.id){session.history.length=0;return false;}
  session.state.hand=ghost;return true;
}
export function discardWorkshop(session,nextPackIds=session.state.packIds){
  if(!workshopComplete(session.state)||session.state.committedAt)return false;
  session.state=freshState(nextPackIds);session.history.length=0;return true;
}
export function commitBuild(session, timestamp = new Date().toISOString()) {
  if(!workshopComplete(session.state)||session.state.committedAt)return false;
  session.state.committedAt=timestamp;session.history.length=0;return true;
}

// Called only once the draw gesture reaches the board (or keyboard activation).
export const kitHasExfil=(ids,owner)=>ids.some(id=>kitPack(id,owner).tiles.some(t=>t.attribute==='exfil'));
export function drawNextTile(session,packIds,position,random=Math.random,stash=[]){
 if(session.state.stage==='construction'){
  if(!validLoadout(packIds,session.adventurer)||!kitHasExfil(packIds,session.adventurer))return false;
  session.state=freshState(packIds);
  if(!startPuzzle(session,random,stash))return false;
 }
 return drawFromBag(session,position,random);
}
