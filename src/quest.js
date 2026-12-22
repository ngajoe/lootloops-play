import {encounter,CARRY_LIMIT,saleValue,challenge,SET_SIZE,roundPoints,RUSH_COST,tuning} from './progression.js';

import {affinities,AFFINITY_BONUS,BRAMBLE_CAPACITY_BONUS,BROCK_HEAT_BONUS} from './unlocks.js';

export const TICK_MS = 1000;
export const RETURN_MS=30000;
export const heatCapacity=level=>30*(1+tuning.heatGrowth/100)**(level-1);
const baseHeat=q=>q.encounter?.capacity??heatCapacity(1+(q.skipped||0)+Math.floor(q.defeated/SET_SIZE));
// Bramble gains capacity without changing the Heat rate. Cover affinity applies on activation.
export const maxHeat=q=>baseHeat(q)*(q.adventurer==='Bramble'?1+BRAMBLE_CAPACITY_BONUS/100:1);
export const heatRate=q=>baseHeat(q)/tuning.heatSeconds;
export const SPRINT_TICK_MS = TICK_MS/2;
export const EXTRA_HEAT_CHANCE = .05;
export function ventureSpeed(adventurer,loops,base){
  if(adventurer==='Clover'){
    const active=loops.filter(loop=>(loop.rewards??loop.actions).length).length;
    return base*1.1**Math.max(0,active-1);
  }
  return base;
}

// Preserve the fraction of the current wait, including Rush, on a Fence upgrade.
export function setQuestSpeed(quest,speed){
  if(quest.phase!=='questing')return 1;
  if(quest.run&&quest.gameSpeed!==speed){
    quest.run={...quest.run,speeds:[...quest.run.speeds,{tick:quest.tick,gameSpeed:speed}]};
  }
  quest.gameSpeed=speed;
  speed=ventureSpeed(quest.adventurer,quest.loops,speed);
  const ratio=(quest.speed??1)/speed;
  quest.nextTickMs=(quest.nextTickMs??TICK_MS)*ratio;
  quest.speed=speed;
  return ratio;
}

export const inFortress=q=>!!q?.expedition&&q.phase==='questing'&&(q.encounter?.boss??(q.defeated%SET_SIZE===SET_SIZE-1));
const clearedFortress=q=>q.skipped+Math.floor(q.defeated/SET_SIZE);
export function ventureProgress(q,stage){
 if(q?.phase==='questing'){
  stage??=questStage(q);
  return {kind:stage.boss?'fortress':'sneak',fraction:q.damage/stage.target};
 }
 if(q?.phase==='returning'||q?.phase==='hiding'){
  return {kind:'exfil',fraction:1-q.remaining/RETURN_MS};
 }
 return null;
}

export function enableExpedition(q,level=1,prestige=1){
 if(q.expedition)return;
 Object.assign(q,{expedition:true,assignment:'patrol',level,prestige,heat:0,fortressMs:0,elapsed:0,
   encounter:encounter(level,false),villages:0,keeps:0,stunMs:0});
}
export function pendingHeat(q,ms){
 if(!inFortress(q))return 0;
 return Math.min(maxHeat(q),q.heat+Math.max(0,ms-q.stunMs)*heatRate(q)/1000);
}
function heatDue(q){
 if(!inFortress(q))return Infinity;
 const time=Math.max(0,(maxHeat(q)-q.heat)*1000/heatRate(q));
 const roll=q.extraDraws?(q.nextRollAt??1000)-q.fortressMs:Infinity;
 return q.stunMs+Math.min(time,roll);
}
// Numeric object keys enumerate in ascending order. Sell the lowest first.
export function limitHaul(q){
 q.earned??=q.treasure;
 q.spoils??=0;
 for(const level of Object.keys(q.haul)){
  if(q.treasure<=CARRY_LIMIT)break;
  const sold=Math.min(q.haul[level],q.treasure-CARRY_LIMIT);
  q.spoils+=sold*saleValue(level,q.prestige);
  q.treasure-=sold;
  q.haul[level]-=sold;
  if(!q.haul[level])delete q.haul[level];
 }
}
function startHiding(q){
 q.phase='hiding';
 q.remaining=RETURN_MS;
 q.resumeTickMs=q.nextTickMs;
 q.nextTickMs=TICK_MS;
 q.lastActions=[];
 q.lastCoverRemoved=0;
}

