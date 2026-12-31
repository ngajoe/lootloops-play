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
export function affinityPower(owner,{attribute,value,wrapped,passage}){
  if(passage && owner==='Flick')value=value*(100+PASSAGE_BONUS)/100;
  if(wrapped && owner==='Willa')value=value*(100+WRAPPED_LOOP_BONUS)/100;
  return affinities[owner]===attribute?value*(100+AFFINITY_BONUS)/100:value;
}
export const adventurerName=index=>adventurers[index]??`Adventurer ${index+1}`;

// Banners, recruit dialogs and Help share live specialty descriptions.
// Accents follow the clothing in band-character-designs-v5, lightened for text.
export const specialties={
  Bramble:{accent:'#ff9480',title:'The Bandit Prince',effect:'Quick Return',live:true},
  Pip:{accent:'#ffcb68',title:'The Steeplejack',effect:'Tile Hold · +100% Final Tile',live:true},
  Clover:{accent:'#99bcff',title:'The Windwalker',effect:`${CLOVER_RESIST_SECONDS}s Fatigue Resist`,live:true},
  Willa:{accent:'#d2a7eb',title:'The Unshackled',effect:`+${WRAPPED_LOOP_BONUS}% Wrapped Loops`,live:true},
  Vesper:{accent:'#f394b6',title:'The Nightshade',effect:`+${GARDEN_BONUS}% Nightshade Garden`,live:true},
  Brock:{accent:'#e7ad80',title:'The Gentle',effect:'Loop Soup',live:true},
  Flick:{accent:'#76d1ca',title:'The Streetwise',effect:`+${PASSAGE_BONUS}% Secret Passage Loops`,live:true},
  Sylvie:{accent:'#c4cfdf',title:'The Gambler',effect:'1×1 Lucky Coins',live:true}
};

const details={
 "Bramble": "Bramble returns home instantly, regardless of his Patrol level.",
 "Pip": "Pip can hold a tile for later. His final tile has double power.",
 "Clover": "Clover halves Fatigue gain for 180 seconds, starting when you draw your first tile.",
 "Willa": "Willa’s board wraps horizontally. Loops that travel all the way around the board gain 10% glyph power.",
 "Vesper": "Match the printed wires. Tiles fully inside the garden gain 40% glyph power.",
 "Brock": "Cover a cauldron to copy a tile’s glyph into the Soup Loop. Each completed lap stirs the soup, advancing it one step. The Soup Loop also accumulates Fatigue.",
 "Flick": "Before Commit, place and rotate two passages on ordinary tiles. Matching marks connect. Loops using a passage gain 20% glyph power.",
 "Sylvie": "Enclose a 1×1 gap to create a Lucky Coin using a signature from another adventurer’s kit. Each visit has a 50% chance to activate its glyph. A miss costs one step."
};
for(const name of adventurers){
  const specialty=specialties[name];
  specialty.detail=details[name];
  specialty.fullName=name+' '+specialty.title.replace(/^The /,'the ');
  const lines=[specialty.effect,'+'+AFFINITY_BONUS+'% '+GLYPHS[affinities[name]].label];
  specialty.kitEffect=lines.join('\n');
  specialty.effect=lines.join(' · ');
}

export const featureLevels={focus:2,panache:3,direction:3,distract:4,alternate:4,riposte:5,both:5,swipe:6};
export const FORGE_LEVEL=2;
export const stashCapacity=()=>5;
export function prestigeRewards(completed){
 const added=Object.keys(featureLevels).filter(key=>featureLevels[key]===completed+1);
 return {completed,recruit:adventurers[completed]??null,forge:false,
   glyph:added.find(key=>GLYPHS[key]),wire:added.find(key=>!GLYPHS[key]),stash:0};
}
export const tickSpeed=()=>1;
export const CREW_LEVEL=Infinity,SPEED_BONUS=0;
export const rewardAt=()=>null;
export const nextPrize=()=>null;
