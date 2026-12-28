import {CHARACTER_ART} from './illustrations.js';
import {specialties} from './unlocks.js';
import {attributeIcon} from './attribute-icons.js';
import {GLYPHS} from './glyphs.js';
import {tileTypes} from './field-guide.js';

import {drawGuideTiles} from './field-guide.js';
import {wireMultiplier} from './progression.js';
const introductions={
 "Bramble": "Bramble has a knack for relieving the wealthy of their treasure. Help him sneak past the guards by crafting his first circuit.",
 "Pip": "Pip can hold tiles in reserve for the perfect moment. Drag a tile into either Hold slot and retrieve it when you need it.",
 "Clover": "Clover resists half of her Fatigue for 180 seconds. Craft quickly to leave her more time on her adventure!",
 "Willa": "Willa can connect wires across opposite sides of her board. Build loops that circle the entire board to strengthen their glyphs.",
 "Vesper": "Vesper has already laid some plans for her circuit. Match the wires in her garden to strengthen your tiles.",
 "Brock": "Cover cauldrons with tiles to add their glyphs to Brock’s famous Loop Soup. Every lap of your other loops gives the soup a stir!",
 "Flick": "Flick knows shortcuts through even the most tangled towns. Place her Secret Passages to connect distant wires and strengthen their loops.",
 "Sylvie": "Sylvie borrows a little luck from her crewmates. Surround empty squares to create Lucky Coins that may activate their signature glyphs.",
 "Focus": "Stay focused to get more out of your glyphs. Follow Focus with several matching glyphs to strengthen them all.",
 "Panache": "A little showmanship inspires the whole crew! Panache strengthens the next Sneak action in every other loop.",
 "Distract": "Send the guards chasing shadows! Distract lets you continue sneaking while their Alert meter stands still.",
 "Riposte": "Turn the guards’ efforts against them! Riposte keeps its loop moving longer before Fatigue sets in.",
 "Swipe": "Save your sleight of hand for the perfect moment! Swipe strikes harder near the end of a Challenge."
};
const benefits={
 "Sneak": "Defeats Challenges to earn treasure.",
 "Cover": "Lowers Alert and buys more time.",
 "Rush": "Speeds up your actions.",
 "Focus": "Strengthens consecutive matching glyphs.",
 "Panache": "Strengthens Sneak in other loops.",
 "Distract": "Halts Alert for 2 seconds.",
 "Riposte": "Protects its loop from Fatigue.",
 "Swipe": "Powerful to finish Challenges."
};
export function glyphRow(key){
 const {label,color}=GLYPHS[key];
 return `<div class="benefit" style="--hue:${color}">${attributeIcon(key)}<b>${label}</b><span>${benefits[label]}</span></div>`;
}
export function showUnlockDialog(dialog,{completed,recruit,glyph,wire},drawTile,preview){
 const pages=[];
 if(recruit){
  const hero=specialties[recruit];
  pages.push(['New Adventurer',hero.fullName,`<img src="${CHARACTER_ART[recruit].base.idle[0]}" alt="">`,introductions[recruit]]);
 }
 if(glyph){
  const label=GLYPHS[glyph].label;
  pages.push(['New Glyph',label,glyphRow(glyph),introductions[label]]);
 }
 if(wire){
  const tile=tileTypes[wire];
  pages.push(['New Wire',tile.name,`<canvas data-tile="${wire}" width="152" height="76"></canvas>`,tile.rule+' +'+Math.round((wireMultiplier(tile)-1)*100)+'% glyph power.']);
 }
 if(completed===1)pages.push(['Hideout Management','Your Hideout',attributeIcon('treasure'),'Invest spare packs and Spoils to upgrade the Hideout. Route Influence to your crew and facilities.']);
 let i=preview??0;
 function render(){
  const [title,name,art,copy]=pages[i];
  dialog.style.setProperty('--tint','#ffcf80');
  dialog.innerHTML=`<header><strong id="unlock-title">${title}</strong><span>${i+1} / ${pages.length}</span></header>
   <div class="picture">${art}</div><form method="dialog"><h2>${name}</h2><p>${copy}</p><button class="primary" autofocus>${i+1<pages.length?'Next':'Continue'}</button></form>`;
  if(drawTile)drawGuideTiles(dialog,drawTile);
  if(preview==null&&i+1<pages.length)dialog.querySelector('form').onsubmit=e=>{e.preventDefault();i++;render();};
 }
 render();
 dialog.showModal();
}
