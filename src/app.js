import {openSave} from './save.js';
import {showUnlockDialog} from './unlock-dialog.js';
import {kitSummary,warning,triangle,updateMeter,ventureMeter} from './venture-ui.js';
import {PINWHEEL,crossingsInView,circuitTiles,legalGhost} from './crossings.js';
import {campfire,guideRows,discoverTile,drawGuideTiles} from './field-guide.js';
import {createPackCard,investmentIcon,investmentLabel} from './pack-card.js';
import {DEFAULT_TUNING,tuning,loadTuning,validateTuning,roundPoints,EXFIL_COST,migratePoints} from './progression.js';
import {arrowhead,strandColor} from './wire-art.js';
import {activity,ventureSummary,kitLocked,ensureWorkspaces,restoreWorkspaces,workspaceRecords} from './ventures.js';
import {adventurers,kitLevels,adventurerName,specialties,tickSpeed} from './unlocks.js';
import {settleHomeQuest,freshFence,tradeAtFence,migrateFence,spares,sortedInventory,INVENTORY_SORTS,equipPack,retirePack,levelGoal,rerollPrice,nextPrize,levelUpPrice,investmentValue} from './fence.js';
import {GLYPHS} from './glyphs.js';
import {attributeIcon,attributeBadge,attributeLabel,drawAttributeBadge,drawReward,glyphValue,glyphTint} from './attribute-icons.js';
import {frame,installFrame,installWordmark,localPoint} from './layout.js';
installFrame();
installWordmark(document.querySelector('.wordmark'));
import { WRAP_WIDTH, wrapX, ATTRIBUTES, cellsOf, overlaps, connectedToOrigin, attachToOrigin, analyze, wireState, longEnd } from './engine.js';
import { keepTilesVisible, keepGhostVisible, clampGhostPosition } from './viewport.js';
import { BROCK_MARKERS, kitHasExfil, extraAvailable, stashPool, freshState, remember, drawNextTile, discardGhost, placeGhost, rotateGhost, undoWorkshop, workshopComplete, discardWorkshop } from './workshop.js';

import {kitPack,kitCount,averagePackLevel,repairPackDesigns,packById,validLoadout,registerPacks} from './packs.js';
import { trackWindow, previewAfterSeconds, beatOffset, circuitBeats, circuitTickMs } from './loop-tracks.js';
import {installIllustrations,CHARACTER_ART} from './illustrations.js';
import { hasExfil, slotAction, prepareExpedition, restoreSlot, restoreWalls, resumeSlots, retimeSlots } from './quest-slot.js';
import { questStage, setQuestSpeed, beginExfil, returnRisk, estimateReturnMs, TICK_MS, ALERT_MS, EXTRA_ALERT_CHANCE, restoreTiming, attackGlyph } from './quest.js';

