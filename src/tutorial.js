import {spookedIcon,triangle} from './venture-ui.js';
import {BRAMBLE_ART,ALERT_ART,CHARACTER_ART} from './illustrations.js';
import {attributeBadge,attributeIcon, sealedPackIcon} from './attribute-icons.js';
import {createPackCard,investmentIcon} from './pack-card.js';
import {PACKS} from './packs.js';
import {analyze} from './engine.js';
import {gem} from './grand-ui.js';
import {glyphRow} from './unlock-dialog.js';
import {packPrice} from './fence.js';
import {inFortress} from './quest.js';

export const lessonTiming={check:100,spooked:5000,capture:2000,clear:2000};
export function scenePending(slot,elapsed){
 return elapsed-slot.panicAt<lessonTiming.spooked||
   elapsed-slot.capturedAt<lessonTiming.capture||elapsed-slot.clearedAt<lessonTiming.clear;
}

export const lessons={
 build:{title:'First Steps',pages:[
  ["Meet Bramble","Bramble has a knack for relieving the wealthy of their treasure. Help him sneak past the guards by crafting his first circuit.",BRAMBLE_ART.idle[0]],
 ]},
 board:{title:'Building a Circuit',pages:[
  ["Place your first tile","Drag a tile from the Bag onto the starting square. Tap to rotate it. Drawing the next tile locks this one in place.",'rotate'],
 ]},
 loop:{title:'Connecting Wires',pages:[
  ["Close a loop","Connect the wires into a loop that passes through glyphs. Lit glyphs give Bramble actions.",'loop'],
 ]},
 glyphs:{title:'Activating Glyphs',pages:[
  ["Light up a tile","A loop through the middle of a tile lights up its glyph. Now, every loop passing through that tile earns its bonus.",'active'],
  ["Three ways to help","Use the three rows below.",'glyphs'],
 ]},
 ready:{title:'Ready to Depart',pages:[
  ["Choose an assignment","Loot Patrol uses your loops to hunt for treasure. Scuttle discards your work so you can try again.",BRAMBLE_ART.ready[0]],
 ]},
 venture:{title:'On Assignment',pages:[
  ["The Action Track","Each loop performs one action at a time. Every lap adds a step of Fatigue, gradually slowing your adventurer down.",'beats'],

  ["Village and Keep","Clear the Village and Keep to advance a Patrol level. Higher levels offer stronger packs and tougher Challenges.",BRAMBLE_ART.sword[0]],
 ]},
 patrol:{title:'Loot Patrol',pages:[
  ["Bring it home","Bramble keeps his five best treasures. Return to bring them home instantly.",BRAMBLE_ART.exfil[0]],
 ]},
 fortress:{title:'The Keep',pages:[
  ["Watch the Alert meter","Cover lowers Alert. If the meter fills, Bramble gets Spooked! He’ll hide between trips to a lower-level Village until he returns.",CHARACTER_ART.Bramble.fortress.sword[0]],
 ]},
 fence:{title:'Your Equipment',pages:[
  ["Your Haul","Open treasures to your empty Stash slots, and discard packs you don’t want. You’ll need to empty your Haul before crafting.",'haul'],
 ]},
 forge:{title:'Your Equipment',pages:[
  ["The Forge","Your Forge produces a pack at your highest Patrol level. Let it charge longer for better quality.",'kit'],
 ]},
 spoils:{title:'Loot Patrol',pages:[
  ["Spoils","Each adventurer keeps their five best treasures. The rest become Spoils and go straight into your shared Hideout.",'haul'],
 ]},
 invest:{title:'The Hideout',pages:[
  ["Invest","Invest unwanted treasures and spare packs to improve your Hideout. You can Invest unopened treasures even when your Stash is full.",'invest'],
 ]},
 hideout:{title:'The Hideout',pages:[
  ["A better Hideout","Slide the campfire to send Influence to adventurers and facilities. They improve automatically as they earn Influence.",'invest'],
 ]},
 kit:{title:'Your Equipment',pages:[
  ["Pack your next kit","Each pack contains one signature tile and several identical support tiles. Swap out packs to improve your performance!",'kit'],
 ]},
 heistIntro:{title:'New Assignment',pages:[
  ["The Grand Heist","Secure all the Gems to complete the Grand Heist and earn Prestige. Each adventurer contributes their best secured run.",'heistPlan'],
 ]},
 heist:{title:'Grand Heist',pages:[
  ["Steal the Gems","Each Gem is harder to steal than the last. If the Alert meter fills, your adventurer gets Spooked and loses every Gem stolen during this attempt.",'gems'],
 ]},
 capture:{title:'Grand Heist',pages:[
  ["Return or Press On","Press On to risk stealing another Gem, or Return to secure the Gems you’ve stolen. Only secured Gems count toward Prestige.",CHARACTER_ART.Bramble.fortress.panache[0]],
 ]},
 retry:{title:'Grand Heist',pages:[
  ["A fresh attempt","Your secured Gems are safe. Your adventurer will press on automatically until they beat their record by one Gem.",'gems'],
 ]},
};

