import {challenge,SET_SIZE,roundPoints,EXFIL_COST,RUSH_COST} from './progression.js';

export const TICK_MS = 1000;
export const ALERT_MS = 30000;
export const SPRINT_TICK_MS = TICK_MS/2;
export const EXTRA_ALERT_CHANCE = .05;
const TIMING_VERSION=3;

// Version 2 used 500 ms beats and 20 s Alerts. Earlier saves used the current intervals.
export function restoreTiming(q){
 // Preserve the current fortress and return distance on old Brock saves.
 if(q.bossOnly){
  q.bypassedRegulars=(q.defeated+(q.phase==='questing'?1:0))*(SET_SIZE-1);
  q.defeated+=q.bypassedRegulars;
  delete q.bossOnly;
 }
 if(q.timingVersion>=TIMING_VERSION)return;
 const fast=q.timingVersion===2;
 const beat=fast?500:1000;
 const previous=q.fortressMs??0;
 q.nextTickMs=(q.nextTickMs??beat)*TICK_MS/beat;
 q.fortressMs=previous*ALERT_MS/(fast?20000:30000);
 // Sylvie rolls once per game second, independently of the Alert interval.
 if(q.nextRollAt!=null)q.nextRollAt=q.fortressMs+(q.nextRollAt-previous);
 q.timingVersion=TIMING_VERSION;
}

export function ventureSpeed(adventurer,loops,base){
  if(adventurer==='Clover'){
    const active=loops.filter(loop=>(loop.rewards??loop.actions).length).length;
    return base*1.1**Math.max(0,active-1);
  }
  return base;
}

// Preserve the fraction of the current wait, including Rush, on a Fence upgrade.
export function setQuestSpeed(quest,speed){
  quest.gameSpeed=speed;
  speed=ventureSpeed(quest.adventurer,quest.loops,speed);
  const ratio=(quest.speed??1)/speed;
  quest.nextTickMs=(quest.nextTickMs??TICK_MS)*ratio;
  quest.speed=speed;
  return ratio;
}

export const maxAlerts=q=>q.adventurer==='Bramble'?7:5;
export const alertRisk=q=>q.adventurer==='Bramble'?1-.9**(q.alerts||0):(q.alerts||0)/10;
export const returnRisk=q=>1-(1-alertRisk(q))*(1-(q.exfilFailure||0));
export const inFortress=q=>!!q?.expedition&&q.phase==='questing'&&q.defeated%SET_SIZE===SET_SIZE-1;
const clearedFortress=q=>q.skipped+Math.floor(q.defeated/SET_SIZE);
const distance=q=>(q.defeated+(q.skipped||0)-(q.bypassedRegulars||0))*EXFIL_COST;

export function ventureProgress(q,stage){
 if(q?.phase==='questing'){
  stage??=questStage(q);
  return {kind:stage.boss?'fortress':'sneak',fraction:q.damage/stage.target};
 }
 if(q?.phase==='returning'){
  const total=distance(q);
  return {kind:'exfil',fraction:total?1-q.remaining/total:1};
 }
 return null;
}

