import {adventureRecap,recapMarkup} from './recap.js';
import {guarded,closeGuards,adventureLocation,heistBoard,heistLock,gem} from './grand-ui.js';
import {tilePowerChip,preparationPowers} from './power-ui.js';
import {mountHideout} from './hideout-ui.js';
import {accrue} from './hideout.js';
import {startHeist,heistUnlocked,nextGem,nextPressGem,secureGems,pressOn,prestigeReset} from './heist.js';
import {renderMarket,refreshCharge,animateTrade,flipHaul} from './market.js';
import {startRecording,runRecord,recentRuns,playtestData} from './playtest.js';
import {openSave} from './save.js';
import {showUnlockDialog} from './unlock-dialog.js';
import {fatigueIcon,resistClock,resistTime,resistIcon,ventureReadout,carriedTreasure,updateMeter,ventureMeter} from './venture-ui.js';
import {nightshadeField,gardenMatches,gardenPads,slotTile,circuitTiles,ghostPreview,legalGhost,enclosedGaps} from './crossings.js';
import {campfire,guideRows,discoverTile,drawGuideTiles} from './field-guide.js';
import {createPackCard,renderDrawTiles} from './pack-card.js';
import {DEFAULT_TUNING,tuning,loadTuning,validateTuning} from './progression.js';
import {arrowhead,strandColor} from './wire-art.js';
import {activity,ventureSummary,kitLocked,ensureWorkspaces,restoreWorkspaces,workspaceRecords} from './ventures.js';
import {CLOVER_RESIST_SECONDS,adventurers,kitLevels,adventurerName,specialties,tickSpeed} from './unlocks.js';
import {settleHomeQuest,freshFence,characterTestFence,tradeAtFence,spares,sortedInventory,INVENTORY_SORTS,equipPack,patrolLevel,forgeStatus,frontHaul,contribution} from './fence.js';
import {GLYPHS} from './glyphs.js';
import {attributeIcon,attributeBadge,attributeLabel,drawAttributeBadge,drawReward,glyphValue} from './attribute-icons.js';
import {frame,installFrame,installTitleSky,installWordmark,localPoint} from './layout.js';
installFrame();
installWordmark(document.querySelector('.wordmark'));
installTitleSky(document.getElementById('title-sky'));
import { WRAP_WIDTH, wrapX, tilePower, soupTarget, soupRecipe, ATTRIBUTES, cellsOf, overlaps, connectedToOrigin, analyze, wireState, longEnd } from './engine.js';
import { keepTilesVisible, nearestCopy, obscured, clampGhostPosition } from './viewport.js';
import {drawPassage,passagePreview} from './passages.js';
import { drawReserve,storeReserve,holdKeys,hasHeldTile,holdsFull, singletonRemaining, freshState, remember, drawNextTile, discardGhost, placeGhost, rotateGhost, undoWorkshop, workshopComplete, discardWorkshop } from './workshop.js';

import {kitPack,kitCount,packById,validLoadout,registerPacks} from './packs.js';
import { trackWindow, circuitForecast, beatOffset, circuitBeats, circuitTickMs } from './loop-tracks.js';
import {installIllustrations,CHARACTER_ART} from './illustrations.js';
import { slotAction, prepareExpedition, restoreSlot, restoreWalls, resumeSlots } from './quest-slot.js';
import { resistanceBudget,limitHaul, questStage, showingCapture, ventureProgress, setQuestSpeed, beginExfil, TICK_MS, inFortress, affinityGlyph } from './quest.js';

let fenceTreasure=0,questWall=Date.now(),questSlot=null,currentView='outfit',slotExpanded=false,coverOpen=false,displayedAction=null;
let fence=freshFence(),questSlots=[null],questWalls=[questWall];
const $=id=>document.getElementById(id), canvas=$('board'), effects=$('board-effects'), ctx=effects.getContext('2d');
let boardCache,overlayCache;
const cauldron='<svg viewBox="0 0 54 54" width="49" height="49" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#ffedc0" stroke-width="3" d="M17 18C22 13 12 12 17 7M26 16C32 10 21 10 27 3M35 18C40 13 31 12 36 7"/><path d="M35 26 47 10" stroke="#e7a35e" stroke-width="4"/><path d="M11 25C4 22 0 29 9 32M43 25C50 22 54 29 45 32M16 43l-3 5M38 43l3 5" stroke="#edb367" stroke-width="4"/><path d="M9 25Q4 47 27 46Q50 47 45 25Z" fill="#271c1b" stroke="#f6bb6c" stroke-width="3"/><ellipse cx="27" cy="24" rx="19" ry="4.5" fill="#e58034" stroke="#ffda96" stroke-width="2.8"/><path d="M15 33q1 5 7 6" stroke="#cc9054" stroke-width="3"/></svg>';
const soupLabel='<div class="loop-label soup-label" aria-label="Soup Loop"><span aria-hidden="true">LOOP</span>'+cauldron+'</div>';
const potImage=new Image();
potImage.onload=()=>{boardCache=null;};
potImage.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cauldron.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
const portraitStates=new Map();
const renderIllustration=installIllustrations($('portrait'),portraitStates);
// Tuning's iframe has its own document. Leave its dialog controls alone too.
for(const type of ['selectstart','dragstart']){
 document.addEventListener(type,event=>{
  if(!$('tuning-dialog').contains(event.target))event.preventDefault();
 },true);
}
document.addEventListener('keydown',event=>{
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='a'&&!$('tuning-dialog').open)event.preventDefault();
});
const scenario=new URLSearchParams(location.search).get('fixture');
const fixture=false;
const inspecting=fixture&&scenario==='crew-review';
const tutorial=!fixture||scenario==='tutorial'?await import('./tutorial.js'):null;
const review=fixture&&!!tutorial&&new URLSearchParams(location.search).has('review');
const previewKey=review?'tutorial-review':scenario;
let lesson=tutorial?.lessonForSave(null,review);
const TEST_KEY='lootloops-character-test-v2';
let testing=false;
try{testing=!fixture&&sessionStorage.getItem(TEST_KEY)==='on';}catch{/* Normal save still works without session storage. */}
if(testing)document.body.classList.add('character-test');
const SIZE=76, STORAGE=testing?TEST_KEY+'-session':fixture?`lootloops-fixture-${previewKey}-v1`:'lootloops-workshop-v2';
let completedRuns=[];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const updateVentureProgress=ventureMeter(document.getElementById('venture-progress'),reducedMotion);
let session={state:freshState(),history:[]},workspaces=[session];
let activeKit=0;
let rosterOpen=false;
// A settled run is only a display snapshot. Never put it back into a save or slot.
let recapStarted=0,liftingLoot=false;

let gaps=[],fillableGaps=false,gardenHints;
let preview,validGhost=false,saveId=null,saveFile,replacingSave=false;
let state=session.state,result,traces=[],camera={x:0,y:0,zoom:1},width=0,height=0;
let traceBeat=0,lastTraceFrame;
let cursor={x:0,y:0},pointer=null,tracing=true,toastTimer,confirmAction;
try {
  saveFile=inspecting?{write(){}}:openSave(testing?sessionStorage:localStorage,STORAGE);
  let saved=saveFile.record;
  if((testing||inspecting)&&!saved){
    fence=characterTestFence();
    saved={...freshState(fence.kits[0]),fence,lesson:{skipped:true}};
  }
  if(!saved&&fixture&&scenario==='fortress'){
    const puzzle=await (await fetch('./fixtures/ready-quest.json')).json();
    const {slot}=prepareExpedition(puzzle,null,analyze(puzzle.board));
    Object.assign(slot,{defeated:7,treasure:3,haul:{1:3},heat:15,fortressMs:5000,elapsed:5000,seed:19});
    saved={...puzzle,questSlots:[slot],questWalls:[Date.now()]};
  }
  if(!saved&&fixture&&scenario==='hideout'){
    const demo=freshFence(2);
    demo.progress=260;
    demo.stores[1].haul={1:3};
    demo.stores[1].started-=3600000;
    saved={...freshState(demo.kits[0]),fence:demo,lesson:{skipped:true}};
  }
  if(!saved&&fixture&&scenario==='band')saved=(await import('../fixtures/band.js')).bandFixture();
  if(!saved&&fixture&&!tutorial){const response=await fetch(`./fixtures/${scenario}.json`);if(!response.ok)throw Error('Fixture unavailable');saved=await response.json();}
  if(saved&&Array.isArray(saved.bag)&&Array.isArray(saved.board)) {
    lesson=tutorial?.lessonForSave(saved,review);
    delete saved.lesson;
    completedRuns=saved.completedRuns??[];
    delete saved.completedRuns;
    saveId=saved.saveId??null;
    loadTuning(saved.tuning);
    for(const s of [saved,...(saved.workspaces??[]).map(w=>w?.state)])if(s)delete s.forecast;
    const tiles=[...saved.bag,...saved.board,...(saved.usedOverlays??[]),...holdKeys.map(key=>saved[key]).filter(Boolean),...(saved.discarded??[]),...(saved.hand?[saved.hand]:[])];
    fence=saved.fence??freshFence();
    registerPacks(fence.packs);
    if(!fence.kits.every(ids=>validLoadout(ids)))throw Error('Invalid kit');
    activeKit=fence.kits[saved.activeKit]?saved.activeKit:0;
    delete saved.activeKit;
    if(saved.stage==='construction')saved.packIds=[...fence.kits[activeKit]];
    if((saved.stage==='construction'?(tiles.length!==0||!validLoadout(saved.packIds,adventurerName(activeKit))):tiles.length!==(saved.tileCount||20))||new Set(tiles.map(t=>t.id)).size!==tiles.length||!tiles.every(t=>
      typeof t.id==='string'&&(t.coin&&t.attribute==='rest'?t.value===0:t.blank?t.value===0&&!t.attribute&&(t.overlay&&t.cross||t.patterns?.[0]===1&&t.patterns[1]===1):
        ATTRIBUTES[t.attribute]&&Number.isInteger(t.value)&&t.value>0)&&
      (t.altCell==null||[0,1].includes(t.altCell))&&(!t.direction||[1,-1].includes(t.direction))&&
      Number.isInteger(t.rotation)&&t.rotation>=0&&t.rotation<4&&Array.isArray(t.patterns)&&t.patterns.length===(t.cross?1:2)&&t.patterns.every(p=>[0,1,2].includes(p)))||
      !saved.board.every(t=>Number.isInteger(t.x)&&Number.isInteger(t.y)&&!overlaps(saved.board.filter(b=>b!==t),t)))throw Error('Invalid save');
    if(!connectedToOrigin(circuitTiles(saved)))throw Error('Disconnected save');
    if(!analyze(circuitTiles(saved),saved.passages).valid)throw Error('Incompatible wiring');
    if(saved.hand){saved.hand.x=Number.isInteger(saved.hand.x)?saved.hand.x:0;saved.hand.y=Number.isInteger(saved.hand.y)?saved.hand.y:0;}
    if(saved.committedAt&&saved.hand)throw Error('Committed ghost');
    fenceTreasure=Number.isSafeInteger(saved.fenceTreasure)&&saved.fenceTreasure>=0?saved.fenceTreasure:0;
    const records=saved.workspaces;
    delete saved.workspaces;
    const restored=restoreSlot(saved);questSlots=saved.questSlots??[null];
    questSlots.forEach((q,i)=>{if(q){q.adventurer=adventurerName(i);
      if(q.phase==='questing'&&q.haul)limitHaul(q);
      setQuestSpeed(q,tickSpeed(fence.level));}});
    while(questSlots.length<fence.questCapacity)questSlots.push(null);
    questWalls=restoreWalls(questSlots,saved.questWalls,Date.now());
    workspaces=restoreWorkspaces(fence.kits,activeKit,restored.workshop,records);
    activateWorkspace(activeKit);
  }
}catch(error){
  const failure=document.createElement('p');
  failure.setAttribute('role','alert');
  failure.textContent='Could not open this save. No progress was overwritten.';
  document.body.replaceChildren(failure);
  document.body.classList.remove('launching');
  throw error;
}
ensureWorkspaces(workspaces,fence.kits);

