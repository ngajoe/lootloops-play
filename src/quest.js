import {CARRY_LIMIT,saleValue,challenge,SET_SIZE,roundPoints,RUSH_COST,tuning} from './progression.js';

import {affinities,AFFINITY_BONUS,BRAMBLE_CAPACITY_BONUS,BROCK_HEAT_BONUS} from './unlocks.js';

export const TICK_MS = 1000;
export const RETURN_MS=30000;
export const heatCapacity=level=>30+30*tuning.heatGrowth*(level-1)/100;
const baseHeat=q=>heatCapacity(1+(q.skipped||0)+Math.floor(q.defeated/SET_SIZE));
// Bramble gains capacity without changing the Heat rate. Cover affinity applies on activation.
export const maxHeat=q=>baseHeat(q)*(q.adventurer==='Bramble'?1+BRAMBLE_CAPACITY_BONUS/100:1);
export const heatRate=q=>baseHeat(q)/tuning.heatSeconds;
export const recoveredFatigue=beats=>Math.floor(beats*(100-tuning.fatigueRecovery)/100);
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

export const inFortress=q=>!!q?.expedition&&q.phase==='questing'&&q.defeated%SET_SIZE===SET_SIZE-1;
const clearedFortress=q=>q.skipped+Math.floor(q.defeated/SET_SIZE);
export function ventureProgress(q,stage){
 if(q?.phase==='questing'){
  stage??=questStage(q);
  return {kind:stage.boss?'fortress':'sneak',fraction:q.damage/stage.target};
 }
 if(q?.phase==='returning'){
  return {kind:'exfil',fraction:1-q.remaining/RETURN_MS};
 }
 return null;
}

