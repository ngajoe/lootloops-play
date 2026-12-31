import {soupRecipe} from './engine.js';
import {encounter,CARRY_LIMIT,sealedCredit,challenge,SET_SIZE,roundPoints,tuning} from './progression.js';

import {affinities,AFFINITY_BONUS,PASSAGE_BONUS,WRAPPED_LOOP_BONUS,CLOVER_RESIST_SECONDS} from './unlocks.js';

export const TICK_MS = 1000;
export const RETURN_MS=30000; // Build 31 return trips already underway
export const HIDING_MS=30000,TRAVEL_PER_LEVEL=5000;
export const heatCapacity=level=>30*(1+tuning.heatGrowth/100)**(level-1);
const baseHeat=q=>q.encounter?.capacity??heatCapacity(1+(q.skipped||0)+Math.floor(q.defeated/SET_SIZE));
export const maxHeat=baseHeat;
export const carryLimit=()=>CARRY_LIMIT;
export const returnDuration=q=>q.adventurer==='Bramble'?0:
 q.travelMs??(q.phase==='returning'||q.phase==='home'?RETURN_MS:(q.level??1)*TRAVEL_PER_LEVEL);
export const heatRate=q=>(q.encounter?.baseCapacity??baseHeat(q))/tuning.heatSeconds;
export const SPRINT_TICK_MS = TICK_MS/2;
// A saved expedition carries its original budget for deterministic replays.
// A committed board freezes the crafting clock, even across reloads.
export function resistanceBudget(rules,now=Date.now()){
 if(rules.resistMs!=null)return rules.resistMs;
 if(rules.startedAt==null)return 0;
 const used=(rules.finishedAt??now)-rules.startedAt-(rules.craftPauseMs??0);
 return Math.max(0,CLOVER_RESIST_SECONDS*1000-Math.max(0,used));
}

// Preserve the fraction of the current wait, including Rush, on a Fence upgrade.
export function setQuestSpeed(quest,speed){
  if(quest.phase!=='questing')return 1;
  if(quest.run&&quest.gameSpeed!==speed){
    quest.run={...quest.run,speeds:[...quest.run.speeds,{tick:quest.tick,gameSpeed:speed}]};
  }
  quest.gameSpeed=speed;
  const ratio=(quest.speed??1)/speed;
  quest.nextTickMs=(quest.nextTickMs??TICK_MS)*ratio;
  quest.speed=speed;
  return ratio;
}

export const inFortress=q=>!!q?.expedition&&q.phase==='questing'&&(q.encounter?.boss??(q.defeated%SET_SIZE===SET_SIZE-1));
export const showingCapture=q=>q?.phase==='decision'||q?.phase==='clearing';
export function ventureProgress(q,stage){
 if(showingCapture(q))return {kind:'fortress',fraction:1};
 if(q?.phase==='questing'){
  stage??=questStage(q);
  return {kind:stage.boss?'fortress':'sneak',fraction:q.damage/stage.target};
 }
 if(q?.phase==='returning'||q?.phase==='hiding'){
  return {kind:'exfil',fraction:1-q.remaining/(q.phase==='hiding'?HIDING_MS:returnDuration(q))};
 }
 return null;
}

