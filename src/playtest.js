import {previewAfterSeconds} from './loop-tracks.js';
import {kitPack,packById} from './packs.js';
import {tuning} from './progression.js';
import {questStage,RETURN_MS,inFortress,heatRate} from './quest.js';

const LIMIT=20;
export function startRecording(q,fenceLevel){
 const packs=q.snapshot.gear??q.snapshot.packIds.map(id=>packById(id)?kitPack(id,q.adventurer):{id});
 delete q.snapshot.gear;
 const forecast=previewAfterSeconds(q.loops,60,q.gameSpeed,q.adventurer,q);
 q.run={
   fenceLevel,tuning:{...tuning},startingFortress:questStage(q).level,startingBest:q.best,
   gearLevel:packs.every(p=>Number.isFinite(p.level))?packs.reduce((n,p)=>n+p.level,0)/packs.length:null,
   packs:packs.map(p=>structuredClone({rarity:'ordinary',...p})),forecast:{seconds:60,ticks:forecast.ticks,totals:forecast.totals},
   speeds:[{tick:0,gameSpeed:q.gameSpeed}],fortresses:[],coverRemoved:0
 };
}
export function runRecord(q,outcome=q.phase,partialMs=0){
 const {adventurer,committedAt,seed,snapshot,run}=q;
 const {startedAt,finishedAt}=snapshot;
 const pending=inFortress(q)?partialMs*q.gameSpeed:0;
 const remaining=q.phase==='returning'?Math.max(0,q.remaining-partialMs):0;
 const returnMs=q.returnTick==null?0:RETURN_MS-remaining;
 return {
  adventurer,committedAt,seed,...run,
  craftElapsedMs:startedAt&&finishedAt?Math.max(0,finishedAt-startedAt):null,
  puzzle:snapshot,loops:q.loops.map(({actions,sharedCells,startPort,laps,wait,index})=>
    ({actions,sharedCells,startPort,laps,wait,index})),
  result:{outcome,departure:q.panicAt!=null?'panic':q.returnTick!=null?'return':null,
    questMs:q.elapsed+partialMs-returnMs,returnMs,ticks:q.returnTick??q.tick,
    defeated:q.defeated,stage:questStage(q),damage:q.damage,heat:q.heat+pending*heatRate(q)/1000,fortressMs:q.fortressMs+pending,
    haul:{...q.haul},earned:q.earned??q.treasure,carried:q.treasure,banked:q.secured,spoils:q.spoils??0,investedSpoils:q.investedSpoils??0}
 };
}
// Reserve space for ongoing adventures. Evict completed puzzles by embark time.
export function recentRuns(completed,slots){
 return completed.slice().sort((a,b)=>b.committedAt.localeCompare(a.committedAt))
   .slice(0,LIMIT-slots.filter(q=>q?.run).length);
}
export function playtestData(completed,slots,walls,now){
 const runs=recentRuns(completed,slots);
 slots.forEach((q,i)=>{
  if(q?.run)runs.push(runRecord(q,q.phase,Math.max(0,now-walls[i])));
 });
 return {format:'lootloops-haul-v1',exportedAt:new Date(now).toISOString(),
   glyphs:{sword:'Sneak',exfil:'Cover',sprint:'Rush'},
   runs:runs.sort((a,b)=>b.committedAt.localeCompare(a.committedAt))};
}
