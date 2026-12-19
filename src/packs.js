import {buildPack,rollPack,tuning} from './progression.js';

// Resolve the fixed patterns with the current save's tuning, without consuming a draw.
function starter(id,...design){
  let settings,tiles;
  return Object.freeze({id,level:0,price:5,get tiles(){
    if(settings!==tuning){
      tiles=buildPack(id,0,...design).tiles;
      for(const tile of tiles){
        Object.freeze(tile.patterns);
        Object.freeze(tile);
      }
      Object.freeze(tiles);
      settings=tuning;
    }
    return tiles;
  }});
}
const starterDesigns=[
  ['exfil',6,'sword',0],
  ['sword',8,'sprint',5],
  ['sword',2,'exfil',3],
  ['exfil',5,'sword',1],
  ['sword',1,'sword',8],
  ['sword',0,'sword',5,1],
  ['sprint',2,'exfil',7],
  ['sword',6,'sword',1,1]
];
export const PACKS=Object.freeze(starterDesigns.map((design,i)=>starter(i+1,...design)));

// Pip's extra support copies supply enough Cover without the second Cover signature.
export function recruitKit(owner,level,nextId){
 const designs=owner==='Pip'?[1,2,3,5]:defaultLoadout();
 return designs.map(n=>({
  ...buildPack(nextId(),level,...starterDesigns[n-1]),
  rarity:'ordinary',price:PACKS[n-1].price
 }));
}

export function hasUniformSupports({tiles}){
  const [,support,...copies]=tiles;
  if(!support||!['sword','exfil','sprint'].includes(support.attribute))return false;
  const [a,b]=support.patterns;
  if(a===1&&b===1)return false;
  return copies.every(tile=>tile.attribute===support.attribute&&tile.value===support.value&&
    tile.patterns[0]===a&&tile.patterns[1]===b&&
    (tile.direction??0)===(support.direction??0)&&(tile.altCell??null)===(support.altCell??null));
}

// Only reusable designs change. In-progress draws and quest snapshots are independent.
export function repairPackDesigns(fence,random=Math.random){
  const repair=pack=>{
    if(hasUniformSupports(pack))return;
    const level=pack.level??1;
    Object.assign(pack,rollPack(pack.id,level,random));
  };
  for(const pack of fence.packs)repair(pack);
  for(const offer of fence.offers??[])if(offer?.pack)repair(offer.pack);
}

const acquired=new Map();
export function registerPacks(packs){acquired.clear();for(const p of packs)acquired.set(p.id,p);}
export const packById=id=>PACKS.find(p=>p.id===id)||acquired.get(id);
export function defaultLoadout(){return [1,2,3,4,5];}
export const kitSize=owner=>owner==='Pip'?4:5;
export function kitPack(id,owner){
 const pack=packById(id);
 return owner==='Pip'?{...pack,tiles:[...pack.tiles,pack.tiles[1]]}:pack;
}
export function averagePackLevel(ids){
 return ids.reduce((sum,id)=>sum+(packById(id).level??1),0)/ids.length;
}
export function kitCount(ids,owner){
 return ids.reduce((n,id)=>n+kitPack(id,owner).tiles.length,0);
}
export function validLoadout(ids,owner){return Array.isArray(ids)&&ids.length===kitSize(owner)&&new Set(ids).size===ids.length&&ids.every(id=>packById(id));}
export function inventory(state){return [...PACKS,...acquired.values()].filter(p=>!state.packIds.includes(p.id)).sort((a,b)=>a.id-b.id);}
export function swapPack(state,id,slot){
 if(state.stage!=='construction'||!packById(id)||!Number.isInteger(slot)||slot<0||slot>=state.packIds.length)return false;
 const from=state.packIds.indexOf(id),old=state.packIds[slot];
 if(from===slot)return false;
 if(from>=0)state.packIds[from]=old;
 state.packIds[slot]=id;return true;
}
export function bagFromPacks(ids,random=Math.random,owner){
 const tiles=ids.flatMap(id=>kitPack(id,owner).tiles.map((t,i)=>({...structuredClone(t),id:`pack-${id}-tile-${i}`})));
 for(let i=tiles.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
 return tiles;
}
