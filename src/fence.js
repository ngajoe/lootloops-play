import {createHideout} from './hideout.js';
import {referenceValue,sealedCredit,rollPack,buildPack,RARITIES} from './progression.js';
import {GLYPHS} from './glyphs.js';
import {PACKS,defaultLoadout,recruitKit} from './packs.js';

import {adventurerName,stashCapacity,adventurers} from './unlocks.js';
export {nextPrize} from './unlocks.js';

export {referenceValue,sealedCredit};
export function packPrice({level=0,budget=40,rarity='ordinary'},cycle=1){
 return Math.round(referenceValue(level,cycle)*budget/40*RARITIES[rarity].premium/100);
}
export const chargeSteps=[1800,7200,28800,86400];
function charge(store,now){
 return Math.min(chargeSteps.at(-1),Math.max(0,(now-store.started)/1000));
}
export const patrolLevel=(fence,kit)=>fence.stores?.[kit]?.patrolLevel??(fence.stores?1:fence.level);
export function recordPatrolLevel(fence,kit,level,now=Date.now()){
 const store=fence.stores?.[kit];
 if(!store||level<=store.level)return;
 const retained=charge(store,now)*referenceValue(store.level)/referenceValue(level);
 store.started=now-retained*1000;
 store.level=level;
}
export function forgeStatus(fence,kit=0,now=Date.now()){
 const store=fence.stores?.[kit];
 if(store){
  const seconds=charge(store,now),index=chargeSteps.findLastIndex(t=>seconds>=t);
  const base=chargeSteps[index]??0,next=chargeSteps[index+1];
  return {level:store.level,index,tier:rarityOrder[index],unlocked:true,full:!next,
   remaining:next?Math.ceil(next-seconds):0,fraction:next?(seconds-base)/(next-base):1};
 }
 return {unlocked:false,index:-1,fraction:0};
}
const haulFor=(fence,kit)=>fence.stores?.[kit]?.haul??fence.haul;
export function frontHaul(fence,kit=0){
  const haul=haulFor(fence,kit);
  const levels=Object.keys(haul).map(Number);
  const level=levels.length?Math.min(...levels):0;
  return {level,count:haul[level]??0,total:Object.values(haul).reduce((a,b)=>a+b,0)};
}
function addHaul(target,level,count){
  if(count>0)target[level]=(target[level]??0)+count;
}
function fillKits(fence){
  while(fence.kits.length<fence.questCapacity){
    const index=fence.kits.length;
    const packs=recruitKit(adventurerName(index),0,()=>fence.nextPackId++,fence.prestige);
    for(const pack of packs){pack.owner=index;pack.price=packPrice(pack,fence.prestige);}
    fence.packs.push(...packs);
    fence.kits.push(packs.map(pack=>pack.id));
  }
}
export function freshFence(prestige=1){
  const fence={prestige,claims:{},pendingRewards:null,level:1,progress:0,haul:{},inventoryCapacity:stashCapacity(prestige),
    questCapacity:Math.min(prestige,adventurers.length),packs:[],retiredStarters:prestige===1?[6,7,8]:PACKS.map(p=>p.id),kits:prestige===1?[defaultLoadout()]:[],nextPackId:9};
  if(prestige>=2)fence.hideout=createHideout();
  fillKits(fence);
  const started=Date.now();
  fence.stores=fence.kits.map(()=>({started,level:1,haul:{}}));
  return fence;
}

// Every kit gets identical starting equipment. The spare cards deliberately
// cover shapes and glyphs that a random level-zero roll could miss.
export function characterTestFence(){
 const f=freshFence();
 delete f.stores;
 Object.assign(f,{characterTest:true,kits:[],questCapacity:adventurers.length,
   inventoryCapacity:20,retiredStarters:PACKS.map(p=>p.id)});
 for(const name of adventurers){
   const kit=recruitKit('Bramble',0,()=>f.nextPackId++);
   f.kits.push(kit.map(p=>p.id));
   f.packs.push(...kit);
 }
 const types=['sword','exfil','sprint','focus','panache','riposte','distract','swipe'];
 for(let i=0;i<20;i++){
   const attribute=types[i%types.length],shape=i%9;
   const wire={};
   if(i%4&1)wire.direction=-1;
   if(i%4&2)wire.altCell=i<10?0:1;
   const support=['exfil','sprint'].includes(attribute)?'sword':['sword','exfil','sprint'][i%3];
   const pack=buildPack(f.nextPackId++,0,attribute,shape,support,(shape+1)%9===4?5:(shape+1)%9,2,{signature:i%8<4,wire});
   f.packs.push({...pack,price:packPrice(pack),rarity:'ordinary'});
 }
 return f;
}