function rememberViewport(){
 if(width&&height)session.viewport={camera:{...camera},width,height,cursor:{...cursor}};
}
function activateWorkspace(index){
 activeKit=index;session=workspaces[index];state=session.state;
 if(session.adventurer==='Flick'&&state.awaitingCommit)state.passages??=[null,null];
 liftingLoot=false;
 recapStarted=performance.now()-800;
 const view=session.viewport;
 width=view?.width??0;height=view?.height??0;
 camera=view?{...view.camera}:{x:0,y:0,zoom:session.adventurer==='Vesper' ? .73 : 1};
 cursor=view?{...view.cursor}:{x:0,y:0};
 questSlot=questSlots[index];questWall=questWalls[index];
}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3200);}
let marketChanged=true;
function bankReturnedQuest(){
 const previousTreasure=fenceTreasure;
 questSlots[activeKit]=questSlot;
 questSlots.forEach((slot,index)=>{
  if(lesson&&slot?.phase==='home'&&slot.secured>0)lesson.banked=true;
  const settled=settleHomeQuest(fenceTreasure,slot,fence,index);fenceTreasure=settled.treasure;
  if(slot?.phase==='home'){
   marketChanged=true;

   // Keep the same chart through arrival, separate from creditable live slots.
   workspaces[index].recap=slot;
   if(index===activeKit){
    liftingLoot=slot.assignment==='patrol'&&slot.adventurer==='Bramble'&&!reducedMotion&&
     currentView==='venture'&&!rosterOpen&&!document.hidden&&!$('title-screen').open;
    recapStarted=performance.now()-(liftingLoot?0:800);
   }
  }
  if(slot?.phase==='home'&&slot.run)completedRuns.unshift(runRecord(slot));
  if(slot&&!settled.slot&&index===activeKit){slotExpanded=false;coverOpen=false;}
  questSlots[index]=settled.slot;
 });
 completedRuns=recentRuns(completedRuns,questSlots);
 questSlot=questSlots[activeKit];
 if(previousTreasure!==fenceTreasure&&$('title-screen').open)renderMenuScreen();
}
function saveRecord(workshop=state,slots=questSlots,progress=fence,treasure=fenceTreasure){
 rememberViewport();
 const packIds=workshop.stage==='construction'?[...progress.kits[activeKit]]:workshop.packIds;
 return {...workshop,...(lesson?{lesson}:{}),packIds,activeKit,workspaces:workspaceRecords(workspaces,activeKit),
    completedRuns:recentRuns(completedRuns,slots),saveId,tuning,pointsVersion:1,questWalls:slots.map((q,i)=>q===questSlots[i]?questWalls[i]:Date.now()),questSlots:slots,fence:progress,fenceTreasure:treasure};
}
// Prevent a quest still running in another tab from overwriting a new save.
function writeSave(record,backup=false){
  saveFile.write(record,backup);
}
function save(){if(replacingSave)return false;bankReturnedQuest();try{writeSave(saveRecord());return true;}catch{toast('Could not save changes on this device.');return false;}}
const leftHold=$('reserve'),rightHold=leftHold.cloneNode(true);
rightHold.id='reserveRight';
leftHold.after(rightHold);
const holdSlots=[leftHold,rightHold];
function setPreview(next){
  if(next===preview)return;
  preview=next;
  traces=next.loops.map(circuitBeats);
}
function updateControls(ghostOnly=false){
  validGhost=!!state.hand&&legalGhost(state);
  // Moving the same piece does not change its compatible garden positions.
  if(state.field?.layout==='garden'&&state.hand){
    const {board,hand}=state;
    if(gardenHints?.board!==board||gardenHints.count!==board.length||
       gardenHints.id!==hand.id||gardenHints.rotation!==hand.rotation){
      gardenHints={board,count:board.length,id:hand.id,rotation:hand.rotation,tiles:gardenMatches(state)};
      overlayCache=null;
    }
  }else gardenHints=null;
  if(session.adventurer==='Brock'){
    const strip=$('soup-strip'),ghost=validGhost?soupRecipe([state.hand])[0]:null;
    const key=state.board.length+':'+(ghost?ghost.attribute+ghost.value:'');
    if(strip.board!==state.board||strip.key!==key){
      strip.board=state.board;strip.key=key;
      strip.innerHTML=recipeMarkup(ghost);
    }
  }
  docks.hidden=session.adventurer!=='Flick'||!state.awaitingCommit;
  if(!docks.hidden&&!ghostOnly)paintDocks();
  const bagCount=state.stage==='construction'?kitCount(fence.kits[activeKit],session.adventurer):state.bag.length;
  setPreview(validGhost?ghostPreview(state,result,session.adventurer):result);
  updateOrigin();
  gaps=state.coins?[]:enclosedGaps(state,validGhost?state.hand:null);
  fillableGaps=session.adventurer==='Pip'&&singletonRemaining(state);
  const locked=!!state.committedAt;
  const last=!!state.awaitingCommit||(!!state.hand&&!state.bag.length&&!hasHeldTile(state));
  const bag=$('bag-place');
  const blocked=locked||!!state.hand&&!validGhost;
  bag.disabled=!!questSlot||(pointer?.source!==bag&&(blocked||holdsFull(state)||(!last&&!bagCount)));
  const finishBoard=session.adventurer==='Flick'&&last&&!!state.hand;
  bag.querySelector('.commit-face b').textContent=finishBoard?'PLACE':'COMMIT';
  bag.setAttribute('aria-label',finishBoard?'Place final tile':last?'Commit final tile':`Bag, ${bagCount} ${bagCount===1?'tile':'tiles'}`);
  bag.dataset.mode=last?'place':'bag';
  bag.querySelector('.bag-count').textContent=last?'':bagCount;
  bag.querySelector('strong').textContent='';
  bag.querySelector('.tile-unit').textContent=bagCount===1?'TILE':'TILES';
  $('trash-tile').disabled=locked||!state.hand;
  for(const slot of holdSlots){
    slot.hidden=session.adventurer!=='Pip';
    if(slot.hidden)continue;
    const held=state[slot.id];
    slot.setAttribute('aria-disabled',String(!!held&&blocked));
    if(ghostOnly)continue;
    slot.classList.toggle('occupied',!!held);
    slot.querySelector('b').textContent=held?'HELD':'HOLD';
    const side=slot===leftHold?'Left':'Right';
    slot.setAttribute('aria-label',side+' hold · '+(held?attributeLabel(held.attribute,held.value):'Empty'));
    if(held){
      const c=slot.querySelector('canvas').getContext('2d');
      c.clearRect(0,0,c.canvas.width,c.canvas.height);
      c.save();c.scale(2,2);
      drawTile(c,{...held,x:0,y:0,rotation:1},66);
      c.restore();
    }
  }
  if(!ghostOnly)renderQuest();
  $('board').setAttribute('aria-label',`Circuit grid. ${state.hand?'Ghost at '+state.hand.x+', '+state.hand.y+'.':'Cursor at '+cursor.x+', '+cursor.y+'.'}`);
}
function refresh(){
  state=session.state;renderBag();result=analyze(circuitTiles(state),state.passages,{owner:session.adventurer});
  if(workshopComplete(state))state.forecast??=circuitForecast(result.loops,tickSpeed(fence.level),session.adventurer,state);
  constrainView();save();
  renderCircuitPreview();renderWorkspace();updateControls();
}
const bench=document.querySelector('.workbench');
bench.insertAdjacentHTML('beforeend',resistClock);
const boardTimer=bench.querySelector('.resist-clock');
function showResistance(clock,ms){
 if(!clock)return;
 const seconds=Math.max(0,Math.ceil(ms/1000));
 if(clock.seconds===seconds)return;
 clock.seconds=seconds;
 clock.hidden=!seconds;
 if(seconds)clock.querySelector('b').textContent=resistTime(ms);
}
function updateResistance(now){
 const crafting=session.adventurer==='Clover'&&$('venture-view').dataset.mode==='craft';
 showResistance(boardTimer,crafting?(state.startedAt==null?CLOVER_RESIST_SECONDS*1000:resistanceBudget(state,now)):0);
 if(questSlot?.resistMs&&questSlot.phase==='questing'){
  showResistance($('location').querySelector('.resist-clock'),questSlot.resistMs-questSlot.elapsed-Math.max(0,now-questWall));
 }
}
function recipeMarkup(ghost){
  const icons=soupRecipe(state.board).map(action=>badge(affinityGlyph('Brock',action)));
  if(ghost)icons.push(badge(affinityGlyph('Brock',ghost),true));
  return soupLabel+'<div class="preview-sequence">'+icons.join('')+'</div>';
}
function renderCircuitPreview(){
  if(!workshopComplete(state))return;
  const {forecast}=state;
  const clover=session.adventurer==='Clover';
  $('compare').classList.toggle('with-resist',clover);
  const brock=session.adventurer==='Brock';
  const soup=brock?'<div class="preview-row soup-row">'+recipeMarkup()+'</div>':'';
  $('circuits').innerHTML='<div class="preview-loops">'+soup+forecast.order.map((index,rank)=>{
    const icons=result.loops[index].rewards.map(reward=>badge(affinityGlyph(session.adventurer,reward)));
    if(brock&&icons.length)icons.push(badge({attribute:'soup'}));
    return `<div class="preview-row">${loopLabel(rank)}<div class="preview-sequence">${icons.join('')}</div></div>`;
  }).join('')+'</div>';
  const row=(label,data)=>{
    const values=data?[glyphValue(data.totals.sword/6),glyphValue(data.totals.exfil/6),Math.round(data.fatigue*100)+'%']:['—','—','—'];
    if(clover)values.push(data?.resistMs==null?'—':resistTime(data.resistMs));
    return `<div><strong>${label}</strong>${values.map(value=>'<span>'+value+'</span>').join('')}</div>`;
  };
  $('compare').innerHTML=`<div><strong>60s Forecast</strong><span>${attributeIcon('sword')} /10s</span><span>${attributeIcon('exfil')} /10s</span><span aria-label="Fatigue"><i>Z<sup>z</sup></i></span>${clover?`<span aria-label="Fatigue Resist">${resistIcon}</span>`:''}</div>`+
    row('Current',forecast)+row('Previous',fence.previousForecasts?.[session.adventurer]);
}
const ends = [[.5,0],[1,.5],[.5,1],[0,.5],[.5,.5]];
function wirePath(c, pair, x, y, size) {
  const [a,b] = pair, [ax,ay] = ends[a], [bx,by] = ends[b];
  c.beginPath(); c.moveTo(x+ax*size,y+ay*size);
  if ((a+2)%4===b) c.lineTo(x+bx*size,y+by*size);
  else c.quadraticCurveTo(x+size/2,y+size/2,x+bx*size,y+by*size);
}
function drawGap(c,{x,y,preview}){
 c.save();
 c.translate((x+.5)*SIZE,(y+.5)*SIZE);
 c.beginPath();
 c.moveTo(-11,-18);
 for(let i=0;i<4;i++){
  c.lineTo(0,-7);c.lineTo(11,-18);c.lineTo(18,-11);
  c.rotate(Math.PI/2);
 }
 c.closePath();
 if(preview||fillableGaps){
  c.strokeStyle=fillableGaps?'#ffda64':'#ff9891';
  c.lineWidth=preview?2.5:4;c.lineJoin='round';
  c.setLineDash([7,3]);c.stroke();
 }
 else{c.fillStyle='#ff7971';c.fill();}
 c.restore();
}
function drawStartMarker(c, covered) {
  const half=SIZE/2, edge=half-(covered?1.5:5);
  c.save();
  c.translate(half,half);
  c.lineCap='round';
  c.lineWidth=2;
  c.strokeStyle=covered?'#b6ffdc':'#639989';
  c.setLineDash([0,6]);
  c.beginPath();
  c.roundRect(-edge,-edge,2*edge,2*edge,8);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle=covered?'#e0fff1':'#a8e4c5';
  c.lineWidth=covered?3:2;
  c.beginPath();
  for(let i=0;i<4;i++){
    c.moveTo(-edge,-edge+11);
    c.arcTo(-edge,-edge,-edge+11,-edge,8);
    c.lineTo(-edge+11,-edge);
    c.rotate(Math.PI/2);
  }
  if(!covered){
    c.moveTo(-6,0);c.lineTo(6,0);
    c.moveTo(0,-6);c.lineTo(0,6);
  }
  c.stroke();
  c.restore();
}
// Keep the blossom clear of the two independently wired bends.
function drawNightshadeFlower(c,lit=false){
 c.beginPath();
 for(let k=0;k<5;k++){
  const a=k*2*Math.PI/5-Math.PI/2;
  const xy=(angle,r)=>[Math.cos(angle)*r,Math.sin(angle)*r];
  const point=xy(a,22);
  if(!k)c.moveTo(...point);
  c.bezierCurveTo(...xy(a+.32,19),...xy(a+.30,12),...xy(a+Math.PI/5,10));
  c.bezierCurveTo(...xy(a+.957,12),...xy(a+.937,19),...xy(a+2*Math.PI/5,22));
 }
 c.closePath();c.strokeStyle='#260f2c';c.lineJoin='round';c.lineWidth=5;c.stroke();
 c.fillStyle=lit?'#ffecfb':'#9651dc';c.fill();
 c.strokeStyle=lit?'#ffaad4':'#deb3ff';c.lineWidth=1.5;c.stroke();
 for(let i=0;i<5;i++){c.rotate(Math.PI*2/5);c.beginPath();c.moveTo(0,-7);c.lineTo(0,-15);c.strokeStyle=lit?'#ff76ba':'#582679';c.lineWidth=2.5;c.stroke()}
 c.beginPath();c.arc(0,0,6.6,0,Math.PI*2);c.fillStyle=lit?'#ffe182':'#ffda52';c.fill();c.strokeStyle='#471533';c.lineWidth=2.6;c.stroke();
}
function highlightWire(c,analysis,key,alternate=false){
  const closed=analysis.newPorts?.has(key);
  if(!closed&&!analysis.extendedPorts?.has(key))return;
  c.save();
  c.shadowColor=closed?'#41ffba':'#ffac30';
  c.shadowBlur=closed?10:7;
  c.lineWidth=alternate?10:closed?6:5;
  c.strokeStyle=closed?'#94ffdb':'#ffcf68';
  c.stroke();
  c.restore();
}
function drawGarden(c,field){
 for(const t of gardenPads(field,state.board)){
  c.save();c.translate(t.x*SIZE,t.y*SIZE)
  c.beginPath();c.roundRect(2,2,SIZE-4,SIZE-4,8);c.fillStyle='#302043';c.fill();c.lineWidth=1;c.strokeStyle='#49365e';c.stroke()
  const cell=cellsOf(t)[0];
  for(const pair of cell.pairs){
   const active=preview.activePorts.has([t.x,t.y,pair[0]].join(','))
   wirePath(c,pair,0,0,SIZE);c.strokeStyle='#302043';c.lineWidth=8;c.stroke()
   c.lineWidth=active?4:3;c.strokeStyle=active?'#a8e4c5':'#b5a4c9';c.stroke()
   highlightWire(c,preview,[t.x,t.y,pair[0]].join(','));
  }
  c.restore()
 }
 drawGardenVines(c);
}
function drawGardenHints(c){
 for(const t of gardenHints.tiles){
  if(t.x===state.hand.x&&t.y===state.hand.y)continue
  const v=t.rotation%2
  c.save();c.beginPath();c.roundRect(t.x*SIZE+4,t.y*SIZE+4,SIZE*(2-v)-8,SIZE*(1+v)-8,9)
  c.fillStyle='#57ffba21';c.fill();c.strokeStyle='#91e9c4';c.lineWidth=3;c.setLineDash([8,6]);c.stroke();c.restore()
 }
}
function drawGardenVines(c){
 c.save();c.translate(-2*SIZE,-2*SIZE)
 const side=5*SIZE
 function leaf(x,y,a,w){
  c.save();c.translate(x,y);c.rotate(a)
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(w*.34,-w*.52,w,0);c.quadraticCurveTo(w*.5,w*.43,0,0)
  c.fillStyle='#d58ab5';c.fill();c.restore()
 }
 for(let j=0;j<4;j++){
  c.save()
  for(const sign of [1,-1]){
   c.save()
   if(sign<0){c.translate(side,0);c.scale(-1,1)}
   c.beginPath();c.moveTo(13,16);c.bezierCurveTo(57,2,88,19,142,8);c.quadraticCurveTo(167,3,190,11)
   c.strokeStyle='#c682ac';c.lineWidth=2.3;c.stroke()
   for(const args of [[17,15,.37,20],[23,13,-.45,15],[41,11,.47,21],[49,11,-.35,17],[68,12,.29,17],[82,12,-.42,14],[97,12,.25,13],[125,11,-.51,13],[143,8,.45,11],[161,6,.58,9]])leaf(...args)
   c.restore()
  }
  c.restore()
  c.translate(side,0);c.rotate(Math.PI/2)
 }
 for(let j=0;j<4;j++){
  c.save();c.translate(16,16);c.scale(.77,.77);drawNightshadeFlower(c);c.restore()
  c.translate(side,0);c.rotate(Math.PI/2)
 }
 c.restore()
}
const coinFlipMs=460;
let coinReveal=null;
function revealCoins(previousLength){
 if(reducedMotion||session.adventurer!=='Sylvie')return;
 const tiles=state.board.slice(previousLength).filter(t=>t.coin);
 if(tiles.length)coinReveal={board:state.board,tiles,start:performance.now()};
}
function luckyCoin(c,{x,y}){
 c.save();c.translate((x+.5)*SIZE,(y+.5)*SIZE);c.scale(SIZE/76,SIZE/76);
 c.beginPath();c.arc(0,0,29,0,2*Math.PI);
 c.fillStyle='rgba(255,193,73,.14)';c.fill();
 c.strokeStyle='rgba(255,212,121,.55)';c.lineWidth=3;c.stroke();
 c.beginPath();c.moveTo(0,-20);
 for(const [dx,dy] of [[6,-6],[20,0],[6,6],[0,20],[-6,6],[-20,0],[-6,-6]])c.lineTo(dx,dy);
 c.closePath();c.fillStyle='rgba(255,219,140,.72)';c.fill();
 c.restore();
}
// Stagger four glints around the rim, clear of the glyph and wire ports.
function finishingTouch(c,x,y,w,h,phase){
  c.save();
  c.translate(x,y);
  c.shadowColor='#ffae31';
  c.shadowBlur=6*c.getTransform().a;
  for(let i=0;i<4;i++){
    const shine=(.5+.5*Math.cos(phase+i*Math.PI/2))**3;
    const r=5+9*shine;
    c.save();
    c.translate((i===0||i===3?-1:1)*(w/2-13),(i<2?-1:1)*(h/2-10));
    c.scale(r*.8,r);
    c.beginPath();
    c.moveTo(0,-1);
    for(let j=0;j<4;j++){
      c.quadraticCurveTo(.12,-.12,1,0);
      c.rotate(Math.PI/2);
    }
    c.strokeStyle='#703808';c.lineWidth=2/r;c.lineJoin='round';c.stroke();
    c.fillStyle=shine>.25?'#fffde1':'#ffcf57';
    c.fill();
    c.restore();
  }
  c.restore();
}
function drawTile(c, tile, size, analysis = {}, ghost = false, invalid = false, pulse = 0) {
  const cells = cellsOf(tile), vertical = !tile.cross&&tile.rotation%2;
  c.save(); c.globalAlpha = ghost&&state.field?.layout!=='garden' ? .91 : 1;
  if(analysis.lit?.has(tile.id))pulse=1;
  const active = analysis.enabledTiles?.has(tile.id);
  const hue = GLYPHS[tile.attribute]?.color??'#adb9bc';
  const glitter=tile.finishingTouch&&!invalid;
  const phase=glitter&&ghost&&!reducedMotion?performance.now()*Math.PI/1100:0;
  const w=(vertical||tile.cross?1:2)*size,h=(vertical?2:1)*size;
  const bx=tile.x*size+w/2,by=tile.y*size+h/2;
  const gardenTile=tile.gardenBonus;
  const surface = invalid ? '#73363c' : ghost ? '#286456' : gardenTile ? '#45275b' : tile.coin&&tile.attribute!=='rest' ? '#50361d' : '#283c42';
  c.beginPath();
  c.roundRect(tile.x*size+3,tile.y*size+3,w-6,h-6,9);
  const background=active?`color-mix(in srgb, ${hue} ${13+16*pulse}%, ${surface})`:surface;
  c.fillStyle = background;
  c.fill();
  c.strokeStyle=gardenTile?'#61427a':'#52696d';
  c.lineWidth=1.3;
  if(ghost){
    c.lineWidth=4;
    c.strokeStyle=invalid?'#ff736d':glitter?'#ffbd41':'#97ffda';
    c.shadowColor=c.strokeStyle;
    c.shadowBlur=12*c.getTransform().a;
  }else if(active){
    c.strokeStyle=hue;
    c.lineWidth=1.7+pulse;
    c.shadowColor=hue;
    c.shadowBlur=(6+6*pulse)*c.getTransform().a;
  }
  c.stroke();
  c.shadowBlur=0;
  if(glitter){
    const sweep=bx+Math.sin(phase)*w/2;
    const gold=c.createLinearGradient(sweep-38,tile.y*size,sweep+26,tile.y*size+26);
    gold.addColorStop(0,'#ffbd41');
    gold.addColorStop(.5,'#fffbd6');
    gold.addColorStop(1,'#ffbd41');
    c.strokeStyle=gold;c.lineWidth=4;c.stroke();
  }
  if(tile.coin){
    const rest=tile.attribute==='rest';
    c.beginPath();c.arc((tile.x+.5)*size,(tile.y+.5)*size,size*.41,0,Math.PI*2);
    c.fillStyle=rest?'#54636a':'#926526';c.fill();
  }
  if(!tile.cross){
    c.setLineDash([3,4]);c.strokeStyle='#4b6063';c.lineWidth=1;
    c.beginPath();
    if(vertical){c.moveTo(tile.x*size+8,(tile.y+1)*size);c.lineTo((tile.x+1)*size-8,(tile.y+1)*size);}
    else{c.moveTo((tile.x+1)*size,tile.y*size+8);c.lineTo((tile.x+1)*size,(tile.y+1)*size-8);}
    c.stroke();c.setLineDash([]);
  }
  for (const cell of cells) {
    const x = (tile.wrap&&cell.x<tile.x?cell.x+WRAP_WIDTH:cell.x)*size, y = cell.y*size, end=longEnd(cell);
    const station=analysis.stations?.get(cell.x+','+cell.y);
    if(station&&analysis.stations.size===2){
      drawPassage(c,station,x+size/2,y+size/2,size,analysis);
      continue;
    }
    // Paint secondary first; the dark under-stroke makes overpasses explicit.
    const order = [1-cell.primary, cell.primary];
    for (const i of order) {
      const pair = cell.pairs[i], status = wireState(cell, i, analysis);
      const alternate=i===cell.primary && end.alternate;
      wirePath(c,pair,x,y,size);
      c.lineCap=alternate?'butt':'round';
      c.lineWidth=alternate?13:8;
      c.strokeStyle=background;c.stroke();
      c.setLineDash(status.loaded?[]:[4,5]);
      c.lineWidth=alternate?(status.active?9:8):(status.active?4:3);
      c.strokeStyle=strandColor(status,alternate);c.stroke();c.setLineDash([]);
      highlightWire(c,analysis,[cell.x,cell.y,pair[0]].join(','),alternate);
      if(alternate){c.strokeStyle=background;c.lineWidth=3;c.stroke();}
    }
    for(let p=0;p<4;p++){
      if(end?.alternate && p===end.port)continue;
      const [ex,ey]=ends[p],status=wireState(cell,cell.pairs.findIndex(pair=>pair.includes(p)),analysis);
      const key=[cell.x,cell.y,p].join(','),tip=analysis.openTips?.has(key);
      c.beginPath();c.arc(x+ex*size,y+ey*size,tip?5:2.5,0,Math.PI*2);
      c.fillStyle=tip?'#ffe298':analysis.extendedPorts?.has(key)?'#ffcf68':analysis.newPorts?.has(key)?'#94ffdb':strandColor(status);c.fill();
      if(tip){c.strokeStyle='#724513';c.lineWidth=1.5;c.stroke();}
    }
    if(station){
      c.save();c.globalAlpha=.65;
      drawPassage(c,station,x+size/2,y+size/2,size);
      c.restore();
    }
    if(end?.flow)arrowhead(c,end,wireState(cell,cell.primary,analysis).active,x,y,size);
  }
  // The shared edge is the tile's exact center and always lies on its long wire.
  if(ghost){
    c.save();c.translate(bx,by);c.globalAlpha=1;
    c.lineCap='round';c.lineJoin='round';c.beginPath();
    for(const dx of [-1,1])for(const dy of [-1,1]){
      c.moveTo(dx*(w/2-13),dy*h/2);
      c.lineTo(dx*w/2,dy*h/2);
      c.lineTo(dx*w/2,dy*(h/2-13));
    }
    c.lineWidth=7;c.strokeStyle='#08161c';c.stroke();
    c.lineWidth=4;c.strokeStyle=invalid?'#ff9692':glitter?'#ffdb71':'#effff7';c.stroke();c.restore();
  }
  if(glitter)finishingTouch(c,bx,by,w,h,phase);
  if(tile.coin){
    const rest=tile.attribute==='rest';
    // A passing trace turns the coin without revealing a future live roll.
    if(pulse&&!reducedMotion){
      c.translate(bx,by);c.scale(Math.abs(Math.cos(Math.PI*pulse)),1);c.translate(-bx,-by);
    }
    if(rest){
      c.fillStyle='#e4e9eb';c.font='900 23px system-ui';c.textAlign='center';c.fillText('Zᶻ',bx,by+7);
    }
  }
  if(!tile.blank&&tile.attribute!=='rest'){
    drawAttributeBadge(c,tile.attribute,tilePower(tile),bx,by,background,size);
  }
  c.restore();
}
let selectedPack=null,packDrag=null,showingTrade=false,haulFlips=0;
function kitMarkup(index){
 const name=adventurerName(index),ids=fence.kits[index];
 const level=fence.hideout?.levels[index]??0;
 return `<strong>Kit Bag · ${kitCount(ids,name)} Tiles</strong>${tilePowerChip(level,specialties[name].accent)}`;
}
let bagCache=null;
function renderBag(){
 if(packDrag)endPackDrag({pointerId:packDrag.id},true);
 const banner=$('specialty'),name=adventurerName(activeKit),specialty=specialties[name];
 banner.style.setProperty('--accent',specialty.accent);
 banner.querySelector('strong').textContent=specialty.fullName;
 banner.querySelector('span').innerText=specialty.kitEffect;
 if(!workshopComplete(state)){
  const packs=state.gear??fence.kits[activeKit].map(id=>kitPack(id,name,state.personalLevel));
  renderDrawTiles(packs,state.stage==='construction'?null:state.bag,drawTile);
 }

 const card=(pack,slot,kit)=>createPackCard(pack,drawTile,{
  area:slot===undefined?'Stash':adventurerName(kit)+' slot '+(slot+1),slot,kit,selected:selectedPack===pack.id
 });
 const blocked=!!fence.stores&&frontHaul(fence,activeKit).total>0;
 const start=$('start');
 start.disabled=blocked;
 start.dataset.label=start.textContent=blocked?'Not Ready\nHaul Not Clear':'Start Crafting';
 const locked=kitLocked(session,questSlot);
 const key=[activeKit,selectedPack,locked,fence.hideout?.levels[activeKit],fence.inventorySort,fence.sort].join();
 if(bagCache?.fence===fence&&bagCache.key===key)return;
 bagCache={fence,key,level:fence.hideout?.levels[activeKit]};
 const content=$('bag-content');
 content.innerHTML='<h2>'+kitMarkup(activeKit)+'</h2><div class="pack-grid"></div>';
 content.lastElementChild.append(...fence.kits[activeKit].map((id,i)=>{
  const item=card(kitPack(id,name,fence.hideout?.levels[activeKit]),i,activeKit);
  item.disabled=locked;
  return item;
 }));
 const inventory=sortedInventory(fence,activeKit);
 renderSortLabel();
 $('inventory-heading').textContent=`Equipment Stash ${inventory.length}/${fence.inventoryCapacity}`;
 const empty=Array.from({length:Math.max(0,fence.inventoryCapacity-inventory.length)},()=>{
  const slot=document.createElement('div');
  slot.className='pack-empty';
  slot.setAttribute('aria-label','Empty Equipment Stash slot');
  return slot;
 });
 $('pack-inventory').replaceChildren(...inventory.map(p=>card(p)),...empty);
}
function renderSortLabel(){
 const order=fence.inventorySort??'Value';
 $('inventory-sort-label').textContent=order;
 $('inventory-sort').setAttribute('aria-label',`Sort Equipment Stash by ${order}, ${order==='Glyph'?'alphabetical':'highest first'}`);
}
$('inventory-sort').addEventListener('click',()=>{
 // Finish any flight to the old slot before moving the card.
 for(const animation of [...document.querySelectorAll('.trade-effect')].flatMap(layer=>layer.getAnimations({subtree:true})))animation.finish();
 const index=INVENTORY_SORTS.indexOf(fence.inventorySort??'Value');
 fence.inventorySort=INVENTORY_SORTS[(index+1)%INVENTORY_SORTS.length];
 save();
 // Reuse the rendered canvases when only the order changes.
 const list=$('pack-inventory');
 const cards=new Map([...list.querySelectorAll('[data-pack]')].map(card=>[Number(card.dataset.pack),card]));
 list.prepend(...sortedInventory(fence,activeKit).map(pack=>cards.get(pack.id)));
 list.scrollTop=0;
 renderSortLabel();
});
let refreshHideout;
function renderFence(){
 if(fence.hideout&&!refreshHideout){
  const board=document.createElement('section');
  board.id='hideout';
  $('outfit-view').prepend(board);
  const summary=$('fence-summary');
  summary.classList.add('influence');
  refreshHideout=mountHideout(board,()=>fence,()=>{
   if(!save())return false;
   renderMarket(fence,packDrag,activeKit);
   renderVentureSummary();
   renderMenuScreen();
   return true;
  },summary);
 }
 if(!packDrag)refreshHideout?.();
 marketChanged=false;
 renderMarket(fence,packDrag,activeKit);
}
function dropTarget(g){
 const hit=document.elementFromPoint(g.x,g.y);
 const {source}=g;
 if(source.kind==='haul'||source.kind==='forge'){
  if(hit?.closest('#outfit-inventory')&&spares(fence,activeKit).length<fence.inventoryCapacity)return $('pack-inventory');
 }
 if(source.kind==='forge')return null;
 const dest=hit?.closest('[data-destination]:enabled');
 if(dest&&contribution(fence,source,dest.dataset.destination==='forge'))return dest;
 return source.kind==='haul'?null:hit?.closest('[data-slot]:enabled');
}
function revealPack(item,list){
 const box=item.getBoundingClientRect(),bounds=list.getBoundingClientRect();
 const offset=box.top<bounds.top?box.top-bounds.top:Math.max(0,box.bottom-bounds.bottom);
 list.scrollTop+=offset/frame.scale;
}
function trackDrag(now){
 const g=packDrag;
 if(!g?.moved)return;
 const hit=document.elementFromPoint(g.x,g.y);
 const list=hit?.closest('#bag-content,#pack-inventory');
 const elapsed=Math.min(50,now-(g.lastFrame??now));
 g.lastFrame=now;
 let scrolling=false;
 if(list&&list.scrollHeight>list.clientHeight){
  const bounds=list.getBoundingClientRect(),edge=Math.min(42*frame.scale,bounds.height/4);
  const speed=Math.max(0,1-(bounds.bottom-g.y)/edge)-Math.max(0,1-(g.y-bounds.top)/edge);
  scrolling=speed<0?list.scrollTop>0:speed>0&&list.scrollTop+list.clientHeight<list.scrollHeight;
  if(scrolling)list.scrollTop+=speed*elapsed*.85;
 }
 const target=dropTarget(g);
 if(target!==g.target){
  g.target?.classList.remove('drop-target');
  target?.classList.add('drop-target');
  g.target=target;
  renderFence();
 }
 g.frame=requestAnimationFrame(trackDrag);
}
const dragHost=document.querySelector('main');
dragHost.addEventListener('pointerdown',e=>{
 const card=e.target.closest('[data-pack],[data-source]');
 if(!card||packDrag||showingTrade||e.button!==0||card.disabled)return;
 const spare=card.dataset.slot===undefined;
 const kind=card.dataset.source??(spare?'stash':'kit');
 const pack=Number(card.dataset.pack);
 const source={kind,id:pack,kit:activeKit};
 if(kind==='haul')source.level=frontHaul(fence,activeKit).level;
 if(kind==='forge'){
  const {tier,level}=forgeStatus(fence,activeKit);
  if(!tier||spares(fence,activeKit).length>=fence.inventoryCapacity)return;
  Object.assign(source,{tier,level});
 }
 packDrag={id:e.pointerId,source,pack,card,spare,x:e.clientX,y:e.clientY,moved:false,start:e.timeStamp,list:card.closest('#pack-inventory,#bag-content')};
 dragHost.setPointerCapture(e.pointerId);
});
dragHost.addEventListener('pointermove',e=>{
 const g=packDrag;if(!g||g.id!==e.pointerId)return;
 if(g.scrolling){
  g.list.scrollTop+=(g.y-e.clientY)/frame.scale;g.y=e.clientY;return;
 }
 if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>8){
  const dy=e.clientY-g.y,list=g.list;
  // A quick vertical swipe can start on a card in a full grid.
  if(list&&e.pointerType==='touch'&&e.timeStamp-g.start<130&&Math.abs(dy)>2*Math.abs(e.clientX-g.x)
    &&(dy<0?list.scrollTop+list.clientHeight<list.scrollHeight:list.scrollTop>0)){
   g.scrolling=true;list.scrollTop-=dy/frame.scale;g.y=e.clientY;return;
  }
  g.moved=true;g.card.classList.add('dragging');
  if(g.card.dataset.source){
   g.preview=g.card.cloneNode(true);
   g.preview.removeAttribute('id');
   g.preview.classList.remove('dragging');
   g.preview.tabIndex=-1;
  }else{
   const kit=Number(g.card.dataset.kit);
   const pack=g.spare?packById(g.pack):kitPack(g.pack,adventurerName(kit),fence.hideout?.levels[kit]);
   g.preview=createPackCard(pack,drawTile);
  }
  renderFence();
  g.preview.classList.add('pack-drag');
  g.preview.setAttribute('aria-hidden','true');document.body.append(g.preview);
  g.frame=requestAnimationFrame(trackDrag);
 }
 if(!g.moved)return;
 g.x=e.clientX;g.y=e.clientY;
 const point=localPoint(g.x,g.y,document.body.getBoundingClientRect(),frame.scale);
 g.preview.style.left=`${point.x}px`;g.preview.style.top=`${point.y}px`;
});
function equip(id,target){
 const source=fence.kits.findIndex(ids=>ids.includes(id));
 if(kitLocked(workspaces[source],questSlots[source])||kitLocked(workspaces[target.dataset.kit],questSlots[target.dataset.kit]))return;
 const next=structuredClone(fence);
 if(equipPack(next,id,Number(target.dataset.kit),Number(target.dataset.slot)))applyTrade(next,fenceTreasure);
}
async function transact(source,target,face,origin){
 syncQuest();
 const destination=target.dataset.destination??'stash';
 if(fence.hideout)accrue(fence);
 const trade=tradeAtFence(fence,source,destination,Math.random);
 if(!trade)return;
 trade.upgrade=destination==='forge'&&forgeStatus(trade.fence).index>forgeStatus(fence).index;
 if(!applyTrade(trade.fence,fenceTreasure))return;
 if(source.kind==='haul'&&destination==='stash'){
  const list=$('pack-inventory'),ids=new Set(trade.opened.map(p=>p.id));
  const cards=[...list.querySelectorAll('[data-pack]')].filter(c=>ids.has(+c.dataset.pack));
  if(!cards.length)return;
  revealPack(cards[0],list);
  if(!reducedMotion){
   haulFlips++;
   try{await flipHaul(cards);}finally{haulFlips--;}
  }
  return;
 }
 const item=trade.pack?$('pack-inventory').querySelector('[data-pack="'+trade.pack.id+'"]'):$(destination+'-pack');
 if(trade.pack)revealPack(item,$('pack-inventory'));
 if(reducedMotion||!face||!item)return;
 // Credit is already saved. Only a reveal needs its destination card to stay put.
 if(!trade.pack)return animateTrade(face,item,trade,origin);
 showingTrade=true;
 try{await animateTrade(face,item,trade,origin);}
 finally{showingTrade=false;}
}
function endPackDrag(e,cancel=false){
 const g=packDrag;if(!g||g.id!==e.pointerId)return;packDrag=null;
 if(dragHost.hasPointerCapture(e.pointerId))dragHost.releasePointerCapture(e.pointerId);
 cancelAnimationFrame(g.frame);g.target?.classList.remove('drop-target');
 g.preview?.remove();g.card.classList.remove('dragging');
 if(!g.moved){
  if(!cancel&&g.source.kind==='haul'&&g.card.contains(document.elementFromPoint(e.clientX,e.clientY)))
   transact(g.source,$('pack-inventory'));
  return;
 }
 g.x=e.clientX;g.y=e.clientY;
 const target=cancel?null:dropTarget(g);
 renderFence();
 if(!target)return;
 if(target.hasAttribute('data-slot'))equip(g.pack,target);
 else transact(g.source,target,g.preview,localPoint(g.x,g.y,document.body.getBoundingClientRect(),frame.scale));
}
dragHost.addEventListener('pointerup',e=>endPackDrag(e));
dragHost.addEventListener('pointercancel',e=>endPackDrag(e,true));
dragHost.addEventListener('lostpointercapture',e=>endPackDrag(e,true));
$('haul-pack').onclick=e=>{
 if(e.detail===0&&!showingTrade)transact({kind:'haul',kit:activeKit,level:frontHaul(fence,activeKit).level},$('pack-inventory'));
};
$('invest-pack').onclick=()=>{
 if(selectedPack!==null&&!showingTrade)transact({kind:'stash',id:selectedPack,kit:activeKit},$('invest-pack'));
};
$('bag-builder').addEventListener('click',e=>{
 if(e.detail!==0)return;
 const card=e.target.closest('[data-pack]');if(!card||card.disabled)return;
 const id=Number(card.dataset.pack);
 if(card.dataset.slot===undefined){
  selectedPack=selectedPack===id?null:id;
  renderBag();
  $('pack-inventory').querySelector(`[data-pack="${id}"]`)?.focus();
 }else if(selectedPack!==null){
  equip(selectedPack,card);
  document.querySelector(`[data-kit="${card.dataset.kit}"][data-slot="${card.dataset.slot}"]`)?.focus();
 }
});
function resize(){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const first=!width,oldW=width,oldH=height;width=canvas.clientWidth;height=canvas.clientHeight;
  const dpr=(devicePixelRatio||1)*frame.scale;canvas.width=effects.width=width*dpr;canvas.height=effects.height=height*dpr;
  boardCache=null;
  measureControls();
  if(first)home();
  else{
    camera.x+=(width-oldW)/2;
    camera.y+=(height-oldH)/2;
    constrainView();
  }
}
function wrapping(){
  return state.wrap||(state.stage==='construction'&&session.adventurer==='Willa');
}
// Measure in logical board units only when the layout changes, never during a drag.
const boardControls=document.querySelectorAll('.board-actions,.board-controls,#bag-place,.hold-slot,#passages');
let controlBounds=[];
function measureControls(){
  controlBounds=[];
  for(const el of boardControls){
    if(!el.offsetWidth)continue;
    const left=el.offsetLeft,top=el.offsetTop+(el.parentElement.classList.contains('tile-dock')?el.parentElement.offsetTop:0);
    controlBounds.push({left,right:left+el.offsetWidth,bottom:height-top,end:top+el.offsetHeight});
  }
}
function updateOrigin(){
  $('origin').disabled=!obscured(state.hand,camera,width,height,SIZE*camera.zoom,controlBounds);
}
function limitTile(tile){
  return clampGhostPosition(state,tile,width,height,SIZE*camera.zoom);
}
function constrainView(){
  if(!width||!height)return;
  const step=SIZE*camera.zoom;
  const tiles=state.board.length?[...state.board]:[{x:0,y:0,cross:true,patterns:[1]}];
  if(state.hand)tiles.push(state.hand);
  const copies=tiles.map(tile=>nearestCopy(tile,camera,width,step));
  const next=keepTilesVisible(copies,camera,width,height,SIZE,controlBounds);
  if(!wrapping())camera.x=next.x;
  camera.y=next.y;
  updateOrigin();
}
function home(){
  const field=state.field??session.layout;
  if(field&&width&&height){
    camera.zoom=field.layout==='garden'
      ?Math.min((width-50)/(SIZE*7),(height-214)/(SIZE*6.8))
      :Math.min(1,(width-32)/(SIZE*7),(height-210)/(SIZE*7));
  }
  const step=SIZE*camera.zoom;
  camera.x=(width-step)/2;
  camera.y=field?(height-190-step)/2:Math.max(16,(height-step)/2-2*step);
  cursor={x:0,y:0};constrainView();
}
function recenter(){
  if($('origin').disabled||!state.hand)return;
  const tile=state.hand,vertical=!tile.cross&&tile.rotation%2;
  const cols=vertical||tile.cross?1:2,rows=vertical?2:1;
  const bottom=Math.max(16,...controlBounds.map(box=>box.bottom));
  camera.zoom=Math.min(camera.zoom,(width-32)/(cols*SIZE),(height-bottom-32)/(rows*SIZE));
  const step=SIZE*camera.zoom;
  camera.x=width/2-(tile.x+cols/2)*step;
  camera.y=Math.min(height/2,height-bottom-16-rows*step/2)-(tile.y+rows/2)*step;
  constrainView();save();
}
function screenToCell(x,y){return{x:Math.floor((x-camera.x)/(SIZE*camera.zoom)),y:Math.floor((y-camera.y)/(SIZE*camera.zoom))};}
function eventCell(e){const r=canvas.getBoundingClientRect();const p=localPoint(e.clientX,e.clientY,r,frame.scale);return screenToCell(p.x,p.y);}
function contains(tile,cell){return cellsOf(tile).some(c=>c.x===(tile.wrap?wrapX(cell.x):cell.x)&&c.y===cell.y);}
function inBoard(e){const r=canvas.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;}
function zoom(factor,x=width/2,y=height/2){const old=camera.zoom;camera.zoom=Math.max(wrapping() ? .8 : .35,Math.min(1.8,old*factor));camera.x=x-(x-camera.x)*camera.zoom/old;camera.y=y-(y-camera.y)*camera.zoom/old;constrainView();}
const bubbleDuration=560;
function drawBonusBubble({ reward, x, y, age }) {
  const duration=bubbleDuration;
  if(age >= duration) return;
  const pop = Math.min(1, age / 100), fade = Math.min(1, (duration-age) / 180);
  ctx.save();ctx.translate(x, y-12-age*.045);ctx.scale(.75+.25*pop,.75+.25*pop);ctx.globalAlpha=pop*fade;
  drawReward(ctx,affinityGlyph(session.adventurer,reward));ctx.restore();
}
// Keep new rewards in the save until Continue or Escape, even across reloads.
let showingUnlock=false;
function presentUnlock(){
 if(showingUnlock||showingTrade||pointer||packDrag||document.hidden||!$('app-menu').hidden||document.querySelector('dialog[open]'))return;
 showingUnlock=true;
 showUnlockDialog($('unlock'),fence.pendingRewards,drawTile);
}
$('unlock').onclose=()=>{
 showingUnlock=false;
 fence.pendingRewards=null;
 save();
};
function updateCraftHalo(){
 const guiding=!!lesson&&!lesson.skipped&&!lesson.current&&!review;
 $('start').classList.toggle('first-craft',guiding&&lesson.seen.includes('build')&&!lesson.seen.includes('board'));
 $('bag-place').classList.toggle('first-draw',guiding&&!!lesson.awaitingFirstDraw);
}
const renderLesson=lesson&&tutorial.tutorialDialog(drawTile,action=>{
 const boardIntro=lesson.current==='board';
 tutorial.turnPage(lesson,action);
 if(!lesson.current){
  if(boardIntro&&!lesson.skipped&&!review)lesson.awaitingFirstDraw=true;
  lessonCheck=0;
  questWalls=tutorial.resumeClocks(questWalls,lesson.pausedAt,Date.now());
  questWall=questWalls[activeKit];
  const clover=workspaces[adventurers.indexOf('Clover')]?.state;
  if(clover?.startedAt&&!clover.finishedAt)clover.craftPauseMs=(clover.craftPauseMs??0)+Math.max(0,Date.now()-lesson.pausedAt);
  delete lesson.pausedAt;
  delete lesson.view;
 }
 renderLesson(lesson,fence.prestige);
 updateCraftHalo();
 save();
});
let lessonCheck=0;
function presentLesson(now){
 if(showingTrade||haulFlips||lesson.skipped||$('tutorial').open||pointer||packDrag||document.hidden||!$('app-menu').hidden)return;
 const slot=questSlot;
 const since=slot?slot.elapsed+now-questWall:0;
 if(!lesson.current&&!review&&slot&&tutorial.scenePending(slot,since))return;
 const id=tutorial.nextLesson(lesson,{view:currentView,mode:$('venture-view').dataset.mode,
  placed:state.board.length,loops:result.loops.length,ready:workshopComplete(state),slot,
  prestige:fence.prestige,forgeReady:!!forgeStatus(fence,activeKit,now).tier,loot:frontHaul(fence,activeKit).total,equipment:currentView==='venture'&&state.stage==='construction'&&spares(fence,activeKit).length,
  heistAvailable:heistUnlocked(fence)&&!document.querySelector('.level-rise'),
  retry:fence.claims[session.adventurer]&&$('heist').classList.contains('uncovered')});
 if(!id||document.querySelector('dialog[open]'))return;

 lesson.hero=session.adventurer;
 lesson.full=!nextPressGem(fence,questSlot);
 lesson.current=id;
 lesson.pausedAt??=now;
 lesson.view=currentView;
 renderLesson(lesson,fence.prestige);
 save();
}
// Map coordinates are in unzoomed board pixels, relative to the starting cell.
const mapView={};
function syncBoardMap({x,y,zoom}) {
  if(mapView.x===x && mapView.y===y && mapView.zoom===zoom)return;
  if(mapView.zoom!==zoom)canvas.style.backgroundSize=`${390*zoom}px auto, ${1440*zoom}px auto`;
  canvas.style.backgroundPosition=`${x-320*zoom}px ${y+20*zoom}px, ${x-720*zoom}px ${y-720*zoom}px`;
  Object.assign(mapView,{x,y,zoom});
}
let nextKitRefresh=0;
function drawFrame(time) {
  const clockNow=lesson?.pausedAt??Date.now();syncQuest(clockNow);
  if(fence.stores&&time>=nextKitRefresh&&!document.hidden&&!packDrag&&$('bag-builder').getClientRects().length){
    nextKitRefresh=time+1000;
    refreshCharge(fence,activeKit);
    if(bagCache?.level!==fence.hideout?.levels[activeKit])renderBag();
  }
  if(currentView==='venture'&&!rosterOpen)updateResistance(clockNow);
  if(lesson&&!lesson.skipped&&!commitPhase&&!fence.pendingRewards&&!$('title-screen').open&&clockNow>=lessonCheck){
    lessonCheck=clockNow+tutorial.lessonTiming.check;presentLesson(clockNow);
  }
  if(fence.pendingRewards)presentUnlock();
  animateTracks(clockNow);
  if(currentView==='venture'&&!rosterOpen&&questSlot){
    readout.frame(questSlot,clockNow-questWall);
    const left=questSlot.remaining-(clockNow-questWall);
    if(!reducedMotion&&questSlot.phase==='returning'&&left<200){
      $('quest-detail').querySelector('.adventurer-rows').style.opacity=Math.max(0,left/200);
    }
  }
  if(session.recap&&liftingLoot){
    const age=Math.max(0,time-recapStarted);
    readout.frame(session.recap,age);
    if(age>=800)liftingLoot=false;
  }
  updateIllustration();
  if(currentView!=='venture'||$('craft-board').hidden||questSlot||$('title-screen').open||(workshopComplete(state)&&commitPhase!=='rolling')){
    lastTraceFrame=undefined;
    requestAnimationFrame(drawFrame);
    return;
  }
  drawBoard(time);
  requestAnimationFrame(drawFrame);
}
// The board canvas owns the map, grid and placed tiles. The transparent
// layer above it can animate without repainting every wire and glow.
function drawPlacedBoard(ctx,dpr){
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  syncBoardMap(camera);
  const step=SIZE*camera.zoom;
  const left=Math.floor(-camera.x/step),right=Math.ceil((width-camera.x)/step),top=Math.floor(-camera.y/step),bottom=Math.ceil((height-camera.y)/step);
  ctx.save();
  ctx.globalAlpha=Math.min(1,.5+camera.zoom*.5);
  ctx.strokeStyle='rgba(142,201,229,.095)';ctx.lineWidth=1;ctx.beginPath();
  for(let x=left;x<=right;x++){ctx.moveTo(x*step+camera.x,0);ctx.lineTo(x*step+camera.x,height);}
  for(let y=top;y<=bottom;y++){ctx.moveTo(0,y*step+camera.y);ctx.lineTo(width,y*step+camera.y);}ctx.stroke();
  // Registration marks follow the same world intersections while panning.
  ctx.strokeStyle='rgba(168,217,240,.18)';ctx.beginPath();
  for(let x=left+Math.abs(left%2);x<=right;x+=2) {
    for(let y=top+Math.abs(top%2);y<=bottom;y+=2) {
      const px=x*step+camera.x,py=y*step+camera.y;
      ctx.moveTo(px-3,py);ctx.lineTo(px+3,py);
      ctx.moveTo(px,py-3);ctx.lineTo(px,py+3);
    }
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
  if(session.adventurer==='Brock'){
    ctx.save();
    ctx.fillStyle='#a565322b';ctx.strokeStyle='#ffc07177';ctx.lineWidth=2;ctx.setLineDash([6,5]);
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      if(!soupTarget(x,y))continue;
      ctx.beginPath();ctx.roundRect(x*SIZE+4,y*SIZE+4,SIZE-8,SIZE-8,12);
      ctx.fill();ctx.stroke();
      if(potImage.naturalWidth){
        ctx.globalAlpha=.5;ctx.drawImage(potImage,x*SIZE+11,y*SIZE+10,54,54);ctx.globalAlpha=1;
      }
    }
    ctx.restore();
  }
  const field=state.field??(session.adventurer==='Vesper'&&state.stage==='construction'?session.layout:null);
  if(field)drawGarden(ctx,field);
  const repeat=wrapping();
  const first=repeat?Math.floor((left+3)/WRAP_WIDTH):0,last=repeat?Math.floor((right+4)/WRAP_WIDTH):0;
  const visibleTile=tile=>repeat?{...tile,x:wrapX(tile.x)}:tile;
  for(let copy=first;copy<=last;copy++){
    ctx.save();ctx.translate(copy*WRAP_WIDTH*SIZE,0);
    if(repeat){
      ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#8bc7bd';ctx.setLineDash([9,7]);
      ctx.beginPath();ctx.moveTo(-4*SIZE,top*SIZE);ctx.lineTo(-4*SIZE,bottom*SIZE);ctx.stroke();ctx.restore();
    }
    for(const tile of state.board)if(!coinReveal?.tiles.includes(tile))drawTile(ctx,visibleTile(tile),SIZE,preview);
    ctx.restore();
  }
  ctx.restore();
  return {...camera,preview,dpr,first,last,repeat,visibleTile};
}
function drawBoard(time){
  const flip=coinReveal?Math.max(0,time-coinReveal.start)/coinFlipMs:1;
  if(coinReveal&&(flip>=1||coinReveal.board!==state.board)){
    coinReveal=null;boardCache=null;
  }
  const dpr=(window.devicePixelRatio||1)*frame.scale;
  const dirty=!boardCache||boardCache.preview!==preview||boardCache.dpr!==dpr||
    boardCache.x!==camera.x||boardCache.y!==camera.y||boardCache.zoom!==camera.zoom;
  if(dirty)boardCache=drawPlacedBoard(canvas.getContext('2d'),dpr);
  const {first,last,repeat,visibleTile}=boardCache;
  const focus=!state.hand&&!state.committedAt&&canvas.matches(':focus-visible');
  const animated=tracing&&!reducedMotion&&traces.length>0;
  const glittering=state.hand?.finishingTouch&&validGhost&&!reducedMotion;
  if(!dirty&&!animated&&!glittering&&!coinReveal&&overlayCache&&overlayCache.hand===state.hand&&overlayCache.focus===focus&&
     overlayCache.x===cursor.x&&overlayCache.y===cursor.y)return;
  overlayCache={hand:state.hand,focus,x:cursor.x,y:cursor.y};
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
  const bubbles=[], dots=[], pulses=new Map();
  const tickMs=circuitTickMs(tickSpeed(fence.level));
  if(lastTraceFrame!==undefined&&!lesson?.current)traceBeat+=(time-lastTraceFrame)/tickMs;
  lastTraceFrame=time;
  if(animated&&!coinReveal) for(const beats of traces) {
    const beat=beats[Math.floor(traceBeat)%beats.length];
    if(!beat)continue;
    const {reward,segments}=beat;
    if(!segments.length)continue;
    const fraction=traceBeat%1,progress=fraction*segments.length,t=progress%1;
    const {from:[x,y,a],to:[,,b]}=segments[Math.floor(progress)],[ax,ay]=ends[a],[bx,by]=ends[b];
    if(reward&&reward.attribute!=='rest'&&!preview.passages&&!preview.newPorts?.has(reward.entryPort)){
      const [rx,ry,port]=segments[0].from,[dx,dy]=ends[port];
      const age=fraction*tickMs;
      bubbles.push({reward,x:(rx+dx)*SIZE,y:(ry+dy)*SIZE,age:Math.max(age,bubbleDuration*fraction)});
      const pulse=Math.max(0,1-age/Math.min(320,tickMs));
      if(pulse>0)pulses.set(reward.id,Math.max(pulses.get(reward.id)||0,pulse));
    }
    const straight=a===4||b===4||(a+2)%4===b;
    const u=1-t;
    function position(start,end){
      if(straight)return u*start+t*end;
      return u*u*start+u*t+t*t*end;
    }
    dots.push([(x+position(ax,bx))*SIZE,(y+position(ay,by))*SIZE]);
  }
  for(let copy=first;copy<=last;copy++){
    ctx.save();ctx.translate(copy*WRAP_WIDTH*SIZE,0);
    for(const gap of gaps)drawGap(ctx,gap);
    for(const coin of preview.coins??[])luckyCoin(ctx,coin);
    if(coinReveal)for(const tile of coinReveal.tiles){
      const x=(tile.x+.5)*SIZE,y=(tile.y+.5)*SIZE;
      ctx.save();ctx.translate(x,y-10*Math.sin(Math.PI*flip));
      ctx.scale(Math.max(.045,Math.abs(Math.cos(Math.PI*flip))),1);
      ctx.translate(-x,-y);
      if(flip<.5)luckyCoin(ctx,tile);
      else drawTile(ctx,tile,SIZE,preview);
      ctx.restore();
    }
    if(pulses.size)for(const tile of state.board){
      const pulse=pulses.get(tile.id);
      if(pulse)drawTile(ctx,visibleTile(tile),SIZE,preview,false,false,pulse);
    }
    if(gardenHints)drawGardenHints(ctx);
    if(!state.board.length&&!state.field&&!session.layout)drawStartMarker(ctx,validGhost);
    if(preview.broken?.length){
      ctx.save();ctx.lineWidth=4;ctx.strokeStyle='#ff736d';ctx.setLineDash([7,6]);
      for(const loop of preview.broken)for(const beat of circuitBeats(loop)){
        for(const {from:[x,y,a],to:[,,b]} of beat.segments){
          wirePath(ctx,[a,b],x*SIZE,y*SIZE,SIZE);ctx.stroke();
        }
      }
      ctx.restore();
    }
    if(pointer?.mode==='passage'&&pointer.moved&&!pointer.back){
      const {site,index,next}=pointer,x=site.x*SIZE,y=site.y*SIZE;
      ctx.save();
      if(!next){ctx.globalAlpha=.75;drawPassage(ctx,{...site,index},x+SIZE/2,y+SIZE/2,SIZE);}
      ctx.strokeStyle=next?'#afffda':'#ff736d';ctx.lineWidth=3;ctx.setLineDash([6,4]);
      ctx.strokeRect(x+3,y+3,SIZE-6,SIZE-6);ctx.restore();
    }
    if(state.hand)drawTile(ctx,visibleTile(validGhost?slotTile(state.field,state.hand):state.hand),SIZE,preview,true,!validGhost);
    else if(focus){ctx.strokeStyle='#a8e4c5';ctx.lineWidth=2;ctx.strokeRect((repeat?wrapX(cursor.x):cursor.x)*SIZE+3,cursor.y*SIZE+3,SIZE-6,SIZE-6);}
    for(const [px,py] of dots){
      ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fillStyle='#f1ffe5';ctx.shadowColor='#a8e4c5';ctx.shadowBlur=9;ctx.fill();ctx.shadowBlur=0;
    }
    bubbles.forEach(drawBonusBubble);
    ctx.restore();
  }
  ctx.restore();
}
function rotate(pivot){if(pointer||state.committedAt)return;if(rotateGhost(session,pivot)){state.hand=limitTile(state.hand);refresh();}}
// Commit is saved immediately. Only the visible panels wait for the animation.
let commitPhase=null;
function commitTransition(phase){
  commitPhase=phase;
  const board=$('craft-board');
  board.inert=phase==='rolling';
  board.style.setProperty('--coin-delay',phase==='rolling'&&coinReveal?coinFlipMs+'ms':'0ms');
  board.classList.toggle('rolling',phase==='rolling');
  $('craft-preview').classList.toggle('unrolling',phase==='unrolling');
}
function finishTransition(){
  if(!commitPhase)return;
  commitTransition(null);
  renderDetails();
}
$('craft-board').addEventListener('animationend',e=>{
  if(e.animationName!=='roll-board'||commitPhase!=='rolling')return;
  commitTransition('unrolling');
  renderDetails();
});
$('craft-preview').addEventListener('animationend',e=>{
  if(e.target===e.currentTarget&&e.animationName==='reveal-loops')finishTransition();
});
for(const event of ['pointerdown','keydown','visibilitychange']){
  document.addEventListener(event,finishTransition,true);
}
function place(){
  const length=state.board.length;
  if(pointer||!placeGhost(session))return;
  revealCoins(length);
  finishTile();
}
function finishTile(){
  if(!reducedMotion&&workshopComplete(state))commitTransition('rolling');
  refresh();
  if(workshopComplete(state))setView('venture');
}
function undo(){cancelPointer();if(undoWorkshop(session)){state.hand=limitTile(state.hand);refresh();}}
function beginBoard(e){
  if(e.button!==0||document.querySelector('dialog[open]'))return;
  if(pointer){
    if(pointer.mode==='passage'||pointer.source!==canvas||!pointer.touch||pointer.pair||e.pointerType!=='touch')return;
    canvas.setPointerCapture(e.pointerId);
    pointer.mode='pinch';
    pointer.pair={id:e.pointerId,lastX:e.clientX,lastY:e.clientY};
    pointer.rect=canvas.getBoundingClientRect();
    return;
  }
  canvas.focus({preventScroll:true});const cell=eventCell(e);cursor=cell;
  const index=state.awaitingCommit?state.passages?.findIndex(s=>s&&s.x===cell.x&&s.y===cell.y):-1;
  if(index>=0)return beginPassage(e,index);
  const ghost=state.hand&&contains(state.hand,cell);
  if(ghost&&state.wrap)state.hand.x+=WRAP_WIDTH*Math.round((cell.x-state.hand.x)/WRAP_WIDTH);
  const mode=ghost?'ghost':'pan';
  pointer={id:e.pointerId,source:canvas,touch:e.pointerType==='touch',mode,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,started:performance.now(),moved:false,offset:ghost?{x:cell.x-state.hand.x,y:cell.y-state.hand.y}:null};
  canvas.setPointerCapture(e.pointerId);
}
function beginBag(e){
  const source=e.currentTarget;
  if(e.button!==0||pointer||source.disabled||state.committedAt)return;
  const reserve=holdSlots.includes(source);
  if((reserve&&!state[source.id])||(state.hand&&!legalGhost(state)))return;
  // The gesture that draws the last tile must never commit it too.
  const mode=reserve?'reserve':source.dataset.mode==='place'?'commit':'bag';
  pointer={id:e.pointerId,source,mode,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};
  source.setPointerCapture(e.pointerId);
}
function overBoard(g,e){
  return g.moved&&inBoard(e)&&e.clientY<g.source.getBoundingClientRect().top;
}
function resetCommitDrag(g){
  g.source.classList.remove('commit-ready');
  g.source.parentElement.style.removeProperty('--commit-lift');
}
function drawAt(position,holdKey){
 if(questSlot)return false;
 const stash=state.stage==='construction'&&session.adventurer==='Sylvie'?fence.kits.flatMap((ids,i)=>i===activeKit?[]:ids.map(id=>kitPack(id,'Sylvie',state.personalLevel))):[];
 const length=state.board.length;
 const drawn=holdKey?drawReserve(session,position,holdKey):drawNextTile(session,fence.kits[activeKit],position,Math.random,stash);
 if(!drawn)return false;
 if(lesson?.awaitingFirstDraw)delete lesson.awaitingFirstDraw;
 state=session.state;
 revealCoins(length);
 state.hand=limitTile(state.hand);
 return true;
}
function movePinch(e,g){
  const b=g.pair;
  const point=e.pointerId===g.id?g:e.pointerId===b.id?b:null;
  if(!point)return;
  const distance=()=>Math.max(1,Math.hypot(g.lastX-b.lastX,g.lastY-b.lastY));
  const old=distance();
  // Move the old midpoint onto the new one before scaling about it.
  camera.x+=(e.clientX-point.lastX)/(2*frame.scale);
  camera.y+=(e.clientY-point.lastY)/(2*frame.scale);
  point.lastX=e.clientX;point.lastY=e.clientY;
  const mid=localPoint((g.lastX+b.lastX)/2,(g.lastY+b.lastY)/2,g.rect,frame.scale);
  zoom(distance()/old,mid.x,mid.y);
}
function holdTarget(e){
 if(session.adventurer!=='Pip')return;
 return holdSlots.find(slot=>{
   if(state[slot.id])return false;
   const r=slot.getBoundingClientRect();
   return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
 });
}
function movePointer(e){
  if(pointer?.pair)return movePinch(e,pointer);
  if(!pointer||pointer.id!==e.pointerId)return;
  const g=pointer,dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(Math.hypot(dx,dy)>8)g.moved=true;
  if(g.mode==='passage'){
    if(g.moved)movePassage(g,e);
    return;
  }
  const pulling=g.mode==='bag'||g.mode==='reserve';
  if(pulling&&!reducedMotion)g.source.style.translate='0 '+Math.max(-35,Math.min(0,dy/frame.scale*.45))+'px';
  if(g.mode==='commit'){
    g.source.classList.toggle('commit-ready',overBoard(g,e));
    g.source.parentElement.style.setProperty('--commit-lift',Math.max(-90,Math.min(0,dy/frame.scale))+'px');
  }else if(pulling&&overBoard(g,e)){
    if(drawAt(eventCell(e),g.mode==='reserve'?g.source.id:null)){
      const lift=g.source.style.translate;
      g.source.style.translate='';
      if(!reducedMotion)g.source.animate([{translate:lift},{translate:'0 6px',offset:.67},{translate:'0 0'}],{duration:270});
      g.mode='ghost';g.drawn=true;g.recorded=true;g.offset={x:0,y:0};
      refresh();
    }
  } else if(g.mode==='ghost'&&g.moved){
    const target=holdTarget(e);
    for(const slot of holdSlots)slot.classList.toggle('receiving',slot===target);
    const cell=eventCell(e),candidate=limitTile({...state.hand,x:cell.x-g.offset.x,y:cell.y-g.offset.y});
    if(candidate.x!==state.hand.x||candidate.y!==state.hand.y){if(!g.recorded){remember(session);g.recorded=true;}state.hand=candidate;save();updateControls(true);}
  } else if(g.mode==='pan'&&g.moved){camera.x+=(e.clientX-g.lastX)/frame.scale;camera.y+=(e.clientY-g.lastY)/frame.scale;constrainView();}
  g.lastX=e.clientX;g.lastY=e.clientY;
}
function endPointer(e){
  if(pointer?.pair){
    if(e.pointerId!==pointer.id&&e.pointerId!==pointer.pair.id)return;
    const held=e.pointerId===pointer.id?pointer.pair:pointer;
    pointer={id:held.id,source:canvas,touch:true,mode:'pan',moved:true,
      x:held.lastX,y:held.lastY,lastX:held.lastX,lastY:held.lastY};
    return;
  }
  if(!pointer||pointer.id!==e.pointerId)return;
  const g=pointer;pointer=null;g.source.style.translate='';
  if(g.source.hasPointerCapture(e.pointerId))g.source.releasePointerCapture(e.pointerId);
  if(g.mode==='passage'){
    if(g.moved)movePassage(g,e);
    else if(g.source===canvas){
      const site=state.passages[g.index];
      g.next=passagePreview(state,result,g.index,{...site,rotation:(site.rotation+1)%4});
    }
    if(g.next)state.passages=g.next.passages;
    boardCache=null;refresh();
    return;
  }
  if(g.mode==='commit'){
    resetCommitDrag(g);
    if(overBoard(g,e))place();
    return;
  }
  for(const slot of holdSlots)slot.classList.remove('receiving');
  const target=g.mode==='ghost'&&g.moved&&holdTarget(e);
  if(target&&storeReserve(session,target.id)){refresh();return;}
  if(g.mode==='ghost'&&!g.moved&&!g.drawn){rotate({x:state.hand.x+g.offset.x,y:state.hand.y+g.offset.y});}
  else if(g.mode==='ghost'){save();updateControls(true);}
  else if(g.mode==='pan'&&g.moved)save();
}
function cancelPointer(){
  if(!pointer)return;
  const g=pointer;pointer=null;g.source.style.translate='';
  for(const slot of holdSlots)slot.classList.remove('receiving');
  if(g.mode==='passage')boardCache=null;
  if(g.mode==='commit')resetCommitDrag(g);
  if(g.pair&&canvas.hasPointerCapture(g.pair.id))canvas.releasePointerCapture(g.pair.id);
  if(g.id!==undefined&&g.source?.hasPointerCapture(g.id))g.source.releasePointerCapture(g.id);
  save();updateControls();
}
const docks=$('passages');
function paintDocks(){
 for(const [index,button] of Array.from(docks.children).entries()){
   const site=state.passages[index];
   const away=!!site||(pointer?.mode==='passage'&&pointer.index===index&&pointer.moved);
   button.classList.toggle('away',away);
   const c=button.firstChild.getContext('2d');
   c.clearRect(0,0,168,168);
   drawPassage(c,{index,rotation:site?.rotation??0},84,84,168);
 }
}
function beginPassage(e,index){
 if(pointer||e.button!==0||!state.awaitingCommit||!state.passages)return;
 const source=e.currentTarget;
 if(source!==canvas&&state.passages[index])return;
 pointer={id:e.pointerId,source,mode:'passage',index,x:e.clientX,y:e.clientY};
 source.setPointerCapture(e.pointerId);
}
function movePassage(g,e){
 const rect=docks.getBoundingClientRect();
 const back=e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
 const {x,y}=eventCell(e);
 if(g.site?.x===x&&g.site.y===y&&g.back===back)return;
 g.site={x,y,rotation:state.passages[g.index]?.rotation??0};
 g.back=back;
 g.next=back||inBoard(e)?passagePreview(state,result,g.index,back?null:g.site):null;
 setPreview(g.next??result);
 boardCache=null;
 paintDocks();
}
for(let i=0;i<2;i++){
 const button=document.createElement('button'),picture=document.createElement('canvas');
 button.setAttribute('aria-label','Secret Passage '+(i+1));
 picture.width=picture.height=168;
 button.append(picture);
 button.addEventListener('pointerdown',e=>beginPassage(e,i));
 docks.append(button);
}
canvas.addEventListener('pointerdown',beginBoard);
for(const element of [$('bag-place'),...holdSlots])element.addEventListener('pointerdown',beginBag);
for(const element of [canvas,$('bag-place'),...holdSlots,...docks.children]){
  element.addEventListener('pointermove',movePointer);
  element.addEventListener('pointerup',endPointer);
  for(const event of ['pointercancel','lostpointercapture']){
    element.addEventListener(event,e=>{if((pointer?.id===e.pointerId||pointer?.pair?.id===e.pointerId)&&pointer.source===element)cancelPointer();});
  }
}
$('bag-place').addEventListener('click',e=>{
  // Keyboard and assistive activation. Pointer input is handled by the drag.
  if(e.detail!==0||pointer)return;
  if(e.currentTarget.dataset.mode==='place'){place();return;}
  if(drawAt(state.board.length?screenToCell(width/2,height/2):{x:0,y:0}))refresh();
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();if(pointer)return;const r=canvas.getBoundingClientRect();const p=localPoint(e.clientX,e.clientY,r,frame.scale);zoom(Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});
canvas.addEventListener('keydown',e=>{
  if(state.committedAt||pointer)return;
  const moves={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};
  if(moves[e.key]){e.preventDefault();if(pointer)return;
    const [dx,dy]=moves[e.key];
    if(state.hand){const next=limitTile({...state.hand,x:state.hand.x+dx,y:state.hand.y+dy});if(next.x!==state.hand.x||next.y!==state.hand.y){remember(session);state.hand=next;refresh();}}
    else{cursor.x+=dx;cursor.y+=dy;}
  }
  if(e.key==='Enter'&&state.hand){e.preventDefault();place();}
});
function embark(heist=false){
  if(fence.hideout)accrue(fence);
  const prepared=prepareExpedition(state,questSlot,result,undefined,fence.kits[activeKit],tickSpeed(fence.level),adventurerName(activeKit),patrolLevel(fence,activeKit),fence.prestige,fence.hideout?.levels.slice(8,11));if(!prepared)return;
  try{
    const next={...fence,claims:{...fence.claims},
      previousForecasts:{...fence.previousForecasts,[session.adventurer]:state.forecast}};
    if(heist&&!startHeist(prepared.slot,next,questSlots))return;
    if(!heist&&fence.stores)prepared.slot.patrolStart=prepared.slot.level;
    startRecording(prepared.slot,fence.level);
    const slots=[...questSlots];slots[activeKit]=prepared.slot;
    writeSave(saveRecord(prepared.workshop,slots,next));fence=next;
  }catch{toast('Could not save this expedition. Free up browser storage and try again.');return;}
  questSlot=prepared.slot;session.crafting=false;session.state=prepared.workshop;session.history=[];state=session.state;
  questWall=Date.now();questWalls[activeKit]=questWall;
  rosterOpen=false;slotExpanded=questSlot.loops.length>0;
  $('quest-tracks').scrollTop=0;
  home();refresh();setView('venture');

}
window.addEventListener('blur',()=>{cancelPointer();});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelPointer();save();}else syncQuest();});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){cancelPointer();}
  if(document.querySelector('dialog[open]')||currentView!=='venture'||$('craft-board').hidden||workshopComplete(state)||e.defaultPrevented)return;
  if(e.key.toLowerCase()==='r'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();rotate();}
  if(e.key==='Home'){e.preventDefault();recenter();}
  if(e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)){e.preventDefault();undo();}
});
$('trash-tile').onclick=()=>{
  if(pointer||!discardGhost(session))return;
  finishTile();
  if(!workshopComplete(state)) $('bag-place').focus({preventScroll:true});
};
$('origin').onclick=recenter;$('zoom-in').onclick=()=>zoom(1.2);$('zoom-out').onclick=()=>zoom(1/1.2);
function confirm(title,action,description){closeMenu();cancelPointer();$('confirm-title').textContent=title;$('confirm-description').textContent=description??(title.startsWith('Abandon')?'This frees the quest slot. Your workshop stays intact.':'This replaces only the workshop. Your quest slot continues unchanged.');confirmAction=action;$('confirm-dialog').showModal();}
$('cancel-confirm').onclick=()=>$('confirm-dialog').close();$('accept-confirm').onclick=()=>{$('confirm-dialog').close();confirmAction();};
// Only one layer accepts input, including during the slide.
function setCoverOpen(id,open){
 const cover=$(id+'-cover'),actions=$(id+'-open');
 cover.inert=open;
 actions.inert=!open;
 cover.setAttribute('aria-expanded',String(open));
}
function coverScuttle(open=false){setCoverOpen('scuttle',open);choiceCopy();}
function choiceCopy(){
 const el=$('choice-copy');
 el.innerText=rosterOpen||!workshopComplete(state)?'':$('heist').classList.contains('uncovered')?'Capture Gems to unlock Prestige':$('scuttle-cover').inert?'Discard the crafted layout':coverOpen?'Search for new packs and treasure':'';
 el.hidden=!el.textContent;
}
new MutationObserver(choiceCopy).observe($('heist'),{attributes:true,attributeFilter:['class']});
$('scuttle-cover').onclick=()=>{
 coverOpen=false;renderAction();coverScuttle(true);
};
$('scuttle').onclick=()=>{
 if($('scuttle-open').inert||!discardWorkshop(session,fence.kits[activeKit]))return;
 session.crafting=false;coverScuttle();state=session.state;home();refresh();setView('venture');
};

