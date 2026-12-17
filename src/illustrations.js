import {SYLVIE_ILLUSTRATIONS} from './sylvie-illustrations.js';
import {FLICK_ILLUSTRATIONS} from './flick-illustrations.js';
import {BROCK_ILLUSTRATIONS} from './brock-illustrations.js';
import {VESPER_ILLUSTRATIONS} from './vesper-illustrations.js';
import {ALERT_ILLUSTRATIONS} from './alert-illustrations.js';
import {WILLA_ILLUSTRATIONS} from './willa-illustrations.js';
import {CLOVER_ILLUSTRATIONS} from './clover-illustrations.js';
import {PIP_ILLUSTRATIONS} from './pip-illustrations.js';
import {SET_SIZE} from './progression.js';
// Final approved Bramble set, including the six v2 corrections (2026-12-14).
const panel=name=>`./art/runtime/bramble/bramble-${name}.webp`;
export const BRAMBLE_ART={
 idle:['b01-v01','b02-v01','b03-v02'].map(panel),
 crafting:['b04-v01','b05-v01','b06-v01'].map(panel),
 ready:['b07-v01','b08-v01'].map(panel),
 sword:['b09-v-v01','b10-v-v01','b11-v-v01','b12-v-v01'].map(panel),
 sprint:['b13-v-v03','b14-v-v01','b15-v-v02'].map(panel),
 riposte:['b16-v-v03','b27-v-v02'].map(panel),
 distract:['b17-v-v02','b28-v-v01'].map(panel),
 swipe:['b18-v-v03','b29-v-v01'].map(panel),
 focus:[panel('b19-v-v01')],panache:[panel('b20-v-v01')],
 recovery:['b21-v02','b22-v01'].map(panel),
 exfil:['b23-v02','b24-v02','b25-v01','b26-v02'].map(panel)
};
export const BRAMBLE_FORTRESS_ART={
 sword:['b09-c-v01','b10-c-v01','b11-c-v01','b12-c-v01'].map(panel),
 sprint:['b13-c-v01','b14-c-v01','b15-c-v02'].map(panel),
 riposte:['b16-c-v03','b27-c-v02'].map(panel),
 distract:['b17-c-v01','b28-c-v02'].map(panel),
 swipe:['b18-c-v01','b29-c-v01'].map(panel),
 focus:[panel('b19-c-v01')],panache:[panel('b20-c-v01')]
};
export const BRAMBLE_ASSETS=[...Object.values(BRAMBLE_ART).flat(),...Object.values(BRAMBLE_FORTRESS_ART).flat()];
// Pip metadata is shared with the inspector so approved versions cannot drift.
const pipKey={Idle:'idle',Crafting:'crafting',Ready:'ready',Sneak:'sword',Rush:'sprint',Riposte:'riposte',Distract:'distract',Swipe:'swipe',Focus:'focus',Panache:'panache',Recovery:'recovery',Exfil:'exfil'};
function characterArt(panels,fortress){
 const art={};
 for(const p of [...panels].sort((a,b)=>a.sequence-b.sequence)){
  if(!pipKey[p.action]||(p.setting==='Fortress')!==fortress)continue;
  (art[pipKey[p.action]]??=[]).push(p.src);
 }
 return art;
}
export const PIP_ART=characterArt(PIP_ILLUSTRATIONS,false),PIP_FORTRESS_ART=characterArt(PIP_ILLUSTRATIONS,true);
export const PIP_ASSETS=PIP_ILLUSTRATIONS.map(p=>p.src);
export const CLOVER_ART=characterArt(CLOVER_ILLUSTRATIONS,false),CLOVER_FORTRESS_ART=characterArt(CLOVER_ILLUSTRATIONS,true);
export const CLOVER_ASSETS=CLOVER_ILLUSTRATIONS.map(p=>p.src);
export const WILLA_ART=characterArt(WILLA_ILLUSTRATIONS,false),WILLA_FORTRESS_ART=characterArt(WILLA_ILLUSTRATIONS,true);
export const WILLA_ASSETS=WILLA_ILLUSTRATIONS.map(p=>p.src);
export const VESPER_ART=characterArt(VESPER_ILLUSTRATIONS,false),VESPER_FORTRESS_ART=characterArt(VESPER_ILLUSTRATIONS,true);
export const VESPER_ASSETS=VESPER_ILLUSTRATIONS.map(p=>p.src);
export const BROCK_ART=characterArt(BROCK_ILLUSTRATIONS,false),BROCK_FORTRESS_ART=characterArt(BROCK_ILLUSTRATIONS,true);
export const BROCK_ASSETS=BROCK_ILLUSTRATIONS.map(p=>p.src);
export const FLICK_ART=characterArt(FLICK_ILLUSTRATIONS,false),FLICK_FORTRESS_ART=characterArt(FLICK_ILLUSTRATIONS,true);
export const FLICK_ASSETS=FLICK_ILLUSTRATIONS.map(p=>p.src);
export const SYLVIE_ART=characterArt(SYLVIE_ILLUSTRATIONS,false),SYLVIE_FORTRESS_ART=characterArt(SYLVIE_ILLUSTRATIONS,true);
export const SYLVIE_ASSETS=SYLVIE_ILLUSTRATIONS.map(p=>p.src);
export const CHARACTER_ART={Sylvie:{base:SYLVIE_ART,fortress:SYLVIE_FORTRESS_ART,assets:SYLVIE_ASSETS},Flick:{base:FLICK_ART,fortress:FLICK_FORTRESS_ART,assets:FLICK_ASSETS},Brock:{base:BROCK_ART,fortress:BROCK_FORTRESS_ART,assets:BROCK_ASSETS},Vesper:{base:VESPER_ART,fortress:VESPER_FORTRESS_ART,assets:VESPER_ASSETS},Willa:{base:WILLA_ART,fortress:WILLA_FORTRESS_ART,assets:WILLA_ASSETS},Clover:{base:CLOVER_ART,fortress:CLOVER_FORTRESS_ART,assets:CLOVER_ASSETS},Bramble:{base:BRAMBLE_ART,fortress:BRAMBLE_FORTRESS_ART,assets:BRAMBLE_ASSETS},Pip:{base:PIP_ART,fortress:PIP_FORTRESS_ART,assets:PIP_ASSETS}};
export const ALERT_ART=Object.fromEntries([...ALERT_ILLUSTRATIONS,...SYLVIE_ILLUSTRATIONS.filter(p=>p.action==='Alert / Panic'),...FLICK_ILLUSTRATIONS.filter(p=>p.action==='Alert / Panic'),...BROCK_ILLUSTRATIONS.filter(p=>p.action==='Alert / Panic'),...VESPER_ILLUSTRATIONS.filter(p=>p.action==='Alert / Panic')].map(p=>[p.character,p.src]));
export const ILLUSTRATION_ASSETS=[...new Set([...Object.values(CHARACTER_ART).flatMap(art=>art.assets),...Object.values(ALERT_ART)])];
const actionKeys=new Set(['sword','sprint','riposte','distract','swipe','focus','panache']);
export const ILLUSTRATION_TIMING={fade:10000,pulse:300,recoveryStart:3000,recoveryBlend:2000,homeCycle:12000,page:650,alert:1500,panic:5000};

