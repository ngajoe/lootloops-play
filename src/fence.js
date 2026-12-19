import {rollPack,tuning,SET_SIZE,RARITIES} from './progression.js';
import {GLYPHS} from './glyphs.js';
import {PACKS,defaultLoadout,kitSize,recruitKit} from './packs.js';

import {FORGE_LEVEL,adventurerName,kitLevels,rewardAt,stashCapacity} from './unlocks.js';
export {nextPrize} from './unlocks.js';

// Invest and Forge each round the original value once, per pack.
export const referenceValue=level=>10*(1+tuning.increase/100)**(level-1);
const credit=(value,forge)=>Math.max(1,Math.round(value*(forge?tuning.forgePercent/100:1)));
export const sealedCredit=(level,forge=false)=>credit(referenceValue(level)*tuning.sealedPercent/100,forge);
export const levelGoal=level=>Math.round(5*(sealedCredit(level)+sealedCredit(level+1))*tuning.goalPercent/100);
export function packPrice({level=0,budget=40,rarity='ordinary'},forge=false){
  const value=(level?referenceValue(level):5)*budget/40*RARITIES[rarity].premium/100;
  return credit(value,forge);
}
export const forgeCosts=level=>[1.5,3,6,12].map(factor=>Math.round(referenceValue(level)*factor));
export function forgeStatus(fence){
  const costs=forgeCosts(fence.level),balance=fence.forge;
  const index=costs.findLastIndex(cost=>balance>=cost);
  const cost=costs[index]??0,next=costs[index+1];
  return {index,cost,tier:rarityOrder[index],next,full:next===undefined,
    unlocked:fence.level>=FORGE_LEVEL,fraction:next===undefined?1:(balance-cost)/(next-cost)};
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
    const packs=recruitKit(adventurerName(index),kitLevels[index],()=>fence.nextPackId++);
    for(const pack of packs)pack.price=packPrice(pack);
    fence.packs.push(...packs);
    fence.kits.push(packs.map(pack=>pack.id));
  }
}
export function freshFence(){
  const fence={level:1,progress:0,haul:{},forge:0,bossCleared:0,inventoryCapacity:5,
    questCapacity:1,packs:[],retiredStarters:[],kits:[defaultLoadout()],nextPackId:9};
  return fence;
}

