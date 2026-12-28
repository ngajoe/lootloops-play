import {investSpoils,recordPatrolLevel} from './fence.js';
import {soloHeist,secureGems,pressOn} from './heist.js';
import {freshState,workshopComplete} from './workshop.js';
import {startQuest,advanceElapsed,enableExpedition,inFortress,nextActionMs} from './quest.js';
export const slotBusy=slot=>!!slot&&slot.phase!=='home';
export function prepareExpedition(workshop,slot,analysis,timestamp=new Date().toISOString(),nextPackIds=workshop.packIds,speed=1,adventurer='Bramble',level=1,prestige=1,facilities){
  if(!workshopComplete(workshop)||slotBusy(slot))return null;
  const snapshot=structuredClone(workshop);
  const expedition=startQuest(analysis,speed,adventurer,workshop);
  expedition.seed=workshop.seed??Math.floor(Math.random()*2**32);
  enableExpedition(expedition,level,prestige,facilities);
  return {workshop:freshState(nextPackIds),slot:{...expedition,snapshot,committedAt:timestamp}};
}
export function restoreSlot(saved){
  const {tuning,saveId,completedRuns,fenceTreasure,fence,questSlots=[],questWalls,saveVersion,pointsVersion,...workshop}=saved;
  return {workshop,slot:questSlots[saved.activeKit??0]??null};
}
export function slotAction(slot){
  if(!slot)return 'Loot Patrol';
  if(slot.assignment==='heist')return slot.phase==='decision'?'Return':null;
  return ['hiding','questing'].includes(slot.phase)?'Return':null;
}

// Every slot advances on its own elapsed clock, whether or not it is selected.
export function advanceQuestSlots(slots,walls,now){
 let changed=false;
 slots.forEach((slot,index)=>{
  if(!slot){walls[index]=now;return;}
  if(slot.phase==='home'){changed=true;return;}
  const consumed=advanceElapsed(slot,now-walls[index]);
  if(consumed>0){walls[index]+=consumed;changed=true;}
 });
 return changed;
}

export function restoreWalls(slots,saved,now){
 return slots.map((slot,i)=>slot&&Number.isFinite(saved?.[i])&&saved[i]>=0?Math.min(now,saved[i]):now);
}

// Each assignment snapshots its difficulty. Catch up once per slot, then
// deposit arrivals together. Keep partial steps on their original clocks.
export function resumeSlots(slots,walls,now,onHome,fence){
 const hideout=fence?.hideout;
 let changed=false,arrived=false;
 for(let i=0;i<slots.length;i++){
  const q=slots[i];
  if(!q)continue;
  if(walls[i]>now)walls[i]=now;
  const elapsed=now-walls[i];
  if(q.phase!=='decision'&&(elapsed+1e-6>=q.nextTickMs||(inFortress(q)&&elapsed+1e-6>=nextActionMs(q)))){
   // Level one plus all upgrades already earned when the next Challenge starts.
   const levelsAt=ms=>{
    if(q.patrolStart!=null)recordPatrolLevel(fence,i,q.level,walls[i]+ms);
    return hideout?.milestones.map(times=>1+(times.findLastIndex(t=>t<=walls[i]+ms)+1));
   };
   let consumed=advanceElapsed(q,elapsed,levelsAt);
   // Replay protected Gems without pausing or resetting accumulated Fatigue.
   while(q.phase==='decision'&&q.gems<=q.previousBest&&pressOn(q,fence,slots,levelsAt(consumed))){
    consumed+=advanceElapsed(q,elapsed-consumed,ms=>levelsAt(consumed+ms));
   }
   investSpoils(fence,q);
   if(consumed>0){walls[i]+=consumed;changed=true;}
  }
  if(q.phase==='decision'&&soloHeist(fence)){
   // A single capture wins. Only the unplayed part of CLEAR remains on resume.
   changed=secureGems(i,fence,slots,walls,now)||changed;
  }
  if(q.phase==='home')arrived=true;
 }
 if(arrived)onHome(now);
 return changed||arrived;
}
