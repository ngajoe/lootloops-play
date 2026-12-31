import {crewIcon,attributeIcon,glyphValue,sealedPackIcon} from './attribute-icons.js';
import {rarityName,RARITIES} from './progression.js';
import {facilityChip} from './power-ui.js';
import {countdown} from './hideout-ui.js';
import {cost} from './hideout.js';
import {contribution,frontHaul,forgeStatus,sealedCredit,spares} from './fence.js';
import {frame,localPoint} from './layout.js';

const coin=attributeIcon('treasure');
const tiers=Object.keys(RARITIES);
const lv=n=>`<span><span class="level-prefix">Lv</span>${glyphValue(n)}</span>`;
const cue='<svg viewBox="0 0 24 20" stroke="currentColor" fill="none" stroke-width="3.4" aria-hidden="true"><path d="m4 3 8 6 8-6M4 11l8 6 8-6"/></svg>';
const sealed='<svg class="sealed-art" preserveAspectRatio="none" viewBox="0 0 128 114"><defs><linearGradient id="tan" x2=".2" y2="1"><stop stop-color="#cd9358"/><stop offset="1" stop-color="#956036"/></linearGradient><pattern id="ink" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 6 0" stroke="#4d2b16" stroke-width="1" opacity=".29"/></pattern></defs><g stroke="#3d2117" stroke-width="2"><rect x="6" y="2" width="55" height="110" rx="8" fill="url(#tan)"/><rect x="68" y="2" width="54" height="110" rx="8" fill="#56341d"/><rect x="73" y="7" width="44" height="87" rx="6" fill="url(#tan)"/></g><g fill="url(#ink)"><rect x="6" y="2" width="55" height="110" rx="8"/><rect x="73" y="7" width="44" height="87" rx="6"/></g><g fill="none" stroke="#f8c27e" stroke-opacity=".6"><rect x="9" y="5" width="49" height="104" rx="6"/><rect x="76" y="10" width="38" height="81" rx="4"/></g></svg>';
const wrap=`<svg class="binding" viewBox="-3 -3 138 180" aria-hidden="true">
<defs>
<linearGradient id="hide" x2="1" y2="0"><stop stop-color="#672015"/><stop offset=".1" stop-color="#c24c24"/><stop offset=".22" stop-color="#a9331d"/><stop offset=".76" stop-color="#932418"/><stop offset=".91" stop-color="#b34527"/><stop offset="1" stop-color="#5b1913"/></linearGradient>
<linearGradient id="fold" x2="0" y2="1"><stop stop-color="#441007"/><stop offset=".012" stop-color="#f09551"/><stop offset=".035" stop-color="#da7238" stop-opacity=".35"/><stop offset=".06" stop-color="#5f1510" stop-opacity="0"/><stop offset=".94" stop-color="#5f1510" stop-opacity="0"/><stop offset=".98" stop-color="#421208" stop-opacity=".65"/><stop offset="1" stop-color="#c06235"/></linearGradient>
<g id="leather">
<rect x="-13" y="-1" width="26" height="176" rx="3" fill="url(#hide)" stroke="#30100c" stroke-width="2"/>
<path d="M-9 3V171M9 3V171" fill="none" stroke="#ffc170" stroke-width="1.6" stroke-dasharray="4 3"/>
<rect x="-13" y="-1" width="26" height="176" rx="3" fill="url(#fold)"/>
</g></defs>
<path d="M50 1H82V173H50ZM0 73H132V105H0Z" fill="#280702" opacity=".57"/>
<use href="#leather" x="66"/>
<use href="#leather" transform="translate(0 87) rotate(-90) scale(1 .7586)"/>
<g transform="translate(66 87) scale(1.12)"><circle cy="3" r="23" fill="#381611" opacity=".65"/><path d="M-22-9Q-20-19-13-19L-5-23Q4-26 10-21Q22-18 21-9Q27-2 22 8Q22 17 12 20Q6 25-4 22Q-13 26-19 16Q-25 11-22 4Q-27-4-22-9Z" fill="#d6462c" stroke="#681e13" stroke-width="2"/><circle r="17" fill="#942519" stroke="#ff8654" stroke-width="2"/><path d="M0-15Q3-3 15 0Q3 3 0 15Q-3 3-15 0Q-3-3 0-15Z" fill="#ffe9a5"/></g></svg>`;

