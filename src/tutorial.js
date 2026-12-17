import {BRAMBLE_ART,ALERT_ART} from './illustrations.js';
import {attributeBadge,attributeIcon} from './attribute-icons.js';
import {createPackCard,investmentIcon} from './pack-card.js';
import {PACKS} from './packs.js';
import {analyze} from './engine.js';
import {ALERT_MS,inFortress} from './quest.js';

export const lessons={
 build:{title:'Building a Circuit',pages:[
  ['Meet Bramble','Help Bramble sneak past guards and bring treasure home. Start by building a circuit that tells him what to do on each beat.',BRAMBLE_ART.idle[0]],
  ['Place your first tile','Drag from Bag to cover the dotted starting square. Tap the tile to rotate it or drag it into position. Drawing the next tile locks this one in place.','rotate']
 ]},
 loop:{title:'Connecting Wires',pages:[
  ['Close a loop','Place tiles edge to edge. Connect the wires to make a loop that passes through the glyphs in the middle of the tiles. At a crossing, follow the wire straight through.','loop']
 ]},
 glyphs:{title:'Activating Glyphs',pages:[
  ['Light up a tile','Close a loop through the long wire across the middle to light up the tile. Every loop that enters a lit tile earns its glyph once per entry, even along a short wire.','active'],
  ['Three ways to help','Sneak clears stages and earns treasure. Rush speeds up your progress. Exfil gets you home.','glyphs']
 ]},
 ready:{title:'Ready to Depart',pages:[
  ['Check your loops','Check what your loops earn in 60 seconds. You need Exfil in a loop to Embark and Sneak to clear challenges. Scuttle discards the circuit and keeps your packs.',BRAMBLE_ART.ready[0]]
 ]},
 venture:{title:'On Adventure',pages:[
  ['Follow the beat','Each loop plays one step per beat. After every lap, fatigue adds another beat of rest. Longer loops play more glyphs before they rest.','beats'],
  ['Bring the treasure home','Each challenge adds treasure to your haul. Choose Exfil to head home and bank it. Abandon during the return to come home immediately with nothing.',BRAMBLE_ART.exfil[0]]
 ]},
 fortress:{title:'The Fortress',pages:[
  ['Beat the alarm',`The last challenge of each stage is a fortress. Every ${ALERT_MS/1000} game seconds inside, you gain an Alert, making Exfil harder. Too many Alerts and your adventurer panics and heads home with half the loot.`,ALERT_ART.Bramble]
 ]},
 fence:{title:'The Hideout',pages:[
  ['Pack your next kit','Each pack adds one signature tile and copies of a support tile to your bag. Drag a pack from your Stash onto a kit slot to swap them before your next circuit.','kit'],
  ['Spend your treasure','Buy packs at the Fence to add them to your Stash. Higher levels strengthen glyphs, while rarer packs concentrate more power in the signature. Reroll to replace all four offers.','offers'],
  ['Invest in the band','Drag a spare pack from your Stash onto Invest to give it up for Fence progress. Higher Fence levels unlock adventurers, new glyphs and stronger packs.','invest']
 ]}
};

// Saves from before the tutorial keep their existing flow.
export function lessonForSave(saved,review=false){
 if(!saved||(review&&!saved.lesson?.current))return {seen:[],page:0,review};
 return saved.lesson??null;
}

export function nextLesson(progress,{view,placed,loops,ready,slots}){
 if(progress.skipped)return;
 if(progress.current)return progress.current;
 if(progress.review)return Object.keys(lessons).find(id=>!progress.seen.includes(id));
 const unseen=id=>!progress.seen.includes(id);
 if(view==='outfit'){
  if(progress.banked&&unseen('fence'))return 'fence';
 }else{
  if(unseen('build'))return 'build';
  if(placed&&unseen('loop'))return 'loop';
  if(loops&&unseen('glyphs'))return 'glyphs';
  if(ready&&unseen('ready'))return 'ready';
  if(unseen('venture')&&slots.some(Boolean))return 'venture';
 }
 if(unseen('fortress')&&slots.some(inFortress))return 'fortress';
}

export function turnPage(progress,action){
 const {current,page}=progress;
 if(action==='back'){progress.page=Math.max(0,page-1);return;}
 if(action==='next'&&page+1<lessons[current].pages.length){progress.page++;return;}
 if(action==='skip')progress.skipped=true;
 else progress.seen.push(current);
 progress.current=null;
 progress.page=0;
}

