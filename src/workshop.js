import {wireMultiplier} from './progression.js';
import {coinAdditions,nightshadeField,slotTile,legalGhost} from './crossings.js';
import {cellsOf,wrapX} from './engine.js';

import {defaultLoadout,validLoadout,bagFromPacks,kitPack} from './packs.js';
export function freshState(packIds=defaultLoadout()) { return { rulesVersion: 3, statsVersion: 1, stage:'construction', packIds:[...packIds], bag: [], board: [], hand: null, committedAt: null }; }
export function startPuzzle(session,random=Math.random,stash=[]){
 const state=session.state;
 if(state.stage!=='construction'||!validLoadout(state.packIds,session.adventurer))return false;
 state.startedAt=Date.now();
 // A completed puzzle can outlive the kit used to build it.
 state.gear=structuredClone(state.packIds.map(id=>kitPack(id,session.adventurer,state.personalLevel)));
 state.bag=bagFromPacks(state.packIds,random,session.adventurer,state.personalLevel);
 if(session.adventurer==='Vesper')state.field??=nightshadeField(random);
 if(session.adventurer==='Sylvie'){
  state.seed=Math.floor(random()*2**32);
  state.coins=stash.map(({tiles:[t]})=>({
    attribute:t.attribute,value:Math.max(1,Math.round(t.value/wireMultiplier(t))),
    patterns:[t.patterns[Math.floor(random()*2)]]
  }));
  for(let i=state.coins.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [state.coins[i],state.coins[j]]=[state.coins[j],state.coins[i]];
  }
 }
 if(session.adventurer==='Willa'){
  state.wrap=true;
  for(const tile of state.bag)tile.wrap=true;
 }
 state.tileCount=state.bag.length;state.stage='puzzle';session.history.length=0;return true;
}
export const singletonRemaining=state=>!!state.hand?.cross||state.bag.some(tile=>tile.cross);
// The left slot keeps its original save key.
export const holdKeys=['reserve','reserveRight'];
export const hasHeldTile=s=>!!(s.reserve||s.reserveRight);
export const holdsFull=s=>!!(s.reserve&&s.reserveRight);
// Keep the printed value intact through Hold, undo and save/reload.
export function updateFinishingTouch({adventurer,state}){
 if(adventurer==='Pip'&&state.hand&&!state.bag.length&&!hasHeldTile(state)){
  state.hand.finishingTouch=true;
 }
}
export function storeReserve(session,key){
 const s=session.state;
 if(session.adventurer!=='Pip'||!holdKeys.includes(key)||!s.hand||s[key]||s.committedAt)return false;
 delete s.hand.finishingTouch;
 s[key]=s.hand;
 s.hand=null;
 session.history.length=0;
 return true;
}
export function drawReserve(session,position,key){
 const s=session.state;
 if(session.adventurer!=='Pip'||!holdKeys.includes(key)||!s[key]||s.committedAt||(s.hand&&!legalGhost(s)))return false;
 confirmTile(s);
 s.hand={...s[key],...position};
 delete s[key];
 updateFinishingTouch(session);
 session.history.length=0;
 return true;
}
export function workshopComplete(state){return !hasHeldTile(state)&&!state.awaitingCommit&&state.stage!=='construction'&&!state.hand&&!state.bag.length&&state.board.length>0;}
export function remember(session) {
  if(!session.state.hand)return;
  session.history.push(structuredClone(session.state.hand));
  if (session.history.length > 50) session.history.shift();
}
function confirmTile(state){
 if(!state.hand)return;
 const additions=coinAdditions(state);
 state.board.push(slotTile(state.field,{...state.hand}),...additions);
 if(additions.length)state.tileCount+=additions.length;
}
function awaitCommit(session){
 session.state.awaitingCommit=true;
 if(session.adventurer==='Flick')session.state.passages=[null,null];
}
export function drawFromBag(session, position) {
  const state = session.state;
  if(state.stage==='construction'||state.committedAt||!state.bag.length||holdsFull(state)||(state.hand&&!legalGhost(state)))return false;
  // Confirm before revealing the next tile. Saved bag order is the draw order.
  confirmTile(state);
  state.hand={...state.bag.pop(),...position};
  updateFinishingTouch(session);
  session.history.length=0;
  return true;
}
export function discardGhost(session) {
  const state=session.state;
  if(state.stage!=='puzzle'||state.committedAt||!state.hand)return false;
  (state.discarded??=[]).push(state.hand);
  state.hand=null;
  session.history.length=0;
  if(!state.bag.length&&!hasHeldTile(state)){
    if(!state.board.length)session.state=freshState(state.packIds);
    else awaitCommit(session);
  }
  return true;
}
export function placeGhost(session) {
  const state = session.state;
  if(state.committedAt||state.bag.length||hasHeldTile(state))return false;
  if(state.hand){
    if(!legalGhost(state))return false;
    updateFinishingTouch(session);
    confirmTile(state);
  }else if(!state.awaitingCommit||!state.board.length)return false;
  if(state.hand&&session.adventurer==='Flick'){
    state.hand=null;session.history.length=0;
    awaitCommit(session);
    return true;
  }
  if(state.passages?.some(site=>!site))delete state.passages;
  state.finishedAt=Date.now();
  delete state.awaitingCommit;
  delete state.coins;
  state.hand=null;session.history.length=0;
  return true;
}
export function rotateGhost(session,pivot) {
  if (!session.state.hand || session.state.committedAt) return false;
  const hand=session.state.hand;
  const anchor=pivot&&cellsOf(hand).find(c=>c.x===(hand.wrap?wrapX(pivot.x):pivot.x)&&c.y===pivot.y);
  if(pivot&&!anchor)return false;
  remember(session);
  hand.rotation=(hand.rotation+1)%4;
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
  session.state.hand=ghost;updateFinishingTouch(session);return true;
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
export function drawNextTile(session,packIds,position,random=Math.random,stash=[]){
 if(session.state.stage==='construction'){
  if(!validLoadout(packIds,session.adventurer))return false;
  session.state={...freshState(packIds),personalLevel:session.state.personalLevel??0};
  if(session.adventurer==='Vesper'&&session.layout)session.state.field=session.layout;
  if(!startPuzzle(session,random,stash))return false;
 }
 return drawFromBag(session,position);
}