function startTunedSave(draft){
  const values=validateTuning(draft);
  if(!values||!$('tuning-dialog').open)return;
  confirm('Start a new save?',()=>{
    try{
      // Initialize the Hideout on reload with the new tuning.
      writeSave({...freshState(),lesson:tutorial?.lessonForSave(null,review),pointsVersion:1,tuning:values,saveId:crypto.getRandomValues(new Uint32Array(4)).join('-')},true);
    }catch{
      $('tuning-dialog').close();
      toast('Could not start a new save. Reload and check device storage.');
      return;
    }
    replacingSave=true;
    location.reload();
  },'This replaces your circuits, assignments, packs, Haul and Hideout progress with a fresh game using these settings.');
}
function switchCharacterTest(reset=false){
 if(inspecting)return;
 if(!save())return;
 const switchMode=()=>{
  try{
   if(reset){
    const next=characterTestFence();
    writeSave({...freshState(next.kits[0]),fence:next,lesson:{skipped:true},tuning,saveId:crypto.randomUUID()},true);
   }
   if(!testing||reset)sessionStorage.setItem(TEST_KEY,'on');
   else sessionStorage.removeItem(TEST_KEY);
   replacingSave=true;
   location.reload();
  }catch{toast('Could not change test saves.');}
 };
 if(reset)confirm('Reset character test?',switchMode,'Only the character test save will be replaced.');
 else switchMode();
}
$('tuning-sheet').onload=()=>{
  $('tuning-sheet').contentWindow.connectGame?.(DEFAULT_TUNING,tuning,startTunedSave,()=>{
    const now=Date.now();
    syncQuest(now);
    const data=playtestData(completedRuns,questSlots,questWalls,lesson?.pausedAt??now);
    if(testing)data.characterTest=true;
    return data;
  },fence.prestige,fence.level,{testing,switchCharacterTest,drawTile,facilities:fence.hideout?.levels.slice(8,11)});
};
function renderGuide(section){
 const seen=new Set();
 // Saved builds can already contain features ahead of the Fence.
 for(const pack of fence.packs)for(const tile of pack.tiles)discoverTile(seen,tile);
 for(const {state} of workspaces){
  for(const tile of [...state.board,...state.bag,state.hand])discoverTile(seen,tile);
 }
 for(const q of questSlots){
  for(const tile of q?.snapshot?.board??[])discoverTile(seen,tile);
  for(const loop of q?.loops??[])for(const action of loop.actions)seen.add(action.attribute);
 }
 for(const button of $('guide-sections').children)button.setAttribute('aria-pressed',String(button.dataset.guide===section));
 $('guide-list').innerHTML=guideRows(section,fence,seen);
 if(section==='tiles')drawGuideTiles($('guide-list'),drawTile);
 $('guide-list').scrollTop=0;
}
for(const button of $('guide-sections').children)button.onclick=()=>{
 const active=$('guide-sections').querySelector('[aria-pressed=true]');
 if(button===active)return;
 renderGuide(button.dataset.guide);
 slidePage($('guide-list'),active.compareDocumentPosition(button)&Node.DOCUMENT_POSITION_FOLLOWING?1:-1);
};
function renderMenuScreen(){
 if($('help-dialog').open)renderGuide($('guide-sections').querySelector('[aria-pressed=true]').dataset.guide);
 const scene=$('campfire'),count=String(fence.kits.length);
 if(!$('title-screen').open)return;
 $('title-level').textContent=testing?'Character Test':soloCrew()?'Patrol Lv '+patrolLevel(fence,0):'Lv '+glyphValue(fence.level)+' Hideout';
 $('title-treasure').textContent=glyphValue(fenceTreasure)+' Treasure Reclaimed';
 if(scene.dataset.crew!==count){
  scene.innerHTML=campfire(fence.kits.length);
  scene.dataset.crew=count;
 }
}
for(const [button,dialog] of [['open-help','help-dialog'],['open-title','title-screen']]){
 $(button).onclick=()=>{
  closeMenu();cancelPointer();
  $(dialog).showModal();
  renderMenuScreen();
 };
}
$('help-dialog').onclose=()=>$('menu-toggle').focus();
$('open-tuning').onclick=()=>{
  closeMenu();
  cancelPointer();
  const sheet=$('tuning-sheet');
  if(!sheet.hasAttribute('src'))sheet.src='./tools/tuning.html';
  else sheet.contentWindow.refreshRuns?.();
  $('tuning-dialog').showModal();
};
$('tuning-dialog').onclose=()=>$('menu-toggle').focus();
function closeMenu(){ $('app-menu').hidden=true;$('menu-toggle').setAttribute('aria-expanded','false'); }
$('menu-toggle').onclick=()=>{const open=$('app-menu').hidden;$('app-menu').hidden=!open;$('menu-toggle').setAttribute('aria-expanded',String(open));};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#app-menu, #menu-toggle'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();closeGuards();coverScuttle();coverOpen=false;renderAction();}});
// Navigation can be interrupted without cancelling independent artwork, loot or track effects.
const screenMotion=new Set();
function stopScreenMotion(){
 for(const animation of screenMotion)animation.cancel();
 screenMotion.clear();
}
function enterScreen(el,frames,options){
 const animation=el.animate(frames,{easing:'ease-out',...options});
 screenMotion.add(animation);
 const cleanup=()=>screenMotion.delete(animation);
 animation.finished.then(cleanup,cleanup);
 return animation;
}
function slidePage(el,direction){
 stopScreenMotion();
 if(reducedMotion||document.hidden||document.body.classList.contains('launching'))return;
 enterScreen(el,[{transform:'translateX('+direction*45+'px)',opacity:.35},{transform:'none',opacity:1}],{duration:240});
}
for(const id of ['title-screen','help-dialog','tuning-dialog']){
 $(id).addEventListener('close',()=>{
  if(reducedMotion||document.hidden||document.querySelector('dialog[open]'))return;
  stopScreenMotion();
  enterScreen($(currentView+'-view'),[{opacity:id==='title-screen'?0:.75},{opacity:1}],{duration:240});
 });
}
function renderWorkspace(){
 $('show-fence').hidden=soloCrew();
 document.body.classList.toggle('solo',soloCrew());
 for(const [view,button] of [['outfit','show-fence'],['venture','show-quest'],['grand','show-grand']]){
  $(view+'-view').hidden=currentView!==view;
  $(button).setAttribute('aria-selected',String(currentView===view));
  $(button).tabIndex=currentView===view?0:-1;
 }
 renderWorkspaceSections();
}
function renderWorkspaceSections(){
 $('fence-toggle').setAttribute('aria-expanded','true');
 $('bag-toggle').hidden=true;
 $('bag-content').hidden=false;
}
guarded('start',()=>{
 if(fence.hideout){
  accrue(fence);
  state.personalLevel=fence.hideout.levels[activeKit];
  renderBag();
 }
 session.crafting=true;
 if(session.adventurer==='Vesper')session.layout=nightshadeField();
 boardCache=null;
 renderQuest();resize();home();
 $('board').focus({preventScroll:true});
});
const recaps=new WeakMap();
let recapOwner;
async function showRecap(q,animate){
 const host=$('recap');
 if(recapOwner===q)return;
 recapOwner=q;
 host.hidden=true;
 if(!q)return;
 let markup=recaps.get(q);
 if(!markup){
  const data=await adventureRecap(q,()=>recapOwner===q);
  if(!data||recapOwner!==q)return;
  markup=recapMarkup(data);
  recaps.set(q,markup);
 }
 host.innerHTML=markup;
 host.classList.toggle('unfold',animate);
 host.hidden=false;
}
let closingTrack;
function showActionTrack(away,returning,animate){
 const panel=$('adventure-detail');
 if(returning&&animate){
  if(closingTrack)return;
  panel.style.height=panel.offsetHeight+'px';
  panel.style.position='absolute';
  panel.style.width='100%';
  panel.style.top=$('quest-detail').offsetHeight+'px';
  const roll=panel.animate([
   {opacity:1,clipPath:'inset(0)',transform:'none'},
   {opacity:0,clipPath:'inset(0 0 100%)',transform:'none'}
  ],{duration:320,easing:'ease-in'});
  closingTrack=roll;
  roll.onfinish=()=>{
   if(closingTrack===roll){panel.hidden=true;closingTrack=null;}
  };
  return;
 }
 panel.style.position=panel.style.width=panel.style.height=panel.style.top='';
 closingTrack?.cancel();
 closingTrack=null;
 panel.hidden=!away||returning;
}
function renderDetails(){
 updateCraftHalo();
 const view=$('venture-view'),prepared=workshopComplete(state)&&commitPhase!=='rolling';
 const mode=rosterOpen?'roster':questSlot||session.recap?'away':prepared?'ready':session.crafting||state.stage==='puzzle'?'craft':'home';
 $('soup-strip').hidden=mode!=='craft'||session.adventurer!=='Brock';
 const homeView=mode==='home'&&currentView==='venture';
 const parent=homeView?view:$('outfit-view');
 const bag=$('bag-builder');
 if(bag.parentNode!==parent)parent.append(bag);
 if(fence.stores){
  if($('fence-content').parentNode!==bag){
   bag.classList.add('personal');
   bag.append($('fence-content'));
   $('forge-pack').removeAttribute('data-destination');
  }
  bag.hidden=!!fence.hideout&&!homeView;
  $('fence-detail').hidden=!!fence.hideout;
 }
 $('outfit-bag').hidden=!homeView;
 const prev=view.dataset.mode;
 if(prev!==mode){
  view.dataset.mode=mode;
  if(!reducedMotion&&prev&&currentView==='venture'&&!document.hidden&&!$('title-screen').open){
   if(mode==='roster'||prev==='roster'){
    // Move the entire Crew page together, including Prepared or a saved recap.
    slidePage(view,mode==='roster'?-1:1);
   }else{
    stopScreenMotion();
    const panel=mode==='home'?$('bag-builder'):mode==='craft'?$('craft-board'):mode==='away'?$('adventure-detail'):null;
    if(mode==='home'){
     const source=prev==='ready'?$('craft-preview'):$('recap').hidden?$('adventure-detail'):$('recap');
     const bounds=source.getBoundingClientRect();
     if(bounds.height){
      const outgoing=source.cloneNode(true);
      outgoing.inert=true;
      outgoing.classList.remove('unfold');
      Object.assign(outgoing.style,{position:'absolute',top:source.offsetTop+'px',width:'100%',zIndex:4,pointerEvents:'none'});
      // Keep transient copies outside the working controls and their ID lookups.
      view.append(outgoing);
      const flight=enterScreen(outgoing,[{opacity:1,clipPath:'inset(0)'},{opacity:0,clipPath:'inset(0 0 100%)'}],{duration:260});
      flight.finished.then(()=>outgoing.remove(),()=>outgoing.remove());
     }
    }
    enterScreen(view.querySelector('.adventurer-rows'),[{opacity:0},{opacity:1}],{duration:240});
    if(panel){
     const delay=mode==='home'?180:0;
     enterScreen(panel,[{opacity:0,transform:'translateY(24px)',clipPath:'inset(0 0 80%)'},
       {opacity:1,transform:'none',clipPath:'inset(0)'}],
       {delay,duration:420,fill:'backwards'});
     if(mode==='away')enterScreen($('decisions'),[{opacity:0},{opacity:1}],{duration:240,delay:180,fill:'backwards'});
    }
   }
  }
 }
 $('quest-detail').hidden=rosterOpen;
 $('craft-board').hidden=mode!=='craft';
 $('craft-preview').hidden=mode!=='ready';
 $('craft-preview').classList.toggle('prepared',prepared);
 $('prepared-actions').hidden=!prepared;
 $('preview-title').hidden=true;
 const returning=!!session.recap||questSlot?.phase==='returning'||
  (questSlot?.assignment==='heist'&&questSlot.phase==='hiding');
 const visible=mode==='away'&&currentView==='venture';
 const animate=visible&&!document.hidden&&prev==='away'&&!reducedMotion&&!$('adventure-detail').hidden&&!$('title-screen').open;
 showRecap(visible&&returning?session.recap??questSlot:null,animate);
 showActionTrack(mode==='away',returning,animate);
 $('quest-tracks').hidden=false;
 slotExpanded=mode==='away'&&questSlot?.phase==='questing';
 $('hero').textContent=session.adventurer;
 const powers=$('assignment-powers');
 powers.hidden=!prepared||!fence.hideout;
 if(!powers.hidden)powers.innerHTML=preparationPowers(fence,activeKit);
 if(prepared){
  const target=nextGem(fence,questSlots,session.adventurer);
  const requirement=heistUnlocked(fence)?'—':heistLock(fence);
  $('assignment').innerHTML='<span>Loot Patrol<b><span class="level-prefix">Lv</span>'+glyphValue(patrolLevel(fence,activeKit))+'</b></span>'+
   '<span>Grand Heist<b>'+(target?attributeIcon('sword')+glyphValue(target.target):requirement)+'</b></span>'+
   '<span>'+session.adventurer+'’s Gems<b>'+gem()+(fence.claims[session.adventurer]??0)+'</b></span>';
 }
}
function setView(view){
 if(view==='grand'&&$('show-grand').disabled)view='outfit';
 if(view==='outfit'&&soloCrew())view='venture';
 const order=['outfit','venture','grand'];
 const direction=Math.sign(order.indexOf(view)-order.indexOf(currentView));
 closeGuards();coverScuttle();cancelPointer();syncQuest();
 if(view==='outfit')$('show-fence').classList.remove('new-haul');
 currentView=view;coverOpen=false;closeMenu();
 renderWorkspace();renderQuest();resize();
 if(direction)slidePage($(view+'-view'),direction);
}
$('close-results').onclick=()=>{
 if(!session.recap||questSlot)return;
 const recap=session.recap;
 delete session.recap;
 if(!save()){session.recap=recap;return;}
 liftingLoot=false;
 renderQuest();resize();
};
$('show-fence').onclick=()=>setView('outfit');
const soloCrew=()=>fence.kits.length===1;
$('show-quest').onclick=()=>{rosterOpen=!soloCrew();setView('venture');};
$('show-grand').onclick=()=>setView('grand');
const viewTabs=['show-fence','show-quest','show-grand'];
viewTabs.forEach(id=>$(id).addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();
 const available=viewTabs.filter(id=>!$(id).disabled&&!$(id).hidden),position=available.indexOf(id);
 const next=e.key==='Home'?0:e.key==='End'?available.length-1:(position+(e.key==='ArrowRight'?1:available.length-1))%available.length;
 $(available[next]).click();$(available[next]).focus();
}));
function renderAction(){
  const action=session.recap?null:slotAction(questSlot);
  $('quest-detail').dataset.action=(action??'').toLowerCase();
  if(action!==displayedAction){coverOpen=false;displayedAction=action;}
  const controls=$('venture-action');
  const target=action==='Loot Patrol'?$('prepared-actions'):$('decisions');
  $('decisions').hidden=(!questSlot&&!session.recap)||rosterOpen;
  $('close-results').hidden=!session.recap;
  $('press').hidden=!nextPressGem(fence,questSlot);
  $('press').disabled=$('press').hidden;
  $('heist').disabled=!nextGem(fence,questSlots,session.adventurer)||!result.loops.length;
  if(controls.parentElement!==target)target.append(controls);
  const disabled=!action||action==='Loot Patrol'&&!workshopComplete(state);
  controls.hidden=disabled;
  if(disabled)coverOpen=false;
  const label=action==='Loot Patrol'?'Loot Patrol <span class="level-prefix">Lv</span>'+glyphValue(patrolLevel(fence,activeKit)):action??'';
  for(const id of ['action-cover','quest-action'])if($(id)._label!==label){
    $(id).innerHTML=label;$(id)._label=label;
  }
  $('action-cover').setAttribute('aria-label',`Uncover ${action}`);
  $('action-cover').disabled=disabled||!questSlot&&!result.loops.length;$('quest-action').disabled=disabled;
  setCoverOpen('action',coverOpen);
  choiceCopy();
}
$('action-cover').onclick=()=>{coverScuttle();cancelPointer();const intended=displayedAction;syncQuest();if(intended!==displayedAction)return;coverOpen=true;renderAction();};
$('quest-action').onclick=()=>{
  const intended=displayedAction,wasOpen=coverOpen;syncQuest();
  if(!intended||!wasOpen||!coverOpen||slotAction(questSlot)!==intended)return;
  coverOpen=false;
  if(intended==='Loot Patrol')embark();
  else if(intended==='Return'){
    const now=Date.now();
    if(questSlot.assignment==='heist')secureGems(activeKit,fence,questSlots,questWalls,now);
    else beginExfil(questSlot,Math.max(0,now-questWall));
    questWalls[activeKit]=questWall=now;
    save();updateControls();
  }else{
    if(questSlot.run)completedRuns.unshift(runRecord(questSlot,'abandoned',Math.max(0,Date.now()-questWall)));
    questSlot=null;slotExpanded=false;save();updateControls();
  }
  renderAction();
};
guarded('heist',()=>embark(true));
guarded('press',()=>{
 syncQuest();
 if(questSlot&&pressOn(questSlot,fence,questSlots)){
  questWalls[activeKit]=questWall=Date.now();save();updateControls();
 }
});
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.guard.uncovered'))closeGuards();
 if(coverOpen&&!e.target.closest('#venture-action')){coverOpen=false;renderAction();}
 if($('scuttle-cover').inert&&!e.target.closest('#scuttle-action'))coverScuttle();
},true);
guarded('prestige',()=>{
 syncQuest();
 const next=prestigeReset(fence);
 if(!next||replacingSave)return;
 try{
  const nextLesson=lesson&&{...lesson,seen:lesson.seen.filter(id=>next.prestige!==2||!['heistIntro','heist'].includes(id))};
  writeSave({...freshState(next.kits[0]),fence:next,saveId,tuning,lesson:nextLesson,fenceTreasure,
    completedRuns:recentRuns(completedRuns,[])},true);
 }catch{toast('Could not save Prestige. Check available storage.');return;}
 replacingSave=true;
 location.reload();
});
const coinMiss='<span class="rest-beat coin-face" aria-label="Coin miss"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 5L23 23M23 5L5 23" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg></span>';
const coinStar='<span class="rest-beat coin-face coin-star" aria-label="Coin hit"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 0L20 12L32 16L20 20L16 32L12 20L0 16L12 12Z" fill="currentColor"/></svg></span>';
const coinTurn=`<span class="coin-turn" aria-label="Flipping coin"><span aria-hidden="true">${coinStar}${coinMiss}</span></span>`;
function badge(action,dim=false){
  if(action.coinFace==='turning')return coinTurn;
  if(action.attribute==='rest'&&action.coin)return coinMiss;
  if(action.attribute==='soup')return '<span class="bonus-chip" aria-label="Stir"><span class="soup-step">'+cauldron+'</span></span>';
  if(action.attribute==='rest')return '<span class="rest-beat" aria-label="Rest"><span>Z<sup>z</sup></span></span>';
  return `<span class="bonus-chip ${action.attribute}${action.coin?' coin-face':''}${dim?' dim':''}" aria-label="${attributeLabel(action.attribute,action.value)}">${attributeBadge(action.attribute,action.value,action.coin)}</span>`;
}
function loopLabel(index){return `<div class="loop-label" aria-label="Loop ${index+1}"><span aria-hidden="true">LOOP</span><b aria-hidden="true">${index+1}</b></div>`;}
const questLoopRanks=new WeakMap();
const rosterIllustrations=new Map();
function loopRanks(q){
 if(!questLoopRanks.has(q.loops)){
  const forecast=q.snapshot?.forecast??q.run?.forecast??circuitForecast(q.loops,q.gameSpeed,q.adventurer,q);
  questLoopRanks.set(q.loops,forecast.order.map((index,rank)=>({index,rank})));
 }
 return questLoopRanks.get(q.loops);
}
function updateIllustration(){
 if(currentView!=='venture'||document.hidden||$('title-screen').open)return;
 const now=lesson?.pausedAt??Date.now();
 if(!rosterOpen)updateMeter($('portrait'),questSlot,now-questWall);
 else for(const [i,host] of Array.from($('quest-slots').children).entries()){
  updateMeter(host,questSlots[i],now-questWalls[i]);
 }
 if(!rosterOpen)renderIllustration({character:adventurerName(activeKit),activity:session.recap?'Recap':activity(session,questSlot),
  quest:session.recap??questSlot,pendingMs:session.recap?performance.now()-recapStarted:now-questWall,now:performance.now()});
 if(rosterOpen)for(const [index,render] of rosterIllustrations){
  const slot=questSlots[index];
  render({character:adventurerName(index),activity:activity(workspaces[index],slot),
   quest:slot,pendingMs:now-questWalls[index],now:performance.now()});
 }
}
const fatigueMarkup=(value,index)=>`<span class="fatigue" role="img" aria-label="Fatigue ${glyphValue(value)}">${fatigueIcon}<b data-fatigue="${index}">${glyphValue(value)}</b></span>`;
function updateFatigue(counter,value){
 const text=glyphValue(value);
 if(counter.textContent===text)return;
 counter.textContent=text;
 counter.parentElement.setAttribute('aria-label','Fatigue '+text);
}
// Keep each step's SVG while it travels across the playhead. Only new or
// corrected forecasts (e.g. after a fortress clear) need new badge content.
let trackRows=[],trackRanks,trackStart=1;
function renderSoupTrack(loop,future,fortress){
  const row=$('soup-track'),strip=row.querySelector('.beat-strip');
  updateFatigue(row.querySelector('[data-fatigue]'),loop.laps);
  const past=loop.recent;
  const markup=[...past,...future].map(a=>'<span class="beat">'+
    badge(a??{attribute:'rest'},a?.attribute==='exfil'&&!fortress)+'</span>').join('');
  if(strip.markup!==markup){strip.innerHTML=markup;strip.markup=markup;}
  // Rest between cells. Only a spent stir moves this strip.
  const x=-56*past.length;
  strip.style.transform='translateX('+x+'px)';
  if(!reducedMotion&&loop.steps===strip.steps+1){
    strip.animate([{transform:'translateX('+(x+56)+'px)'},{transform:strip.style.transform}],{duration:230,easing:'ease-out'});
  }
  strip.steps=loop.steps;
}
function renderTracks(q){
  const ranks=loopRanks(q);
  if(trackRanks!==ranks){
    trackRanks=ranks;
    const windowMarkup='<div class="track-window"><div class="playhead"></div><div class="beat-strip"></div></div>';
    const ruler='<div class="track-ruler"><div class="track-label-spacer">Step</div>'+windowMarkup+'</div>';
    const soup=q.adventurer==='Brock'?'<div id="soup-track" class="track-row soup-row"><div class="track-loop">'+soupLabel+
      fatigueMarkup(0,'soup')+'</div>'+windowMarkup+'</div>':'';
    $('quest-tracks').innerHTML=soup+ruler+ranks.map(({index,rank})=>
      `<div class="track-row"><div class="track-loop">${loopLabel(rank)}${fatigueMarkup(q.loops[index].laps,index)}</div>${windowMarkup}</div>`
    ).join('');
    trackRows=Array.from($('quest-tracks').querySelectorAll(':scope > :not(#soup-track)'),(row,i)=>({
      strip:row.querySelector('.beat-strip'),counter:row.querySelector('[data-fatigue]'),
      index:ranks[i-1]?.index,cells:new Map()
    }));
  }
  const future=[];
  const tracks=trackWindow(q,24,future);
  const soup=q.loops.at(-1);
  if(soup?.soup)renderSoupTrack(soup,future,inFortress(q));
  const start=q.history?.[0]?.tick??q.tick+1,end=q.tick+24;
  // Keep the outgoing step in the moving strip until it clears the left edge.
  trackStart=!reducedMotion&&trackRows[0].cells.has(start-1)?start-1:start;
  const fortress=inFortress(q);
  for(const {strip,counter,index,cells} of trackRows){
    if(counter)updateFatigue(counter,q.loops[index].laps);
    for(const [tick,cell] of cells){
      if(tick>=trackStart&&tick<=end)continue;
      cell.remove();cells.delete(tick);
    }
    for(let tick=start;tick<=end;tick++){
      let cell=cells.get(tick);
      if(!cell){
        cell=document.createElement('span');
        cell.className='beat';
        cells.set(tick,cell);
        strip.append(cell);
        if(!counter){
          cell.classList.add(tick%10===0?'tick-major':tick%5===0?'tick-five':'tick-dot');
          cell.setAttribute('aria-label','Step '+tick);
          cell.textContent=tick%5===0?tick:'·';
        }
      }
      if(!counter)continue;
      const action=tracks.get(tick)?.[index];
      const dim=action?.attribute==='exfil'&&!fortress;
      const key=action?.coinFace==='turning'?'turning':(action?action.attribute+':'+action.value+':'+dim+':'+!!action.coin:action===null?'rest':'empty');
      if(cell.stepKey===key)continue;
      const settling=cell.stepKey==='turning'&&action?.coin&&key!=='turning';
      cell.stepKey=key;
      cell.innerHTML=action?badge(action,dim):action===null
        ? '<span class="rest-beat" aria-label="Rest"><span aria-hidden="true">Z<sup>z</sup></span></span>'
        : '<span class="empty-beat" aria-hidden="true"></span>';
      if(settling&&!reducedMotion){
        const face=cell.firstElementChild;
        face.style.setProperty('--settle-time',Math.min(360,q.nextTickMs*.8)+'ms');
        face.classList.add('coin-settle');
      }
    }
  }
  animateTracks();
}
function animateTracks(now=Date.now()){
  if(questSlot?.phase!=='questing'||currentView!=='venture'||rosterOpen||!slotExpanded)return;
  const offset=beatOffset(now-questWall,questSlot.nextTickMs||TICK_MS,reducedMotion);
  // The first visible cell starts half a step before its center. Move only
  // the strips, avoiding an inherited style change on every SVG each frame.
  const x=offset+56*(trackStart-questSlot.tick)-28;
  for(const {strip} of trackRows)strip.style.transform='translateX('+x+'px)';
}
function duration(ticks){
  ticks=Math.ceil(ticks);
  if(!Number.isFinite(ticks))return '∞';
  if(ticks<60)return `${ticks}s`;
  const minutes=Math.floor(ticks/60),seconds=ticks%60;
  return minutes<60?`${minutes}m ${seconds}s`:`${Math.floor(minutes/60)}h ${minutes%60}m ${seconds}s`;
}
const readout=ventureReadout($('slot-summary'),reducedMotion);
function renderQuest(){
  renderFence();renderSlotPicker();
  renderFocusedQuest();
}
function renderFocusedQuest(){
  updateIllustration();
  const q=session.recap??questSlot;
  const rows=$('quest-detail').querySelector('.adventurer-rows');
  rows.style.opacity='';
  const now=lesson?.pausedAt??Date.now();
  const stage=q&&questStage(q);
  if(q){
   const next=q.phase==='decision'?nextPressGem(fence,questSlot):null;
   const location=$('location'),markup=adventureLocation(q,stage,next);
   if(location._markup!==markup){location.innerHTML=markup;location._markup=markup;}
   $('quest-detail').classList.toggle('heist',q.assignment==='heist');
  }
  updateVentureProgress(q,stage);
  if(!q?.loops.length||q.phase!=='questing')slotExpanded=false;
  renderDetails();
  renderAction();
  const active=currentView==='venture'&&!rosterOpen;
  readout.render(q,stage,session.recap?performance.now()-recapStarted:now-questWall,active,workshopComplete(state)?'Pending assignment':'Home');
  if(!q)return;
  if(q.phase==='returning')return;
  if(active&&slotExpanded)renderTracks(q);
}
function syncQuest(now=Date.now()){
 if(lesson?.current)return;
 questSlots[activeKit]=questSlot;questWalls[activeKit]=questWall;
 const tick=questSlot?.tick,phase=questSlot?.phase;
 if(fence.hideout&&now>=fence.hideout.next){
  const before=fence.hideout.levels.slice(8,11);
  accrue(fence,now);
  if(!questSlot&&workshopComplete(state)&&before.some((n,i)=>n!==fence.hideout.levels[8+i]))renderDetails();
 }
 const previousProgress=fence.progress;
 const changed=resumeSlots(questSlots,questWalls,now,()=>{
  questWall=questWalls[activeKit];
  bankReturnedQuest();
 },fence);
 questWall=questWalls[activeKit];
 if(!changed)return;
 save();
 if(marketChanged||previousProgress!==fence.progress)renderFence();
 renderVentureSummary();
 if(!questSlot&&phase){
  renderBag();
  updateControls(true);
 }
 if(currentView!=='venture')return;
 if(rosterOpen){refreshRosterStatus();return;}
 if(!questSlot&&workshopComplete(state)){renderDetails();renderAction();}
 if(questSlot?.phase==='decision'||tick!==questSlot?.tick||phase!==questSlot?.phase||questSlot?.phase==='returning'||questSlot?.phase==='hiding'){
   refreshPortraitStatus();
   renderFocusedQuest();
 }
}
function portraitStatus(slot,index,detail=false){
 const board=workspaces[index],q=slot;
 let label=activity(board,q),value='';
 if(q?.phase==='hiding'||q?.phase==='returning')value=Math.ceil(q.remaining/1000)+'s';
 else if(q){
  const captured=showingCapture(q);
  value=detail&&(q.phase==='questing'||captured)?attributeIcon('sword')+glyphValue(captured?q.encounter.target:q.damage)+' / '+glyphValue(q.encounter.target):
   q.assignment==='heist'?gem()+q.gems:carriedTreasure(q.treasure)+attributeIcon('treasure')+glyphValue(q.spoils);
 }else if(detail)return '';
 else if(label==='Ready'){
  label='Prepared';
  if(!preparedCounts.has(board.state))preparedCounts.set(board.state,analyze(circuitTiles(board.state),board.state.passages).loops.length);
  value='<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3" d="M21 10a9 9 0 1 0 0 5M15 10h6V4"/></svg>'+preparedCounts.get(board.state);
 }else if(label==='Crafting')value='<svg viewBox="0 0 24 24"><rect x="1" y="6" width="22" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6v12" stroke="currentColor"/></svg>'+board.state.board.length;
 else label='Home';
 return '<b>'+label+'</b><span>'+value+'</span>';
}
function renderSlotPicker(){
 document.documentElement.style.setProperty('--venture-accent',specialties[adventurerName(activeKit)]?.accent??'#a8e4c5');
 renderVentureSummary();
 renderPickerRows();
}
function renderVentureSummary(){
 heistBoard(fence,questSlots,currentView==='grand');
 const counts=ventureSummary(questSlots,fence.kits.length);
 const summary=soloCrew()?counts.find(([,count])=>count)[0]:
  counts.map(([label,count])=>`${count} ${label}`).join(' · ');
 if($('quest-summary').textContent!==summary)$('quest-summary').textContent=summary;
}
const portraitValues=new WeakMap();
function setPortraitStatus(node,value){
 if(portraitValues.get(node)===value)return;
 portraitValues.set(node,value);
 node.innerHTML=value;
}
function refreshPortraitStatus(){
 setPortraitStatus($('activity'),portraitStatus(questSlot,activeKit,true));
 $('portrait').dataset.phase=questSlot?.phase??'home';
}
const preparedCounts=new WeakMap();
function refreshRosterStatus(){
 const buttons=$('quest-slots').children;
 for(let i=0;i<fence.kits.length;i++){
   const button=buttons[i],slot=questSlots[i];
   const phase=slot?.phase??'home';
   if(button.dataset.phase!==phase)button.dataset.phase=phase;
   setPortraitStatus(button.querySelector('.roster-activity'),portraitStatus(slot,i));
   const bar=button.querySelector(".route");
   const fraction=ventureProgress(slot)?.fraction??0;
   bar.style.transform="scaleX("+fraction+")";
 }
}
function renderPickerRows(){
 const picker=$('quest-slots');
 picker.hidden=!rosterOpen;
 const portrait=$('portrait');
 portrait.hidden=rosterOpen;
 portrait.disabled=soloCrew();
 portrait.setAttribute('aria-label',adventurerName(activeKit)+(soloCrew()?'':', adventurers'));
 if(soloCrew()){
  portrait.removeAttribute('aria-expanded');
  portrait.removeAttribute('aria-controls');
 }else{
  portrait.setAttribute('aria-expanded',String(rosterOpen));
  portrait.setAttribute('aria-controls','quest-slots');
 }
 if(!rosterOpen)return refreshPortraitStatus();
 adventurers.forEach((name,index)=>{
  let button=picker.children[index];
  if(!button){
   button=document.createElement('button');
   button.dataset.questSlot=index;
   picker.append(button);
  }
  const board=workspaces[index];
  if(!board){
   if(button.disabled)return;
   button.disabled=true;
   button.setAttribute('aria-label',`Locked until Prestige ${kitLevels[index]-1}`);
   button.innerHTML=`<svg class="roster-lock" viewBox="0 0 48 52" aria-hidden="true">
    <path d="M12 24V16a12 12 0 0 1 24 0v8" fill="none" stroke="currentColor" stroke-width="6"/>
    <rect x="3" y="19" width="42" height="32" rx="7" fill="currentColor"/>
    <path d="M22 33a4 4 0 1 1 4 0l1 7h-6z" fill="#142126"/>
   </svg><span class="unlock-level">Prestige ${kitLevels[index]-1}</span>`;
   return;
  }
  if(button.disabled||!button.firstChild){
   button.disabled=false;
   button.removeAttribute('aria-label');
   button.innerHTML=`<strong>${name}</strong><span class="roster-activity"></span><i class="route"></i>`;
   if(CHARACTER_ART[name])rosterIllustrations.set(index,installIllustrations(button,portraitStates));
  }
  button.style.setProperty('--character-accent',specialties[name]?.accent??'#a8e4c5');
  button.setAttribute('aria-pressed',String(index===activeKit));
 });
 refreshRosterStatus();
}
$('portrait').onclick=()=>{
 coverScuttle();cancelPointer();rosterOpen=true;coverOpen=false;renderQuest();
 $('quest-slots').children[activeKit].focus({preventScroll:true});
};
function selectQuest(index){
 coverScuttle();
 cancelPointer();syncQuest();rememberViewport();
 if(index!==activeKit){
  activateWorkspace(index);
  slotExpanded=false;
  $('quest-tracks').scrollTop=0;
 }
 rosterOpen=false;coverOpen=false;selectedPack=null;
 refresh();resize();$('portrait').focus({preventScroll:true});
}
$('quest-slots').onclick=e=>{
 const button=e.target.closest('[data-quest-slot]');
 if(button&&!button.disabled)selectQuest(Number(button.dataset.questSlot));
};
function applyTrade(next,treasure){
 try{writeSave(saveRecord(state,questSlots,next,treasure));}
 catch{toast('Could not save the change.');return;}
 selectedPack=null;fence=next;fenceTreasure=treasure;
 registerPacks(fence.packs);ensureWorkspaces(workspaces,fence.kits);renderBag();updateControls();
 return true;
}
setInterval(syncQuest,50);

