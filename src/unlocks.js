import {GLYPHS} from './glyphs.js';
// Each row starts a new interval from the previous adventurer's level.
const roster=[
  ['Bramble','Raccoon',1],['Pip','Squirrel',7],['Clover','Rabbit',11],
  ['Willa','Mouse',13],['Vesper','Fox',17],['Brock','Badger',19],
  ['Flick','Skink',23],['Sylvie','Magpie',29]
];
export const adventurers=roster.map(([name])=>name);
export const species=roster.map(([,animal])=>animal);
export const kitLevels=[];
for(const [,,gap] of roster)kitLevels.push((kitLevels.at(-1)??0)+gap);
export const adventurerName=index=>adventurers[index]??`Adventurer ${index+1}`;

// Banners, recruit dialogs and Help share live specialty descriptions.
// Accents follow the clothing in band-character-designs-v5, lightened for text.
export const BRAMBLE_CAPACITY_BONUS=20;
export const BROCK_HEAT_BONUS=50;
export const specialties={
  Bramble:{accent:'#ff9480',title:'The Bold',effect:`+${BRAMBLE_CAPACITY_BONUS}% maximum Heat`,live:true},
  Pip:{accent:'#ffcb68',title:'The Hoarder',effect:'4 packs · +1 support tile per pack',live:true},
  Clover:{accent:'#99bcff',title:'The Swift',effect:'From 2nd rewarding loop · +10% tick speed compounded',live:true},
  Willa:{accent:'#d2a7eb',title:'The Unshackled',effect:'9 columns · Left and right edges connect',live:true},
  Vesper:{accent:'#f394b6',title:'The Nightshade',effect:'Loop bonus · +20% glyph power per flower',live:true},
  Brock:{accent:'#e7ad80',title:'The Gentle',effect:`Higher Heat · Up to +${BROCK_HEAT_BONUS}% Sneak`,live:true},
  Flick:{accent:'#76d1ca',title:'The Streetwise',effect:'Shared cells · 25% chance each to skip a fatigue tick',live:true},
  Sylvie:{accent:'#c4cfdf',title:'The Gambler',effect:'Stash or blank · +5% avg Heat gain per extra draw',live:true}
};

const features=[
  ['straight','Double straight'],['direction','Directional'],['riposte','Riposte'],
  ['swipe','Swipe'],['alternate','Alt gauge'],['distract','Distract'],
  ['focus','Focus'],['panache','Panache'],['both','Dual wire']
];
export const SPEED_BONUS=15;
const tracks=[
  {kind:'recruit',rarity:'Legendary',due:level=>{
    const index=kitLevels.indexOf(level);
    return index<0?null:{name:adventurers[index],index};
  }},
  {kind:'feature',rarity:'Rare',due:level=>{
    const feature=features[(level-3)/7];
    return feature&&{key:feature[0],name:feature[1]};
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
export function nextPrize(fence){
  for(let level=fence.level+1;;level++){
    const reward=rewardAt(level);
    if(!reward||(reward.kind==='recruit'&&reward.index<fence.questCapacity))continue;
    const revealed=level===fence.level+1;
    let label=reward.name;
    if(reward.kind==='speed')label=`+${SPEED_BONUS}% Speed`;
    if(!revealed&&reward.kind==='recruit')label='Adventurer';
    if(!revealed&&reward.kind==='feature')label=GLYPHS[reward.key]?'New Glyph':'New Wire';
    return {level,rarity:reward.rarity,label};
  }
}