let fenceTreasure=0,questWall=Date.now(),questSlot=null,currentView='outfit',slotExpanded=false,coverOpen=false,displayedAction=null;
let fence=freshFence(),questSlots=[null],questWalls=[questWall];
const $=id=>document.getElementById(id), canvas=$('board'), ctx=canvas.getContext('2d');
const renderIllustration=installIllustrations($('portrait'));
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
const tutorial=!fixture||scenario==='tutorial'?await import('./tutorial.js'):null;
const review=fixture&&!!tutorial&&new URLSearchParams(location.search).has('review');
const previewKey=review?'tutorial-review':scenario;
let lesson=tutorial?.lessonForSave(null,review);
const SIZE=76, STORAGE=fixture?`lootloops-fixture-${previewKey}-v1`:'lootloops-workshop-v1';
const ARCHIVE=fixture?`lootloops-fixture-${previewKey}-committed-builds`:'lootloops-committed-builds';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const updateVentureProgress=ventureMeter(document.getElementById('venture-progress'),reducedMotion);
let session={state:freshState(),history:[]},workspaces=[session];
let activeKit=0,bests={},fortressLevels={};
const openKits=new Set();
let rosterOpen=false,visitedVentures=false,craftExpanded=false;
const workspaceSections={fence:true,bag:true};
let validGhost=false,saveId=null,saveFile,replacingSave=false;
let state=session.state,result,traces=[],camera={x:0,y:0,zoom:1},width=0,height=0;
let traceBeat=0,lastTraceFrame;
let cursor={x:0,y:0},pointer=null,tracing=true,toastTimer,confirmAction,suppressBagClick=false;
try {
  saveFile=openSave(localStorage,STORAGE);
  let saved=saveFile.record;
  if(saved?.questSlots?.some(q=>q&&!q.expedition)||saved?.quest||saved?.questSlot){
    if(saved.saveVersion)throw Error('Unsupported venture data');
    saveId=saved.saveId??null;
    saved=null;
  }
  if(!saved&&fixture&&scenario==='fortress'){
    const puzzle=await (await fetch('./fixtures/ready-quest.json')).json();
    const {slot}=prepareExpedition(puzzle,null,analyze(puzzle.board));
    // Live test clock: Bramble gains his seventh Alert in 5s and panics 30s later.
    Object.assign(slot,{defeated:7,treasure:113,alerts:6,fortressMs:7*ALERT_MS-5000,elapsed:7*ALERT_MS-5000,seed:19});
    saved={...puzzle,questSlots:[slot],questWalls:[Date.now()]};
  }
  if(!saved&&fixture&&scenario==='band')saved=(await import('../fixtures/band.js')).bandFixture();
  if(!saved&&fixture&&!tutorial){const response=await fetch(`./fixtures/${scenario}.json`);if(!response.ok)throw Error('Fixture unavailable');saved=await response.json();}
  if(saved&&Array.isArray(saved.bag)&&Array.isArray(saved.board)) {
    lesson=tutorial?.lessonForSave(saved,review);
    delete saved.lesson;
    saveId=saved.saveId??null;
    bests=saved.bests??{};delete saved.bests;
    fortressLevels=saved.fortressLevels??{...bests};delete saved.fortressLevels;
    const starterVersion=saved.starterVersion??(saved.pointsVersion===1?1:2);
    if(saved.fence?.freeReroll!==undefined&&saved.tuning?.fenceGrowth===17){
      saved.tuning.fenceGrowth=15;
    }
    loadTuning(saved.tuning??{...DEFAULT_TUNING,target:10,base:starterVersion===1?3:2});
    const tiles=[...saved.bag,...saved.board,...(saved.discarded??[]),...(saved.hand?[saved.hand]:[])];
    if(saved.statsVersion!==1){
      localStorage.setItem(`${STORAGE}-before-questing`,JSON.stringify(saved));
      for(const tile of tiles){tile.attribute=['heart','agility','exfil'].includes(tile.attribute)?'exfil':'sword';tile.value=tile.attribute==='exfil'?1:Math.max(1,Math.min(3,tile.value));}
      saved.statsVersion=1;saved.committedAt=null;delete saved.quest;
    }
    migratePoints(saved);
    if(saved.fence&&!saved.fence.kits){
      try{localStorage.setItem(`${STORAGE}-before-kits`,JSON.stringify(saved));}catch{}
    }
    fence=saved.fence??freshFence();
    repairPackDesigns(fence);
    registerPacks(fence.packs);
    const planned=[saved.nextPackIds,saved.packIds].find(validLoadout)??freshState().packIds;
    migrateFence(fence,planned);
    registerPacks(fence.packs);
    activeKit=fence.kits[saved.activeKit]?saved.activeKit:0;
    delete saved.activeKit;
    if(saved.stage==='construction')saved.packIds=[...fence.kits[activeKit]];
    if((saved.stage==='construction'?(tiles.length!==0||!validLoadout(saved.packIds,adventurerName(activeKit))):tiles.length!==(saved.tileCount||20))||new Set(tiles.map(t=>t.id)).size!==tiles.length||!tiles.every(t=>
      typeof t.id==='string'&&(t.blank?t.value===0&&!t.attribute&&t.patterns?.[0]===1&&t.patterns[1]===1:
        ATTRIBUTES[t.attribute]&&Number.isInteger(t.value)&&t.value>0)&&
      (t.altCell==null||[0,1].includes(t.altCell))&&(!t.direction||[1,-1].includes(t.direction))&&
      Number.isInteger(t.rotation)&&t.rotation>=0&&t.rotation<4&&Array.isArray(t.patterns)&&t.patterns.length===2&&t.patterns.every(p=>[0,1,2].includes(p)))||
      !saved.board.every(t=>Number.isInteger(t.x)&&Number.isInteger(t.y)&&!overlaps(saved.board.filter(b=>b!==t),t)))throw Error('Invalid save');
    if(saved.rulesVersion!==3){
      try{localStorage.setItem(`${STORAGE}-before-start-marker`,JSON.stringify(saved));}catch{}
      saved.board=attachToOrigin(saved.board);saved.rulesVersion=3;
    }
    if(!connectedToOrigin(circuitTiles(saved)))throw Error('Disconnected save');
    if(!analyze(circuitTiles(saved)).valid)throw Error('Incompatible wiring');
    if(saved.hand){saved.hand.x=Number.isInteger(saved.hand.x)?saved.hand.x:0;saved.hand.y=Number.isInteger(saved.hand.y)?saved.hand.y:0;}
    if(saved.committedAt&&saved.hand)throw Error('Committed ghost');
    fenceTreasure=Number.isSafeInteger(saved.fenceTreasure)&&saved.fenceTreasure>=0?saved.fenceTreasure:0;
    const records=saved.workspaces;
    delete saved.workspaces;
    const restored=restoreSlot(saved,adventurerName(activeKit));questSlots=saved.questSlots||[restored.slot];
    questSlots.forEach((q,i)=>{if(q){restoreTiming(q);q.adventurer=adventurerName(i);setQuestSpeed(q,tickSpeed(fence.level));}});
    while(questSlots.length<fence.questCapacity)questSlots.push(null);
    questWalls=restoreWalls(questSlots,saved.questWalls,Date.now());
    workspaces=restoreWorkspaces(fence.kits,activeKit,restored.workshop,records);
    for(const {state:board} of workspaces){
      if(board.extraPool&&board.exfilFailure!==undefined){
        board.extraPool=stashPool(spares(fence));
        delete board.exfilFailure;
      }
    }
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
openKits.add(activeKit);
function rememberViewport(){
 if(width&&height)session.viewport={camera:{...camera},width,height,cursor:{...cursor}};
}
function activateWorkspace(index){
 activeKit=index;session=workspaces[index];state=session.state;
 const view=session.viewport;
 width=view?.width??0;height=view?.height??0;
 camera=view?{...view.camera}:{x:0,y:0,zoom:session.adventurer==='Vesper' ? .73 : 1};
 cursor=view?{...view.cursor}:{x:0,y:0};
 questSlot=questSlots[index];questWall=questWalls[index];
}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3200);}
function refreshFenceSpeed(){
 questWall=questWalls[activeKit];
 for(const q of questSlots)if(q)questLoopRanks.delete(q.loops);
 renderCircuitPreview();
}
function bankReturnedQuest(now=Date.now()){
 const previousLevel=fence.level;
 questSlots[activeKit]=questSlot;
 questSlots.forEach((slot,index)=>{
  if(slot&&slot.best!==(fortressLevels[slot.adventurer]??0)){
   fortressLevels[slot.adventurer]=slot.best;
   bests[slot.adventurer]=Math.max(bests[slot.adventurer]??0,slot.best);
   const header=document.querySelector(`[data-toggle-kit="${index}"]`);
   if(header)header.innerHTML=kitMarkup(index)+'<span class="chevron" aria-hidden="true">⌄</span>';
  }
  if(lesson&&slot?.phase==='home'&&slot.secured>0)lesson.banked=true;
  const settled=settleHomeQuest(fenceTreasure,slot,fence);fenceTreasure=settled.treasure;
  if(slot&&!settled.slot&&index===activeKit){slotExpanded=false;coverOpen=false;}
  questSlots[index]=settled.slot;
 });
 questSlot=questSlots[activeKit];
 if(previousLevel!==fence.level){
  retimeSlots(questSlots,questWalls,tickSpeed(fence.level),now);
  refreshFenceSpeed();
  renderMenuScreen();
  while(questSlots.length<fence.questCapacity){questSlots.push(null);questWalls.push(Date.now());}
  registerPacks(fence.packs);ensureWorkspaces(workspaces,fence.kits);renderBag();
 }
}
function saveRecord(workshop=state,slots=questSlots,progress=fence,treasure=fenceTreasure){
 rememberViewport();
 const packIds=workshop.stage==='construction'?[...progress.kits[activeKit]]:workshop.packIds;
 return {...workshop,...(lesson?{lesson}:{}),packIds,activeKit,workspaces:workspaceRecords(workspaces,activeKit),
    bests,fortressLevels,saveId,tuning,pointsVersion:1,questWalls:slots.map((q,i)=>q===questSlots[i]?questWalls[i]:Date.now()),questSlots:slots,fence:progress,fenceTreasure:treasure};
}
// Prevent a quest still running in another tab from overwriting a new save.
function writeSave(record,backup=false){
  saveFile.write(record,backup);
}
function save(){if(replacingSave)return false;bankReturnedQuest();try{writeSave(saveRecord());return true;}catch{toast('Could not save changes on this device.');return false;}}
function treasureMarkup(value){
  return `<span class="treasure-count" aria-label="${Number(value)} treasure">${attributeIcon('treasure')} ${glyphValue(value)}</span>`;
}
function scoreMarkup(totals){return Object.entries(ATTRIBUTES).filter(([key])=>['sword','sprint','exfil'].includes(key)).map(([key,a])=>`<span class="score score-${key}" aria-label="${a.label}: ${totals[key]||0}">${attributeIcon(key)}<b style="color:${glyphTint(key)}">${glyphValue(totals[key]||0)}</b></span>`).join('');}
function riskPercent(chance){
  const percent=Math.round(chance*100);
  return (percent===100&&chance<1?'>99':percent===0&&chance>0?'<1':percent)+'%';
}
const riskLabel=chance=>riskPercent(chance)+' Exfil failure';
function updateControls(){
  const extra=extraAvailable(state);
  const bagCount=state.stage==='construction'?kitCount(fence.kits[activeKit],session.adventurer):state.bag.length;
  const first=state.stage==='construction';
  const missingKit=first&&!kitHasExfil(fence.kits[activeKit],session.adventurer);
  const rewards=result.loops.flatMap(l=>l.rewards);
  const missingExfil=first?missingKit:!hasExfil(result);
  const missingSneak=!first&&!rewards.some(r=>attackGlyph(r.attribute));
  $('draw-warnings').innerHTML=(missingExfil?warning('exfil'):'')+(missingSneak?warning('sword'):'');
  $('workshop-summary').innerHTML=kitMarkup(activeKit);
  $('loops-toggle').style.setProperty('--accent',specialties[session.adventurer].accent);
  $('loops-toggle').classList.add('kit-summary');
  validGhost=!!state.hand&&legalGhost(state);
  const locked=!!state.committedAt;
  const last=!!state.awaitingCommit||(!extra&&!!state.hand&&!state.bag.length);
  const commit=$('extra-commit');
  commit.hidden=!extra;
  commit.disabled=locked||(state.hand?!validGhost:!state.board.length);
  $('bag-place').classList.toggle('extra-draw',extra);
  $('bag-place').disabled=pointer?.source===$('bag-place')?false:locked||missingKit||(!last&&!extra&&!bagCount&&!state.hand)||(!!state.hand&&!validGhost);
  $('bag-place').setAttribute('aria-label',last?'Commit final tile':`Bag, ${bagCount} ${bagCount===1?'tile':'tiles'}`);
  $('bag-place').dataset.mode=last?'place':'bag';
  $('bag-place').innerHTML=last?'<strong>Commit</strong>':`<svg class="bag-drag-chevron" viewBox="0 0 20 10" aria-hidden="true"><path d="M2 8 L10 2 L18 8" fill="none" stroke="currentColor" stroke-width="2.5"/></svg><strong>Bag · ${bagCount}</strong><small>DRAG</small>`;
  if(extra){
    const penalty=n=>'Avg Alert +'+glyphValue(100*EXTRA_ALERT_CHANCE*n)+'%';
    const next=penalty(state.extraDraws+1);
    commit.querySelector('small').textContent=penalty(state.extraDraws);
    $('bag-place').setAttribute('aria-label','Extra draw, '+next);
    $('bag-place').querySelector('strong').textContent=state.extraPool.length===1?'Blank tile':'Extra draw';
    const odds=document.createElement('span');
    odds.className='extra-risk';odds.textContent=next;
    $('bag-place').querySelector('strong').after(odds);
  }
  $('trash-tile').disabled=locked||!state.hand;

  renderQuest();
  $('board').setAttribute('aria-label',`Circuit grid. ${state.hand?'Ghost at '+state.hand.x+', '+state.hand.y+'.':'Cursor at '+cursor.x+', '+cursor.y+'.'}`);
}
function refresh(){
  state=session.state;renderBag();result=analyze(circuitTiles(state));constrainView();save();
  traces=result.loops.map(circuitBeats);
  renderCircuitPreview();renderWorkspace();updateControls();
}
function renderCircuitPreview(){
  $('circuits').replaceChildren();
  const {totals:total60,rows}=previewAfterSeconds(result.loops,60,tickSpeed(fence.level),session.adventurer,state);
  if(state.stage!=='construction'){
    const header=document.createElement('div');header.className='preview-header';
    header.innerHTML='<span>Loop</span><span>Bonuses / Per lap</span><span>60s</span>';
    $('circuits').append(header);
  }
  const list=document.createElement('div');list.className='preview-loops';
  const totalLap={sword:0,sprint:0,exfil:0};
  rows.forEach(({loop,rank,lap,earned})=>{
    for(const key of Object.keys(totalLap))totalLap[key]=roundPoints(totalLap[key]+(lap[key]||0));
    const row=document.createElement('div');row.className='preview-row';
    row.innerHTML=`${loopLabel(rank)}<div class="preview-bonuses"><div class="preview-sequence">${loop.rewards.map(reward=>badge(reward)).join('')}</div><div class="preview-lap" aria-label="Per lap">${scoreMarkup(lap)}</div></div><div class="preview-stats" aria-label="After 60 seconds">${scoreMarkup(earned)}</div>`;
    list.append(row);
  });
  if(state.stage!=='construction')$('circuits').append(list);
  if(state.stage!=='construction'){const total=document.createElement('div');total.className='preview-total';total.innerHTML=`<span>Total</span><div class="preview-total-lap" aria-label="Total per lap">${scoreMarkup(totalLap)}</div><div aria-label="Total after 60 seconds">${scoreMarkup(total60)}</div>`;$('circuits').append(total);}
  // Align to the widest displayed value per attribute, not an oversized fixed cell.
  for(const key of ['sword','sprint','exfil']){
    const values=[total60[key],totalLap[key],...rows.flatMap(row=>[row.lap[key],row.earned[key]])];
    const characters=Math.max(1,...values.map(value=>glyphValue(value||0).length));
    $('circuits').style.setProperty(`--${key}-width`,`${Math.min(7,characters)}ch`);
  }
}
const ends = [[.5,0],[1,.5],[.5,1],[0,.5]];
function wirePath(c, pair, x, y, size) {
  const [a,b] = pair, [ax,ay] = ends[a], [bx,by] = ends[b];
  c.beginPath(); c.moveTo(x+ax*size,y+ay*size);
  if ((a+2)%4===b) c.lineTo(x+bx*size,y+by*size);
  else c.quadraticCurveTo(x+size/2,y+size/2,x+bx*size,y+by*size);
}
const markerFlashes=new WeakMap();
const shineMs=650;
function withMarkerShine(action){
  const count=session.state.claimedMarkers?.length??0;
  if(!action())return false;
  const board=session.state;
  if(!reducedMotion&&board.claimedMarkers?.length>count){
    const flashes=markerFlashes.get(board)??new Map();
    const now=performance.now();
    for(const index of board.claimedMarkers.slice(count))flashes.set(index,now);
    markerFlashes.set(board,flashes);
    $('bag-place').animate([
      {boxShadow:'0 0 0 transparent',filter:'brightness(1)'},
      {boxShadow:'0 0 22px #fff',filter:'brightness(1.8)',offset:.18},
      {boxShadow:'0 0 0 transparent',filter:'brightness(1)'}
    ],shineMs);
  }
  return true;
}
function drawBrockMarkers(c,time){
  const flashes=markerFlashes.get(state);
  BROCK_MARKERS.forEach(([x,y],index)=>{
    const claimed=state.claimedMarkers?.includes(index);
    const start=flashes?.get(index);
    const t=start===undefined?1:Math.max(0,(time-start)/shineMs);
    if(claimed&&t>=1)return;
    const copper=specialties.Brock.accent;
    c.save();c.translate((x+.5)*SIZE,(y+.5)*SIZE);
    c.beginPath();c.arc(0,0,25,0,2*Math.PI);
    if(claimed){
      c.globalAlpha=Math.min(1,(1-t)/.82);
      c.shadowColor='#fff';c.shadowBlur=24;
      c.fillStyle='#fff';c.fill();
    }else{
      c.globalAlpha=.72;
      c.fillStyle=copper+'55';c.fill();
      c.lineWidth=2;c.strokeStyle=copper;c.stroke();
    }
    c.strokeStyle=claimed?'#fff':copper;
    c.save();c.rotate(-Math.PI/4);
    c.beginPath();c.roundRect(-17,-10,34,20,4);
    c.fillStyle='#201a17d9';c.fill();
    c.lineWidth=2;c.stroke();c.restore();
    c.beginPath();c.moveTo(-6,0);c.lineTo(6,0);c.moveTo(0,-6);c.lineTo(0,6);
    c.lineWidth=3;c.stroke();
    c.restore();
  });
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
const flowerControl=.74;
function drawNightshade(c,tile,size,analysis){
 const lit=[0,1,2,3].some(p=>analysis.activePorts.has([tile.x,tile.y,p].join(',')));
 c.save();c.translate((tile.x+.5)*size,(tile.y+.5)*size);
 c.scale(size/76,size/76);
 c.beginPath();c.roundRect(-35,-35,70,70,10);
 c.fillStyle=lit?'#743564':'#382642';
 if(lit){c.shadowColor='#ff71ba';c.shadowBlur=19*c.getTransform().a}
 c.fill();c.lineWidth=lit?3.2:1.8;c.strokeStyle=lit?'#ffbada':'#b7749d';c.stroke();c.shadowBlur=0;
 const cell=cellsOf(tile)[0];
 for(const pair of cell.pairs){
  const active=analysis.activePorts.has([tile.x,tile.y,pair[0]].join(','));
  const [[ax,ay],[bx,by]]=pair.map(p=>ends[p].map(v=>v*76-38));
  c.beginPath();c.moveTo(ax,ay);c.bezierCurveTo(ax*flowerControl,ay*flowerControl,bx*flowerControl,by*flowerControl,bx,by);
  c.lineWidth=active?5:3.2;c.strokeStyle=active?'#acffe2':lit?'#e5a3d1':'#ad84a8';c.stroke();
  for(const p of pair){
   c.fillStyle=c.strokeStyle;c.beginPath();c.arc(ends[p][0]*76-38,ends[p][1]*76-38,2.6,0,Math.PI*2);c.fill()
  }
 }
 c.scale(.82,.82);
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
 c.fillStyle=lit?'#ffecfb':'#cd76b0';c.fill();
 c.strokeStyle=lit?'#ffaad4':'#ea94c4';c.lineWidth=1.5;c.stroke();
 for(let i=0;i<5;i++){c.rotate(Math.PI*2/5);c.beginPath();c.moveTo(0,-7);c.lineTo(0,-15);c.strokeStyle=lit?'#ff76ba':'#944273';c.lineWidth=2.5;c.stroke()}
 c.beginPath();c.arc(0,0,6.6,0,Math.PI*2);c.fillStyle=lit?'#ffe182':'#f2c88f';c.fill();c.strokeStyle='#471533';c.lineWidth=2.6;c.stroke();c.restore();
}
function drawTile(c, tile, size, analysis = {}, ghost = false, invalid = false, pulse = 0) {
  if(tile.nightshade)return drawNightshade(c,tile,size,analysis);
  const cells = cellsOf(tile), vertical = tile.rotation%2;
  c.save(); c.globalAlpha = ghost ? .65 : 1;
  const active = analysis.enabledTiles?.has(tile.id);
  const hue = GLYPHS[tile.attribute]?.color;
  const surface = invalid ? '#60393c' : '#283c42';
  c.beginPath();
  c.roundRect(tile.x*size+3,tile.y*size+3,(vertical||tile.cross?1:2)*size-6,(vertical?2:1)*size-6,9);
  const background=active?`color-mix(in srgb, ${hue} ${13+16*pulse}%, ${surface})`:surface;
  c.fillStyle = background;
  c.fill();
  c.strokeStyle = ghost ? (invalid?'#f58b8b':'#a8e4c5') : '#52696d';
  c.lineWidth=1.3;
  if(active){
    c.strokeStyle=hue;
    c.lineWidth=1.7+pulse;
    c.shadowColor=hue;
    c.shadowBlur=(6+6*pulse)*c.getTransform().a;
  }
  c.stroke();
  c.shadowBlur=0;
  if(!tile.cross){
    c.setLineDash([3,4]);c.strokeStyle='#4b6063';c.lineWidth=1;
    c.beginPath();
    if(vertical){c.moveTo(tile.x*size+8,(tile.y+1)*size);c.lineTo((tile.x+1)*size-8,(tile.y+1)*size);}
    else{c.moveTo((tile.x+1)*size,tile.y*size+8);c.lineTo((tile.x+1)*size,(tile.y+1)*size-8);}
    c.stroke();c.setLineDash([]);
  }
  for (const cell of cells) {
    const x = (tile.wrap&&cell.x<tile.x?cell.x+WRAP_WIDTH:cell.x)*size, y = cell.y*size, end=longEnd(cell);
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
      if(alternate){c.strokeStyle=background;c.lineWidth=3;c.stroke();}
    }
    for(let p=0;p<4;p++){
      if(end?.alternate && p===end.port)continue;
      const [ex,ey]=ends[p],status=wireState(cell,cell.pairs.findIndex(pair=>pair.includes(p)),analysis);
      c.beginPath();c.arc(x+ex*size,y+ey*size,2.5,0,Math.PI*2);c.fillStyle=strandColor(status);c.fill();
    }
    if(end?.flow)arrowhead(c,end,wireState(cell,cell.primary,analysis).active,x,y,size);
  }
  // The shared edge is the tile's exact center and always lies on its long wire.
  const bx=(tile.x+((vertical||tile.cross) ? .5 : 1))*size, by=(tile.y+(vertical?1:.5))*size;
  if(!tile.blank)drawAttributeBadge(c,tile.attribute,tile.value,bx,by,background,size);
  c.restore();
}
let selectedPack=null,packDrag=null;
function kitMarkup(index){
 const name=adventurerName(index),ids=fence.kits[index];
 return kitSummary(name,kitCount(ids,name),averagePackLevel(ids),fortressLevels[name]);
}
function renderBag(){
 if(packDrag)endPackDrag({pointerId:packDrag.id},true);
 const banner=$('specialty'),name=adventurerName(activeKit),specialty=specialties[name];
 banner.style.setProperty('--accent',specialty.accent);
 banner.querySelector('strong').textContent=name+' '+specialty.title.replace(/^The /,'the ');
 banner.querySelector('span').textContent=specialty.effect;
 const preview=$('craft-bag');
 const ready=state.stage==='construction';
 if(ready){
  preview.hidden=false;
  $('craft-bag-packs').replaceChildren(...fence.kits[activeKit].map(id=>createPackCard(kitPack(id,session.adventurer),drawTile)));
 }else if(!preview.hidden){
  preview.hidden=true;
  $('craft-bag-packs').replaceChildren();
  // Grow downward without shifting the board under the first drag.
  if(pointer?.drawn)resize({anchorTop:true});
 }

 const card=(pack,slot,kit)=>createPackCard(pack,drawTile,{
  area:slot===undefined?'Stash':adventurerName(kit)+' slot '+(slot+1),slot,kit,selected:selectedPack===pack.id
 });
 const rows=fence.kits.map((ids,index)=>{
  const row=document.createElement('section');
  const locked=kitLocked(workspaces[index]);
  row.className=locked?'kit-row bag-locked':'kit-row';
  const open=openKits.has(index),name=adventurerName(index);
  row.style.setProperty('--accent',specialties[name].accent);

  row.innerHTML=`<div class="kit-head">
    <button class="venture-heading kit-summary" data-toggle-kit="${index}" aria-controls="kit-${index}" aria-expanded="${open}">
      ${kitMarkup(index)}<span class="chevron" aria-hidden="true">⌄</span>
    </button>
   </div><div id="kit-${index}" class="pack-grid" aria-label="${name}'s equipped packs" ${open?'':'hidden'}></div>`;
  if(open)row.lastElementChild.append(...ids.map((id,i)=>{
   const item=card(kitPack(id,name),i,index);
   item.disabled=locked;
   return item;
  }));
  return row;
 });
 $('bag-content').replaceChildren(...rows);
 const inventory=sortedInventory(fence);
 const order=fence.inventorySort??'Value';
 $('inventory-sort-label').textContent=order;
 $('inventory-sort').setAttribute('aria-label',`Sort Stash by ${order}, ascending`);
 $('inventory-heading').textContent=`Stash ${inventory.length}/${fence.inventoryCapacity}`;
 const empty=Array.from({length:Math.max(0,fence.inventoryCapacity-inventory.length)},()=>{
  const slot=document.createElement('div');
  slot.className='pack-empty';
  slot.setAttribute('aria-label','Empty Stash slot');
  return slot;
 });
 $('pack-inventory').replaceChildren(...inventory.map(p=>card(p)),...empty);
}
$('inventory-sort').addEventListener('click',()=>{
 const index=INVENTORY_SORTS.indexOf(fence.inventorySort??'Value');
 fence.inventorySort=INVENTORY_SORTS[(index+1)%INVENTORY_SORTS.length];
 save();
 renderBag();
});
function dropTarget(g){
 const target=document.elementFromPoint(g.x,g.y);
 return target?.closest(g.spare?'[data-slot]:enabled,#invest-pack:enabled':'[data-slot]:enabled');
}
function trackDrag(){
 const g=packDrag;
 if(!g?.moved)return;
 const view=$('outfit-view'),bounds=view.getBoundingClientRect();
 const edge=48*frame.scale;
 if(g.y<bounds.top+edge)view.scrollTop-=12;
 else if(g.y>bounds.bottom-edge)view.scrollTop+=12;
 const target=dropTarget(g);
 if(target!==g.target){
  g.target?.classList.remove('drop-target');
  target?.classList.add('drop-target');
  const investing=target?.id==='invest-pack'||g.target?.id==='invest-pack';
  g.target=target;
  if(investing)renderInvestment();
 }
 g.frame=requestAnimationFrame(trackDrag);
}
$('bag-builder').addEventListener('pointerdown',e=>{
 const card=e.target.closest('[data-pack]');if(!card||packDrag||e.button!==0||card.disabled)return;
 packDrag={id:e.pointerId,pack:Number(card.dataset.pack),card,spare:card.dataset.slot===undefined,x:e.clientX,y:e.clientY,moved:false};
 card.setPointerCapture(e.pointerId);
 if(!packDrag.spare)$('invest-pack').disabled=true;
});
$('bag-builder').addEventListener('pointermove',e=>{
 const g=packDrag;if(!g||g.id!==e.pointerId)return;
 if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>8){
  g.moved=true;g.card.classList.add('dragging');
  g.preview=createPackCard(packById(g.pack),drawTile);g.preview.classList.add('pack-drag');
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
 if(kitLocked(workspaces[source])||kitLocked(workspaces[target.dataset.kit]))return;
 const next=structuredClone(fence);
 if(equipPack(next,id,Number(target.dataset.kit),Number(target.dataset.slot)))applyTrade(next,fenceTreasure);
}
function investPack(id){
 syncQuest();
 const next=retirePack(fence,id);
 if(next)applyTrade(next,fenceTreasure);
}
function endPackDrag(e,cancel=false){
 const g=packDrag;if(!g||g.id!==e.pointerId)return;packDrag=null;
 $('invest-pack').disabled=false;
 if(g.card.hasPointerCapture(e.pointerId))g.card.releasePointerCapture(e.pointerId);
 cancelAnimationFrame(g.frame);g.target?.classList.remove('drop-target');
 if(g.target?.id==='invest-pack')renderInvestment();
 g.preview?.remove();g.card.classList.remove('dragging');
 if(cancel||!g.moved)return;
 g.x=e.clientX;g.y=e.clientY;
 const target=dropTarget(g);
 if(target?.id==='invest-pack')investPack(g.pack);
 else if(target)equip(g.pack,target);
}
$('bag-builder').addEventListener('pointerup',e=>endPackDrag(e));
$('bag-builder').addEventListener('pointercancel',e=>endPackDrag(e,true));
$('bag-builder').addEventListener('lostpointercapture',e=>endPackDrag(e,true));
$('invest-pack').onclick=()=>{if(selectedPack!==null)investPack(selectedPack);};
$('bag-builder').addEventListener('click',e=>{
 const heading=e.target.closest('[data-toggle-kit]');
 if(heading){
  const index=Number(heading.dataset.toggleKit);
  if(openKits.has(index))openKits.delete(index);
  else openKits.add(index);
  renderBag();
  $('bag-content').querySelector(`[data-toggle-kit="${index}"]`)?.focus({preventScroll:true});
  return;
 }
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
function resize({anchorTop=false}={}){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const first=!width,oldW=width,oldH=height;width=canvas.clientWidth;height=canvas.clientHeight;
  const dpr=(devicePixelRatio||1)*frame.scale;canvas.width=width*dpr;canvas.height=height*dpr;
  if(first)home();
  else{
    camera.x+=(width-oldW)/2;
    if(!anchorTop)camera.y+=(height-oldH)/2;
    constrainView();
  }
}
function wrapping(){
  return state.wrap||(state.stage==='construction'&&session.adventurer==='Willa');
}
function constrainView(){
  if(!width||!height)return;
  if(wrapping()){
    const step=SIZE*camera.zoom;
    // Follow the nearest repeated copy without constraining horizontal travel.
    const nearest=t=>({...t,wrap:false,x:t.x+WRAP_WIDTH*Math.round((width/2-camera.x-step*(t.x+.5))/(WRAP_WIDTH*step))});
    if(state.hand){
      const copy=nearest(state.hand);
      state.hand.x=copy.x;
      camera=keepGhostVisible(copy,camera,width,height,SIZE);
    }else{
      const copies=(state.board.length?state.board:[{x:0,y:0,patterns:[1,1],rotation:0}]).map(nearest);
      camera.y=keepTilesVisible(copies,camera,width,height,SIZE).y;
    }
    return;
  }
  camera=state.hand?keepGhostVisible(state.hand,camera,width,height,SIZE):keepTilesVisible(state.board,camera,width,height,SIZE);
}
function home(){camera.x=width/2-SIZE*camera.zoom/2;camera.y=height/2-SIZE*camera.zoom/2;cursor={x:0,y:0};constrainView();}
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
  drawReward(ctx,reward);ctx.restore();
}
// Keep new rewards in the save until Continue or Escape, even across reloads.
let showingUnlock=false;
function presentUnlock(){
 if(showingUnlock||pointer||packDrag||document.hidden||!$('app-menu').hidden||document.querySelector('dialog[open]'))return;
 showingUnlock=true;
 showUnlockDialog($('unlock'),fence.pendingUnlocks[0],drawTile);
}
$('unlock').onclose=()=>{
 showingUnlock=false;
 fence.pendingUnlocks.shift();
 save();
};
const renderLesson=lesson&&tutorial.tutorialDialog(drawTile,action=>{
 tutorial.turnPage(lesson,action);
 if(!lesson.current){
  questWalls=tutorial.resumeClocks(questWalls,lesson.pausedAt,Date.now());
  questWall=questWalls[activeKit];
  delete lesson.pausedAt;
  delete lesson.view;
 }
 renderLesson(lesson,fence.offers);
 save();
});
function presentLesson(now){
 if(lesson.skipped||$('tutorial').open||pointer||packDrag||document.hidden||!$('app-menu').hidden)return;
 const id=tutorial.nextLesson(lesson,{view:currentView,placed:state.board.length,loops:result.loops.length,ready:workshopComplete(state),slots:questSlots});
 if(!id||document.querySelector('dialog[open]'))return;
 if(review&&id==='fence'&&currentView!=='outfit')setView('outfit');
 lesson.current=id;
 lesson.pausedAt??=now;
 lesson.view=currentView;
 renderLesson(lesson,fence.offers);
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
function drawFrame(time) {
  const clockNow=lesson?.pausedAt??Date.now();syncQuest(clockNow);
  if(lesson)presentLesson(clockNow);
  if(fence.pendingUnlocks?.length)presentUnlock();
  animateTracks(clockNow);
  updateIllustration();
  if(currentView!=='venture'||workshopComplete(state)){
    lastTraceFrame=undefined;
    requestAnimationFrame(drawFrame);
    return;
  }
  const dpr=(window.devicePixelRatio||1)*frame.scale;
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
  const bubbles=[], dots=[], pulses=new Map();
  const tickMs=circuitTickMs(result.loops,tickSpeed(fence.level),session.adventurer);
  if(lastTraceFrame!==undefined&&!lesson?.current)traceBeat+=(time-lastTraceFrame)/tickMs;
  lastTraceFrame=time;
  if(tracing && !reducedMotion) for(const beats of traces) {
    const beat=beats[Math.floor(traceBeat)%beats.length];
    if(!beat)continue;
    const {reward,segments}=beat;
    const fraction=traceBeat%1,progress=fraction*segments.length,t=progress%1;
    const {from:[x,y,a],to:[,,b],nightshade}=segments[Math.floor(progress)],[ax,ay]=ends[a],[bx,by]=ends[b];
    if(reward){
      const [rx,ry,port]=segments[0].from,[dx,dy]=ends[port];
      const age=fraction*tickMs;
      bubbles.push({reward,x:(rx+dx)*SIZE,y:(ry+dy)*SIZE,age:Math.max(age,bubbleDuration*fraction)});
      const pulse=Math.max(0,1-age/Math.min(320,tickMs));
      pulses.set(reward.id,Math.max(pulses.get(reward.id)||0,pulse));
    }
    const straight=(a+2)%4===b;
    const u=1-t;
    function position(start,end){
      if(straight)return u*start+t*end;
      if(nightshade)return .5+u*u*(u+3*t*flowerControl)*(start-.5)+t*t*(t+3*u*flowerControl)*(end-.5);
      return u*u*start+u*t+t*t*end;
    }
    dots.push([(x+position(ax,bx))*SIZE,(y+position(ay,by))*SIZE]);
  }
  const field=state.field??(session.adventurer==='Vesper'&&state.stage==='construction'?PINWHEEL:null);
  if(field){
    for(const cross of crossingsInView(field,left,top,right,bottom)){
      drawTile(ctx,cross,SIZE,result,false,false,pulses.get(cross.id));
    }
  }
  const repeat=wrapping();
  const first=repeat?Math.floor((left+3)/WRAP_WIDTH):0,last=repeat?Math.floor((right+4)/WRAP_WIDTH):0;
  const visibleTile=tile=>repeat?{...tile,x:wrapX(tile.x)}:tile;
  for(let copy=first;copy<=last;copy++){
    ctx.save();ctx.translate(copy*WRAP_WIDTH*SIZE,0);
    if(repeat){
      ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#8bc7bd';ctx.setLineDash([9,7]);
      ctx.beginPath();ctx.moveTo(-4*SIZE,top*SIZE);ctx.lineTo(-4*SIZE,bottom*SIZE);ctx.stroke();ctx.restore();
    }
    for(const tile of state.board)drawTile(ctx,visibleTile(tile),SIZE,result,false,false,pulses.get(tile.id));
    for(const [px,py] of dots){
      ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fillStyle='#f1ffe5';ctx.shadowColor='#a8e4c5';ctx.shadowBlur=9;ctx.fill();ctx.shadowBlur=0;
    }
    if(!state.board.length)drawStartMarker(ctx,validGhost);
    if(state.hand)drawTile(ctx,visibleTile(state.hand),SIZE,{},true,!validGhost);
    else if(canvas.matches(':focus-visible')&&!state.committedAt){ctx.strokeStyle='#a8e4c5';ctx.lineWidth=2;ctx.strokeRect((repeat?wrapX(cursor.x):cursor.x)*SIZE+3,cursor.y*SIZE+3,SIZE-6,SIZE-6);}
    if(session.adventurer==='Brock')drawBrockMarkers(ctx,time);
    bubbles.forEach(drawBonusBubble);
    ctx.restore();
  }
  ctx.restore();requestAnimationFrame(drawFrame);
}
function rotate(pivot){if(pointer||state.committedAt)return;if(rotateGhost(session,pivot))refresh();}
function place(){
  if(pointer||!withMarkerShine(()=>placeGhost(session)))return;
  refresh();
  if(workshopComplete(state))setView('venture');
}
function undo(){cancelPointer();if(undoWorkshop(session)){refresh();}}
function beginBoard(e){
  if(e.button!==0||pointer||document.querySelector('dialog[open]'))return;
  canvas.focus({preventScroll:true});const cell=eventCell(e);cursor=cell;
  const ghost=state.hand&&contains(state.hand,cell);
  if(ghost&&state.wrap)state.hand.x+=WRAP_WIDTH*Math.round((cell.x-state.hand.x)/WRAP_WIDTH);
  const mode=ghost?'ghost':'pan';
  pointer={id:e.pointerId,source:canvas,mode,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,started:performance.now(),moved:false,offset:ghost?{x:cell.x-state.hand.x,y:cell.y-state.hand.y}:null};
  canvas.setPointerCapture(e.pointerId);
}
function beginBag(e){
  const empty=state.stage!=='construction'&&!state.bag.length&&!extraAvailable(state);
  if(empty&&!pointer){suppressBagClick=false;return;}
  if(e.button!==0||pointer||state.committedAt||empty||(state.hand&&!legalGhost(state)))return;
  suppressBagClick=true;
  pointer={id:e.pointerId,source:$('bag-place'),mode:'bag',x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};
  $('bag-place').setPointerCapture(e.pointerId);
}
function drawAt(position){
 const stash=state.stage==='construction'&&session.adventurer==='Sylvie'?spares(fence):[];
 return withMarkerShine(()=>drawNextTile(session,fence.kits[activeKit],position,Math.random,stash));
}
function movePointer(e){
  if(!pointer||pointer.id!==e.pointerId)return;
  const g=pointer,dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(Math.hypot(dx,dy)>8)g.moved=true;
  if(g.mode==='bag'&&g.moved&&inBoard(e)){
    const first=state.stage==='construction';
    if(drawAt(eventCell(e))){
      state=session.state;g.mode='ghost';g.drawn=true;g.recorded=true;g.offset={x:0,y:0};
      if(!first)state.hand=clampGhostPosition(state.hand,camera,width,height,SIZE);
      refresh();
    }
  } else if(g.mode==='ghost'&&g.moved){
    const cell=eventCell(e),candidate=clampGhostPosition({...state.hand,x:cell.x-g.offset.x,y:cell.y-g.offset.y},camera,width,height,SIZE);
    if(candidate.x!==state.hand.x||candidate.y!==state.hand.y){if(!g.recorded){remember(session);g.recorded=true;}state.hand=candidate;save();updateControls();}
  } else if(g.mode==='pan'&&g.moved){camera.x+=(e.clientX-g.lastX)/frame.scale;camera.y+=(e.clientY-g.lastY)/frame.scale;constrainView();}
  g.lastX=e.clientX;g.lastY=e.clientY;
}
function endPointer(e){
  if(!pointer||pointer.id!==e.pointerId)return;
  const g=pointer;pointer=null;
  if(g.source.hasPointerCapture(e.pointerId))g.source.releasePointerCapture(e.pointerId);
  if(g.mode==='ghost'&&!g.moved&&!g.drawn){rotate({x:state.hand.x+g.offset.x,y:state.hand.y+g.offset.y});}
  else if(g.mode==='ghost'){save();updateControls();}
  else if(g.mode==='pan'&&g.moved)save();
}
function cancelPointer(){if(!pointer)return;const g=pointer;pointer=null;if(g.id!==undefined&&g.source?.hasPointerCapture(g.id))g.source.releasePointerCapture(g.id);save();updateControls();}
canvas.addEventListener('pointerdown',beginBoard);
$('bag-place').addEventListener('pointerdown',beginBag);
$('bag-place').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))suppressBagClick=false;});
for(const element of [canvas,$('bag-place')]){
  element.addEventListener('pointermove',movePointer);element.addEventListener('pointerup',endPointer);
  element.addEventListener('pointercancel',()=>{cancelPointer();suppressBagClick=false;});element.addEventListener('lostpointercapture',()=>{if(pointer?.source===element){cancelPointer();suppressBagClick=false;}});
}
$('bag-place').addEventListener('click',e=>{
  if(suppressBagClick){suppressBagClick=false;return;}
  if(state.awaitingCommit||(!extraAvailable(state)&&!state.bag.length&&state.hand)){place();return;}
  if(e.detail===0){if(drawAt(screenToCell(width/2,height/2))){state=session.state;constrainView();refresh();}}
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();if(pointer)return;const r=canvas.getBoundingClientRect();const p=localPoint(e.clientX,e.clientY,r,frame.scale);zoom(Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});
canvas.addEventListener('keydown',e=>{
  if(state.committedAt||pointer)return;
  const moves={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};
  if(moves[e.key]){e.preventDefault();if(pointer)return;
    const [dx,dy]=moves[e.key];
    if(state.hand){const next=clampGhostPosition({...state.hand,x:state.hand.x+dx,y:state.hand.y+dy},camera,width,height,SIZE);if(next.x!==state.hand.x||next.y!==state.hand.y){remember(session);state.hand=next;refresh();}}
    else{cursor.x+=dx;cursor.y+=dy;}
  }
  if(e.key==='Enter'&&state.hand){e.preventDefault();place();}
});
function embark(){
  const prepared=prepareExpedition(state,questSlot,result,undefined,fence.kits[activeKit],tickSpeed(fence.level),adventurerName(activeKit),fortressLevels[session.adventurer]);if(!prepared)return;
  try{
    const slots=[...questSlots];slots[activeKit]=prepared.slot;
    writeSave(saveRecord(prepared.workshop,slots));
  }catch{toast('Could not save this expedition. Free up browser storage and try again.');return;}
  // The active save already contains the snapshot. Archive only after that
  // write succeeds, and never let archive failures block an expedition.
  try{
    const raw=localStorage.getItem(ARCHIVE),builds=raw?JSON.parse(raw):[];
    if(Array.isArray(builds)){
      builds.push({...prepared.slot.snapshot,committedAt:prepared.slot.committedAt});
      localStorage.setItem(ARCHIVE,JSON.stringify(builds));
    }
  }catch{/* Optional archive unavailable. */}
  questSlot=prepared.slot;session.state=prepared.workshop;session.history=[];state=session.state;
  questWall=Date.now();questWalls[activeKit]=questWall;slotExpanded=false;craftExpanded=false;home();refresh();setView('venture');
}
window.addEventListener('blur',()=>{cancelPointer();});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelPointer();save();}else syncQuest();});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){cancelPointer();}
  if(document.querySelector('dialog[open]')||currentView!=='venture'||workshopComplete(state)||e.defaultPrevented)return;
  if(e.key.toLowerCase()==='r'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();rotate();}
  if(e.key==='Home'){e.preventDefault();home();}
  if(e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)){e.preventDefault();undo();}
});
$('trash-tile').onclick=()=>{
  if(pointer||!discardGhost(session))return;
  refresh();
  if(workshopComplete(state))setView('venture');
  else $('bag-place').focus({preventScroll:true});
};
$('extra-commit').onclick=place;
$('origin').onclick=home;$('zoom-in').onclick=()=>zoom(1.2);$('zoom-out').onclick=()=>zoom(1/1.2);
function confirm(title,action,description){closeMenu();cancelPointer();$('confirm-title').textContent=title;$('confirm-description').textContent=description??(title.startsWith('Abandon')?'This frees the quest slot. Your workshop stays intact.':'This replaces only the workshop. Your quest slot continues unchanged.');confirmAction=action;$('confirm-dialog').showModal();}
$('cancel-confirm').onclick=()=>$('confirm-dialog').close();$('accept-confirm').onclick=()=>{$('confirm-dialog').close();confirmAction();};
function coverScuttle(open=false){
 $('scuttle-cover').hidden=open;
 $('scuttle-open').hidden=!open;
}
$('scuttle-cover').onclick=()=>{
 coverOpen=false;renderAction();coverScuttle(true);
};
$('close-scuttle').onclick=()=>coverScuttle();
$('scuttle').onclick=()=>{
 if($('scuttle-open').hidden||!discardWorkshop(session,fence.kits[activeKit]))return;
 coverScuttle();state=session.state;home();refresh();setView('venture');
};