const rarityOrder=Object.keys(RARITIES);
const signatureName=pack=>GLYPHS[pack.tiles[0].attribute].label;
const inventoryOrders={
  Value:(a,b)=>b.price-a.price,
  Level:(a,b)=>(b.level??0)-(a.level??0),
  Rarity:(a,b)=>rarityOrder.indexOf(b.rarity??'ordinary')-rarityOrder.indexOf(a.rarity??'ordinary'),
  Glyph:(a,b)=>signatureName(a).localeCompare(signatureName(b),'en')
};
export const INVENTORY_SORTS=Object.keys(inventoryOrders);
export function sortedInventory(fence,kit=0){
  const compare=inventoryOrders[fence.inventorySort??'Value'];
  // A Haul often produces many packs of the same level and rarity.
  return spares(fence,kit).sort((a,b)=>compare(a,b)||inventoryOrders.Value(a,b)||a.id-b.id);
}
export function spares(fence,kit=0){
  const unavailable=new Set([...fence.kits.flat(),...fence.retiredStarters]);
  return [...PACKS,...fence.packs].filter(p=>!unavailable.has(p.id)&&(!fence.stores||(p.owner??0)===kit));
}
export function equipPack(fence,id,kit,slot){
  const target=fence.kits[kit];
  if(!Number.isInteger(slot)||!target?.[slot]||target[slot]===id)return false;
  const source=fence.kits.find(ids=>ids.includes(id));
  if(fence.stores&&source&&source!==target)return false;
  if(source)source[source.indexOf(id)]=target[slot];
  else if(!spares(fence,kit).some(p=>p.id===id))return false;
  target[slot]=id;
  return true;
}
// The front level and Forge tier are captured when the drag starts. A return
// during the drag must never cause a different stack to be consumed.
export function contribution(fence,source,forge=false,crew=0){
 if(forge)return null;
 const sealed=source.kind==='haul';
 if(!sealed&&source.kind!=='stash')return null;
 const pack=sealed?null:spares(fence,source.kit).find(p=>p.id===source.id);
 const front=frontHaul(fence,source.kit);
 if(sealed?(!front.count||source.level!==front.level):!pack)return null;
 const unit=sealed?sealedCredit(front.level,fence.prestige):pack.price;
 return {level:sealed?front.level:pack.level,count:1,credit:fence.prestige===1&&!fence.characterTest?0:unit};
}
export function tradeAtFence(fence,source,destination,random=Math.random,crew=0){
 const kit=source.kit??0;
 if(!fence.kits[kit])return null;
 const next=structuredClone(fence);
 let count=1,credit=0;
 const opened=[];
 if(destination==='stash'){
  const room=fence.inventoryCapacity-spares(fence,kit).length;
  if(room<=0)return null;
  function open(level,tier){
   const pack=rollPack(next.nextPackId++,level,random,{tier,discovery:fence.characterTest?8:fence.prestige,smithy:fence.hideout?.levels[11]});
   pack.price=packPrice(pack,fence.prestige);
   pack.owner=kit;
   next.packs.push(pack);
   opened.push(pack);
  }
  if(source.kind==='forge'){
   const status=forgeStatus(fence,kit);
   if(!status.unlocked||!status.tier||status.tier!==source.tier||source.level!==status.level)return null;
   next.stores[kit].started=Date.now();
   open(status.level,status.tier);
  }else if(source.kind==='haul'){
   const front=frontHaul(fence,kit);
   if(!front.count||front.level!==source.level)return null;
   const haul=haulFor(next,kit);
   count=Math.min(room,front.total);
   for(let i=0;i<count;i++){
    const {level}=frontHaul(next,kit);
    open(level);
    if(!--haul[level])delete haul[level];
   }
  }else return null;
 }else{
  if(destination!=='forge'&&destination!=='invest')return null;
  const payment=contribution(fence,source,destination==='forge',crew);
  if(!payment)return null;
  ({count,credit}=payment);
  if(source.kind==='stash'){
   if(PACKS.some(p=>p.id===source.id))next.retiredStarters.push(source.id);
   else next.packs=next.packs.filter(p=>p.id!==source.id);
  }
  if(source.kind==='haul'){
   const haul=haulFor(next,kit);
   if(!--haul[source.level])delete haul[source.level];
  }
  next.progress+=credit;
 }
 return {fence:next,pack:opened[0],opened,credit,count};
}
export function retirePack(fence,id){
 return tradeAtFence(fence,{kind:'stash',id},'invest')?.fence??null;
}

// The caller persists the returned treasure, cleared slot and progress together.
export function investSpoils(fence,q){
  if(!fence?.hideout||!q.spoils)return;
  fence.progress+=q.spoils-(q.investedSpoils??0);
  q.investedSpoils=q.spoils;
}
export function settleHomeQuest(treasure,slot,fence,kit=0){
  if(slot?.phase!=='home')return {treasure,slot};
  if(fence){
    if(fence.stores&&slot.patrolStart!=null)fence.stores[kit].patrolLevel=slot.level;
    for(const [level,count] of Object.entries(slot.haul??{}))addHaul(haulFor(fence,kit),level,count);
    investSpoils(fence,slot);
  }
  return {treasure:treasure+(slot.secured||0),slot:null};
}
