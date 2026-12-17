import {rollPack,cumulative,growthSum,tuning,SET_SIZE,RARITIES} from './progression.js';
import {GLYPHS} from './glyphs.js';
import {PACKS,defaultLoadout,kitSize,recruitKit} from './packs.js';

import {adventurerName,kitLevels,rewardAt,stashCapacity} from './unlocks.js';
export {nextPrize} from './unlocks.js';

const treasureGoal=level=>Math.max(1,Math.round(cumulative(level)));
export const FIRST_INVESTMENT=15;
export function levelGoal(level){
  if(tuning.fenceGrowth!==undefined)return Math.round(growthSum(FIRST_INVESTMENT,tuning.fenceGrowth,level));
  // Match the actual whole treasure paid over the last four sets.
  const loot=treasureGoal(level)-(level>4?treasureGoal(level-4):0);
  return Math.max(FIRST_INVESTMENT,Math.round(loot*tuning.fencePercent/100));
}
export const rerollPrice=fence=>Math.ceil(treasureGoal(fence.level)*tuning.rerollPercent/100);

// Round each pack or reroll independently, using its original cost.
export const investmentValue=price=>Math.ceil(price/3);
export function levelUpPrice(fence){
  return 2*Math.max(0,levelGoal(fence.level)-fence.progress);
}
function creditInvestment(fence,price,random){
  fence.progress+=investmentValue(price);
  advanceFence(fence,random);
}
export function packPrice({level=0,budget=40,rarity='ordinary'}){
  // Use integer ratios, rounding only the final purchase price.
  const reference=level?treasureGoal(level)*tuning.packPercent:500;
  return Math.ceil(reference*budget*RARITIES[rarity].premium/400000);
}
function restock(fence,random){
  fence.offers=[0,0,1,2].map(offset=>{
    const pack=rollPack(fence.nextPackId++,Math.max(0,fence.level-offset),random);
    pack.price=packPrice(pack);
    return {type:'pack',pack};
  });
}
function fillKits(fence){
  while(fence.kits.length<fence.questCapacity){
    const index=fence.kits.length;
    const packs=recruitKit(adventurerName(index),kitLevels[index],()=>fence.nextPackId++);
    fence.packs.push(...packs);
    fence.kits.push(packs.map(pack=>pack.id));
  }
}
export function freshFence(random=Math.random){
  const fence={level:1,progress:0,bossCleared:0,inventoryCapacity:5,
    questCapacity:1,packs:[],retiredStarters:[],kits:[defaultLoadout()],nextPackId:9};
  restock(fence,random);
  return fence;
}

// Older offers had no locked price. Keep owned packs, capacity and the planned kit.
export function migrateFence(fence,planned,random=Math.random){
  if(fence.kits){
    fence.progress??=0;
    // Preserve earned slots even when the new cadence would award fewer.
    fence.inventoryCapacity=Math.max(fence.inventoryCapacity,stashCapacity(fence.level));
    // Release old fifth slots into the Stash without destroying an owned pack.
    fence.kits.forEach((ids,i)=>{ids.splice(kitSize(adventurerName(i)));});
    fence.inventoryCapacity=Math.max(fence.inventoryCapacity,spares(fence).length);
    delete fence.freeReroll;
    // Settle any banked credit from the previous playtest exactly once.
    if(fence.thirds>0)fence.progress+=investmentValue(fence.thirds);
    delete fence.thirds;
    // Release any progress previously held behind a fortress lock.
    advanceFence(fence,random,false);
    return fence;
  }
  fence.nextPackId=Math.max(fence.nextPackId||9,...fence.packs.map(p=>p.id+1));
  for(const pack of fence.packs){
    pack.level??=1;
    pack.price??=packPrice(pack);
  }
  Object.assign(fence,{level:1,progress:0,bossCleared:0,
    retiredStarters:[],kits:[[...planned]]});
  fillKits(fence);
  restock(fence,random);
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
function advanceFence(fence,random=Math.random,announce=true){
  const previousLevel=fence.level;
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
  // A single investment can cross several levels. Only roll the final offers.
  if(fence.level!==previousLevel)restock(fence,random);
}
export function retirePack(fence,id,random=Math.random){
  const pack=spares(fence).find(p=>p.id===id);
  if(!pack)return null;
  const next=structuredClone(fence);
  if(PACKS.some(p=>p.id===id))next.retiredStarters.push(id);
  else next.packs=next.packs.filter(p=>p.id!==id);
  creditInvestment(next,pack.price,random);
  return next;
}

// The caller persists the returned treasure, cleared slot and unlocks together.
export function settleHomeQuest(treasure,slot,fence){
  if(slot?.phase!=='home')return {treasure,slot};
  if(fence){
    fence.bossCleared=Math.max(fence.bossCleared,slot.best??0,Math.floor((slot.defeated||0)/SET_SIZE));
    advanceFence(fence);
  }
  return {treasure:treasure+(slot.secured||0),slot:null};
}
export function tradeAtFence(fence,treasure,choice,random=Math.random){
  if(!Number.isSafeInteger(treasure)||treasure<0)return null;
  if(choice==='level-up'){
    const cost=levelUpPrice(fence);
    if(!cost||treasure<cost)return null;
    const next=structuredClone(fence);
    next.progress=levelGoal(fence.level);
    advanceFence(next,random);
    return {fence:next,treasure:treasure-cost};
  }
  const reroll=choice==='reroll';
  const offer=Number.isInteger(choice)?fence.offers[choice]:null;
  if(!reroll&&(!offer||spares(fence).length>=fence.inventoryCapacity))return null;
  const cost=reroll?rerollPrice(fence):offer.pack.price;
  if(treasure<cost)return null;
  const next=structuredClone(fence);
  if(reroll){
    creditInvestment(next,cost,random);
    if(next.level===fence.level)restock(next,random);
  }else{
    next.packs.push(next.offers[choice].pack);
    next.offers[choice]=null;
  }
  return {fence:next,treasure:treasure-cost};
}