// Only record changes between Challenges. Replays use the original levels.
function patrolChallenge(q,boss,levels){
 if(levels){
  q.facilityHistory??={};
  const previous=q.facilities;
  if(levels.some((v,i)=>v!==previous?.[i]))q.facilityHistory[q.defeated]=levels;
 }
 if(q.facilityHistory)q.facilities=q.facilityHistory[q.defeated]??q.facilities;
 return encounter(q.level,boss,0,q.facilities);
}
export function enableExpedition(q,level=1,prestige=1,levels){
 if(q.expedition)return;
 Object.assign(q,{expedition:true,assignment:'patrol',level,prestige,heat:0,fortressMs:0,elapsed:0,
   villages:0,keeps:0,stunMs:0});
 q.encounter=patrolChallenge(q,false,levels);
}
export function pendingHeat(q,ms){
 if(!inFortress(q))return 0;
 return Math.min(maxHeat(q),q.heat+Math.max(0,ms-q.stunMs)*heatRate(q)/1000);
}
function heatDue(q){
 if(!inFortress(q))return Infinity;
 const time=Math.max(0,(maxHeat(q)-q.heat)*1000/heatRate(q));
 return q.stunMs+time;
}
// Numeric object keys enumerate in ascending order. Sell the lowest first.
export function limitHaul(q){
 const capacity=carryLimit(q);
 q.earned??=q.treasure;
 q.spoils??=0;
 for(const level of Object.keys(q.haul)){
  if(q.treasure<=capacity)break;
  const sold=Math.min(q.haul[level],q.treasure-capacity);
  if(q.prestige>=2)q.spoils+=sold*sealedCredit(level,q.prestige)/2;
  q.treasure-=sold;
  q.haul[level]-=sold;
  if(!q.haul[level])delete q.haul[level];
 }
}
function startHiding(q){
 if(q.assignment==='patrol'){
   q.hidingCount=(q.hidingCount??0)+1;
   // Add fatigue on entry. A rest already in progress keeps its duration.
   for(const loop of q.loops)loop.laps+=q.hidingCount;
 }
 q.phase='hiding';
 q.remaining=HIDING_MS;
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
 const before=q.heat+active*heatRate(q)/1000;
 q.heat=Math.max(0,before-cover);
 q.lastCoverRemoved=before-q.heat;
 if(q.run)q.run.coverRemoved+=q.lastCoverRemoved;
 if(q.heat+maxHeat(q)*1e-12>=maxHeat(q)){
   q.heat=maxHeat(q);
   q.alertAt=q.elapsed;
   if(q.assignment==='heist'){
     q.lostGems=q.gems;q.gems=0;q.panicAt=q.elapsed;startHiding(q);
   }else{
     if(q.patrolStart!=null)q.level=Math.max(1,q.level-1);
     startHiding(q);
   }
 }
}