export function resumeClocks(walls,pausedAt,now){
 const delay=Math.max(0,now-pausedAt);
 return walls.map(wall=>Math.min(now,wall+delay));
}

function diagram(kind,drawTile){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const s=kind==='active'?72:104;
 canvas.width=920;canvas.height=480;
 ctx.scale(2,2);
 const tile=(pack,i,x,y,rotation=0)=>({...PACKS[pack-1].tiles[i],x,y,rotation,id:x+','+y});
 if(kind==='rotate'){
  ctx.translate(34,16);
  drawTile(ctx,tile(1,0,0,.5),s,{},true);
  ctx.fillStyle='#a8e4c5';ctx.font='bold 64px sans-serif';ctx.fillText('↻',235,126);
  drawTile(ctx,tile(1,0,3,0,1),s);
 }else{
  const board=[tile(1,0,0,0),tile(3,0,0,1)];
  if(kind==='active')board.push(tile(4,1,2,0),tile(7,0,2,1),tile(1,1,0,2),tile(2,0,2,2));
  ctx.translate(230-s*(kind==='active'?2:1),120-s*(kind==='active'?1.5:1));
  const analysis=analyze(board);
  board.forEach(t=>drawTile(ctx,t,s,analysis));
 }
 return canvas;
}

function illustrate(host,art,drawTile,offers){
 if(['rotate','loop','active'].includes(art))host.append(diagram(art,drawTile));
 else if(art==='kit'||art==='offers'||art==='invest'){
  const packs=art==='kit'?PACKS.slice(0,3):art==='invest'?[PACKS[5]]:offers.slice(0,3).map(o=>o.pack);
  for(const pack of packs)host.append(createPackCard(pack,drawTile,{offer:art==='offers'}));
  if(art==='invest')host.insertAdjacentHTML('beforeend','<span class="exchange">→</span>'+investmentIcon);
 }else if(art==='glyphs'){
  host.innerHTML=['Sneak','Rush','Exfil'].map((label,i)=>'<strong>'+attributeIcon(['sword','sprint','exfil'][i])+label+'</strong>').join('');
 }else if(art==='beats'){
  host.innerHTML=['sword','sword','sprint','exfil'].map(key=>attributeBadge(key,10)).join('')+'<b>Z<sup>z</sup></b>';
 }else host.innerHTML='<img src="'+art+'" alt="">';
}

// Loaded only for the opt-in local preview. The save owns the current page.
export function tutorialDialog(drawTile,onChange){
 const css=document.createElement('link');
 css.rel='stylesheet';css.href=new URL('./tutorial.css',import.meta.url);
 document.head.append(css);
 const dialog=document.createElement('dialog');
 dialog.id='tutorial';
 dialog.setAttribute('aria-labelledby','lesson-title');
 dialog.setAttribute('aria-describedby','lesson-copy');
 document.body.append(dialog);
 dialog.innerHTML=`<header><strong></strong><button data-action="skip">Skip Tutorial</button></header>
  <div class="lesson-art" aria-hidden="true"></div>
  <section aria-live="polite"><h2 id="lesson-title"></h2><p id="lesson-copy"></p></section>
  <footer><button data-action="back">Back</button><span></span><button data-action="next" class="primary" autofocus></button></footer>`;
 const find=s=>dialog.querySelector(s);
 dialog.oncancel=e=>e.preventDefault();
 dialog.onclick=e=>{
  const action=e.target.closest('button')?.dataset.action;
  if(action)onChange(action);
 };
 return (progress,offers)=>{
  if(!progress.current){dialog.close();return;}
  const {title,pages}=lessons[progress.current],index=progress.page;
  const [heading,copy,art]=pages[index];
  find('header strong').textContent=title;
  const host=find('.lesson-art');
  host.replaceChildren();
  illustrate(host,art,drawTile,offers);
  find('h2').textContent=heading;
  find('p').textContent=copy;
  find('footer span').innerHTML=pages.length===1?'':pages.map((_,i)=>'<i class="'+(index===i?'active':'')+'"></i>').join('');
  find('footer span').setAttribute('aria-label','Page '+(index+1)+' of '+pages.length);
  find('[data-action=back]').disabled=index===0;
  const next=find('.primary');
  next.textContent=index===pages.length-1?'Continue':'Next';
  if(!dialog.open)dialog.showModal();
  next.focus();
 };
}