if(!fixture&&'serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{type:'module'}).catch(()=>toast('Offline mode is unavailable in this browser.'));
const controlObserver=new ResizeObserver(()=>{if(canvas.clientWidth){measureControls();constrainView();}});
for(const el of boardControls)controlObserver.observe(el);
window.addEventListener('framechange',resize);new ResizeObserver(resize).observe(canvas);refresh();
const firstCircuit=lesson&&!lesson.skipped&&!lesson.banked;
if(lesson?.current==='board'||lesson?.awaitingFirstDraw)session.crafting=true;
setView(lesson?.view??(firstCircuit||state.stage!=='construction'?'venture':'outfit'));
// SVG campfire layers need an explicit load signal on browsers without
// SVGImageElement.decode. Install listeners in the same turn as insertion.
function titleImageReady(image){
 if(typeof image.decode==='function')return image.decode();
 if(image.complete)return Promise.resolve();
 return new Promise(resolve=>{
  image.addEventListener('load',resolve,{once:true});
  image.addEventListener('error',resolve,{once:true});
 });
}
async function launch(){
 const title=$('title-screen');
 const reveal=()=>document.body.classList.remove('launching');
 if(fixture){reveal();return;}
 // Keep lessons and reward dialogs behind the title throughout loading.
 if(fence.pendingRewards)title.classList.add('prestige-fade');
 title.showModal();
 renderMenuScreen();
 const art=[...title.querySelectorAll('img,image')];
 // A stalled connection must not block access to the save. Keep the artwork
 // grouped even if Continue needs to become available first.
 const fallback=setTimeout(()=>{
  title.classList.add('awaiting-art');
  reveal();
 },4000);
 title.addEventListener('close',()=>{
  clearTimeout(fallback);
  title.classList.remove('revealing','revealing-art','awaiting-art');
  reveal();
 },{once:true});
 await Promise.allSettled(art.map(titleImageReady));
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 clearTimeout(fallback);
 if(!title.open)return;
 const late=title.classList.contains('awaiting-art');
 title.classList.remove('awaiting-art');
 title.classList.add(late?'revealing-art':'revealing');
 reveal();
 title.querySelector('button').focus({preventScroll:true});
}
launch();
if(inspecting){
 const {installReview}=await import('../tools/crew-frame.js');
 installReview({drawTile,setView,selectQuest,renderGuide});
}
requestAnimationFrame(drawFrame);