function advanceClock(q,ms,cover=0){
 q.elapsed+=ms;
 if(!inFortress(q))return;
 const active=Math.max(0,ms-q.stunMs);
 q.stunMs=Math.max(0,q.stunMs-ms);
 q.fortressMs+=active;
 let added=active*heatRate(q)/1000;
 if(q.extraDraws&&q.fortressMs+1e-6>=(q.nextRollAt??1000)){
  const second=(q.nextRollAt??1000)/1000;
  for(let i=0;i<q.extraDraws;i++){
   if(ventureRoll(q.seed,second,i,'alert-'+q.defeated)<EXTRA_HEAT_CHANCE)added+=heatRate(q);
  }
  q.nextRollAt=(second+1)*1000;
 }
 const before=q.heat+added;
 q.heat=Math.max(0,before-cover);
 q.lastCoverRemoved=before-q.heat;
 if(q.run)q.run.coverRemoved+=q.lastCoverRemoved;
 if(q.heat+maxHeat(q)*1e-12>=maxHeat(q)){
   q.heat=maxHeat(q);
   q.alertAt=q.elapsed;
   if(q.assignment==='heist'){
     q.lostGems=q.gems;q.gems=0;q.panicAt=q.elapsed;startHiding(q);
   }else if(q.adventurer==='Sylvie')beginExfil(q);
   else startHiding(q);
 }
}

// A fixed roll per activation keeps previews, replay and live play identical.
// Include both the loop and cell so shared cells roll independently per loop.
export function ventureRoll(seed,tick,index,key){
  let h=(seed^Math.imul(tick,0x9e3779b1)^Math.imul(index+1,0x85ebca6b))>>>0;
  for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/2**32;
}
export function startQuest(analysis,speed=1,adventurer='Bramble',rules={}) {
  const gameSpeed=speed;
  speed=ventureSpeed(adventurer,analysis.loops,speed);
  return {
    gameSpeed,
    extraDraws:adventurer==='Sylvie'?rules.extraDraws??0:0,
    seed:rules.seed??0,adventurer,phase:'questing',tick:0,defeated:0,damage:0,haul:{},treasure:0,spoils:0,secured:0,remaining:0,sprint:0,speed,nextTickMs:TICK_MS/speed,
    loops:analysis.loops.map(loop=>({actions:structuredClone(loop.rewards),protection:loop.rewards.filter(a=>a.attribute==='riposte').length,sharedCells:adventurer==='Flick'?[...(loop.sharedCells??[])]:[],startPort:loop.startPort,index:0,laps:0,wait:0,lastIndex:null,multiplier:1})),
    lastActions:[],lastEffects:{attack:0,exfil:0,sprint:0},
  };
}
// A doubler repeats the next item, rather than advancing past it twice.
export function applyBonus(loop,action){
  const multiplier=loop.multiplier||1;
  if(action.attribute==='double'){loop.multiplier=2**multiplier;return {...action};}
  loop.multiplier=1;return {...action,value:action.value*multiplier};
}
export const attackGlyph=key=>['sword','riposte','distract','swipe'].includes(key);
export function scoreKey(key){
  return attackGlyph(key)?'sword':key==='sprint'||key==='exfil'?key:null;
}

