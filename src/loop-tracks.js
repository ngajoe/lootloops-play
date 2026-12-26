import {roundPoints} from './progression.js';
import { ventureRoll, resistanceBudget, affinityGlyph, scoreKey, applyBonus, advanceLoops, startQuest, tickQuest, TICK_MS } from './quest.js';
// Crafting has no running quest. Each beat travels from one award to the
// next, including both halves of a long wire and any empty cells in between.
export function circuitBeats({path,rewards,nightshades=[]}){
  const segments=[];
  for(let i=0;i<path.length;i+=2){
    const from=path[i].split(',').map(Number),to=path[i+1].split(',').map(Number);
    // A portal jump has two drawable halves and no extra game step.
    if(from[0]!==to[0]||from[1]!==to[1]){
      segments.push({from,to:[from[0],from[1],4],entry:path[i]},
        {from:[to[0],to[1],4],to,entry:path[i+1]});
    }else segments.push({from,to,entry:path[i],nightshade:nightshades.includes(from[0]+','+from[1])});
  }
  if(!rewards.length)return segments.map(segment=>({segments:[segment]}));
  const entries=new Map();
  for(const reward of rewards){
    if(!entries.has(reward.entryPort))entries.set(reward.entryPort,[]);
    entries.get(reward.entryPort).push(reward);
  }
  const start=segments.findIndex(s=>s.entry===rewards[0].entryPort);
  const beats=[];
  for(let i=0;i<segments.length;i++){
    const index=(start+i)%segments.length;
    for(const entry of entries.get(segments[index].entry)??[]){
      beats.push({reward:entry,segments:[]});
    }
    beats.at(-1).segments.push(segments[index]);
  }
  return beats;
}
export const circuitTickMs=speed=>TICK_MS/speed;

// Lap k starts after k full action sequences and rests 1 through k.
export function actionAtTick(actions,tick){
  const n=actions.length;if(!n||tick<1)return null;
  const time=tick-1,b=n+.5;
  let lap=Math.floor(2*time/(Math.sqrt(b*b+2*time)+b));
  const start=k=>k*n+k*(k+1)/2;
  while(start(lap+1)<=time)lap++;
  while(start(lap)>time)lap--;
  const index=time-start(lap);
  if(index>=n)return null;
  // Only consecutive doublers preceding this item can affect it. The first
  // lap has no previous-lap carry; subsequent laps do.
  let count=0;
  while(count<n&& (lap>0||index-count-1>=0) && actions[(index-count-1+n)%n].attribute==='double')count++;
  const cursor={multiplier:1};
  for(let i=0;i<count;i++)applyBonus(cursor,{attribute:'double',value:2});
  return applyBonus(cursor,actions[index]);
}
export function loopSummary(actions,owner){
  const lap={sword:0,exfil:0,sprint:0};
  for(let i=0;i<actions.length;i++){
    const a=actionAtTick(actions,actions.length+2+i);
    const key=scoreKey(a.attribute);
    if(key)lap[key]+=affinityGlyph(owner,a).value;
  }
  return {length:actions.length,lap};
}
export function sortedLoops(loops,owner){
  return loops.map((loop,index)=>({loop,index,...loopSummary(loop.actions||loop.rewards,owner)}))
    .sort((a,b)=>b.length-a.length||b.lap.sword-a.lap.sword||b.lap.exfil-a.lap.exfil||a.index-b.index);
}

// Simulate the entire build together: Sprint from any loop speeds up all loops.
export function previewAfterSeconds(loops,seconds=60,speed=1,adventurer,rules){
  const quest=startQuest({loops:loops.map(loop=>({...loop,rewards:loop.rewards||loop.actions}))},speed,adventurer,
    adventurer==='Clover'?{}:rules);
  quest.forecasting=true;
  const perLoop=quest.loops.map(()=>({sword:0,exfil:0,sprint:0}));
  const firstLap=structuredClone(perLoop);
  const active=quest.loops.filter(loop=>!loop.soup&&loop.actions.length).length;
  const soup=quest.loops.find(loop=>loop.soup);
  let elapsed=0,actions=0;
  while(elapsed+quest.nextTickMs<=seconds*1000+1e-6){
    elapsed+=quest.nextTickMs;advanceLoops(quest);
    actions+=quest.lastActions.length;
    for(const event of quest.lastActions){
      const attribute=quest.loops[event.loop].actions[event.index].attribute;
      const key=scoreKey(attribute);
      if(!key)continue;
      const earned=perLoop[event.loop];
      earned[key]=roundPoints(earned[key]+event.value);
      if((quest.loops[event.loop].steps??quest.tick)<=quest.loops[event.loop].actions.length)firstLap[event.loop][key]=earned[key];
    }
  }
  const totals={sword:0,exfil:0,sprint:0};
  perLoop.forEach(stats=>{for(const key of Object.keys(totals))totals[key]=roundPoints(totals[key]+stats[key]);});
  const steps=active*quest.tick+(soup?.steps??0);
  return {ticks:quest.tick,fatigue:(steps-actions)/Math.max(1,steps),totals,rows:sortedLoops(loops.filter(l=>!l.soup),quest.adventurer).map(row=>({...row,lap:quest.tick>=row.length?firstLap[row.index]:row.lap,earned:perLoop[row.index]}))
    .sort((a,b)=>b.earned.sword-a.earned.sword||b.earned.exfil-a.earned.exfil||b.earned.sprint-a.earned.sprint||a.index-b.index)
    .map((row,rank)=>({...row,rank}))};
}