// event.value is the resolved value shown on the actual beat (including boosts).
// rankOrder contains engine indices in the same order as the visible UI tracks.
export function selectIllustrationGlyph(quest,rankOrder=[],previousGlyph=null){
 const ranks=new Map(rankOrder.map((index,rank)=>[index,rank]));
 return (quest?.lastActions??[]).map(event=>({
  ...event,attribute:quest.loops[event.loop]?.actions[event.index]?.attribute
 })).filter(event=>event.value>0&&(quest.phase==='returning'
  ?event.attribute==='exfil':quest.phase==='questing'&&event.attribute!=='exfil'&&actionKeys.has(event.attribute)))
 .sort((a,b)=>Number(a.attribute===previousGlyph)-Number(b.attribute===previousGlyph)||b.value-a.value||(ranks.get(a.loop)??a.loop)-(ranks.get(b.loop)??b.loop))[0]?.attribute??null;
}
const clamp=n=>Math.max(0,Math.min(1,n));
export function illustrationEnvelope(age,phase,reducedMotion=false){
 const fade=clamp(age/ILLUSTRATION_TIMING.fade);
 const pulse=reducedMotion?0:1-clamp(age/ILLUSTRATION_TIMING.pulse);
 return {
  brightness:1-.84*fade+.35*pulse,
  flash:.10*pulse,
  scale:reducedMotion?1:1+.16*(1-fade),
  recovery:phase==='questing'?clamp((age-ILLUSTRATION_TIMING.recoveryStart)/ILLUSTRATION_TIMING.recoveryBlend):0
 };
}

