import {roundPoints} from './progression.js';
import { affinityGlyph, scoreKey, applyBonus, advanceLoops, startQuest, tickQuest, ventureSpeed, TICK_MS } from './quest.js';
// Crafting has no running quest. Each beat travels from one award to the
// next, including both halves of a long wire and any empty cells in between.
export function circuitBeats({path,rewards,nightshades=[]}){
  const segments=[];
  for(let i=0;i<path.length;i+=2){
    const from=path[i].split(',').map(Number),to=path[i+1].split(',').map(Number);
    segments.push({from,to,nightshade:nightshades.includes(from[0]+','+from[1])});
  }
  if(!rewards.length)return segments.map(segment=>({segments:[segment]}));
  const entries=new Map(rewards.map(reward=>[reward.entryPort,reward]));
  const start=path.indexOf(rewards[0].entryPort)/2;
  const beats=[];
  for(let i=0;i<segments.length;i++){
    const index=(start+i)%segments.length;
    const reward=entries.get(path[2*index]);
    if(reward)beats.push({reward,segments:[]});
    beats.at(-1).segments.push(segments[index]);
  }
  return beats;
}
export const circuitTickMs=(loops,speed,owner)=>TICK_MS/ventureSpeed(owner,loops,speed);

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
  const quest=startQuest({loops:loops.map(loop=>({...loop,rewards:loop.rewards||loop.actions}))},speed,adventurer,rules);
  const perLoop=loops.map(()=>({sword:0,exfil:0,sprint:0}));
  const firstLap=structuredClone(perLoop);
  const active=quest.loops.filter(loop=>loop.actions.length).length;
  let elapsed=0,rests=0;
  while(elapsed+quest.nextTickMs<=seconds*1000+1e-6){
    elapsed+=quest.nextTickMs;advanceLoops(quest);
    rests+=active-quest.lastActions.length;
    for(const event of quest.lastActions){
      const attribute=quest.loops[event.loop].actions[event.index].attribute;
      const key=scoreKey(attribute);
      if(!key)continue;
      const earned=perLoop[event.loop];
      earned[key]=roundPoints(earned[key]+event.value);
      if(quest.tick<=quest.loops[event.loop].actions.length)firstLap[event.loop][key]=earned[key];
    }
  }
  const totals={sword:0,exfil:0,sprint:0};
  perLoop.forEach(stats=>{for(const key of Object.keys(totals))totals[key]=roundPoints(totals[key]+stats[key]);});
  return {ticks:quest.tick,fatigue:rests/Math.max(1,active*quest.tick),totals,rows:sortedLoops(loops,quest.adventurer).map(row=>({...row,lap:quest.tick>=row.length?firstLap[row.index]:row.lap,earned:perLoop[row.index]}))
    .sort((a,b)=>b.earned.sword-a.earned.sword||b.earned.exfil-a.earned.exfil||b.earned.sprint-a.earned.sprint||a.index-b.index)
    .map((row,rank)=>({...row,rank}))};
}

export function circuitForecast(loops,speed,adventurer,rules){
  const {ticks,totals,fatigue,rows}=previewAfterSeconds(loops,60,speed,adventurer,rules);
  return {seconds:60,ticks,totals,fatigue,order:rows.map(row=>row.index)};
}

// Beat centers reach the playhead exactly when the next simulation tick is due.
export function beatOffset(elapsedMs,tickMs,reducedMotion=false){
 return reducedMotion?0:-Math.max(0,Math.min(1,elapsedMs/tickMs))*56;
}

// Preserve the last few actual beats and resolve future beats together so a
// Panache on one track can change the next action on another.
export function trackWindow(q,ahead=24){
  const rows=new Map();
  function add(tick,actions,state){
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
    rows.set(tick,beats);
  }
  for(const row of q.history||[])add(row.tick,row.actions,q);
  if(q.phase!=='questing')return rows;
  // Keep the current encounter until it actually changes. A predicted ending
  // or fatigue recovery would reveal the outcome ahead of the playhead.
  const copy={...q,loops:structuredClone(q.loops)};
  for(let i=0;i<ahead;i++){
    advanceLoops(copy);
    add(copy.tick,copy.lastActions,copy);
  }
  return rows;
}