// Keep pack values and stored actions unmodified. Round only the resolved beat.
function affinityPower(owner,{attribute,value}){
  return affinities[owner]===attribute?value*(100+AFFINITY_BONUS)/100:value;
}
export function affinityGlyph(owner,action){
  return {...action,value:roundPoints(affinityPower(owner,action))};
}
function resolveAction(loop,raw,finishing,sneakMultiplier,owner){
  const action=applyBonus(loop,raw);
  const key=action.attribute;
  let power=affinityPower(owner,action);
  if(loop.focus){
    if(key==='focus')delete loop.focus;
    else{
      loop.focus.key??=key;
      if(loop.focus.key===key)power*=1+loop.focus.percent/100;
      else delete loop.focus;
    }
  }
  if(key!=='panache'&&loop.panache){
    power*=1+loop.panache/100;
    loop.panache=0;
  }
  if(key==='swipe'&&finishing)power*=3;
  if(attackGlyph(key))power*=sneakMultiplier;
  power=roundPoints(power);
  if(key==='focus')loop.focus={percent:power};
  return power;
}

function finishWait(q,ms){
 q.remaining=Math.max(0,q.remaining-ms);
 q.elapsed+=ms;
 if(q.remaining){q.nextTickMs=Math.min(TICK_MS,q.remaining);return;}
 if(q.phase==='returning'){
   q.phase='home';
   q.secured=q.treasure;
 }else if(q.assignment==='heist'){
   beginExfil(q,0,true);
 }else{
   q.phase='questing';
   q.damage=q.heat=q.stunMs=q.fortressMs=0;
   q.encounter=encounter(q.level,false);
   q.nextTickMs=q.resumeTickMs;
 }
}
// Keep only earned amounts, separate from the five steps of track artwork.
// Elapsed time includes rests and hiding, but not time spent deciding on a Gem.
export const OUTPUT_WINDOW_MS=10000;
function expireOutput(q){
 const cutoff=q.elapsed-OUTPUT_WINDOW_MS+1e-6;
 while(q.output?.length&&q.output[0].at<=cutoff)q.output.shift();
}
function recordOutput(q,{sneak,cover,rush}){
 expireOutput(q);
 if(sneak||cover||rush)(q.output??=[]).push({at:q.elapsed,sneak,cover,rush});
}

export function tickQuest(q){
 if(q.phase==='home'||q.phase==='decision')return false;
 if(q.phase!=='questing'){finishWait(q,q.nextTickMs);return true;}
 while(heatDue(q)+1e-6<q.nextTickMs){
  const due=heatDue(q);
  q.nextTickMs-=due;
  advanceClock(q,due);
  if(q.phase!=='questing')return true;
 }
 const ms=q.nextTickMs;
 const {stage,attack,sprint,swipe,distract}=advanceLoops(q);
 const step={tick:q.tick,actions:q.lastActions,sneak:Math.min(attack,stage.target-q.damage),rush:sprint,swipe,stolen:0,cover:0};
 q.history??=[];
 if(q.history.length===5)q.history.shift();
 q.history.push(step);
 q.damage=roundPoints(q.damage+attack);
 if(q.damage<stage.target){
   if(q.expedition)advanceClock(q,ms,q.lastEffects.exfil);
   step.cover=q.lastCoverRemoved;
   if(q.expedition)recordOutput(q,step);
   if(distract&&stage.boss&&q.phase==='questing')q.stunMs=2000;
   return true;
 }
 q.defeated++;
 if(!q.expedition){q.damage=0;return true;}
 q.elapsed+=ms;
 recordOutput(q,step);
 if(q.assignment==='heist'){
   q.phase='decision';q.gems++;q.capturedAt=q.elapsed;q.heat=0;
   return true;
 }
 if(stage.boss){
   q.recordTick=q.tick;q.clearedAt=q.elapsed;q.keeps++;
   if(q.run&&q.run.fortresses.length<20)q.run.fortresses.push({level:q.level,tick:q.tick,heat:q.heat,gameMs:q.fortressMs+ms});
 }else q.villages++;
 if(q.run){
   if(!stage.boss)q.run.firstVillageMs??=q.elapsed;
   else q.run.firstKeepMs??=q.elapsed;
 }
 step.finds=[stage.boss?q.level:q.level-1];
 if(swipe){step.stolen=1;step.finds.push(q.level);}
 for(const level of step.finds)q.haul[level]=(q.haul[level]??0)+1;
 q.earned=(q.earned??0)+step.finds.length;
 q.treasure+=step.finds.length;
 limitHaul(q);
 q.damage=q.heat=q.stunMs=q.fortressMs=0;
 delete q.nextRollAt;
 if(q.alertAt!=null)startHiding(q);
 else q.encounter=encounter(q.level,!stage.boss);
 return true;
}

