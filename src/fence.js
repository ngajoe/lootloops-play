import {referenceValue,sealedCredit,rollPack,buildPack,tuning,SET_SIZE,RARITIES} from './progression.js';
import {GLYPHS} from './glyphs.js';
import {PACKS,defaultLoadout,recruitKit} from './packs.js';

import {FORGE_LEVEL,adventurerName,stashCapacity,adventurers} from './unlocks.js';
export {nextPrize} from './unlocks.js';

// Invest and Forge each round the original value once, per pack.
export {referenceValue,sealedCredit};
export const levelGoal=level=>Math.round(90*tuning.goalPercent/100*(1+tuning.goalGrowth/100)**(level-1));
export function packPrice({level=0,budget=40,rarity='ordinary'},cycle=1){
 return Math.round(referenceValue(level,cycle)*budget/40*RARITIES[rarity].premium/100);
}
export const forgeCosts=(level,cycle=1)=>[1.5,2.5,4,7.5].map(factor=>Math.round(referenceValue(level,cycle)*factor));
export function forgeStatus(fence){
  const costs=forgeCosts(fence.level,fence.prestige),balance=fence.forge;
  const index=costs.findLastIndex(cost=>balance>=cost);
  const cost=costs[index]??0,next=costs[index+1];
  return {index,cost,tier:rarityOrder[index],next,full:next===undefined,
    unlocked:fence.prestige>=FORGE_LEVEL,fraction:next===undefined?1:(balance-cost)/(next-cost)};
}
export function frontHaul(fence){
  const levels=Object.keys(fence.haul).map(Number);
  const level=levels.length?Math.min(...levels):0;
  return {level,count:fence.haul[level]??0,total:Object.values(fence.haul).reduce((a,b)=>a+b,0)};
}
function addHaul(target,level,count){
  if(count>0)target[level]=(target[level]??0)+count;
}
function fillKits(fence){
  while(fence.kits.length<fence.questCapacity){
    const index=fence.kits.length;
    const packs=recruitKit(adventurerName(index),0,()=>fence.nextPackId++,fence.prestige);
    for(const pack of packs)pack.price=packPrice(pack,fence.prestige);
    fence.packs.push(...packs);
    fence.kits.push(packs.map(pack=>pack.id));
  }
}
export function freshFence(prestige=1){
  const fence={prestige,claims:{},pendingRewards:null,level:1,progress:0,haul:{},forge:0,inventoryCapacity:stashCapacity(prestige),
    questCapacity:Math.min(prestige,adventurers.length),packs:[],retiredStarters:prestige===1?[6,7,8]:PACKS.map(p=>p.id),kits:prestige===1?[defaultLoadout()]:[],nextPackId:9};
  fillKits(fence);
  return fence;
}

// Every kit gets identical starting equipment. The spare cards deliberately
// cover shapes and glyphs that a random level-zero roll could miss.
export function characterTestFence(){
 const f=freshFence();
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
export function sortedInventory(fence){
  const compare=inventoryOrders[fence.inventorySort??'Value'];
  // A Haul often produces many packs of the same level and rarity.
  return spares(fence).sort((a,b)=>compare(a,b)||inventoryOrders.Value(a,b)||a.id-b.id);
}
export function spares(fence){
  const unavailable=new Set([...fence.kits.flat(),...fence.retiredStarters]);
  return [...PACKS,...fence.packs].filter(p=>!unavailable.has(p.id));
}
export function equipPack(fence,id,kit,slot){
  const target=fence.kits[kit];
  if(!Number.isInteger(slot)||!target?.[slot]||target[slot]===id)return false;
  const source=fence.kits.find(ids=>ids.includes(id));
  if(source)source[source.indexOf(id)]=target[slot];
  else if(!spares(fence).some(p=>p.id===id))return false;
  target[slot]=id;
  return true;
}
export function advanceFence(fence){
  while(fence.progress>=levelGoal(fence.level)){
    fence.progress-=levelGoal(fence.level);
    fence.level++;
  }
}

// The front level and Forge tier are captured when the drag starts. A return
// during the drag must never cause a different stack to be consumed.
export function contribution(fence,source,forge=false,crew=0){
 if(forge){
  const status=forgeStatus(fence);
  if(!status.unlocked||status.full)return null;
 }
 const sealed=source.kind==='haul';
 if(!sealed&&source.kind!=='stash')return null;
 const pack=sealed?null:spares(fence).find(p=>p.id===source.id);
 const front=frontHaul(fence);
 if(sealed?(!front.count||source.level!==front.level):!pack)return null;
 const unit=sealed?sealedCredit(front.level,fence.prestige):pack.price;
 return {level:sealed?front.level:pack.level,count:1,credit:unit};
}
export function tradeAtFence(fence,source,destination,random=Math.random,crew=0){
 const next=structuredClone(fence);
 let count=1,credit=0,pack;
 if(destination==='stash'){
  if(spares(fence).length>=fence.inventoryCapacity)return null;
  let level,tier;
  if(source.kind==='forge'){
   const status=forgeStatus(fence);
   if(!status.unlocked||!status.tier||status.tier!==source.tier||source.level!==fence.level)return null;
   next.forge-=status.cost;
   level=fence.level;tier=status.tier;
  }else if(source.kind==='haul'&&frontHaul(fence).count&&frontHaul(fence).level===source.level){
   level=source.level;
  }else return null;
  pack=rollPack(next.nextPackId++,level,random,{tier,discovery:fence.characterTest?8:fence.prestige,powerCycle:fence.prestige});
  pack.price=packPrice(pack,fence.prestige);
  next.packs.push(pack);
 }else{
  if(destination!=='forge'&&destination!=='invest')return null;
  const payment=contribution(fence,source,destination==='forge',crew);
  if(!payment)return null;
  ({count,credit}=payment);
  if(source.kind==='stash'){
   if(PACKS.some(p=>p.id===source.id))next.retiredStarters.push(source.id);
   else next.packs=next.packs.filter(p=>p.id!==source.id);
  }
  if(destination==='forge')next.forge+=credit;
  else {next.progress+=credit;advanceFence(next);}
 }
 if(source.kind==='haul'){
  next.haul[source.level]-=count;
  if(!next.haul[source.level])delete next.haul[source.level];
 }
 return {fence:next,pack,credit,count};
}
export function retirePack(fence,id){
 return tradeAtFence(fence,{kind:'stash',id},'invest')?.fence??null;
}

// The caller persists the returned treasure, cleared slot and progress together.
export function settleHomeQuest(treasure,slot,fence){
  if(slot?.phase!=='home')return {treasure,slot};
  if(fence){
    for(const [level,count] of Object.entries(slot.haul??{}))addHaul(fence.haul,level,count);
    slot.investedSpoils=slot.spoils??0;
    // Overflow progress is the durable pending upgrade until Hideout opens.
    fence.progress+=slot.investedSpoils;
  }
  return {treasure:treasure+(slot.secured||0),slot:null};
}
