import {BRAMBLE_ART,ALERT_ART,CHARACTER_ART} from './illustrations.js';
import {attributeBadge,attributeIcon, sealedPackIcon} from './attribute-icons.js';
import {createPackCard,investmentIcon} from './pack-card.js';
import {PACKS} from './packs.js';
import {analyze} from './engine.js';
import {BRAMBLE_CAPACITY_BONUS} from './unlocks.js';
import {tuning} from './progression.js';
import {RETURN_MS,inFortress} from './quest.js';

export const lessons={
 build:{title:'Building a Circuit',pages:[
  ['Meet Bramble','Bramble needs your help to sneak past guards and steal treasure. Build a circuit to guide his adventure.',BRAMBLE_ART.idle[0]],
  ['Place your first tile','Drag a tile from the Bag onto the starting square. Tap to rotate. Drawing another tile makes your placement permanent.','rotate']
 ]},
 loop:{title:'Connecting Wires',pages:[
  ['Close a loop','Connect wires to form a loop that passes through glyphs. The more glyphs you connect, the more your adventurer can do.','loop']
 ]},
 glyphs:{title:'Activating Glyphs',pages:[
  ['Light up a tile','A loop through the middle of a tile activates its glyph for the entire tile. Now every loop passing through will earn its bonus.','active'],
  ['Three ways to help','Sneak clears villages and fortresses. Rush speeds up progress. Cover reduces Heat in fortresses.','glyphs']
 ]},
 ready:{title:'Ready to Depart',pages:[
  ['Check your loops','Your forecast shows what your loops produce in 60 seconds. Embark to begin your adventure or Scuttle to build a new circuit.',BRAMBLE_ART.ready[0]]
 ]},
 venture:{title:'On Adventure',pages:[
  ['The Action Track','Each loop moves one step at a time. Every lap adds one more step of rest. Longer loops tire less often.','beats'],
  ['Bring your treasure home',`Each stage hides three treasures in villages and two in the fortress. Return takes ${RETURN_MS/1000} seconds. Abandon comes home immediately and forfeits this venture’s loot.`,BRAMBLE_ART.exfil[0]]
 ]},
 fortress:{title:'The Fortress',pages:[
  ['Heat',`Heat builds up in each stage’s final challenge, the fortress. Cover pushes it back. Bramble can handle ${BRAMBLE_CAPACITY_BONUS}% more Heat than the rest of the crew.`,CHARACTER_ART.Bramble.fortress.sword[0]],
  ['Panic',()=>`At full Heat you flee with one treasure from this stage and everything from earlier stages. Clear the fortress to reset Heat${tuning.fatigueRecovery?' and reduce fatigue by '+tuning.fatigueRecovery+'% on every loop':''}.`,ALERT_ART.Bramble]
 ]},
 fence:{title:'The Hideout',pages:[
  ['Pack your next kit','Each pack contains a powerful signature tile and one or more copies of a support tile. Swap packs from your Equipment Stash to change your next circuit.','kit'],
  ['Your Haul','Drag a treasure into a free Equipment Stash slot to open it. The lowest level opens first. Each treasure holds one pack.','haul'],
  ['Invest','Drag a treasure or spare pack to Invest to level up the Fence. Sealed treasures earn extra credit on average. All takes only the lowest level.','invest']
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

function illustrate(host,art,drawTile){
 if(['rotate','loop','active'].includes(art))host.append(diagram(art,drawTile));
 else if(art==='kit'||art==='haul'||art==='invest'){
  const packs=art==='kit'?PACKS.slice(0,3):[PACKS[5]];
  if(art==='haul')host.innerHTML=sealedPackIcon+'<span class="exchange">→</span>';
  for(const pack of packs)host.append(createPackCard(pack,drawTile));
  if(art==='invest')host.insertAdjacentHTML('beforeend','<span class="exchange">→</span>'+investmentIcon);
 }else if(art==='glyphs'){
  host.innerHTML=['Sneak','Rush','Cover'].map((label,i)=>'<strong>'+attributeIcon(['sword','sprint','exfil'][i])+label+'</strong>').join('');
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
 return (progress)=>{
  if(!progress.current){dialog.close();return;}
  const {title,pages}=lessons[progress.current],index=progress.page;
  const [heading,copy,art]=pages[index];
  find('header strong').textContent=title;
  const host=find('.lesson-art');
  host.replaceChildren();
  illustrate(host,art,drawTile);
  find('h2').textContent=heading;
  find('p').textContent=typeof copy==='function'?copy():copy;
  find('footer span').innerHTML=pages.length===1?'':pages.map((_,i)=>'<i class="'+(index===i?'active':'')+'"></i>').join('');
  find('footer span').setAttribute('aria-label','Page '+(index+1)+' of '+pages.length);
  find('[data-action=back]').disabled=index===0;
  const next=find('.primary');
  next.textContent=index===pages.length-1?'Continue':'Next';
  if(!dialog.open)dialog.showModal();
  next.focus();
 };
}
