import {adventureRecap,recapMarkup} from './recap.js';
import {guarded,closeGuards,heistBoard,heistLock,gem} from './grand-ui.js';
import {startHeist,heistUnlocked,nextGem,nextPressGem,secureGems,pressOn,prestigeReset} from './heist.js';
import {renderMarket,animateTrade,animateHideoutLevel} from './market.js';
import {startRecording,runRecord,recentRuns,playtestData} from './playtest.js';
import {openSave} from './save.js';
import {showUnlockDialog} from './unlock-dialog.js';
import {isSpooked,ventureReadout,carriedTreasure,updateMeter,ventureMeter} from './venture-ui.js';
import {PINWHEEL,crossingsInView,circuitTiles,ghostPreview,legalGhost,enclosedGaps} from './crossings.js';
import {campfire,guideRows,discoverTile,drawGuideTiles} from './field-guide.js';
import {createPackCard,renderDrawTiles} from './pack-card.js';
import {DEFAULT_TUNING,tuning,loadTuning,validateTuning} from './progression.js';
import {arrowhead,strandColor} from './wire-art.js';
import {activity,ventureSummary,kitLocked,ensureWorkspaces,restoreWorkspaces,workspaceRecords} from './ventures.js';
import {adventurers,kitLevels,adventurerName,specialties,tickSpeed} from './unlocks.js';
import {advanceFence,levelGoal,settleHomeQuest,freshFence,tradeAtFence,spares,sortedInventory,INVENTORY_SORTS,equipPack,forgeStatus,frontHaul,contribution} from './fence.js';
import {GLYPHS} from './glyphs.js';
import {attributeIcon,attributeBadge,attributeLabel,drawAttributeBadge,drawReward,glyphValue} from './attribute-icons.js';
import {frame,installFrame,installTitleSky,installWordmark,localPoint} from './layout.js';
installFrame();
installWordmark(document.querySelector('.wordmark'));
installTitleSky(document.getElementById('title-sky'));
import { WRAP_WIDTH, wrapX, ATTRIBUTES, cellsOf, overlaps, connectedToOrigin, analyze, wireState, longEnd } from './engine.js';
import { keepTilesVisible, nearestCopy, obscured, clampGhostPosition } from './viewport.js';
import { extraAvailable, singletonRemaining, freshState, remember, drawNextTile, discardGhost, placeGhost, rotateGhost, undoWorkshop, workshopComplete, discardWorkshop } from './workshop.js';

import {kitPack,kitCount,averagePackLevel,packById,validLoadout,registerPacks} from './packs.js';
import { trackWindow, circuitForecast, beatOffset, circuitBeats, circuitTickMs } from './loop-tracks.js';
import {installIllustrations,CHARACTER_ART} from './illustrations.js';
import { slotAction, prepareExpedition, restoreSlot, restoreWalls, resumeSlots } from './quest-slot.js';
import { limitHaul, questStage, showingCapture, ventureProgress, setQuestSpeed, beginExfil, TICK_MS, inFortress, EXTRA_HEAT_CHANCE, affinityGlyph } from './quest.js';

let fenceTreasure=0,questWall=Date.now(),questSlot=null,currentView='outfit',slotExpanded=false,coverOpen=false,displayedAction=null;
let fence=freshFence(),questSlots=[null],questWalls=[questWall];
const $=id=>document.getElementById(id), canvas=$('board'), effects=$('board-effects'), ctx=effects.getContext('2d');
let boardCache,overlayCache;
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
const tutorial=!fixture||scenario==='tutorial'?await import('./tutorial.js'):null;
const review=fixture&&!!tutorial&&new URLSearchParams(location.search).has('review');
const previewKey=review?'tutorial-review':scenario;
let lesson=tutorial?.lessonForSave(null,review);
const SIZE=76, STORAGE=fixture?`lootloops-fixture-${previewKey}-v1`:'lootloops-workshop-v1';
let completedRuns=[];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const updateVentureProgress=ventureMeter(document.getElementById('venture-progress'),reducedMotion);
let session={state:freshState(),history:[]},workspaces=[session];
let activeKit=0;
let rosterOpen=false;
// A settled run is only a display snapshot. Never put it back into a save or slot.
let recapStarted=0,liftingLoot=false;