// Currency in a legacy save buys sealed packs once. No fractional pack is lost.
function exchange(balance,level){
 const unit=sealedCredit(level);
 return {count:Math.floor(balance/unit),remainder:balance%unit};
}
export function migrateBalance(saved,fence){
 const legacy=!fence.haul;
 if(legacy){
  const {count,remainder}=exchange(saved.fenceTreasure??0,fence.level??1);
  fence.haul={};
  addHaul(fence.haul,fence.level??1,count);
  fence.progress=(fence.progress??0)+remainder;
  saved.fenceTreasure=count;
 }
 for(const q of saved.questSlots??[]){
  if(!q||q.haul)continue;
  const {count,remainder}=exchange(q.treasure??0,fence.level??1);
  q.haul={};q.treasure=count;q.legacyCredit=remainder;
  addHaul(q.haul,fence.level??1,count);
  if(q.phase==='home')q.secured=count;
  if(q.earned!=null)q.earned=count;
  delete q.swipeLoot;
 }
}
export function migrateFence(fence,planned){
 if(!fence.kits){
  Object.assign(fence,{level:1,progress:0,bossCleared:0,retiredStarters:[],kits:[[...planned]]});
 }
 fence.haul??={};fence.forge??=0;
 fence.progress=(fence.progress??0)+Math.ceil((fence.thirds??0)/3);
 for(const pack of fence.packs){
  pack.level??=1;
  pack.price=packPrice(pack);
 }
 fence.nextPackId=Math.max(fence.nextPackId||9,...fence.packs.map(p=>p.id+1));
 fence.kits.forEach((ids,i)=>ids.splice(kitSize(adventurerName(i))));
 fence.inventoryCapacity=Math.max(fence.inventoryCapacity,stashCapacity(fence.level),spares(fence).length);
 delete fence.offers;delete fence.thirds;delete fence.freeReroll;
 advanceFence(fence,false);
 return fence;
}
const rarityOrder=Object.keys(RARITIES);
const signatureName=pack=>GLYPHS[pack.tiles[0].attribute].label;
const inventoryOrders={
  Value:(a,b)=>a.price-b.price,
  Level:(a,b)=>(a.level??0)-(b.level??0),
  Rarity:(a,b)=>rarityOrder.indexOf(a.rarity??'ordinary')-rarityOrder.indexOf(b.rarity??'ordinary'),
  Glyph:(a,b)=>signatureName(a).localeCompare(signatureName(b),'en')
};
export const INVENTORY_SORTS=Object.keys(inventoryOrders);
export function sortedInventory(fence){
  const compare=inventoryOrders[fence.inventorySort??'Value'];
  return spares(fence).sort((a,b)=>compare(a,b)||a.id-b.id);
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
function advanceFence(fence,announce=true){
  while(fence.progress>=levelGoal(fence.level)){
    fence.progress-=levelGoal(fence.level);
    fence.level++;
    const reward=rewardAt(fence.level);
    // Save each reveal with its reward. Migration silently restores legacy progress.
    if(announce&&reward&&!(reward.kind==='recruit'&&reward.index<fence.questCapacity)){
      const entry={level:fence.level};
      if(reward.kind==='stash')entry.slots=fence.inventoryCapacity+1;
      (fence.pendingUnlocks??=[]).push(entry);
    }
    if(reward?.kind==='stash')fence.inventoryCapacity++;
    if(reward?.kind==='recruit')fence.questCapacity=Math.max(fence.questCapacity,reward.index+1);
  }
  fillKits(fence);
}

// The front level and Forge tier are captured when the drag starts. A return
// during the drag must never cause a different stack to be consumed.
export function contribution(fence,source,forge=false,all=false){
 const status=forgeStatus(fence);
 if(forge&&(!status.unlocked||status.full))return null;
 const sealed=source.kind==='haul';
 if(!sealed&&source.kind!=='stash')return null;
 const pack=sealed?null:spares(fence).find(p=>p.id===source.id);
 const front=frontHaul(fence);
 if(sealed?(!front.count||source.level!==front.level):!pack)return null;
 const unit=sealed?sealedCredit(front.level,forge):packPrice(pack,forge);
 let count=sealed&&all?Math.min(front.count,source.count):1;
 if(forge)count=Math.min(count,Math.ceil((forgeCosts(fence.level).at(-1)-fence.forge)/unit));
 if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(unit*count))return null;
 return {count,credit:count*unit};
}
export function tradeAtFence(fence,source,destination,all=false,random=Math.random){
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
  }else if(source.kind==='haul'&&source.level&&frontHaul(fence).level===source.level){
   level=source.level;
  }else return null;
  pack=rollPack(next.nextPackId++,level,random,{tier,discovery:fence.level});
  pack.price=packPrice(pack);
  next.packs.push(pack);
 }else{
  if(destination!=='forge'&&destination!=='invest')return null;
  const payment=contribution(fence,source,destination==='forge',all);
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

// The caller persists the returned treasure, cleared slot and unlocks together.
export function settleHomeQuest(treasure,slot,fence){
  if(slot?.phase!=='home')return {treasure,slot};
  if(fence){
    fence.bossCleared=Math.max(fence.bossCleared,slot.best??0,Math.floor((slot.defeated||0)/SET_SIZE));
    for(const [level,count] of Object.entries(slot.haul??{}))addHaul(fence.haul,level,count);
    fence.progress+=slot.legacyCredit??0;
    advanceFence(fence);
  }
  return {treasure:treasure+(slot.secured||0),slot:null};
}