// Saves from before the tutorial keep their existing flow.
export function lessonForSave(saved,review=false){
 if(!saved||(review&&!saved.lesson?.current))return {seen:[],page:0,review};
 return saved.lesson??null;
}

export function nextLesson(progress,{view,mode,placed,loops,ready,slot,loot,equipment,retry,heistAvailable,prestige=1,forgeReady}){
 if(progress.skipped)return;
 if(progress.current)return progress.current;
 if(progress.review)return Object.keys(lessons).find(id=>!progress.seen.includes(id));
 const unseen=id=>!progress.seen.includes(id);
 if(heistAvailable&&unseen('heistIntro'))return 'heistIntro';
 if(view==='outfit')return prestige>1&&unseen('hideout')?'hideout':undefined;
 if(view!=='venture'||mode==='roster')return;
 if(mode==='home'){
  if(unseen('build'))return 'build';
  if(loot&&prestige===1&&unseen('fence'))return 'fence';
  if(loot&&prestige>1&&unseen('invest'))return 'invest';
  if(equipment&&unseen('kit'))return 'kit';
  if(forgeReady&&unseen('forge'))return 'forge';
 }
 if(mode==='craft'&&unseen('board'))return 'board';
 if(placed&&unseen('loop'))return 'loop';
 if(loops&&unseen('glyphs'))return 'glyphs';
 if(ready&&unseen('ready'))return 'ready';
 if(prestige>1&&ready&&retry&&unseen('retry'))return 'retry';
 if(!slot)return;
 if(unseen('venture'))return 'venture';
 if(slot.assignment==='heist'){
  if(unseen('heist'))return 'heist';
  if(prestige>1&&slot.phase==='decision'&&unseen('capture'))return 'capture';
 }else{
  if(slot.earned&&unseen('patrol'))return 'patrol';
  if(prestige>1&&slot.spoils&&unseen('spoils'))return 'spoils';
  if(inFortress(slot)&&unseen('fortress'))return 'fortress';
 }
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
 const s=100;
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
  for(const after of kind==='active'?[false,true]:[true]){
   ctx.save();
   ctx.translate(kind==='loop'?130:after?250:10,20);
   if(!after){
    ctx.strokeStyle='#849ca4';ctx.lineWidth=2;ctx.setLineDash([6,6]);
    ctx.beginPath();ctx.roundRect(3,103,194,94,9);ctx.stroke();ctx.setLineDash([]);
   }
   const visible=after?board:board.slice(0,1);
   const analysis=analyze(visible);
   for(const t of visible)drawTile(ctx,t,s,analysis,false,false,after?.7:0);
   ctx.restore();
  }
 }
 return canvas;
}

