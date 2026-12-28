import {PAIRINGS,DELTAS} from './engine.js';

import {sealedCredit,tuning} from './progression.js';
export const credit=l=>sealedCredit(l);
export const cost=h=>tuning.goalPercent/100*1.8*(credit(2*h-1)+credit(2*h));
const pick=(a,r)=>a[Math.floor(r()*a.length)];
function shuffle(a,r){
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(r()*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
export function board(r){
 const values=shuffle([4,3,2,1,4,3,2,1],r);
 return shuffle([0,0,0,1,1,2,2,2].map(shape=>({shape,value:values.pop()})).concat(null),r);
}
export function upgrade(b,r){
 const groups=PAIRINGS.map((_,s)=>b.filter(t=>t?.shape===s));
 const minor=groups.find(g=>g.length===2),large=shuffle(groups.filter(g=>g!==minor),r);
 const tiles=[...large,minor].map(g=>pick(g,r)),total=b.reduce((v,t)=>v+(t?.value??0),0);
 tiles[0].shape=tiles[2].shape;
 if(tiles[0].variant!=null)tiles[0].variant=[0,1,2].find(v=>!minor.some(t=>t.variant===v));
 tiles.forEach((t,i)=>t.value+=total*[.5,.3,.2][i]);
 return tiles.reverse();
}
// Clockwise from top left. Facilities occupy side midpoints.
const ports=[[0,0],[2,0],[2,1],[8,1],[8,2],[6,2],[6,3],[0,3],[1,0],[5,1],[7,2],[3,3]];
export const campfireValue=level=>2**level;
// Each destination collects only its own branch, ending at the fire.
export function income(b,n,level=1,tracks,selected){
 const fire=campfireValue(level);
 return ports.map(([i,d],from)=>{
  if(from>=n&&from<8)return 0;
  let sum=fire,seen=0;
  const edges=tracks?[]:null;
  while(b[i]){
   const tile=b[i];
   if(!(seen&1<<i))sum+=tile.value;
   seen|=1<<i;
   const pair=PAIRINGS[tile.shape].find(p=>p.includes(d));
   edges?.push(i+'-'+pair.join(''));
   d=pair[0]+pair[1]-d;
   if(ports.some(([cell,side])=>cell===i&&side===d))return 0;
   const [x,y]=DELTAS[d];
   i+=3*y+x; d=(d+2)%4;
  }
  if(edges){
   edges.push(i+'-'+d);
   for(const edge of edges)tracks[edge]=from===selected?'lit':'active';
  }
  return sum;
 });
}

export const price=(i,level)=>i<8?15*1.75**level:30*1.6**(level-1);
export function createHideout(now=Date.now(),random=Math.random){
 const tiles=board(random),count=[0,0,0];
 for(const tile of tiles)if(tile)tile.variant=count[tile.shape]++;
 return {tiles,milestones:[[],[],[]],levels:Array.from({length:12},(_,i)=>i<8?0:1),
  points:Array(12).fill(0),pending:Array(12).fill(0),last:now,next:now+2000,
  seed:Math.floor(random()*4294967296)};
}

// Settle old routes before changing the board. Batch complete two-second
// intervals, preserving fractional credit from either side of each slide.
export function accrue({hideout:h,kits,level},now=Date.now(),rates=income(h.tiles,kits.length,level)){
 if(now<=h.last)return;
 const boundary=h.next+Math.floor((now-h.next)/2000)*2000;
 for(let i=0;i<12;i++){
  if(boundary>=h.next){
   let needed=price(i,h.levels[i])-h.points[i]-h.pending[i];
   h.points[i]+=h.pending[i]+rates[i]*(boundary-h.last)/60000;
   h.pending[i]=0;
   while(h.points[i]+1e-10>=price(i,h.levels[i])){
    // Offline Challenges need the actual payout time, even across a long sleep.
    if(i>=8&&i<=10){
     const at=h.last+(rates[i]?needed*60000/rates[i]:0);
     h.milestones[i-8].push(Math.min(boundary,h.next+2000*Math.max(0,Math.ceil((at-h.next)/2000-1e-9))));
    }
    h.points[i]=Math.max(0,h.points[i]-price(i,h.levels[i]));
    h.levels[i]++;
    needed+=price(i,h.levels[i]);
   }
  }
  h.pending[i]+=rates[i]*(now-Math.max(boundary,h.last))/60000;
 }
 h.last=now;
 h.next=boundary+2000;
}

export function slide(fence,index,now=Date.now()){
 const h=fence.hideout,tiles=h.tiles,gap=tiles.indexOf(null);
 if(!tiles[index]||Math.abs(index%3-gap%3)+Math.abs(Math.floor(index/3)-Math.floor(gap/3))!==1)return false;
 accrue(fence,now);
 tiles[gap]=tiles[index];
 tiles[index]=null;
 return true;
}
export function funded({level,progress}){
 let count=0;
 while(progress>=cost(level)){progress-=cost(level++);count++;}
 return count;
}
export function upgradeHideout(fence,now=Date.now()){
 const h=fence.hideout,goal=cost(fence.level);
 if(fence.progress<goal)return null;
 accrue(fence,now);
 fence.progress-=goal;
 fence.level++;
 return upgrade(h.tiles,()=>{
  h.seed=(Math.imul(1664525,h.seed)+1013904223)>>>0;
  return h.seed/4294967296;
 });
}