// Only live expeditions have a wall clock. The crafting preview measures uninterrupted output.
export function enableExpedition(q,best=0,personalBest=best){
 if(q.expedition)return;
 Object.assign(q,{expedition:true,best,personalBest:Math.max(best,personalBest),skipped:Math.max(0,best-4),heat:0,fortressMs:0,elapsed:0});
}
function heatDue(q){
 if(!inFortress(q))return Infinity;
 const time=Math.max(0,(maxHeat(q)-q.heat)*1000/heatRate(q));
 const roll=q.extraDraws?(q.nextRollAt??1000)-q.fortressMs:Infinity;
 return Math.min(time,roll)/q.gameSpeed;
}
// Numeric object keys enumerate in ascending order. Sell the lowest first.
export function limitHaul(q){
 q.earned??=q.treasure;
 q.spoils??=0;
 for(const level of Object.keys(q.haul)){
  if(q.treasure<=CARRY_LIMIT)break;
  const sold=Math.min(q.haul[level],q.treasure-CARRY_LIMIT);
  q.spoils+=sold*saleValue(level);
  q.treasure-=sold;
  q.haul[level]-=sold;
  if(!q.haul[level])delete q.haul[level];
 }
}
function advanceClock(q,ms,cover=0){
 if(!q.expedition)return;
 q.elapsed+=ms;
 if(!inFortress(q))return;
 const gameMs=ms*q.gameSpeed;
 q.fortressMs+=gameMs;
 let added=gameMs*heatRate(q)/1000;
 if(q.extraDraws&&q.fortressMs+1e-6>=(q.nextRollAt??1000)){
  const second=(q.nextRollAt??1000)/1000;
  for(let i=0;i<q.extraDraws;i++){
   if(ventureRoll(q.seed,second,i,'alert-'+q.defeated)<EXTRA_HEAT_CHANCE)added+=heatRate(q);
  }
  q.nextRollAt=(second+1)*1000;
 }
 const before=q.heat+added;
 q.heat=Math.max(0,before-cover);
 if(cover>0)q.lastCoverRemoved=before-q.heat;
 if(q.run)q.run.coverRemoved+=before-q.heat;
 if(q.heat+1e-8>=maxHeat(q)){
   q.heat=maxHeat(q);
   q.panicAt=q.elapsed;
   q.earned??=q.treasure;
   q.beforePanic={haul:q.haul,spoils:q.spoils??0};
   const best=Object.keys(q.haul).at(-1);
   q.haul=best?{[best]:1}:{};
   q.treasure=best?1:0;
   q.spoils=Math.ceil(q.beforePanic.spoils/2);
   beginExfil(q);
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
// The six permutations of gaps 1, 2 and 4, expressed as village numbers.
const drops=[[4,6,7],[1,5,7],[2,3,7],[2,6,7],[4,5,7],[1,3,7]];
export function villageDrops(seed,level){
 return drops[Math.floor(ventureRoll(seed,level,0,'haul')*drops.length)];
}
export function villageTreasureLevel(level,interval){
  return Math.max(1,level-(interval===1?2:interval===2?1:0));
}
function stageDrops(seed,stage){
  if(stage.boss)return [stage.level,stage.level+1];
  const drops=villageDrops(seed,stage.level);
  const i=drops.indexOf(stage.index+1);
  if(i<0)return [];
  return [villageTreasureLevel(stage.level,drops[i]-(drops[i-1]??0))];
}
export function startQuest(analysis,speed=1,adventurer='Bramble',rules={}) {
  const gameSpeed=speed;
  speed=ventureSpeed(adventurer,analysis.loops,speed);
  return {
    gameSpeed,
    extraDraws:adventurer==='Sylvie'?rules.extraDraws??0:0,
    seed:rules.seed??0,adventurer,phase:'questing',tick:0,defeated:0,damage:0,haul:{},treasure:0,spoils:0,secured:0,remaining:0,sprint:0,speed,nextTickMs:TICK_MS/speed,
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

// Keep pack values and stored actions unmodified. Round only the resolved beat.
function affinityPower(owner,{attribute,value}){
  return affinities[owner]===attribute?value*(100+AFFINITY_BONUS)/100:value;
}
export function affinityGlyph(owner,action){
  return {...action,value:roundPoints(affinityPower(owner,action))};
}
function resolveAction(loop,raw,boss,sneakMultiplier,owner){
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
  if(key==='riposte'&&boss)power*=3;
  if(attackGlyph(key))power*=sneakMultiplier;
  power=roundPoints(power);
  if(key==='focus')loop.focus={percent:power};
  return power;
}

export function tickQuest(quest){
 if(quest.phase==='home')return false;
 if(quest.phase==='returning'){
   const step=quest.nextTickMs;
   quest.remaining-=step;
   quest.elapsed=(quest.elapsed??0)+step;
   quest.tick++;
   if(quest.remaining<=0){quest.phase='home';quest.secured=quest.treasure;}
   return true;
 }
 // Split at a Heat boundary. On a tie resolve victory and Cover first.
 while(heatDue(quest)+1e-6<quest.nextTickMs){
  const due=heatDue(quest);
  quest.nextTickMs-=due;
  advanceClock(quest,due);
  if(quest.phase!=='questing')return true;
 }
 const ms=quest.nextTickMs,fortress=inFortress(quest);
 const previous=quest.defeated;
 const beatHeat=stepHeat(quest);
 resolveTick(quest,beatHeat);
 if(quest.expedition){
  if(fortress&&quest.defeated!==previous){
   const level=clearedFortress(quest);
   if(level>(quest.personalBest??quest.best??0)){
    quest.personalBest=level;
    quest.recordTick=quest.tick;
   }
   quest.best=Math.max(quest.best,level);
   if(quest.run)quest.run.fortresses.push({
     level,tick:quest.tick,gameMs:quest.fortressMs+ms*quest.gameSpeed,
     heat:beatHeat,treasure:quest.treasure,fatigue:quest.loops.map(l=>l.laps)
   });
   for(const loop of quest.loops){
    loop.laps=recoveredFatigue(loop.laps);
    loop.wait=recoveredFatigue(loop.wait);
   }
   quest.heat=0;
   quest.fortressMs=0;
   delete quest.nextRollAt;
   quest.clearedAt=quest.elapsed+ms;
  }
  if(fortress&&quest.defeated===previous)advanceClock(quest,ms,quest.lastEffects.exfil);
  else quest.elapsed+=ms;
  quest.history.at(-1).cover=quest.lastCoverRemoved;
 }
 return true;
}

export function questStage(quest){
  return challenge(quest.defeated+(quest.skipped||0)*SET_SIZE);
}

// All loops see the same Heat at the step boundary, before any Cover.
function stepHeat(q){
  return inFortress(q)?Math.min(maxHeat(q),q.heat+q.nextTickMs*q.gameSpeed*heatRate(q)/1000):0;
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
    const value=resolveAction(loop,action,stage.boss,sneakMultiplier,quest.adventurer);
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
  return {stage,attack,sprint,swipe,distract};
}

function resolveTick(quest,beatHeat) {
  const {stage,attack,sprint,swipe,distract}=advanceLoops(quest,beatHeat);
  quest.history??=[];
  const step={tick:quest.tick,actions:quest.lastActions,sneak:Math.min(attack,stage.target-quest.damage),rush:sprint,swipe,stolen:0,cover:0};
  quest.history.push(step);
  quest.history=quest.history.filter(row=>row.tick>=quest.tick-4);
  if(distract && !stage.boss){
    quest.futureDamage??={};
    for(let i=1;i<SET_SIZE-stage.index;i++){
      const next=quest.defeated+i;
      const progress=roundPoints((quest.futureDamage[next]||0)+distract);
      const applied=Math.min(challenge(next+(quest.skipped||0)*SET_SIZE).target-1,progress);
      step.sneak+=applied-(quest.futureDamage[next]||0);
      quest.futureDamage[next]=applied;
    }
  }
  quest.damage=roundPoints(quest.damage+attack);
  if(quest.damage>=stage.target){
    quest.defeated++;
    const finds=stageDrops(quest.seed,stage);
    const stolen=swipe&&(quest.swipes??0)<2?1:0;
    quest.swipes=stage.boss?0:(quest.swipes??0)+stolen;
    step.stolen=stolen;
    if(stolen)finds.push(stage.level);
    const gained=finds.length;
    if(gained){
      step.finds=finds;
      for(const level of finds)quest.haul[level]=(quest.haul[level]??0)+1;
      quest.earned=(quest.earned??quest.treasure)+gained;
      quest.treasure+=gained;
      limitHaul(quest);
    }
    // Only earlier Distract contributions survive the challenge boundary.
    quest.damage=quest.futureDamage?.[quest.defeated]||0;
    if(quest.futureDamage)delete quest.futureDamage[quest.defeated];
  }
  return true;
}
export function beginExfil(quest,partialMs=0) {
  if(quest.phase!=='questing')return false;
  if(partialMs>0){
    quest.elapsed+=partialMs;
    if(inFortress(quest)){
      quest.fortressMs+=partialMs*quest.gameSpeed;
      quest.heat+=partialMs*quest.gameSpeed*heatRate(quest)/1000;
    }
  }
  if(quest.expedition&&clearedFortress(quest)<quest.best)quest.best--;
  quest.returnTick=quest.tick;
  quest.remaining=RETURN_MS;
  quest.phase='returning';
  quest.nextTickMs=TICK_MS;
  quest.lastCoverRemoved=0;
  quest.lastActions=[];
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
  quest.history=(quest.history||[]).filter(row=>row.tick>=quest.tick-4);
  for(let tick=quest.tick-Math.min(5,count)+1;tick<=quest.tick;tick++)quest.history.push({tick,actions:[],sneak:0,rush:0,swipe:false,stolen:0,cover:0});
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
  if(quest.phase==='returning')return quest.nextTickMs;
  if(inFortress(quest))return Math.min(heatDue(quest),quest.nextTickMs);
  const idle=idleTicks(quest);
  return Number.isFinite(idle)?idleCost(quest,idle+1):Infinity;
}
export function advanceElapsed(quest,elapsedMs){
  let consumed=0;
  while(quest.phase!=='home'&&elapsedMs-consumed+1e-6>=Math.min(heatDue(quest),quest.nextTickMs||TICK_MS)){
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
