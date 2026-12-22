import {buildPack,tuning} from './progression.js';

// Resolve the fixed patterns with the current save's tuning, without consuming a draw.
function starter(id,...design){
  let settings,tiles;
  return Object.freeze({id,level:0,price:10,get tiles(){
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
  ['sword',6,'exfil',0],
  ['sword',8,'sprint',5],
  ['sword',2,'exfil',3],
  ['sword',5,'sword',1],
  ['sword',1,'sword',8],
  ['sword',0,'sword',5,1],
  ['sprint',2,'sword',7],
  ['sword',6,'sword',1,1]
];
export const PACKS=Object.freeze(starterDesigns.map((design,i)=>starter(i+1,...design)));

export function recruitKit(owner,level,nextId,cycle=1){
 const designs={
  Pip:[1,2,3,4,6],Clover:[2,3,4,5,7],Willa:[1,2,4,6,8],
  Vesper:[1,3,5,6,7],Brock:[1,2,3,6,8],Flick:[1,2,4,5,7],Sylvie:[2,3,5,7,8]
 }[owner]??defaultLoadout();
 return designs.map(n=>{
  const [signature,shape,support,bend,power]=starterDesigns[n-1];
  return {...buildPack(nextId(),level,signature,shape,support,bend,power,null,cycle),
   rarity:'ordinary',price:PACKS[n-1].price};
 });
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

const acquired=new Map();
export function registerPacks(packs){acquired.clear();for(const p of packs)acquired.set(p.id,p);}
export const packById=id=>PACKS.find(p=>p.id===id)||acquired.get(id);
export function defaultLoadout(){return [1,2,3,4,5];}
export const KIT_SIZE=5;
export function kitPack(id,owner){
 const pack=packById(id);
 if(owner!=='Pip')return pack;
 // Pack cards display the domino vertically, with cell zero on top.
 const {attribute,value,patterns}=pack.tiles[1];
 const single={cross:true,attribute,value,patterns:[patterns[0]],rotation:1};
 return {...pack,tiles:[...pack.tiles,single]};
}
export function averagePackLevel(ids){
 return ids.reduce((sum,id)=>sum+(packById(id).level??1),0)/ids.length;
}
export function kitCount(ids,owner){
 return ids.reduce((n,id)=>n+kitPack(id,owner).tiles.length,0);
}
export function validLoadout(ids,owner){return Array.isArray(ids)&&ids.length===KIT_SIZE&&new Set(ids).size===ids.length&&ids.every(id=>packById(id));}
export function inventory(state){return [...PACKS,...acquired.values()].filter(p=>!state.packIds.includes(p.id)).sort((a,b)=>a.id-b.id);}
export function swapPack(state,id,slot){
 if(state.stage!=='construction'||!packById(id)||!Number.isInteger(slot)||slot<0||slot>=state.packIds.length)return false;
 const from=state.packIds.indexOf(id),old=state.packIds[slot];
 if(from===slot)return false;
 if(from>=0)state.packIds[from]=old;
 state.packIds[slot]=id;return true;
}
export const packTileId=(id,i)=>`pack-${id}-tile-${i}`;
export function bagFromPacks(ids,random=Math.random,owner){
 const tiles=ids.flatMap(id=>kitPack(id,owner).tiles.map((t,i)=>({...structuredClone(t),id:packTileId(id,i)})));
 for(let i=tiles.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
 return tiles;
}