const blanks=`<svg class="blanks" viewBox="0 0 124 128" aria-hidden="true">
 <g fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-opacity=".4" stroke-width="2">
 <rect x="5" y="4" width="54" height="120" rx="8"/><rect x="65" y="4" width="54" height="120" rx="8"/>
 <rect x="71" y="10" width="42" height="91" rx="5"/></g>
 <path fill="currentColor" d="M36 10Q38 22 47 23Q38 25 36 36Q34 25 25 23Q34 22 36 10ZM88 19Q89 26 95 27Q89 28 88 35Q87 28 81 27Q87 26 88 19ZM93 78Q95 88 103 90Q95 91 93 102Q91 91 83 90Q93 88 93 78Z"/>
</svg>`;
const marks=index=>'<span class="pack-marks">'+'<i></i>'.repeat(index+1)+'</span>';
const header=(level,index,value)=>`<span class="market-value">${lv(level)}<span>${coin}${glyphValue(value)}</span></span>`;
const quality=tier=>tier?`<strong class="quality">${rarityName(tier)}</strong>`:'';
export const forgeExample=`<div class="parcel forge excellent">${marks(2)}${blanks}${quality('excellent')}</div>`;
export const qualityRow=tiers.map((tier,i)=>`<b class="pack-marks ${tier}">${marks(i)}${rarityName(tier)}</b>`).join(' → ');

const $=id=>document.getElementById(id);
const faces=new WeakMap();
function paint(element,html){
 if(faces.get(element)===html)return;
 faces.set(element,html);
 element.innerHTML=html;
}
function meter(id,fraction,label){
 const node=$(id);
 if(!node.firstChild)node.innerHTML=(id==='charge'?'':cue)+'<span></span>';
 node.style.setProperty('--fill',Math.min(100,100*fraction)+'%');
 node.lastChild.textContent=label;
}
function chargeMeter(status){
 const node=$('charge');
 node.dataset.tier=status.index;
 meter('charge',status.fraction,status.full?'Full':countdown(status.remaining));
}
const packLevels=(fence,status)=>[status.level,fence.hideout?.levels[11]].join();
export function refreshCharge(fence,kit){
 const status=forgeStatus(fence,kit);
 const node=$('charge');
 if(+node.dataset.tier!==status.index||node.dataset.levels!==packLevels(fence,status))renderMarket(fence,null,kit);
 else chargeMeter(status);
}
export function renderMarket(fence,drag,kit=0){
 const front=frontHaul(fence,kit),status=forgeStatus(fence,kit);
 const forge=$('forge-pack'),haul=$('haul-pack'),goal=cost(fence.level);
 const full=spares(fence,kit).length>=fence.inventoryCapacity;
 const source=drag?.moved?drag.source:null;
 const lockedOut=source?.kind==='kit'||source?.kind==='forge';
 const hauling=source?.kind==='haul';
 const offered=source??{kind:'haul',kit,...front};
 const toForge=contribution(fence,offered,true);
 const toInvest=contribution(fence,offered,false);
 const credit=drag?.target?.dataset.destination==='invest'?toInvest?.credit??0:0;
 const ready=fence.progress>=goal;
 $('show-fence').classList.toggle('level-ready',ready);
 const preview=$('investment-preview');
 preview.style.left=100*Math.min(fence.progress,goal)/goal+'%';
 preview.style.width=100*Math.min(credit,Math.max(0,goal-fence.progress))/goal+'%';
 $('fence-level').textContent=glyphValue(fence.level);
 $('fence-progress').max=goal;
 $('fence-progress').value=fence.progress;
 $('fence-progress').setAttribute('aria-valuetext',`${fence.progress} invested toward ${goal}`);
 paint($('fence-goal'),coin+glyphValue(fence.progress)+' / '+glyphValue(goal));
 if(!fence.hideout){
 const level=ready?'<span class="upgrade-level">'+cue+lv(fence.level)+'</span>':lv(fence.level);
 paint($('fence-summary'),level+' · '+sealedPackIcon+glyphValue(front.total));
 $('fence-summary').setAttribute('aria-label',`Fence level ${fence.level}${ready?', level up ready':''}, ${front.total} ${front.total===1?"pack":"packs"} in Haul`);
 }
 $('invest-pack').disabled=!!lockedOut;
 const disposal=fence.prestige===1&&!fence.characterTest?'Discard':'Invest';
 document.querySelector('.market-title.invest').textContent=disposal;
 $('invest-pack').setAttribute('aria-label',disposal+' pack');
 $('forge-title').hidden=!status.unlocked;
 forge.hidden=!status.unlocked;
 forge.parentNode.classList.toggle('no-forge',!status.unlocked);
 const personal=!!fence.stores;
 $('haul-title').textContent=personal?'Haul':'Haul ×'+glyphValue(front.total);
 if(personal){
  chargeMeter(status);
  const levels=fence.hideout?.levels;
  $('charge').dataset.levels=packLevels(fence,status);
  paint($('forge-power'),levels?facilityChip(levels,3,status.level):'');
  paint($('haul-power'),levels&&front.count?facilityChip(levels,3,front.level):'');
  meter('investment',fence.progress/goal,glyphValue(Math.floor(fence.progress))+' / '+glyphValue(Math.ceil(goal)));
  const count=Math.min(5,front.total);
  paint($('haul-slots'),'<i class="filled"></i>'.repeat(count)+'<i></i>'.repeat(5-count));
 }
 haul.disabled=!front.count;
 haul.setAttribute('aria-label',front.count?`Haul, ${front.total} treasures, ${front.count} at level ${front.level}`:'Empty Haul');
 paint(haul,front.count?header(front.level,-1,sealedCredit(front.level,fence.prestige))+sealed+wrap:'');
 for(const tier of tiers)forge.classList.toggle(tier,status.tier===tier);
 forge.classList.toggle('locked',!status.unlocked);
 forge.classList.toggle('muted',!!lockedOut||status.full&&source?.kind!=='forge'&&!!source);
 forge.disabled=!status.unlocked||personal&&(!status.tier||full);
 if(personal){
  forge.setAttribute('aria-label',`Forge level ${status.level}, ${status.tier?rarityName(status.tier):'charging'}`);
  paint(forge,'<span class="market-value">'+lv(status.level)+'</span>'+blanks+quality(status.tier));
 }
 for(const [target,payment,side] of [[forge,toForge,'left'],[$('invest-pack'),toInvest,'right']]){
  const hint=$('haul-'+side);
  hint.hidden=!payment||!!source&&!hauling;
  if(!hint.hidden)paint(hint,cue);
  let quote=target.querySelector('.drop-quote');
  if(!source||!payment){quote?.remove();continue;}
  if(!quote){
   quote=document.createElement('span');
   quote.className='drop-quote';
   target.append(quote);
  }
  if(!payment.credit){paint(quote,disposal);continue;}
  paint(quote,`<span>${lv(payment.level)} Pack</span><strong>+${coin}${glyphValue(payment.credit)}</strong>`);
  target.setAttribute('aria-label',`${target===forge?'Forge':'Invest'} one level ${payment.level} pack for ${payment.credit}`);
 }
 for(const [id,visible] of [['forge-down',status.tier&&!full&&!source],['haul-down',front.count&&!full&&!source]]){
  const hint=$(id);hint.hidden=!visible;
  if(!hint.firstChild)hint.innerHTML=cue;
 }
}