export function questStage(quest){
  return quest.encounter??challenge(quest.defeated+(quest.skipped||0)*SET_SIZE);
}

// All loops see the same Heat at the step boundary, before any Cover.
function stepHeat(q){
  return pendingHeat(q,q.nextTickMs);
}

// Advance the loops together without deciding a challenge, Panic or recovery.
export function advanceLoops(quest,beatHeat=stepHeat(quest)) {
  const sneakMultiplier=beatHeat&&quest.adventurer==='Brock'
    ?1+BROCK_HEAT_BONUS/100*(beatHeat/maxHeat(quest)):1;
  const fast=quest.sprint>=RUSH_COST;
  quest.sprint=roundPoints(quest.sprint-(fast?RUSH_COST:0));
  quest.nextTickMs=(fast?SPRINT_TICK_MS:TICK_MS)/(quest.speed??1);
  const stage=questStage(quest);
  let attack=0,exfil=0,sprint=0,panache=0,panacheSources,distract=0,swipe=false;
  quest.lastCoverRemoved=0;
  quest.lastActions=[];
  quest.loops.forEach((loop,i)=>{
    if(!loop.actions.length)return;
    if(loop.wait>0){
      loop.wait--;
      for(const cell of loop.sharedCells??[]){
        if(ventureRoll(quest.seed,quest.tick+1,i,cell)<.25&&loop.wait>0)loop.wait--;
      }
      return;
    }
    const index=loop.index,action=loop.actions[index],key=action.attribute;
    const value=resolveAction(loop,action,quest.damage>stage.target*.75,sneakMultiplier,quest.adventurer);
    loop.lastIndex=index;
    quest.lastActions.push({loop:i,index,value});
    if(attackGlyph(key))attack+=value;
    if(key==='distract')distract+=value;
    if(key==='swipe'&&value>0)swipe=true;
    if(key==='panache'){
      panache+=value;
      panacheSources??=new Map();
      panacheSources.set(loop,value);
    }
    if(key==='exfil')exfil+=value;
    if(key==='sprint')sprint+=value;
    loop.index++;
    if(loop.index===loop.actions.length){loop.index=0;loop.laps++;loop.wait=Math.max(0,loop.laps-(loop.protection??0));}
  });
  // Simultaneous sources boost one another, never themselves, starting next tick.
  if(panache)for(const loop of quest.loops){
    const incoming=panache-(panacheSources.get(loop)??0);
    if(incoming)loop.panache=roundPoints((loop.panache||0)+incoming);
  }
  quest.lastEffects={attack:roundPoints(attack),exfil:roundPoints(exfil),sprint:roundPoints(sprint)};
  quest.tick++;
  quest.sprint=roundPoints(quest.sprint+sprint);
  return {stage,attack,sprint,swipe,distract};
}

