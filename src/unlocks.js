import {GLYPHS} from './glyphs.js';
// First cycle available. A cycle starts after the previous Prestige.
const roster=[
  ['Bramble','Raccoon',1,'exfil'],
  ['Pip','Squirrel',2,'focus'],
  ['Clover','Rabbit',3,'panache'],
  ['Willa','Mouse',4,'sword'],
  ['Vesper','Fox',5,'distract'],
  ['Brock','Badger',6,'riposte'],
  ['Flick','Skink',7,'sprint'],
  ['Sylvie','Magpie',8,'swipe']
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
  Bramble:{accent:'#ff9480',title:'The Bold',effect:`+${BRAMBLE_CAPACITY_BONUS}% time before Alert`,live:true},
  Pip:{accent:'#ffcb68',title:'The Hoarder',effect:'One extra 1×1 support per pack',live:true},
  Clover:{accent:'#99bcff',title:'The Swift',effect:'+10% speed per rewarding loop after the first, compounding',live:true},
  Willa:{accent:'#d2a7eb',title:'The Unshackled',effect:'The board wraps left to right across 9 columns',live:true},
  Vesper:{accent:'#f394b6',title:'The Nightshade',effect:'+20% glyph power per Nightshade in the loop',live:true},
  Brock:{accent:'#e7ad80',title:'The Gentle',effect:'Up to +50% Sneak as Alert rises',live:true},
  Flick:{accent:'#76d1ca',title:'The Streetwise',effect:'Each shared cell gives a 25% chance to skip an extra rest step',live:true},
  Sylvie:{accent:'#c4cfdf',title:'The Gambler',effect:'Extra draws raise Alert faster · Returns if Spooked on Patrol',live:true}
};

for(const name of adventurers){
  const specialty=specialties[name];
  specialty.effect+=' · +'+AFFINITY_BONUS+'% '+GLYPHS[affinities[name]].label;
}

export const featureLevels={focus:2,panache:3,straight:3,distract:4,riposte:5,direction:5,swipe:6,alternate:7,both:8};
export const FORGE_LEVEL=2;
export const stashCapacity=cycle=>5+3*(cycle-1);
export function prestigeRewards(completed){
 const added=Object.keys(featureLevels).filter(key=>featureLevels[key]===completed+1);
 return {completed,recruit:adventurers[completed]??null,forge:completed===1,
   glyph:added.find(key=>GLYPHS[key]),wire:added.find(key=>!GLYPHS[key]),stash:3};
}
export const tickSpeed=()=>1;
export const CREW_LEVEL=Infinity,SPEED_BONUS=0;
export const rewardAt=()=>null;
export const nextPrize=()=>null;
