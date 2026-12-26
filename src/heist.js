import {gemEncounter,heistUnlockLevel} from './progression.js';
import {beginExfil} from './quest.js';
import {freshFence} from './fence.js';
import {prestigeRewards} from './unlocks.js';

export function tally(fence,slots=[]){
 const secured=Object.values(fence.claims).reduce((a,n)=>a+n,0);
 let risk=0,active=0;
 for(const slot of slots){
  if(slot?.assignment!=='heist')continue;
  risk+=slot.gems;
  if(slot.phase==='questing')active++;
 }
 const goal=fence.characterTest?3:2*fence.kits.length+1;
 return {goal,secured,risk,active,occupied:secured+risk+active,won:secured>=goal};
}
export const heistUnlocked=fence=>!!fence.characterTest||fence.level>=heistUnlockLevel(fence.prestige);
export function nextGem(fence,slots,retry){
 if(!heistUnlocked(fence))return null;
 return reservation(fence,slots,retry);
}
export function nextPressGem(fence,slots){return reservation(fence,slots);}
function reservation(fence,slots,retry){
 const {occupied,goal,won}=tally(fence,slots);
 const index=occupied-(fence.claims[retry]??0);
 if(won||index>=goal)return null;
 return gemEncounter(fence.prestige,index);
}
export function startHeist(q,fence,slots){
 const target=nextGem(fence,slots,q.adventurer);
 if(!target)return false;
 delete fence.claims[q.adventurer];
 Object.assign(q,{assignment:'heist',encounter:target,gemIndices:[target.index],gems:0});
 return true;
}
export function pressOn(q,fence,slots){
 if(q.phase!=='decision')return false;
 // An expedition already underway before the unlock gate can still finish.
 const target=nextPressGem(fence,slots);
 if(!target)return false;
 Object.assign(q,{encounter:target,phase:'questing',damage:0,heat:0,fortressMs:0,stunMs:0});
 q.gemIndices.push(target.index);
 delete q.capturedAt;
 return true;
}
export function secureGems(index,fence,slots,walls,now){
 const q=slots[index];
 if(q?.phase!=='decision'||!q.gems)return false;
 fence.claims[q.adventurer]=q.gems;
 q.bankedGems=q.gems;
 q.gems=0;
 const {won}=tally(fence,slots);
 slots.forEach((slot,i)=>{
  if((i!==index&&!won)||slot?.assignment!=='heist'||['returning','home'].includes(slot.phase))return;
  const delay=i===index&&won?Math.max(0,2000-(now-walls[i])):0;
  beginExfil(slot,0,true);
  if(delay)Object.assign(slot,{phase:'clearing',remaining:delay,nextTickMs:delay});
  walls[i]=now;
 });
 return true;
}
export function prestigeReset(fence){
 if(fence.characterTest)return null;
 if(!tally(fence).won)return null;
 const next=freshFence(fence.prestige+1);
 next.pendingRewards=prestigeRewards(fence.prestige);
 return next;
}