export function beginExfil(q,partialMs=0,secured=false){
 if(!secured&&(q.assignment==='heist'||!['questing','hiding'].includes(q.phase)))return false;
 if(inFortress(q))q.heat=pendingHeat(q,partialMs);
 q.elapsed+=partialMs;
 q.returnTick=q.tick;
 q.remaining=RETURN_MS;
 q.phase='returning';
 q.nextTickMs=TICK_MS;
 q.lastCoverRemoved=0;
 q.lastActions=[];
 return true;
}
function idleTicks(quest){
  if(quest.phase!=='questing')return 0;
  const active=quest.loops.filter(l=>l.actions.length);
  if(active.some(l=>l.wait>0&&l.sharedCells?.length))return 0;
  return active.length?Math.min(...active.map(l=>l.wait)):Infinity;
}
function skipIdle(quest,count){
  const stock=Math.floor(quest.sprint/RUSH_COST);
  quest.loops.filter(l=>l.actions.length).forEach(l=>l.wait-=count);
  quest.tick+=count;quest.sprint=roundPoints(quest.sprint-RUSH_COST*Math.min(stock,count));
  quest.nextTickMs=(stock>=count?SPRINT_TICK_MS:TICK_MS)/(quest.speed??1);
  quest.lastCoverRemoved=0;
  quest.lastActions=[];quest.lastEffects={attack:0,exfil:0,sprint:0};
  expireOutput(quest);
  quest.history=(quest.history||[]).filter(row=>row.tick>=quest.tick-4);
  for(let tick=quest.tick-Math.min(5,count)+1;tick<=quest.tick;tick++)quest.history.push({tick,actions:[],sneak:0,rush:0,swipe:false,stolen:0,cover:0});
}
export function advanceQuest(quest,ticks) {
  let changed=false;
  while(ticks>0&&!['decision','home'].includes(quest.phase)){
    const skip=inFortress(quest)?0:Math.min(ticks,idleTicks(quest));
    if(skip>0){if(quest.expedition)quest.elapsed+=idleCost(quest,skip);skipIdle(quest,skip);ticks-=skip;}else{tickQuest(quest);ticks--;}
    changed=true;
  }
  return changed;
}
// Cost to reach count idle ticks, starting with the already scheduled wait.
function idleCost(quest,count){
  return (quest.nextTickMs||TICK_MS)+((count-1)*TICK_MS-Math.min(Math.floor(quest.sprint/RUSH_COST),count-1)*SPRINT_TICK_MS)/(quest.speed??1);
}
// Jump empty intervals without passing a beat that could settle a quest.
export function nextActionMs(quest){
  if(quest.phase==='decision')return Infinity;
  if(quest.phase!=='questing')return quest.nextTickMs;
  if(inFortress(quest))return Math.min(heatDue(quest),quest.nextTickMs);
  const idle=idleTicks(quest);
  return Number.isFinite(idle)?idleCost(quest,idle+1):Infinity;
}
export function advanceElapsed(quest,elapsedMs){
  let consumed=0;
  while(quest.phase!=='home'&&quest.phase!=='decision'&&elapsedMs-consumed+1e-6>=Math.min(heatDue(quest),quest.nextTickMs||TICK_MS)){
    if(quest.phase!=='questing'){
      const ms=Math.min(quest.remaining,Math.floor((elapsedMs-consumed+1e-6)/TICK_MS)*TICK_MS||quest.nextTickMs);
      finishWait(quest,ms);consumed+=ms;continue;
    }
    const due=heatDue(quest);
    if(due+1e-6<quest.nextTickMs){
      quest.nextTickMs-=due;
      advanceClock(quest,due);
      consumed+=due;
      continue;
    }
    const idle=inFortress(quest)?0:idleTicks(quest),budget=elapsedMs-consumed+1e-6;
    if(idle>0){
      let lo=1,hi=Math.min(idle,Math.floor(budget*(quest.speed??1)/SPRINT_TICK_MS));
      while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(idleCost(quest,mid)<=budget)lo=mid;else hi=mid-1;}
      const cost=idleCost(quest,lo);consumed+=cost;if(quest.expedition)quest.elapsed+=cost;skipIdle(quest,lo);
    }else{consumed+=quest.nextTickMs||TICK_MS;tickQuest(quest);}
  }
  return consumed;
}

export function estimateReturnMs(q){
 return q.phase==='home'?0:q.phase==='returning'?q.remaining:RETURN_MS;
}
export const estimateReturnTicks=q=>estimateReturnMs(q)/TICK_MS;
