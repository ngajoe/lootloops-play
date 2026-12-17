import {freshState,workshopComplete,migrateWorkshop} from './workshop.js';
import {startQuest,advanceElapsed,enableExpedition,inFortress,nextActionMs,setQuestSpeed} from './quest.js';
export const slotBusy=slot=>!!slot&&slot.phase!=='home';
export const hasExfil=analysis=>analysis.loops.some(l=>l.rewards.some(a=>a.attribute==='exfil'&&a.value>0));
export function prepareExpedition(workshop,slot,analysis,timestamp=new Date().toISOString(),nextPackIds=workshop.packIds,speed=1,adventurer='Bramble',best=0){
  if(!workshopComplete(workshop)||slotBusy(slot)||!hasExfil(analysis))return null;
  const snapshot=structuredClone(workshop);
  const expedition=startQuest(analysis,speed,adventurer,workshop);
  expedition.seed=workshop.seed??Math.floor(Math.random()*2**32);
  enableExpedition(expedition,best);
  return {workshop:freshState(nextPackIds),slot:{...expedition,snapshot,committedAt:timestamp}};
}
export function restoreSlot(saved,owner){
  const slot=saved.questSlot||saved.quest||null;
  if(saved.quest&&!slot.snapshot)slot.snapshot=structuredClone({...saved,quest:undefined,questSlot:undefined});
  const workshop={...saved};delete workshop.starterVersion;delete workshop.tuning;delete workshop.saveId;delete workshop.quest;delete workshop.questSlot;delete workshop.fenceTreasure;delete workshop.fence;delete workshop.questSlots;delete workshop.questWalls;delete workshop.nextPackIds;
  // Legacy runs own their old board; start an independent workshop for them.
  return {slot,workshop:saved.quest?freshState():migrateWorkshop({...workshop,committedAt:null},owner)};
}
export function slotAction(slot){
  return !slot||slot.phase==='home'?'Embark':slot.phase==='questing'?'Exfil':'Abandon';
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

// Level gains can come from either investment or a returned quest.
export function retimeSlots(slots,walls,base,now){
 slots.forEach((q,index)=>{
  if(!q)return;
  const ratio=setQuestSpeed(q,base);
  if(ratio!==1){
   // The rescaled partial beat represents the same amount of fortress game time.
   const correction=(now-walls[index])*(1-ratio);
   if(q.expedition)q.elapsed+=correction;
   walls[index]+=correction;
  }
 });
}

// Resolve simultaneous beats together. A homecoming can unlock faster clocks
// for other slots during the same absence. Keep fractions of unfinished ticks.
export function resumeSlots(slots,walls,now,onHome){
 if(!slots.some((q,i)=>q&&(q.phase==='home'||walls[i]>now||now-walls[i]>=(inFortress(q)?nextActionMs(q):q.nextTickMs))))return false;
 let changed=false;
 // Work relative to now. Adding fractional intervals to Unix timestamps
 // on every beat can lose a tick at an exact preview boundary.
 while(true){
  const relative=walls.map(wall=>Math.min(0,wall-now));
  while(true){
   let until=0;
   for(let i=0;i<slots.length;i++){
    const q=slots[i];
    if(!q||q.phase==='home')continue;
    // Account for floating-point spacing even after months away.
    const tolerance=Math.abs(relative[i])*Number.EPSILON;
    until=Math.min(until,relative[i]+nextActionMs(q)+tolerance);
   }
   changed=advanceQuestSlots(slots,relative,until)||changed;
   const settled=slots.some(q=>q?.phase==='home');
   if(!settled&&until<0)continue;
   relative.forEach((wall,i)=>{walls[i]=now+wall;});
   if(settled)onHome(now+until);
   if(until===0)return changed;
   break;
  }
 }
}