// The saved cards stay in their sorted slots. No screen overlay or input lock.
export function flipHaul(cards){
 return Promise.all(cards.map(async(card,i)=>{
  const cover=document.createElement('span');
  cover.className='haul-cover';
  cover.innerHTML=sealedPackIcon;
  card.append(cover);
  const delay=i*100;
  const flip=card.animate([
   {transform:'perspective(480px) rotateY(-12deg) scale(.92)'},
   {transform:'perspective(480px) rotateY(-89deg)',offset:.4},
   {transform:'perspective(480px) rotateY(6deg) scale(1.03)',filter:'brightness(1.6)',boxShadow:'0 0 18px var(--rim)',offset:.73},
   {transform:'none',filter:'brightness(1)',boxShadow:'0 0 0 transparent'}
  ],{duration:380,delay,fill:'backwards',easing:'linear'});
  cover.animate([{opacity:1},{opacity:0}],{delay:delay+152,duration:1,fill:'forwards'});
  try{await flip.finished;}finally{cover.remove();}
 }));
}

const point=el=>{
 const r=el.getBoundingClientRect();
 return localPoint(r.x+r.width/2,r.y+r.height/2,document.body.getBoundingClientRect(),frame.scale);
};
export async function animateTrade(face,target,trade,origin){
 const layer=document.createElement('div');
 layer.className='trade-effect';
 layer.setAttribute('aria-hidden','true');
 document.body.append(layer);
 const make=(name,x,y)=>{
  const el=document.createElement('div');
  el.className=name;
  el.style.left=x+'px';el.style.top=y+'px';
  layer.append(el);
  return el;
 };
 const animations=[];
 function play(el,frames,duration,delay=0){
  animations.push(el.animate(frames,{duration,delay,fill:'both',easing:'ease-in-out'}).finished);
 }
 const burst=(x,y,color,count,delay)=>{
  for(let i=0;i<count;i++){
   const a=i*2.4,d=65+(i%5)*8;
   const star=make('spark',x,y);
   star.style.background=i%2?color:'#fff';
   star.style.width=star.style.height=(10+i%4*4)+'px';
   play(star,[{opacity:0},{opacity:1,offset:.35},{opacity:0,transform:`translate(${Math.cos(a)*d*2}px,${Math.sin(a)*d*2.3}px)`}],600,delay+i*6);
  }
 };
 try{
  const {x,y}=point(target);
  face.classList.remove('pack-drag','dragging');
  face.classList.add('face');
  layer.append(face);
  if(trade.pack){
   const index=tiers.indexOf(trade.pack.rarity),hold=[400,650,1000,1600][index];
   const mid={x:frame.width/2,y:frame.height/2},color=getComputedStyle(target).getPropertyValue('--rim');
   const shade=make('shade',0,0);
   shade.style.cssText='inset:0;background:radial-gradient(ellipse,'+color+'55,#03080eee 55%),#02091199';
   layer.prepend(shade);
   play(shade,[{opacity:0},{opacity:1,offset:.27},{opacity:1,offset:.78},{opacity:0}],hold+910);
   const center=`translate(${mid.x}px,${mid.y}px)`;
   face.style.left=face.style.top='0';
   play(face,[{transform:`translate(${origin.x}px,${origin.y}px) scale(.85) rotate(15deg)`},
    {transform:center+' scale(1.85)',offset:.68},{transform:center+' scale(0,1.85)'}],395);
   const seal=face.querySelector('.binding');
   if(seal)play(seal,[{opacity:1},{opacity:0,transform:'scale(1.5)'}],180,215);
   const card=make('face',0,0);
   target.style.visibility='hidden';
   const copy=target.cloneNode(true);
   copy.style.visibility='visible';
   copy.querySelectorAll('canvas').forEach((c,i)=>c.getContext('2d').drawImage(target.querySelectorAll('canvas')[i],0,0));
   card.append(copy);
   const duration=hold+515;
   play(card,[{transform:center+' scale(0,1.85)'},{transform:center+' scale(1.85)',offset:165/duration},
    {transform:center+' scale(1.85)',offset:1-350/duration},{transform:`translate(${x}px,${y}px)`}],duration,395);
   const flash=document.createElement('div');
   flash.className='flash';
   card.append(flash);
   play(flash,[{backgroundPosition:'100% 0'},{backgroundPosition:'0% 0'}],370,490);
   const tag=make('tag',mid.x,mid.y-200);
   tag.style.color=color;tag.textContent=rarityName(trade.pack.rarity);
   play(tag,[{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.8},{opacity:0}],hold+260,395);
   burst(mid.x,mid.y,color,7+index*6,370);
  }else{
   face.style.left=x+'px';face.style.top=y+'px';
   play(face,[{transform:`translate(${origin.x-x}px,${origin.y-y}px) rotate(15deg) scale(.85)`},{transform:'none'}],140);
   const edge=make('burn',0,0);face.append(edge);
   play(edge,[{top:'192px'},{top:'-27px'}],850);
   play(face,[{clipPath:'polygon(0 0,100% 0,100% 191px,0 207px)'},{clipPath:'polygon(0 0,100% 0,100% -28px,0 -12px)'}],850);
   for(let i=0;i<38;i++){
    const t=(i+4)/47,f=(i*37%100)/100;
    const ash=make('ash',x+(f-.5)*128,y+110-219*(1-Math.cos(Math.PI*t))/2-17*f);
    ash.style.width=3+i%4+'px';ash.style.height=4+i%3*2+'px';
    play(ash,[{opacity:0,background:'#ffd586'},{opacity:1,offset:.1},{background:'#97755e',offset:.42},
     {opacity:0,transform:`translate(${Math.sin(i)*22}px,55px) rotate(${i*37}deg)`}],370,t*850);
   }
   const tag=make('tag',x,y-55);
   tag.style.color=target.id==='forge-pack'?'#dfbaff':'#ffd484';
   tag.innerHTML='+'+coin+glyphValue(trade.credit);
   play(tag,[{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.7},{opacity:0,top:(y-105)+'px'}],850,340);
   if(trade.upgrade)burst(x,y,getComputedStyle(target).getPropertyValue('--rim'),12,550);
  }
  await Promise.all(animations);
 }finally{
  target.style.visibility='';
  if(trade.pack)target.classList.add('acquired');
  layer.remove();
 }
}