function startTunedSave(draft){
  const values=validateTuning(draft);
  if(!values||!$('tuning-dialog').open)return;
  confirm('Start a new save?',()=>{
    try{
      // Generate the first Fence offers on reload, after reading the new tuning.
      writeSave({...freshState(),lesson:tutorial?.lessonForSave(null,review),pointsVersion:1,tuning:values,saveId:crypto.getRandomValues(new Uint32Array(4)).join('-')},true);
    }catch{
      $('tuning-dialog').close();
      toast('Could not start a new save. Reload and check device storage.');
      return;
    }
    replacingSave=true;
    location.reload();
  },'This replaces your current puzzle, quests, packs, upgrades and treasure with a fresh game using these settings.');
}
$('tuning-sheet').onload=()=>{
  $('tuning-sheet').contentWindow.connectGame?.(DEFAULT_TUNING,tuning,startTunedSave);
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
 if(section==='packs')drawGuideTiles($('guide-list'),drawTile);
 $('guide-list').scrollTop=0;
}
for(const button of $('guide-sections').children)button.onclick=()=>renderGuide(button.dataset.guide);
function renderMenuScreen(){
 if($('help-dialog').open)renderGuide($('guide-sections').querySelector('[aria-pressed=true]').dataset.guide);
 if($('title-screen').open)$('campfire').innerHTML=campfire(fence.kits.length);
}
for(const [button,dialog] of [['open-help','help-dialog'],['open-title','title-screen']]){
 $(button).onclick=()=>{
  closeMenu();cancelPointer();
  $(dialog).showModal();
  renderMenuScreen();
 };
 $(dialog).onclose=()=>$('menu-toggle').focus();
}
$('open-tuning').onclick=()=>{
  closeMenu();
  cancelPointer();
  const sheet=$('tuning-sheet');
  if(!sheet.hasAttribute('src'))sheet.src='./tools/tuning.html';
  $('tuning-dialog').showModal();
};
$('tuning-dialog').onclose=()=>$('menu-toggle').focus();
function closeMenu(){ $('app-menu').hidden=true;$('menu-toggle').setAttribute('aria-expanded','false'); }
$('menu-toggle').onclick=()=>{const open=$('app-menu').hidden;$('app-menu').hidden=!open;$('menu-toggle').setAttribute('aria-expanded',String(open));};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#app-menu, #menu-toggle'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();coverOpen=false;renderAction();}});
function renderWorkspace(){
 for(const [view,button] of [['outfit','show-fence'],['venture','show-quest']]){
  $(view+'-view').hidden=currentView!==view;
  $(button).setAttribute('aria-selected',String(currentView===view));
  $(button).tabIndex=currentView===view?0:-1;
 }
 renderWorkspaceSections();
}
function renderWorkspaceSections(){
 for(const [name,content] of [['fence','fence-content'],['bag','bag-content']]){
  $(name+'-toggle').setAttribute('aria-expanded',String(workspaceSections[name]));
  $(content).hidden=!workspaceSections[name];
 }
}
for(const name of Object.keys(workspaceSections))$(name+'-toggle').onclick=()=>{
 cancelPointer();workspaceSections[name]=!workspaceSections[name];renderWorkspaceSections();
};
function renderDetails(){
 const prepared=workshopComplete(state);
 const canPreview=!prepared&&state.stage!=='construction'&&result.loops.length>0;
 if(!canPreview)craftExpanded=false;
 $('craft-board').hidden=prepared;
 $('prepared-dock').hidden=!prepared;
 $('craft-preview').hidden=!prepared&&(rosterOpen||!craftExpanded);
 $('craft-preview').classList.toggle('prepared',prepared);
 $('preview-title').textContent=prepared?'Prepared':'Crafting';
 const kit=$('loops-toggle');
 kit.disabled=!rosterOpen&&!canPreview;
 kit.setAttribute('aria-controls',rosterOpen?'quest-slots':'craft-preview');
 kit.querySelector('.chevron').hidden=rosterOpen||!canPreview;
 if(rosterOpen){
  kit.removeAttribute('aria-expanded');
  kit.setAttribute('aria-label','Focus on '+session.adventurer);
 }else{
  kit.removeAttribute('aria-label');
  kit.setAttribute('aria-expanded',String(craftExpanded));
 }
 $('adventure-detail').hidden=rosterOpen||!slotExpanded;
 $('slot-toggle').disabled=rosterOpen||!questSlot?.loops.length;
 $('slot-toggle').setAttribute('aria-expanded',String(!rosterOpen&&slotExpanded));
}
function setView(view){
 coverScuttle();cancelPointer();syncQuest();currentView=view;coverOpen=false;closeMenu();
 if(view==='venture'&&!visitedVentures){
  rosterOpen=fence.kits.length>1;
  visitedVentures=true;
 }
 renderWorkspace();renderQuest();resize();
}
$('show-fence').onclick=()=>setView('outfit');
$('show-quest').onclick=()=>setView('venture');
const viewTabs=['show-fence','show-quest'];
viewTabs.forEach(id=>$(id).addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();
 const available=viewTabs.filter(id=>!$(id).disabled),position=available.indexOf(id);
 const next=e.key==='Home'?0:e.key==='End'?available.length-1:(position+(e.key==='ArrowRight'?1:available.length-1))%available.length;
 $(available[next]).click();$(available[next]).focus();
}));
$('slot-toggle').onclick=()=>{cancelPointer();slotExpanded=!slotExpanded;craftExpanded=false;coverOpen=false;renderQuest();};
$('loops-toggle').onclick=()=>{if(rosterOpen)return selectQuest(activeKit);cancelPointer();craftExpanded=!craftExpanded;slotExpanded=false;coverOpen=false;renderQuest();};
function renderAction(){
  const action=slotAction(questSlot);
  $('quest-detail').dataset.action=action.toLowerCase();
  if(action!==displayedAction){coverOpen=false;displayedAction=action;}
  const ready=workshopComplete(state);
  const blocked=action==='Embark'&&ready&&!hasExfil(result);
  $('embark-warning').hidden=!blocked;
  $('embark-warning').innerHTML=blocked?warning('exfil'):'';
  $('action-cover').parentElement.hidden=action==='Embark'&&!ready;
  const disabled=action==='Embark'&&(!ready||blocked);
  if(disabled)coverOpen=false;
  $('action-cover').textContent=action;$('quest-action').textContent=action;
  $('action-cover').setAttribute('aria-label',`Uncover ${action}`);
  $('action-cover').disabled=disabled;$('quest-action').disabled=disabled;
  $('action-cover').hidden=coverOpen;$('action-open').hidden=!coverOpen;
}
$('action-cover').onclick=()=>{coverScuttle();cancelPointer();const intended=displayedAction;syncQuest();if(intended!==displayedAction)return;coverOpen=true;renderAction();};
$('close-cover').onclick=()=>{coverOpen=false;renderAction();};
$('quest-action').onclick=()=>{
  const intended=displayedAction,wasOpen=coverOpen;syncQuest();
  if(!wasOpen||!coverOpen||slotAction(questSlot)!==intended)return;
  coverOpen=false;
  if(intended==='Embark')embark();
  else if(intended==='Exfil'){beginExfil(questSlot);save();updateControls();}
  else {questSlot=null;slotExpanded=false;save();updateControls();}
  renderAction();
};
function badge(action,dim=false){
  return `<span class="bonus-chip ${action.attribute}${dim?' dim':''}" aria-label="${attributeLabel(action.attribute,action.value)}">${attributeBadge(action.attribute,action.value)}</span>`;
}
function loopLabel(index){return `<div class="loop-label" aria-label="Loop ${index+1}"><span aria-hidden="true">LOOP</span><b aria-hidden="true">${index+1}</b></div>`;}
const questLoopRanks=new WeakMap();
const rosterIllustrations=new Map();
function loopRanks(q){
 if(!questLoopRanks.has(q.loops))questLoopRanks.set(q.loops,previewAfterSeconds(q.loops,60,tickSpeed(fence.level),q.adventurer,q).rows);
 return questLoopRanks.get(q.loops);
}
function updateIllustration(){
 const now=lesson?.pausedAt??Date.now();
 if(!rosterOpen)updateMeter($('portrait'),questSlot,now-questWall);
 else for(const [i,host] of Array.from($('quest-slots').children).entries()){
  updateMeter(host,questSlots[i],now-questWalls[i]);
 }
 renderIllustration({character:adventurerName(activeKit),activity:activity(session,questSlot),
  quest:questSlot,pendingMs:now-questWall,rankOrder:questSlot?loopRanks(questSlot).map(row=>row.index):[],now:performance.now()});
 if(rosterOpen)for(const [index,render] of rosterIllustrations){
  const slot=questSlots[index];
  render({character:adventurerName(index),activity:activity(workspaces[index],slot),
   quest:slot,pendingMs:now-questWalls[index],rankOrder:slot?loopRanks(slot).map(row=>row.index):[],now:performance.now()});
 }
}
function renderTracks(q){
  const ticks=[];
  for(let tick=Math.max(1,q.tick-3);tick<=(q.phase==='home'?q.tick:q.tick+24);tick++)ticks.push(tick);
  const windowMarkup=beats=>`<div class="track-window"><div class="playhead"></div><div class="beat-strip">${beats}</div></div>`;
  const ruler=`<div class="track-ruler"><div class="track-label-spacer"></div>${windowMarkup(ticks.map(tick=>`<span class="beat ${tick%10===0?'tick-major':tick%5===0?'tick-five':'tick-dot'}" style="left:${(tick-q.tick)*56}px" aria-label="Tick ${tick}">${tick%5===0?tick:'·'}</span>`).join(''))}</div>`;
  const tracks=trackWindow(q);
  const rows=loopRanks(q).map(({index,rank})=>{
    const beats=ticks.map(tick=>{
      const action=tracks.get(tick)?.[index],dim=action&&(action.returning?attackGlyph(action.attribute):action.attribute==='exfil');
      const failed=tick<=q.tick&&action?.returning&&action.attribute==='exfil'&&action.value===0;
      const content=action?badge(failed?{...action,value:action.original}:action,dim):action===null
        ? '<span class="rest-beat" aria-label="Rest"><span aria-hidden="true">Z<sup>z</sup></span></span>'
        : '<span class="empty-beat" aria-hidden="true"></span>';
      return `<span class="beat${failed?' miss':''}" style="left:${(tick-q.tick)*56}px">${content}${failed?triangle(true):''}</span>`;
    }).join('');
    return `<div class="track-row">${loopLabel(rank)}${windowMarkup(beats)}</div>`;
  }).join('');
  $('quest-tracks').innerHTML=q.loops.length?ruler+rows:'';
  animateTracks();
}
function animateTracks(now=Date.now()){
  if(!questSlot||currentView!=='venture'||!slotExpanded)return;
  const offset=questSlot.phase==='home'?0:beatOffset(now-questWall,questSlot.nextTickMs||TICK_MS,reducedMotion);
  $('quest-tracks').style.setProperty('--beat-offset',`${offset}px`);
}
function duration(ticks){
  ticks=Math.ceil(ticks);
  if(!Number.isFinite(ticks))return '∞';
  if(ticks<60)return `${ticks}s`;
  const minutes=Math.floor(ticks/60),seconds=ticks%60;
  return minutes<60?`${minutes}m ${seconds}s`:`${Math.floor(minutes/60)}h ${minutes%60}m ${seconds}s`;
}
function renderQuest(){
  $('fence-summary').innerHTML=treasureMarkup(fenceTreasure);
  $('fence-summary').setAttribute('aria-label',`Treasure: ${fenceTreasure}`);
  renderFence();renderSlotPicker();
  updateIllustration();
  const q=questSlot;
  const returnTime=q?duration(Math.ceil(estimateReturnMs(q)/1000)):'';
  const loot=q?treasureMarkup(q.phase==='home'?q.secured:q.treasure):'';
  const stage=q&&questStage(q);
  updateVentureProgress(q,stage);
  const progress=q?`${glyphValue(q.damage)}/${glyphValue(stage.target)}`:'';
  const risk=q?returnRisk(q):0;
  const percent=riskPercent(risk);
  const eta=`↩ ${returnTime}`+(risk?`<span class="risk">${triangle(true)}${percent}</span>`:'');
  const stageLabel=stage&&`Stage ${glyphValue(stage.level)}-${stage.index+1}`;
  $('slot-summary').innerHTML=!q?(workshopComplete(state)?'Pending assignment':'Home'):q.phase==='home'?`${loot} · Home`:
    q.phase==='returning'?`Distance: ${glyphValue(Math.ceil(q.remaining/EXFIL_COST))} · ${loot} · ${eta}`:
    `${stageLabel} · ${progress} · ${loot} · ${eta}`;
  const summary=$('slot-summary');
  summary.setAttribute('aria-label',q?`${q.phase==='returning'?'Distance '+Math.ceil(q.remaining/EXFIL_COST):stageLabel+', '+q.damage+' of '+stage.target+' Sneak'}, ${q.treasure} treasure, estimated Exfil ${returnTime}${risk?', '+riskLabel(risk):''}`:summary.textContent);
  if(!q?.loops.length)slotExpanded=false;
  renderDetails();
  renderAction();
  summary.classList.remove('compact');
  if(currentView==='venture'&&summary.scrollWidth>summary.clientWidth+1)summary.classList.add('compact');
  if(q&&currentView==='venture'&&!rosterOpen&&slotExpanded)renderTracks(q);
}
function syncQuest(now=Date.now()){
 if(lesson?.current)return;
 questSlots[activeKit]=questSlot;questWalls[activeKit]=questWall;
 const changed=resumeSlots(questSlots,questWalls,now,time=>{
  questWall=questWalls[activeKit];
  bankReturnedQuest(time);
 });
 questWall=questWalls[activeKit];
 if(changed){save();updateControls();}
}
function portraitStatus(slot){
 if(slot?.phase==='returning')return `<span aria-label="Returning">↩ ${duration(Math.ceil(estimateReturnMs(slot)/1000))}</span>`;
 if(slot?.phase==='questing')return treasureMarkup(slot.treasure);
 return '<svg width="18" height="18" viewBox="0 0 24 24" role="img" aria-label="Home" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/></svg>';
}
function renderSlotPicker(){
 document.documentElement.style.setProperty('--venture-accent',specialties[adventurerName(activeKit)]?.accent??'#a8e4c5');
 $('quest-summary').innerHTML=ventureSummary(questSlots,fence.kits.length)
  .map(([label,count])=>label==='Danger'?`<b>${count} Danger</b>`:`${count} ${label}`).join(' · ');
 const picker=$('quest-slots');
 picker.hidden=!rosterOpen;
 $('portrait').hidden=rosterOpen;
 $('portrait').setAttribute('aria-expanded',String(rosterOpen));
 $('adventurer-name').textContent=adventurerName(activeKit);
 $('activity').innerHTML=portraitStatus(questSlot);
 $('portrait').dataset.phase=questSlot?.phase??'home';
 if(!rosterOpen)return;
 adventurers.forEach((name,index)=>{
  let button=picker.children[index];
  if(!button){
   button=document.createElement('button');
   button.dataset.questSlot=index;
   picker.append(button);
  }
  const board=workspaces[index],slot=questSlots[index];
  if(!board){
   if(button.disabled)return;
   button.disabled=true;
   button.setAttribute('aria-label',`Locked until Fence level ${kitLevels[index]}`);
   button.innerHTML=`<svg class="roster-lock" viewBox="0 0 48 52" aria-hidden="true">
    <path d="M12 24V16a12 12 0 0 1 24 0v8" fill="none" stroke="currentColor" stroke-width="6"/>
    <rect x="3" y="19" width="42" height="32" rx="7" fill="currentColor"/>
    <path d="M22 33a4 4 0 1 1 4 0l1 7h-6z" fill="#142126"/>
   </svg><span class="unlock-level"><span class="level-prefix">Lv</span>${kitLevels[index]}</span>`;
   return;
  }
  if(button.disabled||!button.firstChild){
   button.disabled=false;
   button.removeAttribute('aria-label');
   button.innerHTML=`<strong>${name}</strong><span class="roster-activity"></span>`;
   if(CHARACTER_ART[name])rosterIllustrations.set(index,installIllustrations(button));
  }
  button.dataset.phase=slot?.phase??'home';
  button.style.setProperty('--character-accent',specialties[name]?.accent??'#a8e4c5');
  button.setAttribute('aria-pressed',String(index===activeKit));
  button.querySelector('.roster-activity').innerHTML=portraitStatus(slot);
 });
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
  slotExpanded=false;craftExpanded=false;
  $('quest-tracks').scrollTop=0;
 }
 rosterOpen=false;coverOpen=false;selectedPack=null;
 refresh();resize();$('portrait').focus({preventScroll:true});
}
$('quest-slots').onclick=e=>{
 const button=e.target.closest('[data-quest-slot]');
 if(button&&!button.disabled)selectQuest(Number(button.dataset.questSlot));
};
$('fence-goal').insertAdjacentHTML('afterbegin',investmentIcon);
let displayedOffers=null;
function renderInvestment(){
 const goal=levelGoal(fence.level);
 const credit=packDrag?.spare&&packDrag.target?.id==='invest-pack'?packById(packDrag.pack).price:0;
 const preview=$('investment-preview');
 const progress=fence.progress;
 preview.style.left=100*progress/goal+'%';
 preview.style.width=100*Math.min(investmentValue(credit),goal-progress)/goal+'%';
 $('fence-progress').max=goal;
 $('fence-progress').value=progress;
 $('fence-progress').setAttribute('aria-valuetext',`${fence.progress} invested toward ${goal}`);
 $('fence-goal-value').textContent=glyphValue(goal);
 $('invest-label').textContent=credit?`Invest +${investmentLabel(credit)}`:'Invest';
}
function renderFence(){
 const prize=nextPrize(fence);
 $('fence-level').textContent=fence.level;
 renderInvestment();
 const badge=$('fence-next');
 badge.dataset.rarity=prize.rarity;
 badge.classList.toggle('compact',prize.label.length>10);
 $('fence-next-label').textContent=prize.label;
 if(displayedOffers!==fence.offers){
  displayedOffers=fence.offers;
  $('fence-offers').replaceChildren(...fence.offers.map((offer,index)=>{
   const row=document.createElement('article');
   row.className='fence-offer';
   if(!offer){row.innerHTML='<div class="pack-empty"></div><button disabled>Sold</button>';return row;}
   const pack=offer.pack,button=document.createElement('button');
   button.className='primary';button.dataset.offer=index;
   button.innerHTML=`Buy · ${treasureMarkup(pack.price)}`;
   button.setAttribute('aria-label',`Buy ${pack.rarity} level ${pack.level} pack for ${pack.price} treasure`);
   row.append(createPackCard(pack,drawTile,{offer:true}),button);
   return row;
  }));
 }
 const full=spares(fence).length>=fence.inventoryCapacity;
 for(const button of $('fence-offers').querySelectorAll('[data-offer]')){
  button.disabled=full||fenceTreasure<fence.offers[button.dataset.offer].pack.price;
 }
 const price=rerollPrice(fence);
 $('fence-reroll').disabled=fenceTreasure<price;
 $('fence-reroll').innerHTML=`Reroll · ${treasureMarkup(price)}`;
 $('reroll-credit').innerHTML='+'+investmentIcon;
 $('reroll-credit').append(investmentLabel(price));
 $('reroll-credit').setAttribute('aria-label',`+${investmentLabel(price)} investment`);
 const cost=levelUpPrice(fence),button=$('fence-level-up');
 button.disabled=!cost||fenceTreasure<cost;
 button.innerHTML=`Level Up · ${treasureMarkup(cost)}`;
 button.classList.toggle('compact',glyphValue(cost).length>3);
 button.setAttribute('aria-label',`Level up Fence for ${cost} treasure`);
}
function applyTrade(next,treasure){
 const faster=tickSpeed(fence.level)!==tickSpeed(next.level);
 // Stage clock changes with the investment so a failed write leaves every
 // running quest untouched and a reload preserves a partial Rush interval.
 const slots=questSlots.map(q=>faster&&q?{...q}:q),walls=[...questWalls];
 const now=Date.now();
 while(slots.length<next.questCapacity){slots.push(null);walls.push(now);}
 if(faster)retimeSlots(slots,walls,tickSpeed(next.level),now);
 try{writeSave({...saveRecord(state,slots,next,treasure),questWalls:walls});}
 catch{toast('Could not save the change.');return;}
 selectedPack=null;fence=next;fenceTreasure=treasure;questSlots=slots;
 questWalls=walls;questSlot=slots[activeKit];
 if(faster)refreshFenceSpeed();
 registerPacks(fence.packs);ensureWorkspaces(workspaces,fence.kits);renderBag();updateControls();
}
function fenceTrade(choice){
 syncQuest();
 const trade=tradeAtFence(fence,fenceTreasure,choice);
 if(trade)applyTrade(trade.fence,trade.treasure);
}
$('fence-offers').onclick=e=>{const button=e.target.closest('[data-offer]');if(button&&!button.disabled)fenceTrade(Number(button.dataset.offer));};
$('fence-reroll').onclick=()=>fenceTrade('reroll');
$('fence-level-up').onclick=()=>fenceTrade('level-up');
setInterval(syncQuest,50);

if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{type:'module'}).catch(()=>toast('Offline mode is unavailable in this browser.'));
window.addEventListener('framechange',resize);new ResizeObserver(resize).observe(canvas);refresh();
const firstCircuit=lesson&&!lesson.skipped&&!lesson.banked;
setView(lesson?.view??(firstCircuit||state.stage!=='construction'?'venture':'outfit'));
// Open synchronously so neither lessons nor pending unlocks can precede the title.
async function launch(){
 const title=$('title-screen');
 if(!fixture){
  title.showModal();
  renderMenuScreen();
  if(!reducedMotion){
   const art=[...title.querySelectorAll('img,image')];
   // Slow or missing artwork must never block access to a save.
   await Promise.race([
    Promise.allSettled(art.map(image=>image.decode?.())),
    new Promise(resolve=>setTimeout(resolve,1800))
   ]);
   if(title.open)title.animate([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out'});
  }
 }
 document.body.classList.remove('launching');
}
launch();
requestAnimationFrame(drawFrame);