// A fixed roll per activation keeps replay and live play identical.
// The same coin visited by two loops rolls independently on each.
export function ventureRoll(seed,tick,index,key){
  let h=(seed^Math.imul(tick,0x9e3779b1)^Math.imul(index+1,0x85ebca6b))>>>0;
  for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/2**32;
}
export function startQuest(analysis,speed=1,adventurer='Bramble',rules={}) {
  const gameSpeed=speed;
  const brock=adventurer==='Brock';
  const addSoup=brock&&!analysis.recorded;
  function newLoop(actions,startPort,soup=false){
    if(addSoup&&!soup&&actions.length&&actions.at(-1).attribute!=='soup'){
      actions.push({attribute:'soup',value:0});
    }
    return {
      actions,index:0,laps:0,wait:0,lastIndex:null,multiplier:1,
      protection:actions.filter(a=>a.attribute==='riposte'&&!a.coin).length,
      ...(startPort!=null?{startPort}:{}),
      ...(soup?{soup:true,steps:0,recent:[]}:{}),
    };
  }
  const loops=analysis.loops.map(l=>newLoop(structuredClone(l.rewards),l.startPort,l.soup));
  // Replay and forecast can already contain the completed recipe.
  if(addSoup&&!loops.at(-1)?.soup){
    const recipe=soupRecipe(rules.board);
    if(recipe.length)loops.push(newLoop(recipe,null,true));
  }
  return {
    gameSpeed,resistMs:adventurer==='Clover'?resistanceBudget(rules):0,
    seed:rules.seed??0,adventurer,phase:'questing',tick:0,defeated:0,damage:0,haul:{},treasure:0,spoils:0,secured:0,remaining:0,sprint:0,speed,nextTickMs:TICK_MS/speed,
    loops,...(brock?{stirs:0}:{}),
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
function affinityPower(owner,{attribute,value,wrapped,passage}){
  if(passage && owner==='Flick')value=value*(100+PASSAGE_BONUS)/100;
  if(wrapped && owner==='Willa')value=value*(100+WRAPPED_LOOP_BONUS)/100;
  return affinities[owner]===attribute?value*(100+AFFINITY_BONUS)/100:value;
}
export function affinityGlyph(owner,action){
  return {...action,value:roundPoints(affinityPower(owner,action))};
}
function resolveAction(loop,raw,finishing,owner){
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
  if(attackGlyph(key)&&loop.panache){
    power*=1+loop.panache/100;
    loop.panache=0;
  }
  if(key==='swipe'&&finishing)power*=3;
  power=roundPoints(power);
  if(key==='focus')loop.focus={percent:power};
  return power;
}

function finishWait(q,ms,facilities){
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
   q.encounter=patrolChallenge(q,false,facilities);
   q.nextTickMs=q.resumeTickMs;
 }
}
export function tickQuest(q,facilitiesAt,elapsed){
 if(q.phase==='home'||q.phase==='decision')return false;
 if(q.phase!=='questing'){finishWait(q,q.nextTickMs);return true;}
 while(heatDue(q)+1e-6<q.nextTickMs){
  const due=heatDue(q);
  q.nextTickMs-=due;
  advanceClock(q,due);
  if(q.phase!=='questing')return true;
 }
 const ms=q.nextTickMs;
 const {stage,attack,distract,coinMisses}=advanceLoops(q);
 const step={tick:q.tick,actions:q.lastActions};
 if(coinMisses)step.coinMisses=coinMisses;
 q.history??=[];
 if(q.history.length===5)q.history.shift();
 q.history.push(step);
 q.damage=roundPoints(q.damage+attack);
 if(q.damage<stage.target){
   if(q.expedition)advanceClock(q,ms,q.lastEffects.exfil);
   if(distract&&stage.boss&&q.phase==='questing')q.stunMs=2000;
   return true;
 }
 q.defeated++;
 if(!q.expedition){q.damage=0;return true;}
 q.elapsed+=ms;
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
 const level=stage.boss?q.level:q.level-1;
 step.finds=[level];
 q.haul[level]=(q.haul[level]??0)+1;
 q.earned=(q.earned??0)+1;
 q.treasure++;
 limitHaul(q);
 if(stage.boss&&q.patrolStart!=null)q.level++;
 q.damage=q.heat=q.stunMs=q.fortressMs=0;
 if(q.alertAt!=null)startHiding(q);
 else q.encounter=patrolChallenge(q,!stage.boss,facilitiesAt?.(elapsed));
 return true;
}

export function questStage(quest){
  return quest.encounter??challenge(quest.defeated+(quest.skipped||0)*SET_SIZE);
}

function coinHit(q,action,index){
  if(action.attribute==='rest')return false;
  q.visits??={};
  const count=q.visits[action.id]??0;
  q.visits[action.id]=count+1;
  if(q.forecasting)return (count+action.ordinal)%2===0;
  return ventureRoll(q.seed,q.tick+1,index,action.id)<.5;
}

export function advanceLoops(quest) {
  const resisting=quest.resistMs>0&&(quest.elapsed??0)+quest.nextTickMs<=quest.resistMs+1e-6;
  if(!quest.expedition&&quest.resistMs)quest.elapsed=(quest.elapsed??0)+quest.nextTickMs;
  const speed=quest.sprint>=70?8:quest.sprint>=30?4:quest.sprint>=10?2:1;
  if(speed>1)quest.sprint-=speed*5;
  quest.nextTickMs=TICK_MS/speed/(quest.speed??1);
  const stage=questStage(quest);
  let attack=0,exfil=0,sprint=0,panache=0,panacheSources,distract=0;
  quest.lastCoverRemoved=0;
  quest.lastActions=[];
  let coinMisses;
  quest.loops.forEach((loop,i)=>{
    if(!loop.actions.length)return;
    // The recipe is always last. Spend at most one stir, even on a rest.
    if(loop.soup){
      if(!quest.stirs)return;
      quest.stirs--;
      loop.steps++;
      if(!quest.forecasting){
        loop.recent.push(null);
        if(loop.recent.length>5)loop.recent.shift();
      }
    }
    if(loop.wait>0){
      loop.wait--;
      return;
    }
    const index=loop.index,action=loop.actions[index],key=action.attribute;
    if(!action.coin||coinHit(quest,action,i)){
      if(action.coin&&key==='riposte')loop.coinProtection=(loop.coinProtection??0)+1;
      if(key==='soup'&&quest.loops.at(-1)?.soup)quest.stirs++;
      const value=key==='soup'?0:resolveAction(loop,action,quest.damage>stage.target*.75,quest.adventurer);
      if(loop.soup&&!quest.forecasting)loop.recent[loop.recent.length-1]={attribute:key,value};
      loop.lastIndex=index;
      quest.lastActions.push({loop:i,index,value});
      if(attackGlyph(key))attack+=value;
      if(key==='distract')distract+=value;
      if(key==='panache'){
        panache+=value;
        panacheSources??=new Map();
        panacheSources.set(loop,value);
      }
      if(key==='exfil')exfil+=value;
      if(key==='sprint')sprint+=value;
    }else (coinMisses??=[]).push(i);
    loop.index++;
    if(loop.index===loop.actions.length){
      loop.index=0;
      // Each loop skips its first, third, ... increase. No catch-up on expiry.
      if(resisting)loop.resistedLastLap=!loop.resistedLastLap;
      if(!resisting||!loop.resistedLastLap)loop.laps++;
      loop.wait=Math.max(0,loop.laps-(loop.protection??0)-(loop.coinProtection??0));
      delete loop.coinProtection;
    }
  });
  // Simultaneous sources boost one another, never themselves, starting next tick.
  if(panache)for(const loop of quest.loops){
    const incoming=panache-(panacheSources.get(loop)??0);
    if(incoming)loop.panache=roundPoints((loop.panache||0)+incoming);
  }
  quest.lastEffects={attack:roundPoints(attack),exfil:roundPoints(exfil),sprint:roundPoints(sprint)};
  quest.tick++;
  quest.sprint=roundPoints(quest.sprint+sprint);
  return {stage,attack,sprint,distract,coinMisses};
}

export function beginExfil(q,partialMs=0,secured=false){
 if(!secured&&(q.assignment==='heist'||!['questing','hiding'].includes(q.phase)))return false;
 if(inFortress(q))q.heat=pendingHeat(q,partialMs);
 q.elapsed+=partialMs;
 // The winning CLEAR can delay travel but never extends the run.
 q.returnAt??=q.elapsed;
 q.returnTick=q.tick;
 q.remaining=q.travelMs=returnDuration(q);
 q.phase='returning';
 if(!q.remaining)finishWait(q,0);
 q.nextTickMs=TICK_MS;
 q.lastCoverRemoved=0;
 q.lastActions=[];
 return true;
}
function idleTicks(quest){
  if(quest.phase!=='questing')return 0;
  if(quest.stirs)return 0;
  const active=quest.loops.filter(l=>!l.soup&&l.actions.length);
  return active.length?Math.min(...active.map(l=>l.wait)):Infinity;
}
function skipIdle(quest,count){
  spendIdle(quest,count,true);
  quest.loops.filter(l=>!l.soup&&l.actions.length).forEach(l=>l.wait-=count);
  quest.tick+=count;
  quest.lastCoverRemoved=0;
  quest.lastActions=[];quest.lastEffects={attack:0,exfil:0,sprint:0};
  quest.history=(quest.history||[]).filter(row=>row.tick>=quest.tick-4);
  for(let tick=quest.tick-Math.min(5,count)+1;tick<=quest.tick;tick++)quest.history.push({tick,actions:[]});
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
  return (quest.nextTickMs||TICK_MS)+spendIdle(quest,count-1);
}
// Batch consecutive empty steps in each Rush tier without consuming a future glyph.
function spendIdle(q,count,apply=false){
 let stock=q.sprint,time=0,last=TICK_MS;
 for(const [threshold,speed] of [[70,8],[30,4],[10,2]]){
  if(!count||stock<threshold)continue;
  const spend=speed*5,n=Math.min(count,1+Math.floor((stock-threshold)/spend));
  stock-=n*spend;count-=n;
  last=TICK_MS/speed;time+=last*n;
 }
 if(apply){q.sprint=stock;q.nextTickMs=(count?TICK_MS:last)/(q.speed??1);}
 return (time+count*TICK_MS)/(q.speed??1);
}
// Jump empty intervals without passing a beat that could settle a quest.
export function nextActionMs(quest){
  if(quest.phase==='decision')return Infinity;
  if(quest.phase!=='questing')return quest.nextTickMs;
  if(inFortress(quest))return Math.min(heatDue(quest),quest.nextTickMs);
  const idle=idleTicks(quest);
  return Number.isFinite(idle)?idleCost(quest,idle+1):Infinity;
}
export function advanceElapsed(quest,elapsedMs,facilitiesAt){
  let consumed=0;
  while(quest.phase!=='home'&&quest.phase!=='decision'&&elapsedMs-consumed+1e-6>=Math.min(heatDue(quest),quest.nextTickMs||TICK_MS)){
    if(quest.phase!=='questing'){
      const ms=Math.min(quest.remaining,Math.floor((elapsedMs-consumed+1e-6)/TICK_MS)*TICK_MS||quest.nextTickMs);
      consumed+=ms;finishWait(quest,ms,facilitiesAt?.(consumed));continue;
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
      let lo=1,hi=Math.min(idle,Math.floor(budget*(quest.speed??1)/(TICK_MS/8)));
      while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(idleCost(quest,mid)<=budget)lo=mid;else hi=mid-1;}
      const cost=idleCost(quest,lo);consumed+=cost;if(quest.expedition)quest.elapsed+=cost;skipIdle(quest,lo);
    }else{consumed+=quest.nextTickMs||TICK_MS;tickQuest(quest,facilitiesAt,consumed);}
  }
  return consumed;
}

export function estimateReturnMs(q){
 return q.phase==='home'?0:q.phase==='returning'?q.remaining:returnDuration(q);
}
export const estimateReturnTicks=q=>estimateReturnMs(q)/TICK_MS;