// Use the expedition clock so remounts and offline catch-up cannot replay old events.
export function alertOverlay(character,quest,pendingMs=0){
 const src=ALERT_ART[character];
 if(!src||!Number.isFinite(quest?.elapsed))return null;
 const panic=quest.phase==='returning'&&Number.isFinite(quest.panicAt);
 const event=panic?quest.panicAt:quest.phase==='questing'&&quest.alerts>0?quest.lastAlert:undefined;
 if(!Number.isFinite(event))return null;
 const age=quest.elapsed+Math.max(0,pendingMs)-event,duration=panic?ILLUSTRATION_TIMING.panic:ILLUSTRATION_TIMING.alert;
 if(age<0||age>=duration)return null;
 return {src,kind:panic?'panic':'alert',label:panic?'PANICKED!':`ALERT ${quest.alerts}`,age,opacity:1-age/duration};
}

// Presentation state only: never stored in the quest or the user's save.
// Existing woodland panels by role. Keep stationary lookout art out of travel.
const patrolIndex={Bramble:3,Pip:1,Clover:2,Willa:1,Vesper:3,Brock:3,Flick:3,Sylvie:3};
export class IllustrationState{
 constructor(){this.character=null;this.serial=0;this.variants=new Map();}
 choose(key,fortress=false,patrol=false){
  const art=CHARACTER_ART[this.character];
  let choices=(fortress?art.fortress[key]:null)??art.base[key];
  if(key==='exfil'){
   const index=patrolIndex[this.character];
   if(patrol)return choices[index];
   choices=choices.filter((_,i)=>i!==index);
  }
  const variantKey=`${this.character}:${fortress?'fortress':'shared-village'}:${key}`;
  const index=((this.variants.get(variantKey)??-1)+1)%choices.length;
  this.variants.set(variantKey,index);return choices[index];
 }
 update({character,activity,quest,rankOrder=[],now,pendingMs=0}){
  const phase=quest?.phase==='questing'||quest?.phase==='returning'?quest.phase:'home';
  const homeKey=activity==='Ready'?'ready':activity==='Crafting'?'crafting':'idle';
  const fortress=phase==='questing'&&((quest.defeated??0)+1)%SET_SIZE===0;
  const settingChanged=fortress!==this.fortress;
  this.fortress=fortress;
  const identityChanged=character!==this.character;
  const phaseChanged=identityChanged||phase!==this.phase||(phase!=='home'&&quest!==this.quest);
  const homeChanged=phase==='home'&&homeKey!==this.key;
  const newBeat=quest&&quest.tick!==this.tick;
  this.character=character;this.phase=phase;this.quest=quest;this.tick=quest?.tick;
  const art=CHARACTER_ART[character];
  if(!art){this.src=null;return null;}
  const glyph=newBeat||phaseChanged?selectIllustrationGlyph(quest,rankOrder,phaseChanged?null:this.key):null;
  const cycle=phase==='home'&&homeKey!=='ready'&&art.base[homeKey].length>1&&now-this.since>=ILLUSTRATION_TIMING.homeCycle;
  const patrol=phase==='returning'&&!glyph&&(newBeat||phaseChanged)&&quest.lastActions?.some(
   event=>quest.loops[event.loop].actions[event.index].attribute==='exfil'&&event.value===0);
  if(phaseChanged||homeChanged||settingChanged||glyph||cycle||patrol){
   this.key=phase==='home'?homeKey:phase==='returning'?'exfil':glyph??'sword';
   this.src=this.choose(this.key,fortress,patrol);this.since=now;this.serial++;
   this.recoverySrc=this.choose('recovery');
   // Phase changes win over an action on that same beat.
   this.transition=identityChanged?'none':phaseChanged||homeChanged||cycle?'page':'action';
  }
  return {character,src:this.src,key:this.key,phase,serial:this.serial,transition:this.transition,
   overlay:alertOverlay(character,quest,pendingMs),age:Math.max(0,now-this.since),setting:fortress?'fortress':phase==='questing'?'village':'shared',recoverySrc:this.recoverySrc};
 }
}

