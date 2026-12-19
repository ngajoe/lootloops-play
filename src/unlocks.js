import {GLYPHS} from './glyphs.js';
// Name, species, Fence level and matching glyph.
const roster=[
  ['Bramble','Raccoon',1,'exfil'],
  ['Brock','Badger',8,'riposte'],
  ['Flick','Skink',19,'sprint'],
  ['Willa','Mouse',32,'sword'],
  ['Pip','Squirrel',49,'focus'],
  ['Vesper','Fox',68,'distract'],
  ['Clover','Rabbit',91,'panache'],
  ['Sylvie','Magpie',120,'swipe']
];
export const adventurers=roster.map(([name])=>name);
export const species=roster.map(([,animal])=>animal);
export const kitLevels=roster.map(([,,level])=>level);
export const AFFINITY_BONUS=20;
export const affinities=Object.fromEntries(roster.map(([name,,,key])=>[name,key]));
export const adventurerName=index=>adventurers[index]??`Adventurer ${index+1}`;

// Banners, recruit dialogs and Help share live specialty descriptions.
// Accents follow the clothing in band-character-designs-v5, lightened for text.
export const BRAMBLE_CAPACITY_BONUS=20;
export const BROCK_HEAT_BONUS=50;
export const specialties={
  Bramble:{accent:'#ff9480',title:'The Bold',effect:`+${BRAMBLE_CAPACITY_BONUS}% maximum Heat`,live:true},
  Pip:{accent:'#ffcb68',title:'The Hoarder',effect:'5 packs · +1 single-cell support each',live:true},
  Clover:{accent:'#99bcff',title:'The Swift',effect:'+10% step speed per extra rewarding loop',live:true},
  Willa:{accent:'#d2a7eb',title:'The Unshackled',effect:'9 columns · Wrap left/right',live:true},
  Vesper:{accent:'#f394b6',title:'The Nightshade',effect:'+20% loop power per flower',live:true},
  Brock:{accent:'#e7ad80',title:'The Gentle',effect:`Higher Heat · Up to +${BROCK_HEAT_BONUS}% Sneak`,live:true},
  Flick:{accent:'#76d1ca',title:'The Streetwise',effect:'25% fatigue skip per shared cell',live:true},
  Sylvie:{accent:'#c4cfdf',title:'The Gambler',effect:'Stash or blank · +5% avg Heat per extra draw',live:true}
};

for(const name of adventurers){
  const specialty=specialties[name];
  specialty.effect+=' · +'+AFFINITY_BONUS+'% '+GLYPHS[affinities[name]].label;
}

const features={
  3:'riposte',10:'straight',17:'swipe',24:'direction',38:'focus',
  45:'alternate',56:'distract',76:'panache',104:'both'
};
const wireNames={straight:'Double straight',direction:'Directional',alternate:'Alt gauge',both:'Dual wire'};
export const SPEED_BONUS=15;
export const CREW_LEVEL=kitLevels[1];
export const FORGE_LEVEL=4;
const tracks=[
  {kind:'facility',rarity:'Rare',due:level=>level===FORGE_LEVEL&&{name:'The Forge'}},
  {kind:'recruit',rarity:'Legendary',due:level=>{
    const index=kitLevels.indexOf(level);
    return index<0?null:{name:adventurers[index],index};
  }},
  {kind:'feature',rarity:'Rare',due:level=>{
    const key=features[level];
    return key&&{key,name:GLYPHS[key]?.label??wireNames[key]};
  }},
  {kind:'speed',rarity:'Uncommon',due:level=>level%11===0&&{name:`+${SPEED_BONUS}% Game Time`}},
  {kind:'stash',rarity:'Common',due:level=>level%5===2&&{name:'+1 Stash Slot'}}
];

// Queue collisions in priority order. New rewards still arrive on their
// original levels, even if the previous occurrence had to wait.
const schedule=[null],pending=tracks.map(()=>[]);
const speeds=[0],stash=[0];
export const featureLevels={};
export function rewardAt(level){
  while(schedule.length<=level){
    const n=schedule.length;
    tracks.forEach(({due,kind,rarity},i)=>{
      const reward=due(n);
      if(reward)pending[i].push({...reward,kind,rarity});
    });
    const reward=pending.find(queue=>queue.length)?.shift();
    if(reward?.key)featureLevels[reward.key]=n;
    schedule.push(reward?{...reward,level:n}:null);
    speeds.push(speeds[n-1]+Number(reward?.kind==='speed'));
    stash.push(stash[n-1]+Number(reward?.kind==='stash'));
  }
  return schedule[level];
}
rewardAt(kitLevels.at(-1));
export function tickSpeed(level){
  rewardAt(level);
  return (100+speeds[level]*SPEED_BONUS)/100;
}
export function stashCapacity(level){
  rewardAt(level);
  return 5+stash[level];
}
const previewTypes={facility:'Facility',stash:'Stash Slot',speed:'Game Speed',recruit:'Adventurer'};
export function nextPrize(fence){
  for(let level=fence.level+1;;level++){
    const reward=rewardAt(level);
    if(!reward||(reward.kind==='recruit'&&reward.index<fence.questCapacity))continue;
    const label=reward.kind==='feature'
      ? (wireNames[reward.key]?'Tile Type':'Glyph Type')
      : previewTypes[reward.kind];
    return {level,rarity:reward.rarity,label};
  }
}
