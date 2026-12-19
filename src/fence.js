import {rollPack,tuning,SET_SIZE,RARITIES} from './progression.js';
import {GLYPHS} from './glyphs.js';
import {PACKS,defaultLoadout,recruitKit} from './packs.js';

import {CREW_LEVEL,FORGE_LEVEL,adventurerName,kitLevels,rewardAt} from './unlocks.js';
export {nextPrize} from './unlocks.js';

// Invest and Forge each round the original value once, per pack.
export const referenceValue=level=>10*(1+tuning.increase/100)**(level-1);
export const goalSurcharge=level=>(level-1)*tuning.goalGrowth;
export const crewMultiplier=count=>(1+tuning.crewPercent/100)**count;
export const contributes=(level,best)=>level>=CREW_LEVEL&&best>level;
export function crewCount(fence,bests={}){
 return fence.kits.filter((_,index)=>contributes(fence.level,bests[adventurerName(index)])).length;
}
const credit=(value,forge,count)=>Math.max(1,Math.round(value*crewMultiplier(count)*(forge?tuning.forgePercent/100:1)));
export const sealedCredit=(level,forge=false,count=0)=>credit(referenceValue(level)*tuning.sealedPercent/100,forge,count);
export const levelGoal=level=>Math.round(5*(sealedCredit(level)+sealedCredit(level+1))*tuning.goalPercent*(100+goalSurcharge(level))/10000);
export function packPrice({level=0,budget=40,rarity='ordinary'},forge=false,count=0){
  const value=(level?referenceValue(level):5)*budget/40*RARITIES[rarity].premium/100;
  return credit(value,forge,count);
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
function advanceFence(fence){
  while(fence.progress>=levelGoal(fence.level)){
    fence.progress-=levelGoal(fence.level);
    fence.level++;
    const reward=rewardAt(fence.level);
    if(reward){
      const entry={level:fence.level};
      if(reward.kind==='stash')entry.slots=fence.inventoryCapacity+1;
      (fence.pendingUnlocks??=[]).push(entry);
      if(fence.level===CREW_LEVEL)fence.pendingUnlocks.push({level:fence.level,crew:true});
    }
    if(reward?.kind==='stash')fence.inventoryCapacity++;
    if(reward?.kind==='recruit')fence.questCapacity=Math.max(fence.questCapacity,reward.index+1);
  }
  fillKits(fence);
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
 const unit=sealed?sealedCredit(front.level,forge,crew):packPrice(pack,forge,crew);
 // Snapshot the displayed quantity at pickup. A homecoming mid-drag
 // must not turn a single sacrifice into a whole stack.
 const stack=sealed&&source.count!=null?source:front;
 let count=sealed&&stack.total>stack.count?Math.min(front.count,stack.count):1;
 if(forge)count=Math.min(count,Math.ceil((forgeCosts(fence.level).at(-1)-fence.forge)/unit));
 if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(unit*count))return null;
 return {level:sealed?front.level:pack.level,count,credit:count*unit};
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
  }else if(source.kind==='haul'&&source.level&&frontHaul(fence).level===source.level){
   level=source.level;
  }else return null;
  pack=rollPack(next.nextPackId++,level,random,{tier,discovery:fence.level});
  pack.price=packPrice(pack);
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

// The caller persists the returned treasure, cleared slot and unlocks together.
export function settleHomeQuest(treasure,slot,fence){
  if(slot?.phase!=='home')return {treasure,slot};
  if(fence){
    fence.bossCleared=Math.max(fence.bossCleared,slot.best??0,Math.floor((slot.defeated||0)/SET_SIZE));
    for(const [level,count] of Object.entries(slot.haul??{}))addHaul(fence.haul,level,count);
    advanceFence(fence);
  }
  return {treasure:treasure+(slot.secured||0),slot:null};
}
