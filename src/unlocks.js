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
export const PASSAGE_BONUS=20;
export const GARDEN_BONUS=40;
export const WRAPPED_LOOP_BONUS=10;
export const CLOVER_RESIST_SECONDS=180;
export const affinities=Object.fromEntries(roster.map(([name,,,key])=>[name,key]));
export const adventurerName=index=>adventurers[index]??`Adventurer ${index+1}`;

// Banners, recruit dialogs and Help share live specialty descriptions.
// Accents follow the clothing in band-character-designs-v5, lightened for text.
export const specialties={
  Bramble:{accent:'#ff9480',title:'The Bandit Prince',effect:'Quick Return · Treasure Cap -1',live:true},
  Pip:{accent:'#ffcb68',title:'The Steeplejack',effect:'Tile Hold',live:true},
  Clover:{accent:'#99bcff',title:'The Windwalker',effect:`${CLOVER_RESIST_SECONDS}s Fatigue Resist`,live:true},
  Willa:{accent:'#d2a7eb',title:'The Unshackled',effect:`+${WRAPPED_LOOP_BONUS}% Wrapped Loops`,live:true},
  Vesper:{accent:'#f394b6',title:'The Nightshade',effect:`+${GARDEN_BONUS}% Nightshade Garden`,live:true,
    detail:'Match the printed wires. Tiles fully inside the garden gain '+GARDEN_BONUS+'% glyph power.'},
  Brock:{accent:'#e7ad80',title:'The Gentle',effect:'Loop Soup',live:true,
    detail:"Cover a cauldron to add that tile’s glyph to the soup. Each lap stirs the soup, advancing the Soup Loop one step."},
  Flick:{accent:'#76d1ca',title:'The Streetwise',effect:`+${PASSAGE_BONUS}% Secret Passage Loops`,live:true},
  Sylvie:{accent:'#c4cfdf',title:'The Gambler',effect:'1×1 gaps · 50% Stash glyph',live:true}
};

for(const name of adventurers){
  const specialty=specialties[name];
  specialty.fullName=name+' '+specialty.title.replace(/^The /,'the ');
  const lines=[specialty.effect,'+'+AFFINITY_BONUS+'% '+GLYPHS[affinities[name]].label];
  specialty.kitEffect=lines.join('\n');
  specialty.effect=lines.join(' · ');
}

export const featureLevels={focus:2,panache:3,direction:3,distract:4,alternate:4,riposte:5,both:5,swipe:6};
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