export function installIllustrations(host){
 const state=new IllustrationState(),cache=new Map();
 const stage=document.createElement('span');stage.className='illustration';stage.setAttribute('aria-hidden','true');
 const old=document.createElement('span'),oldImage=document.createElement('img'),oldRecovery=document.createElement('img'),current=document.createElement('img'),recovery=document.createElement('img'),paper=document.createElement('span'),flash=document.createElement('span');
 for(const img of [oldImage,oldRecovery,current,recovery]){img.alt='';img.draggable=false;}
 old.append(oldImage,oldRecovery);
 old.className='illustration-old';current.className='illustration-current';recovery.className='illustration-recovery';paper.className='illustration-paper';
 flash.className='illustration-flash';
 const warning=document.createElement('span'),warningImage=document.createElement('img'),warningLabel=document.createElement('span');
 warning.className='illustration-warning';warningLabel.className='illustration-warning-label';
 warningImage.alt='';warningImage.draggable=false;warning.hidden=true;
 warning.append(warningImage,warningLabel);
 stage.append(current,recovery,flash,old,paper,warning);host.prepend(stage);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let requested=-1,displayed=-1,request=0,visible=null,latest=null,retryAfter=0;
 function load(src){
  if(!cache.has(src))cache.set(src,new Promise(resolve=>{
   const img=new Image();img.onload=()=>resolve(true);img.onerror=()=>{cache.delete(src);resolve(false);};img.src=src;
  }));
  return cache.get(src);
 }
 // Warm only characters displayed by this host, without blocking startup.
 const warmed=new Set();
 function preload(character){
  if(warmed.has(character))return;
  warmed.add(character);
  const warm=()=>[...CHARACTER_ART[character].assets,ALERT_ART[character]].filter(Boolean).forEach(load);
  if('requestIdleCallback'in window)requestIdleCallback(warm);else setTimeout(warm,0);
 }
 function clearAnimations(){for(const el of [old,current,paper])for(const a of el.getAnimations())a.cancel();old.hidden=true;paper.hidden=true;}
 function show(view){
  clearAnimations();
  if(visible){
   oldImage.src=visible;oldImage.style.filter=current.style.filter;oldImage.style.transform=current.style.transform;
   oldRecovery.src=recovery.src;oldRecovery.style.opacity=recovery.style.opacity;oldRecovery.style.filter=recovery.style.filter;
  }
  current.src=view.src;visible=view.src;displayed=view.serial;
  recovery.src=view.recoverySrc;host.classList.add('has-illustration');
  stage.dataset.panel=view.key;stage.dataset.setting=view.setting;
  if(view.transition==='page'&&oldImage.getAttribute('src')&&!motion.matches){
   old.hidden=false;paper.hidden=false;
   old.animate([{clipPath:'polygon(-30% 0,100% 0,100% 100%,0 100%)'},{clipPath:'polygon(100% 0,130% 0,130% 100%,130% 100%)'}],{duration:ILLUSTRATION_TIMING.page,easing:'ease-in-out',fill:'forwards'});
   const wipe=paper.animate([{transform:'translateX(-140%) skewX(-22deg)'},{transform:'translateX(520%) skewX(-22deg)'}],{duration:ILLUSTRATION_TIMING.page,easing:'ease-in-out'});
   wipe.onfinish=()=>{old.hidden=true;paper.hidden=true;};
  }
 }
 return input=>{
  const view=state.update(input);
  if(view&&latest?.character!==view.character){
   request++;requested=-1;displayed=-1;visible=null;retryAfter=0;
   clearAnimations();host.classList.remove('has-illustration');
  }
  latest=view;
  warning.hidden=true;
  if(view?.overlay){
   const overlay=view.overlay;
   const paint=()=>{
    if(latest?.character!==view.character||latest?.overlay?.src!==overlay.src)return;
    const active=latest.overlay;
    warningImage.src=active.src;warningLabel.textContent=active.label;
    warning.dataset.kind=active.kind;warning.style.opacity=String(active.opacity);
    warningImage.style.filter=`brightness(${motion.matches?1:1+.55*(1-clamp(active.age/400))})`;
    warningImage.style.transform=`scale(${motion.matches?1:1+.16*(1-clamp(active.age/5000))})`;
    warning.hidden=false;
   };
   load(overlay.src).then(ok=>{if(ok)paint();});
  }
  if(view)preload(view.character);
  if(!view){request++;requested=-1;displayed=-1;visible=null;retryAfter=0;clearAnimations();host.classList.remove('has-illustration');return;}
  if(view.serial!==requested&&input.now>=retryAfter){
   requested=view.serial;const token=++request;
   load(view.src).then(ok=>{
    if(token!==request)return;
    if(ok){retryAfter=0;show(latest);}else {requested=-1;retryAfter=input.now+5000;host.classList.remove('has-illustration');}
   });
  }
  if(displayed!==view.serial)return;
  const envelope=view.phase==='home'?{brightness:1,scale:1,recovery:0,flash:0}:illustrationEnvelope(view.age,view.phase,motion.matches);
  current.style.filter=`brightness(${envelope.brightness})`;
  current.style.transform=`scale(${envelope.scale})`;
  flash.style.opacity=String(envelope.flash);
  recovery.style.opacity=String(envelope.recovery);
  // The source is already dark-blue graded; a second near-black filter loses
  // the worried eyes at the portrait's actual ~185px logical width.
  recovery.style.filter=`brightness(${.85-.2*clamp(view.age/ILLUSTRATION_TIMING.fade)})`;
  if(motion.matches)clearAnimations();
 };
}