export function circuitForecast(loops,speed,adventurer,rules){
  const {ticks,totals,fatigue,rows}=previewAfterSeconds(loops,60,speed,adventurer,rules);
  const forecast={seconds:60,ticks,totals,fatigue,order:rows.map(row=>row.index)};
  if(adventurer==='Clover')forecast.resistMs=resistanceBudget(rules??{});
  return forecast;
}

// Beat centers reach the playhead exactly when the next simulation tick is due.
export function beatOffset(elapsedMs,tickMs,reducedMotion=false){
 return reducedMotion?0:-Math.max(0,Math.min(1,elapsedMs/tickMs))*56;
}

// Preserve the last few actual beats and resolve future beats together so a
// Panache on one track can change the next action on another.
export function trackWindow(q,ahead=24,soupFuture){
  const rows=new Map();
  function add(tick,actions,state,coinMisses){
    const returning=state.returnTick===undefined?state.phase!=='questing':tick>state.returnTick;
    // On a simulated tick, every nonempty loop either acts or waits for
    // its next lap. Reserve null for fatigue and undefined for empty space.
    const beats=q.loops.map(loop=>loop.actions.length?null:undefined);
    for(const {loop,index,value} of actions){
      const glyph=q.loops[loop].actions[index];
      const failed=returning&&glyph.attribute==='exfil'&&value===0;
      beats[loop]={...glyph,value:failed&&tick>q.tick?glyph.value:value,returning};
      if(failed&&tick<=q.tick)beats[loop].original=glyph.value;
    }
    for(const index of coinMisses??[])beats[index]={attribute:'rest',coin:true};
    if(tick>q.tick)beats.forEach((beat,index)=>{
      if(!beat?.coin)return;
      // Separate the reveal timing from the outcome. Both survive a reload.
      const lead=1+Math.floor(3*ventureRoll(q.seed,tick,index,'reveal'));
      beat.coinFace=tick-q.tick>lead?'turning':beat.attribute==='rest'?'miss':'hit';
    });
    rows.set(tick,beats);
  }
  for(const row of q.history||[])add(row.tick,row.actions,q,row.coinMisses);
  if(q.phase!=='questing')return rows;
  // Keep the current encounter until it actually changes. A predicted ending
  // or fatigue recovery would reveal the outcome ahead of the playhead.
  // A live track uses the same seeded coin rolls as the assignment.
  // Only the prepared forecast alternates hits and misses.
  const copy={...q,forecasting:q.adventurer!=='Sylvie',visits:{...q.visits},loops:structuredClone(q.loops)};
  const recipe=copy.loops.at(-1);
  const showSoup=soupFuture&&recipe?.soup;
  for(let i=0;i<ahead;i++){
    const before=recipe?.steps;
    const ms=copy.nextTickMs;
    const {coinMisses}=advanceLoops(copy);
    if(copy.expedition)copy.elapsed+=ms;
    add(copy.tick,copy.lastActions,copy,coinMisses);
    if(showSoup&&recipe.steps!==before)soupFuture.push(rows.get(copy.tick).at(-1));
  }
  // Fill the independent strip beyond the visible timeline without simulating
  // long idle stretches. Live stirs replace these predictions as they arrive.
  if(showSoup){
    copy.loops=[recipe];
    while(soupFuture.length<10){
      copy.stirs=1;
      advanceLoops(copy);
      const event=copy.lastActions[0];
      soupFuture.push(event?{...recipe.actions[event.index],value:event.value}:null);
    }
    soupFuture.length=10;
  }
  return rows;
}