let gaps=[],fillableGaps=false;
let preview,validGhost=false,saveId=null,saveFile,replacingSave=false;
let state=session.state,result,traces=[],camera={x:0,y:0,zoom:1},width=0,height=0;
let traceBeat=0,lastTraceFrame;
let cursor={x:0,y:0},pointer=null,tracing=true,toastTimer,confirmAction;
try {
  saveFile=openSave(localStorage,STORAGE);
  let saved=saveFile.record;
  if(!saved&&fixture&&scenario==='fortress'){
    const puzzle=await (await fetch('./fixtures/ready-quest.json')).json();
    const {slot}=prepareExpedition(puzzle,null,analyze(puzzle.board));
    Object.assign(slot,{defeated:7,treasure:3,haul:{1:3},heat:15,fortressMs:5000,elapsed:5000,seed:19});
    saved={...puzzle,questSlots:[slot],questWalls:[Date.now()]};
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
    const tiles=[...saved.bag,...saved.board,...(saved.discarded??[]),...(saved.hand?[saved.hand]:[])];
    fence=saved.fence??freshFence();
    registerPacks(fence.packs);
    if(!fence.kits.every(ids=>validLoadout(ids)))throw Error('Invalid kit');
    activeKit=fence.kits[saved.activeKit]?saved.activeKit:0;
    delete saved.activeKit;
    if(saved.stage==='construction')saved.packIds=[...fence.kits[activeKit]];
    if((saved.stage==='construction'?(tiles.length!==0||!validLoadout(saved.packIds,adventurerName(activeKit))):tiles.length!==(saved.tileCount||20))||new Set(tiles.map(t=>t.id)).size!==tiles.length||!tiles.every(t=>
      typeof t.id==='string'&&(t.blank?t.value===0&&!t.attribute&&t.patterns?.[0]===1&&t.patterns[1]===1:
        ATTRIBUTES[t.attribute]&&Number.isInteger(t.value)&&t.value>0)&&
      (t.altCell==null||[0,1].includes(t.altCell))&&(!t.direction||[1,-1].includes(t.direction))&&
      Number.isInteger(t.rotation)&&t.rotation>=0&&t.rotation<4&&Array.isArray(t.patterns)&&t.patterns.length===(t.cross?1:2)&&t.patterns.every(p=>[0,1,2].includes(p)))||
      !saved.board.every(t=>Number.isInteger(t.x)&&Number.isInteger(t.y)&&!overlaps(saved.board.filter(b=>b!==t),t)))throw Error('Invalid save');
    if(!connectedToOrigin(circuitTiles(saved)))throw Error('Disconnected save');
    if(!analyze(circuitTiles(saved)).valid)throw Error('Incompatible wiring');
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
  const settled=settleHomeQuest(fenceTreasure,slot,fence);fenceTreasure=settled.treasure;
  if(slot?.phase==='home'){
   marketChanged=true;
   if(slot.secured>0&&currentView!=='outfit')$('show-fence').classList.add('new-haul');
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
// Apply all earned levels together only while the player can see Hideout.
// A failed write leaves the banked progress intact for the next visit.
let upgradeWriteFailed=false;
function claimHideoutLevels(){
 if(currentView!=='outfit'||upgradeWriteFailed||document.hidden||fence.progress<levelGoal(fence.level))return;
 if(packDrag||showingTrade||!$('app-menu').hidden||document.querySelector('dialog[open]'))return;
 const next=structuredClone(fence);
 advanceFence(next);
 upgradeWriteFailed=!applyTrade(next,fenceTreasure);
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
function updateControls(ghostOnly=false){
  const extra=extraAvailable(state);
  const bagCount=state.stage==='construction'?kitCount(fence.kits[activeKit],session.adventurer):state.bag.length;
  validGhost=!!state.hand&&legalGhost(state);
  preview=validGhost?ghostPreview(state,result):result;
  updateOrigin();
  gaps=enclosedGaps(state,validGhost?state.hand:null);
  fillableGaps=session.adventurer==='Pip'&&singletonRemaining(state);
  const locked=!!state.committedAt;
  const last=!!state.awaitingCommit||(!extra&&!!state.hand&&!state.bag.length);
  const commit=$('extra-commit');
  commit.hidden=!extra;
  commit.disabled=locked||(state.hand?!validGhost:!state.board.length);
  $('bag-place').classList.toggle('extra-draw',extra);
  $('bag-place').disabled=questSlot?true:pointer?.source===$('bag-place')?false:locked||(!last&&!extra&&!bagCount&&!state.hand)||(!!state.hand&&!validGhost);
  $('bag-place').setAttribute('aria-label',last?'Commit final tile':`Bag, ${bagCount} ${bagCount===1?'tile':'tiles'}`);
  $('bag-place').dataset.mode=last?'place':'bag';
  const bag=$('bag-place');
  bag.querySelector('.bag-count').textContent=extra||last?'':bagCount;
  bag.querySelector('strong').textContent='';
  bag.querySelector('.tile-unit').textContent=bagCount===1?'TILE':'TILES';
  if(extra){
    const penalty=n=>'Avg Alert +'+glyphValue(100*EXTRA_HEAT_CHANCE*n)+'%';
    const next=penalty(state.extraDraws+1);
    commit.querySelector('small').textContent=penalty(state.extraDraws);
    bag.setAttribute('aria-label','Extra draw, '+next);
    bag.querySelector('strong').textContent=state.extraPool.length===1?'Blank tile':'Extra draw';
    bag.querySelector('.extra-risk').textContent=next;
  }
  $('trash-tile').disabled=locked||!state.hand;

  if(!ghostOnly)renderQuest();
  $('board').setAttribute('aria-label',`Circuit grid. ${state.hand?'Ghost at '+state.hand.x+', '+state.hand.y+'.':'Cursor at '+cursor.x+', '+cursor.y+'.'}`);
}
function refresh(){
  state=session.state;renderBag();result=analyze(circuitTiles(state));
  if(workshopComplete(state))state.forecast??=circuitForecast(result.loops,tickSpeed(fence.level),session.adventurer,state);
  constrainView();save();
  traces=result.loops.map(circuitBeats);
  renderCircuitPreview();renderWorkspace();updateControls();
}
function renderCircuitPreview(){
  if(!workshopComplete(state))return;
  const {forecast}=state;
  $('circuits').innerHTML='<div class="preview-loops">'+forecast.order.map((index,rank)=>{
    const icons=result.loops[index].rewards.map(reward=>badge(affinityGlyph(session.adventurer,reward)));
    return `<div class="preview-row">${loopLabel(rank)}<div class="preview-sequence">${icons.join('')}</div></div>`;
  }).join('')+'</div>';
  const row=(label,data)=>{
    const values=data?[glyphValue(data.totals.sword/6),glyphValue(data.totals.exfil/6),Math.round(data.fatigue*100)+'%']:['—','—','—'];
    return `<div><strong>${label}</strong>${values.map(value=>'<span>'+value+'</span>').join('')}</div>`;
  };
  $('compare').innerHTML=`<div><strong>60s Forecast</strong><span>${attributeIcon('sword')} /10s</span><span>${attributeIcon('exfil')} /10s</span><span aria-label="Fatigue"><i>Z<sup>z</sup></i></span></div>`+
    row('Current',forecast)+row('Previous',fence.previousForecasts?.[session.adventurer]);
}
const ends = [[.5,0],[1,.5],[.5,1],[0,.5]];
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
  const cells = cellsOf(tile), vertical = !tile.cross&&tile.rotation%2;
  c.save(); c.globalAlpha = ghost ? .91 : 1;
  if(analysis.lit?.has(tile.id))pulse=1;
  const active = analysis.enabledTiles?.has(tile.id);
  const hue = GLYPHS[tile.attribute]?.color;
  const surface = invalid ? '#73363c' : ghost ? '#286456' : '#283c42';
  c.beginPath();
  c.roundRect(tile.x*size+3,tile.y*size+3,(vertical||tile.cross?1:2)*size-6,(vertical?2:1)*size-6,9);
  const background=active?`color-mix(in srgb, ${hue} ${13+16*pulse}%, ${surface})`:surface;
  c.fillStyle = background;
  c.fill();
  c.strokeStyle='#52696d';
  c.lineWidth=1.3;
  if(ghost){
    c.lineWidth=4;
    c.strokeStyle=invalid?'#ff736d':'#97ffda';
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
      if(analysis.newPorts?.has([cell.x,cell.y,pair[0]].join(','))){
        c.shadowColor='#6bffbf';c.shadowBlur=9;c.lineWidth=alternate?10:6;
        c.strokeStyle='#caffef';c.stroke();c.shadowBlur=0;
      }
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
  if(ghost){
    const w=(vertical||tile.cross?1:2)*size,h=(vertical?2:1)*size;
    c.save();c.translate(bx,by);c.globalAlpha=1;
    c.lineCap='round';c.lineJoin='round';c.beginPath();
    for(const dx of [-1,1])for(const dy of [-1,1]){
      c.moveTo(dx*(w/2-13),dy*h/2);
      c.lineTo(dx*w/2,dy*h/2);
      c.lineTo(dx*w/2,dy*(h/2-13));
    }
    c.lineWidth=7;c.strokeStyle='#08161c';c.stroke();
    c.lineWidth=4;c.strokeStyle=invalid?'#ff9692':'#effff7';c.stroke();c.restore();
  }
  if(!tile.blank)drawAttributeBadge(c,tile.attribute,tile.value,bx,by,background,size);
  c.restore();
}
let selectedPack=null,packDrag=null,showingTrade=false;
function kitMarkup(index){
 const name=adventurerName(index),ids=fence.kits[index];
 return '<strong>Kit Bag</strong><span>'+kitCount(ids,name)+' tiles · <span class="level-prefix">Lv</span>'+glyphValue(Math.round(averagePackLevel(ids)))+'</span>';
}
let bagCache=null;
function renderBag(){
 if(packDrag)endPackDrag({pointerId:packDrag.id},true);
 const banner=$('specialty'),name=adventurerName(activeKit),specialty=specialties[name];
 banner.style.setProperty('--accent',specialty.accent);
 banner.querySelector('strong').textContent=name+' '+specialty.title.replace(/^The /,'the ');
 banner.querySelector('span').innerText=specialty.effect.replace(/ · (?=\+20% )/,'\n');
 if(!workshopComplete(state)){
  const packs=state.gear??fence.kits[activeKit].map(id=>kitPack(id,name));
  renderDrawTiles(packs,state.stage==='construction'?null:state.bag,drawTile);
 }

 const card=(pack,slot,kit)=>createPackCard(pack,drawTile,{
  area:slot===undefined?'Stash':adventurerName(kit)+' slot '+(slot+1),slot,kit,selected:selectedPack===pack.id
 });
 const locked=kitLocked(session,questSlot);
 const key=[activeKit,selectedPack,locked,fence.inventorySort,fence.sort].join();
 if(bagCache?.fence===fence&&bagCache.key===key)return;
 bagCache={fence,key};
 const content=$('bag-content');
 content.innerHTML='<h2>'+kitMarkup(activeKit)+'</h2><div class="pack-grid"></div>';
 content.lastElementChild.append(...fence.kits[activeKit].map((id,i)=>{
  const item=card(kitPack(id,name),i,activeKit);
  item.disabled=locked;
  return item;
 }));
 const inventory=sortedInventory(fence);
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
 list.prepend(...sortedInventory(fence).map(pack=>cards.get(pack.id)));
 list.scrollTop=0;
 renderSortLabel();
});
function renderFence(){
 marketChanged=false;
 renderMarket(fence,packDrag);
}
function dropTarget(g){
 const hit=document.elementFromPoint(g.x,g.y);
 const {source}=g;
 if(source.kind==='haul'||source.kind==='forge'){
  if(hit?.closest('#bag-builder')&&spares(fence).length<fence.inventoryCapacity)return $('pack-inventory');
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
 const source={kind,id:pack};
 if(kind==='haul')source.level=frontHaul(fence).level;
 if(kind==='forge'){
  const {tier}=forgeStatus(fence);
  if(!tier||spares(fence).length>=fence.inventoryCapacity)return;
  Object.assign(source,{tier,level:fence.level});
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
   const pack=g.spare?packById(g.pack):kitPack(g.pack,adventurerName(Number(g.card.dataset.kit)));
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
 const trade=tradeAtFence(fence,source,destination,Math.random);
 if(!trade)return;
 trade.upgrade=destination==='forge'&&forgeStatus(trade.fence).index>forgeStatus(fence).index;
 if(!applyTrade(trade.fence,fenceTreasure))return;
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
 if(!g.moved)return;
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
$('invest-pack').onclick=()=>{
 if(selectedPack!==null&&!showingTrade)transact({kind:'stash',id:selectedPack},$('invest-pack'));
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
const boardControls=document.querySelectorAll('.board-actions,.board-controls,#bag-place,#extra-commit');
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
  const step=SIZE*camera.zoom;
  camera.x=(width-step)/2;
  camera.y=Math.max(16,(height-step)/2-2*step);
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
  delete lesson.pausedAt;
  delete lesson.view;
 }
 renderLesson(lesson,fence.prestige);
 updateCraftHalo();
 save();
});
let lessonCheck=0;
function presentLesson(now){
 if(showingTrade||lesson.skipped||$('tutorial').open||pointer||packDrag||document.hidden||!$('app-menu').hidden)return;
 const slot=questSlot;
 const since=slot?slot.elapsed+now-questWall:0;
 if(!lesson.current&&!review&&slot&&(since-slot.panicAt<5000||since-slot.capturedAt<2000||since-slot.clearedAt<2000))return;
 const id=tutorial.nextLesson(lesson,{view:currentView,mode:$('venture-view').dataset.mode,
  placed:state.board.length,loops:result.loops.length,ready:workshopComplete(state),slot,
  loot:lesson.banked||Object.keys(fence.haul).length,equipment:currentView==='venture'&&state.stage==='construction'&&spares(fence).length,
  heistAvailable:heistUnlocked(fence)&&!document.querySelector('.level-rise'),
  retry:fence.claims[session.adventurer]&&$('heist').classList.contains('uncovered')});
 if(!id||document.querySelector('dialog[open]'))return;
 if(review&&id==='fence'&&currentView!=='outfit')setView('outfit');
 lesson.hero=session.adventurer;
 lesson.full=!nextPressGem(fence,questSlots);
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
function drawFrame(time) {
  const clockNow=lesson?.pausedAt??Date.now();syncQuest(clockNow);
  if(lesson&&!lesson.skipped&&!commitPhase&&!fence.pendingRewards&&!$('title-screen').open&&clockNow>=lessonCheck){
    lessonCheck=clockNow+100;presentLesson(clockNow);
  }
  claimHideoutLevels();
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
  const field=state.field??(session.adventurer==='Vesper'&&state.stage==='construction'?PINWHEEL:null);
  if(field){
    for(const cross of crossingsInView(field,left,top,right,bottom)){
      drawTile(ctx,cross,SIZE,preview);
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
    for(const tile of state.board)drawTile(ctx,visibleTile(tile),SIZE,preview);
    ctx.restore();
  }
  ctx.restore();
  return {...camera,preview,dpr,first,last,repeat,visibleTile};
}
function drawBoard(time){
  const dpr=(window.devicePixelRatio||1)*frame.scale;
  const dirty=!boardCache||boardCache.preview!==preview||boardCache.dpr!==dpr||
    boardCache.x!==camera.x||boardCache.y!==camera.y||boardCache.zoom!==camera.zoom;
  if(dirty)boardCache=drawPlacedBoard(canvas.getContext('2d'),dpr);
  const {first,last,repeat,visibleTile}=boardCache;
  const focus=!state.hand&&!state.committedAt&&canvas.matches(':focus-visible');
  const animated=tracing&&!reducedMotion&&traces.length>0;
  if(!dirty&&!animated&&overlayCache&&overlayCache.hand===state.hand&&overlayCache.focus===focus&&
     overlayCache.x===cursor.x&&overlayCache.y===cursor.y)return;
  overlayCache={hand:state.hand,focus,x:cursor.x,y:cursor.y};
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
  const bubbles=[], dots=[], pulses=new Map();
  const tickMs=circuitTickMs(result.loops,tickSpeed(fence.level),session.adventurer);
  if(lastTraceFrame!==undefined&&!lesson?.current)traceBeat+=(time-lastTraceFrame)/tickMs;
  lastTraceFrame=time;
  if(animated) for(const beats of traces) {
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
      if(pulse>0)pulses.set(reward.id,Math.max(pulses.get(reward.id)||0,pulse));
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
  for(let copy=first;copy<=last;copy++){
    ctx.save();ctx.translate(copy*WRAP_WIDTH*SIZE,0);
    for(const gap of gaps)drawGap(ctx,gap);
    if(pulses.size)for(const tile of state.board){
      const pulse=pulses.get(tile.id);
      if(pulse)drawTile(ctx,visibleTile(tile),SIZE,preview,false,false,pulse);
    }
    for(const [px,py] of dots){
      ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fillStyle='#f1ffe5';ctx.shadowColor='#a8e4c5';ctx.shadowBlur=9;ctx.fill();ctx.shadowBlur=0;
    }
    if(!state.board.length)drawStartMarker(ctx,validGhost);
    if(state.hand)drawTile(ctx,visibleTile(state.hand),SIZE,preview,true,!validGhost);
    else if(focus){ctx.strokeStyle='#a8e4c5';ctx.lineWidth=2;ctx.strokeRect((repeat?wrapX(cursor.x):cursor.x)*SIZE+3,cursor.y*SIZE+3,SIZE-6,SIZE-6);}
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
  board.classList.toggle('deploying',phase==='embarking');
  $('adventure-detail').classList.toggle('deploying',phase==='embarking');
  board.classList.toggle('rolling',phase==='rolling');
  $('craft-preview').classList.toggle('unrolling',phase==='unrolling');
}
function finishTransition(){
  if(!commitPhase)return;
  commitTransition(null);
  renderDetails();
}
$('craft-board').addEventListener('animationend',e=>{
  if(commitPhase==='embarking'&&e.animationName==='roll-board')return finishTransition();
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
  if(pointer||!placeGhost(session))return;
  if(!reducedMotion)commitTransition('rolling');
  refresh();
  if(workshopComplete(state))setView('venture');
}
function undo(){cancelPointer();if(undoWorkshop(session)){state.hand=limitTile(state.hand);refresh();}}
function beginBoard(e){
  if(e.button!==0||document.querySelector('dialog[open]'))return;
  if(pointer){
    if(pointer.source!==canvas||!pointer.touch||pointer.pair||e.pointerType!=='touch')return;
    canvas.setPointerCapture(e.pointerId);
    pointer.mode='pinch';
    pointer.pair={id:e.pointerId,lastX:e.clientX,lastY:e.clientY};
    pointer.rect=canvas.getBoundingClientRect();
    return;
  }
  canvas.focus({preventScroll:true});const cell=eventCell(e);cursor=cell;
  const ghost=state.hand&&contains(state.hand,cell);
  if(ghost&&state.wrap)state.hand.x+=WRAP_WIDTH*Math.round((cell.x-state.hand.x)/WRAP_WIDTH);
  const mode=ghost?'ghost':'pan';
  pointer={id:e.pointerId,source:canvas,touch:e.pointerType==='touch',mode,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,started:performance.now(),moved:false,offset:ghost?{x:cell.x-state.hand.x,y:cell.y-state.hand.y}:null};
  canvas.setPointerCapture(e.pointerId);
}
function beginBag(e){
  const source=e.currentTarget;
  if(e.button!==0||pointer||source.disabled||state.committedAt||(state.hand&&!legalGhost(state)))return;
  // The gesture that draws the last tile must never commit it too.
  const mode=source.dataset.mode==='place'?'commit':'bag';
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
function drawAt(position){
 if(questSlot)return false;
 const stash=state.stage==='construction'&&session.adventurer==='Sylvie'?spares(fence):[];
 if(!drawNextTile(session,fence.kits[activeKit],position,Math.random,stash))return false;
 if(lesson?.awaitingFirstDraw)delete lesson.awaitingFirstDraw;
 state=session.state;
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
function movePointer(e){
  if(pointer?.pair)return movePinch(e,pointer);
  if(!pointer||pointer.id!==e.pointerId)return;
  const g=pointer,dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(Math.hypot(dx,dy)>8)g.moved=true;
  if(g.mode==='bag'&&!reducedMotion)g.source.style.translate='0 '+Math.max(-35,Math.min(0,dy/frame.scale*.45))+'px';
  if(g.mode==='commit'){
    g.source.classList.toggle('commit-ready',overBoard(g,e));
    g.source.parentElement.style.setProperty('--commit-lift',Math.max(-90,Math.min(0,dy/frame.scale))+'px');
  }else if(g.mode==='bag'&&overBoard(g,e)){
    if(drawAt(eventCell(e))){
      const lift=g.source.style.translate;
      g.source.style.translate='';
      if(!reducedMotion)g.source.animate([{translate:lift},{translate:'0 6px',offset:.67},{translate:'0 0'}],{duration:270});
      g.mode='ghost';g.drawn=true;g.recorded=true;g.offset={x:0,y:0};
      refresh();
    }
  } else if(g.mode==='ghost'&&g.moved){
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
  if(g.mode==='commit'){
    resetCommitDrag(g);
    if(overBoard(g,e))place();
    return;
  }
  if(g.mode==='ghost'&&!g.moved&&!g.drawn){rotate({x:state.hand.x+g.offset.x,y:state.hand.y+g.offset.y});}
  else if(g.mode==='ghost'){save();updateControls(true);}
  else if(g.mode==='pan'&&g.moved)save();
}
function cancelPointer(){
  if(!pointer)return;
  const g=pointer;pointer=null;g.source.style.translate='';
  if(g.mode==='commit')resetCommitDrag(g);
  if(g.pair&&canvas.hasPointerCapture(g.pair.id))canvas.releasePointerCapture(g.pair.id);
  if(g.id!==undefined&&g.source?.hasPointerCapture(g.id))g.source.releasePointerCapture(g.id);
  save();updateControls();
}
canvas.addEventListener('pointerdown',beginBoard);
$('bag-place').addEventListener('pointerdown',beginBag);
for(const element of [canvas,$('bag-place')]){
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
  const prepared=prepareExpedition(state,questSlot,result,undefined,fence.kits[activeKit],tickSpeed(fence.level),adventurerName(activeKit),fence.level,fence.prestige);if(!prepared)return;
  try{
    const next={...fence,claims:{...fence.claims},
      previousForecasts:{...fence.previousForecasts,[session.adventurer]:state.forecast}};
    if(heist&&!startHeist(prepared.slot,next,questSlots))return;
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
  refresh();
  if(workshopComplete(state))setView('venture');
  else $('bag-place').focus({preventScroll:true});
};
$('extra-commit').onclick=place;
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
 const el=$('choice-copy'),n=fence.claims[session.adventurer]??0;
 el.innerText=rosterOpen||!workshopComplete(state)?'':$('heist').classList.contains('uncovered')?'Capture Gems to unlock Prestige'+(n?'\nSURRENDER '+n+(n===1?' GEM':' GEMS'):''):$('scuttle-cover').inert?'Discard the crafted layout':coverOpen?'Search for new packs and treasure':'';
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
$('tuning-sheet').onload=()=>{
  $('tuning-sheet').contentWindow.connectGame?.(DEFAULT_TUNING,tuning,startTunedSave,()=>{
    const now=Date.now();
    syncQuest(now);
    return playtestData(completedRuns,questSlots,questWalls,lesson?.pausedAt??now);
  },fence.prestige,fence.level);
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
 const scene=$('campfire'),count=String(fence.kits.length);
 if(!$('title-screen').open)return;
 $('title-level').textContent='Lv '+glyphValue(fence.level)+' Hideout';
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
 $(dialog).onclose=()=>$('menu-toggle').focus();
}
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
function renderWorkspace(){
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
 session.crafting=true;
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
 const homeView=mode==='home'&&currentView==='venture';
 const parent=homeView?view:$('outfit-view');
 if($('bag-builder').parentNode!==parent)parent.append($('bag-builder'));
 $('outfit-bag').hidden=!homeView;
 const prev=view.dataset.mode;
 if(prev!==mode){
  view.dataset.mode=mode;
  if(!reducedMotion&&prev&&currentView==='venture'&&!document.hidden&&!$('title-screen').open){
   const duration=prev==='roster'?320:mode==='home'?prev==='ready'?650:600:mode==='craft'?550:500;
   const panel=mode==='home'?$('bag-builder'):mode==='craft'?$('craft-board'):mode==='away'?$('adventure-detail'):null;
   if(mode==='home'&&prev!=='roster'){
    const source=prev==='ready'?$('craft-preview'):$('recap').hidden?$('adventure-detail'):$('recap');
    const bounds=source.getBoundingClientRect();
    if(bounds.height){
     const outgoing=source.cloneNode(true);
     outgoing.inert=true;
     outgoing.classList.remove('unfold');
     Object.assign(outgoing.style,{position:'absolute',top:source.offsetTop+'px',width:'100%',zIndex:4,pointerEvents:'none'});
     // Keep transient copies outside the working controls and their ID lookups.
     view.append(outgoing);
     const flight=outgoing.animate([{opacity:1,clipPath:'inset(0)'},{opacity:0,transform:prev==='ready'?'translateX(-80%)':'none',clipPath:'inset(0 0 100%)'}],{duration:260});
     flight.finished.then(()=>outgoing.remove(),()=>outgoing.remove());
    }
    $('bio').animate([{opacity:0},{opacity:1}],{duration:400});
   }
   if(panel){
    const delay=mode==='home'&&prev==='away'?200:0;
    panel.animate([{opacity:0,transform:'translateY(36px)',clipPath:'inset(0 0 80%)'},
      {opacity:1,transform:'none',clipPath:'inset(0)'}],
      {delay,duration:duration-delay,fill:'backwards',easing:'ease-out'});
   }
   if(prev==='roster')$('quest-detail').animate([{opacity:.4,transform:'scale(.93)'},{opacity:1,transform:'none'}],{duration,easing:'ease-out'});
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
 if(prepared){
  const target=nextGem(fence,questSlots,session.adventurer);
  const requirement=heistUnlocked(fence)?'—':heistLock(fence);
  $('assignment').innerHTML='<span>Loot Patrol<b><span class="level-prefix">Lv</span>'+glyphValue(fence.level)+'</b></span>'+
   '<span>Grand Heist<b>'+(target?attributeIcon('sword')+glyphValue(target.target):requirement)+'</b></span>'+
   '<span>'+session.adventurer+'’s Gems<b>'+gem()+(fence.claims[session.adventurer]??0)+'</b></span>';
 }
}
function setView(view){
 if(view==='grand'&&$('show-grand').disabled)view='outfit';
 const distance=viewTabs.indexOf(view==='venture'?'show-quest':view==='grand'?'show-grand':'show-fence')-['outfit','venture','grand'].indexOf(currentView);
 if(distance&&!reducedMotion)$(view+'-view').animate([{transform:'translateX('+Math.sign(distance)*45+'px)',opacity:.35},{transform:'none',opacity:1}],{duration:240,easing:'ease-out'});
 upgradeWriteFailed=false;
 closeGuards();coverScuttle();cancelPointer();syncQuest();
 if(view==='outfit')$('show-fence').classList.remove('new-haul');
 currentView=view;coverOpen=false;closeMenu();
 renderWorkspace();renderQuest();resize();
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
const soloCrew=()=>fence.prestige===1;
$('show-quest').onclick=()=>{rosterOpen=!soloCrew();setView('venture');};
$('show-grand').onclick=()=>setView('grand');
const viewTabs=['show-fence','show-quest','show-grand'];
viewTabs.forEach(id=>$(id).addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();
 const available=viewTabs.filter(id=>!$(id).disabled),position=available.indexOf(id);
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
  $('press').hidden=questSlot?.phase!=='decision';
  $('press').disabled=!nextPressGem(fence,questSlots);
  $('heist').disabled=!nextGem(fence,questSlots,session.adventurer)||!result.loops.length;
  if(controls.parentElement!==target)target.append(controls);
  const disabled=!action||action==='Loot Patrol'&&!workshopComplete(state);
  controls.hidden=disabled;
  if(disabled)coverOpen=false;
  $('action-cover').textContent=action;$('quest-action').textContent=action;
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
  writeSave({...freshState(next.kits[0]),fence:next,saveId,tuning,lesson,fenceTreasure,
    completedRuns:recentRuns(completedRuns,[])},true);
 }catch{toast('Could not save Prestige. Check available storage.');return;}
 replacingSave=true;
 location.reload();
});
function badge(action,dim=false){
  return `<span class="bonus-chip ${action.attribute}${dim?' dim':''}" aria-label="${attributeLabel(action.attribute,action.value)}">${attributeBadge(action.attribute,action.value)}</span>`;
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
const fatigueMarkup=(value,index)=>`<span class="fatigue" role="img" aria-label="Fatigue ${glyphValue(value)}"><i aria-hidden="true">Z<sup>z</sup></i><b data-fatigue="${index}">${glyphValue(value)}</b></span>`;
// Keep each step's SVG while it travels across the playhead. Only new or
// corrected forecasts (e.g. after a fortress clear) need new badge content.
let trackRows=[],trackRanks,trackStart=1;
function renderTracks(q){
  const ranks=loopRanks(q);
  if(trackRanks!==ranks){
    trackRanks=ranks;
    const windowMarkup='<div class="track-window"><div class="playhead"></div><div class="beat-strip"></div></div>';
    const ruler='<div class="track-ruler"><div class="track-label-spacer">Step</div>'+windowMarkup+'</div>';
    $('quest-tracks').innerHTML=ruler+ranks.map(({index,rank})=>
      `<div class="track-row"><div class="track-loop">${loopLabel(rank)}${fatigueMarkup(q.loops[index].laps,index)}</div>${windowMarkup}</div>`
    ).join('');
    trackRows=Array.from($('quest-tracks').children,(row,i)=>({
      strip:row.querySelector('.beat-strip'),counter:row.querySelector('[data-fatigue]'),
      index:ranks[i-1]?.index,cells:new Map()
    }));
  }
  const tracks=trackWindow(q);
  const start=q.history?.[0]?.tick??q.tick+1,end=q.tick+24;
  // Keep the outgoing step in the moving strip until it clears the left edge.
  trackStart=!reducedMotion&&trackRows[0].cells.has(start-1)?start-1:start;
  const fortress=inFortress(q);
  for(const {strip,counter,index,cells} of trackRows){
    if(counter){
      const laps=glyphValue(q.loops[index].laps);
      if(counter.textContent!==laps)counter.textContent=laps;
    }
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
      const key=action?action.attribute+':'+action.value+':'+dim:action===null?'rest':'empty';
      if(cell.stepKey===key)continue;
      cell.stepKey=key;
      cell.innerHTML=action?badge(action,dim):action===null
        ? '<span class="rest-beat" aria-label="Rest"><span aria-hidden="true">Z<sup>z</sup></span></span>'
        : '<span class="empty-beat" aria-hidden="true"></span>';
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
   const heist=q.assignment==='heist',target=heist&&nextPressGem(fence,questSlots);
   const status={home:'Home',decision:'Gem captured',clearing:'Secured',hiding:'In Hiding',returning:'Returning'}[q.phase]??(heist?'Current Gem':stage.boss?'Keep':'Village');
   $('location').innerHTML='<strong>'+(heist?'Grand Heist':'<span>Loot Patrol'+(isSpooked(q)?' <span class="spooked-label">· Spooked</span>':'')+'</span><span><span class="level-prefix">Lv</span>'+glyphValue(q.level)+'</span>')+'</strong>'+status;
   $('quest-detail').classList.toggle('heist',heist);
   if(heist)$('assignment').innerHTML='<span>'+(q.bankedGems?'Secured':q.lostGems?'Lost':'At risk')+'<b>'+gem()+(q.bankedGems??q.lostGems??q.gems)+'</b></span>'+(q.phase==='decision'&&target?'<span>Next Gem<b>'+attributeIcon('sword')+glyphValue(target.target)+'</b></span>':'');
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
 const changed=resumeSlots(questSlots,questWalls,now,()=>{
  questWall=questWalls[activeKit];
  bankReturnedQuest();
 });
 questWall=questWalls[activeKit];
 if(!changed)return;
 save();
 if(marketChanged)renderFence();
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
  if(!preparedCounts.has(board.state))preparedCounts.set(board.state,analyze(circuitTiles(board.state)).loops.length);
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
 const oldLevel=fence.level;
 selectedPack=null;fence=next;fenceTreasure=treasure;
 registerPacks(fence.packs);ensureWorkspaces(workspaces,fence.kits);renderBag();updateControls();
 if(next.level>oldLevel){
  renderVentureSummary();
  if(!reducedMotion&&currentView==='outfit')animateHideoutLevel(oldLevel,next.level);
 }
 return true;
}
setInterval(syncQuest,50);

if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{type:'module'}).catch(()=>toast('Offline mode is unavailable in this browser.'));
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
requestAnimationFrame(drawFrame);