// Only live expeditions have a wall clock. The crafting preview measures uninterrupted output.
export function enableExpedition(q,best=0){
 if(q.expedition)return;
 Object.assign(q,{expedition:true,best,skipped:Math.max(0,best-4),alerts:0,fortressMs:0,elapsed:0});
}
function alertDue(q){
 if(!inFortress(q))return Infinity;
 // Sylvie rolls at whole game seconds even between beats. Bonus seconds
 // advance the meter but never trigger additional rolls.
 const deadline=q.extraDraws?(q.nextRollAt??1000):ALERT_MS*(q.alerts+1);
 return (deadline-q.fortressMs)/q.gameSpeed;
}
function advanceClock(q,ms){
 if(!q.expedition)return;
 q.elapsed+=ms;
 if(!inFortress(q))return;
 q.fortressMs+=ms*q.gameSpeed;
 if(q.extraDraws&&alertDue(q)<=1e-6){
  q.fortressSeconds=(q.fortressSeconds??0)+1;
  q.fortressMs=q.nextRollAt??1000;
  for(let i=0;i<q.extraDraws;i++){
   if(ventureRoll(q.seed,q.fortressSeconds,i,'alert-'+q.defeated)<EXTRA_ALERT_CHANCE)q.fortressMs+=1000;
  }
  q.nextRollAt=q.fortressMs+1000;
 }
 while(q.fortressMs+1e-6>=(q.alerts+1)*ALERT_MS){
  if(q.alerts<maxAlerts(q)){
   q.alerts++;
   q.lastAlert=q.elapsed;
  }else{
   q.panicAt=q.elapsed;
   q.treasure=Math.ceil(q.treasure/2);
   q.alerts=0;
   beginExfil(q);
   break;
  }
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
    gameSpeed,timingVersion:TIMING_VERSION,exfilFailure:0,
    extraDraws:adventurer==='Sylvie'?rules.extraDraws??0:0,
    seed:rules.seed??0,adventurer,phase:'questing',tick:0,defeated:0,damage:0,treasure:0,secured:0,remaining:0,sprint:0,speed,nextTickMs:TICK_MS/speed,
    loops:analysis.loops.map(loop=>({actions:structuredClone(loop.rewards),sharedCells:adventurer==='Flick'?[...(loop.sharedCells??[])]:[],startPort:loop.startPort,index:0,laps:0,wait:0,lastIndex:null,multiplier:1})),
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

function resolveAction(loop,raw,boss){
  const action=applyBonus(loop,raw);
  const key=action.attribute;
  let power=action.value;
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
  if(key==='riposte'&&boss)power*=2;
  power=roundPoints(power);
  if(key==='focus')loop.focus={percent:power};
  return power;
}

export function tickQuest(quest){
 if(quest.phase==='home')return false;
 // Split a wait at an Alert boundary. A beat on the boundary resolves first.
 const due=alertDue(quest);
 if(due+1e-6<quest.nextTickMs){
  quest.nextTickMs-=due;
  advanceClock(quest,due);
 }
 const ms=quest.nextTickMs,fortress=inFortress(quest);
 const previous=quest.defeated;
 resolveTick(quest);
 if(quest.expedition){
  if(fortress&&quest.defeated!==previous){
   quest.best=Math.max(quest.best,clearedFortress(quest));
   quest.alerts=0;
   quest.fortressMs=0;
   delete quest.fortressSeconds;delete quest.nextRollAt;
   quest.clearedAt=quest.elapsed+ms;
   delete quest.lastAlert;
  }
  if(fortress&&quest.defeated===previous)advanceClock(quest,ms);
  else quest.elapsed+=ms;
 }
 return true;
}

export function questStage(quest){
  return challenge(quest.defeated+(quest.skipped||0)*SET_SIZE);
}

function resolveTick(quest) {
  if(quest.phase==='home')return false;
  const fast=quest.sprint>=RUSH_COST;
  quest.sprint=roundPoints(quest.sprint-(fast?RUSH_COST:0));
  quest.nextTickMs=(fast?SPRINT_TICK_MS:TICK_MS)/(quest.speed??1);
  const outward=quest.phase==='questing';
  const stage=outward?questStage(quest):null;
  let attack=0,exfil=0,sprint=0,panache=0,panacheSources,distract=0,swipe=false;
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
    let value=resolveAction(loop,action,outward&&stage.boss);
    if(key==='exfil'&&(!outward||!quest.expedition)){
      const extra=quest.exfilFailure&&ventureRoll(quest.seed,quest.tick+1,i,'exfil')<quest.exfilFailure;
      const alert=quest.alerts&&ventureRoll(quest.seed,quest.tick+1,i,'alert')<alertRisk(quest);
      if(extra||alert)value=0;
    }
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
    if(loop.index===loop.actions.length){loop.index=0;loop.laps++;loop.wait=loop.laps;}
  });
  // Simultaneous sources boost one another, never themselves, starting next tick.
  if(panache)for(const loop of quest.loops){
    const incoming=panache-(panacheSources.get(loop)??0);
    if(incoming)loop.panache=roundPoints((loop.panache||0)+incoming);
  }
  quest.lastEffects={attack:roundPoints(attack),exfil:roundPoints(exfil),sprint:roundPoints(sprint)};
  quest.tick++;
  quest.sprint=roundPoints(quest.sprint+sprint);
  quest.history??=[];
  quest.history.push({tick:quest.tick,actions:quest.lastActions});
  quest.history=quest.history.filter(row=>row.tick>=quest.tick-3);
  if(outward){
    if(distract && !stage.boss){
      quest.futureDamage??={};
      for(let i=1;i<SET_SIZE-stage.index;i++){
        const next=quest.defeated+i;
        const progress=roundPoints((quest.futureDamage[next]||0)+distract);
        quest.futureDamage[next]=Math.min(challenge(next+(quest.skipped||0)*SET_SIZE).target-1,progress);
      }
    }
    quest.damage=roundPoints(quest.damage+attack);
    if(quest.damage>=stage.target){
      quest.defeated++;
      quest.treasure+=stage.loot;
      if(swipe){
        // Round the cumulative 50% bonus, keeping odd awards fair across ticks.
        const eligible=quest.swipeLoot||0;
        quest.swipeLoot=eligible+stage.loot;
        quest.treasure+=Math.round(quest.swipeLoot/2)-Math.round(eligible/2);
      }
      // Only earlier Distract contributions survive the challenge boundary.
      quest.damage=quest.futureDamage?.[quest.defeated]||0;
      if(quest.futureDamage)delete quest.futureDamage[quest.defeated];
    }
  }else{
    quest.remaining=Math.max(0,roundPoints(quest.remaining-exfil));
    if(!quest.remaining){quest.phase='home';quest.secured=quest.treasure;}
  }
  return true;
}
export function beginExfil(quest) {
  if(quest.phase!=='questing')return false;
  // Charge once at departure, even if the return is subsequently abandoned.
  // Keep this run's shortcut and return distance fixed.
  if(quest.expedition&&clearedFortress(quest)<quest.best)quest.best--;
  quest.returnTick=quest.tick;quest.remaining=distance(quest);quest.phase=quest.remaining?'returning':'home';
  quest.lastActions=[];
  if(!quest.remaining)quest.secured=quest.treasure;
  return true;
}
function idleTicks(quest){
  const active=quest.loops.filter(l=>l.actions.length);
  if(active.some(l=>l.wait>0&&l.sharedCells?.length))return 0;
  return active.length?Math.min(...active.map(l=>l.wait)):Infinity;
}
function skipIdle(quest,count){
  const stock=Math.floor(quest.sprint/RUSH_COST);
  quest.loops.filter(l=>l.actions.length).forEach(l=>l.wait-=count);
  quest.tick+=count;quest.sprint=roundPoints(quest.sprint-RUSH_COST*Math.min(stock,count));
  quest.nextTickMs=(stock>=count?SPRINT_TICK_MS:TICK_MS)/(quest.speed??1);
  quest.lastActions=[];quest.lastEffects={attack:0,exfil:0,sprint:0};
  quest.history=(quest.history||[]).filter(row=>row.tick>=quest.tick-3);
  for(let tick=quest.tick-Math.min(4,count)+1;tick<=quest.tick;tick++)quest.history.push({tick,actions:[]});
}
export function advanceQuest(quest,ticks) {
  let changed=false;
  while(ticks>0&&quest.phase!=='home'){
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
  if(inFortress(quest))return Math.min(alertDue(quest),quest.nextTickMs);
  const idle=idleTicks(quest);
  return Number.isFinite(idle)?idleCost(quest,idle+1):Infinity;
}
export function advanceElapsed(quest,elapsedMs){
  let consumed=0;
  while(quest.phase!=='home'&&elapsedMs-consumed+1e-6>=Math.min(alertDue(quest),quest.nextTickMs||TICK_MS)){
    const due=alertDue(quest);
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

// Exact future Exfil including pending doublers, partial laps and growing rests.
export function exfilWithin(loop,ticks) {
  const n=loop.actions.length;if(!n||ticks<=loop.wait||!loop.actions.some(a=>a.attribute==='exfil'))return 0;
  const cursor={multiplier:loop.multiplier||1};
  let time=ticks-loop.wait,total=0;
  const tail=n-loop.index,take=Math.min(time,tail);
  for(let i=0;i<take;i++){const a=applyBonus(cursor,loop.actions[loop.index+i]);if(a.attribute==='exfil')total+=a.value;}
  if(time<tail)return total;
  time-=tail;
  const values=loop.actions.map(a=>{const effect=applyBonus(cursor,a);return effect.attribute==='exfil'?effect.value:0;});
  const perLap=values.reduce((a,b)=>a+b,0),firstWait=loop.laps+1,b=n+firstWait-.5;
  let laps=Math.floor(2*time/(Math.sqrt(b*b+2*time)+b));
  const cost=m=>m*(n+firstWait)+m*(m-1)/2;
  while(cost(laps+1)<=time)laps++;
  while(cost(laps)>time)laps--;
  total+=laps*perLap;time-=cost(laps);
  const partial=Math.max(0,Math.min(n,time-(firstWait+laps)));
  for(let i=0;i<partial;i++)total+=values[i];
  return total;
}
// Actual modifier consumption depends on parallel loop timing, so project the
// same tick resolver for advanced builds and jump whole stretches of rest.
function projectReturn(quest){
  const copy=structuredClone({...quest,snapshot:undefined});
  if(copy.phase==='questing')beginExfil(copy);
  if(copy.phase!=='home'&&(copy.exfilFailure>=1||!copy.loops.some(l=>l.actions.some(a=>a.attribute==='exfil'&&a.value>0))))return {ticks:Infinity,elapsed:Infinity};
  let elapsed=0;
  // Bound pathological extra-draw streaks without imposing a gameplay cap.
  let attempts=0;
  while(copy.phase!=='home'){
    if(copy.exfilFailure&&++attempts>100000)return {ticks:Infinity,elapsed:Infinity};
    const skip=idleTicks(copy);
    if(skip>0){elapsed+=idleCost(copy,skip);skipIdle(copy,skip);}
    else{elapsed+=copy.nextTickMs||TICK_MS;tickQuest(copy);}
  }
  return {ticks:copy.tick-quest.tick,elapsed};
}
function hasModifiers(q){
  return q.alerts>0||q.exfilFailure>0||q.loops.some(l=>l.sharedCells?.length||l.actions.some(a=>a.attribute==='focus'||a.attribute==='panache'));
}
export function estimateReturnTicks(quest) {
  if(quest.phase==='home')return 0;
  const needed=quest.phase==='returning'?quest.remaining:distance(quest);
  if(!needed)return 0;
  if(!quest.loops.some(l=>l.actions.some(a=>a.attribute==='exfil'&&a.value>0)))return Infinity;
  if(hasModifiers(quest))return projectReturn(quest).ticks;
  const output=ticks=>quest.loops.reduce((sum,l)=>sum+exfilWithin(l,ticks),0);
  let hi=1;
  while(roundPoints(output(hi))<needed){hi*=2;if(!Number.isSafeInteger(hi))return Infinity;}
  let lo=0;
  while(lo+1<hi){const mid=Math.floor((lo+hi)/2);if(roundPoints(output(mid))>=needed)hi=mid;else lo=mid;}
  return hi;
}
export function estimateReturnMs(quest){
  if(quest.phase!=='home'&&hasModifiers(quest)&&quest.loops.some(l=>l.actions.some(a=>a.attribute==='exfil'&&a.value>0)))return projectReturn(quest).elapsed;
  const ticks=estimateReturnTicks(quest);
  if(!Number.isFinite(ticks)||ticks===0)return ticks;
  if(!quest.sprint&&!quest.loops.some(l=>l.actions.some(a=>a.attribute==='sprint')))return idleCost(quest,ticks);
  return projectReturn(quest).elapsed;
}