function illustrate(host,art,drawTile,prestige){
 if(['rotate','loop','active'].includes(art))host.append(diagram(art,drawTile));
 else if(art==='kit'||art==='haul'||art==='invest'){
  const packs=(art==='kit'?['ordinary','excellent','exceptional']:['strong']).map((rarity,i)=>{
   const pack={...PACKS[i],rarity};
   return {...pack,price:packPrice(pack)};
  });
  if(art==='haul')host.innerHTML=sealedPackIcon+'<span class="exchange">→</span>';
  for(const pack of packs)host.append(createPackCard(pack,drawTile));
  if(art==='invest')host.insertAdjacentHTML('beforeend','<span class="exchange">→</span>'+investmentIcon);
 }else if(art==='heistPlan'){
  host.innerHTML='<img src="./art/concepts/grand-heist-table.webp" alt=""><div class="heist-plan">'+gem().repeat(prestige===1?1:5)+'</div>';
 }else if(art==='gems'){host.innerHTML=prestige===1?gem():gem()+gem('risk')+gem('active');
 }else if(art==='glyphs'){
  host.innerHTML='<div class="glyph-rows">'+['sword','exfil','sprint'].map(glyphRow).join('')+'</div>';
 }else if(art==='beats'){
  host.innerHTML=['sword','sword','sprint','exfil'].map(key=>attributeBadge(key,10)).join('')+'<b>Z<sup>z</sup></b>';
 }else host.innerHTML='<img src="'+art+'" alt="">';
}

export function lessonText({current,page=0,hero='Bramble',full},prestige){
 const copy=lessons[current].pages[page][1];
 if(prestige===1&&current==='heistIntro')return 'Time for Bramble to make a name for himself! Steal one Royal Gem to complete the Grand Heist and grow your empire.';
 if(current==='heist'&&prestige===1)return 'Steal the Gem before the Alert meter fills. Bramble will bring it home automatically.';
 if(current==='capture'&&full)return "Return to secure the Gems you've stolen. Only secured Gems count toward Prestige.";
 if(current==='fortress'&&hero!=='Bramble')return copy.replace('Bramble',hero).replace('He’ll','They’ll');
 return copy.replaceAll('Bramble',hero);
}

// Save the page as well as the tutorial trigger.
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
 return (progress,prestige)=>{
  if(!progress.current){dialog.close();return;}
  const {title,pages}=lessons[progress.current],index=progress.page;
  const [heading,,art]=pages[index];
  find('header strong').textContent=title;
  const host=find('.lesson-art');
  host.replaceChildren();
  const hero=CHARACTER_ART[progress.hero];
  const scene=hero&&({
    patrol:hero.base.exfil[0],
    ready:hero.base.ready[0],fortress:hero.fortress.sword[0],capture:hero.fortress.panache[0]
  })[progress.current];
  illustrate(host,scene??art,drawTile,prestige);
  find('h2').textContent=prestige===1&&progress.current==='heist'?'Steal the Gem':heading;
  const text=lessonText(progress,prestige);
  const paragraph=find('p');
  paragraph.textContent=text;paragraph.hidden=!text;
  if(progress.current==='fortress'){
   // Keep each symbol with its word. Only static SVG is parsed as markup.
   paragraph.replaceChildren();
   for(const part of text.split(/\b(Alert|Spooked)\b/)){
    if(part!=='Alert'&&part!=='Spooked'){paragraph.append(part);continue;}
    const term=document.createElement('span');
    term.innerHTML=part==='Alert'?triangle(true):spookedIcon;
    term.firstElementChild.setAttribute('aria-hidden','true');
    term.append(part);
    paragraph.append(term);
   }
  }
  find('footer span').innerHTML=pages.length===1?'':pages.map((_,i)=>'<i class="'+(index===i?'active':'')+'"></i>').join('');
  find('footer span').setAttribute('aria-label','Page '+(index+1)+' of '+pages.length);
  find('[data-action=back]').disabled=index===0;
  const next=find('.primary');
  next.textContent=index===pages.length-1?'Continue':'Next';
  if(!dialog.open)dialog.showModal();
  next.focus();
 };
}
