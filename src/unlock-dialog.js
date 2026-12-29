import {CHARACTER_ART} from './illustrations.js';
import {specialties} from './unlocks.js';
import {attributeIcon,attributeBadge} from './attribute-icons.js';
import {GLYPHS} from './glyphs.js';
import {tileTypes} from './field-guide.js';

import {drawGuideTiles} from './field-guide.js';
import {wireMultiplier} from './progression.js';
const introductions={
 "Bramble": "Bramble has a knack for relieving the wealthy of their treasure. Help him sneak past the guards by crafting his first circuit.",
 "Pip": "Pip can hold a tile for later while you draw another.",
 "Clover": "Clover resists half of her Fatigue for 180 seconds. Craft quickly to leave her more time on her adventure!",
 "Willa": "Willa can connect wires across opposite sides of her board. Build loops that circle the entire board to strengthen their glyphs.",
 "Vesper": "Vesper has already laid some plans for her circuit. Match the wires in her garden to strengthen your tiles.",
 "Brock": "Cover cauldrons with tiles to add their glyphs to Brock’s famous Loop Soup. Every lap of your other loops gives the soup a stir!",
 "Flick": "Flick knows shortcuts through even the most tangled towns. Place her Secret Passages to connect distant wires and strengthen their loops.",
 "Sylvie": "Sylvie borrows a little luck from her crewmates. Surround empty squares to create Lucky Coins that may activate their signature glyphs.",
 "Focus": "Focus boosts the next glyph and every matching glyph in a row.",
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
export function lessonLayout(dialog,tutorial=false){
 dialog.innerHTML=`<header><strong id="${dialog.id}-title"></strong>${tutorial?'<button data-action="skip">Skip Tutorial</button>':''}</header>
  <div class="lesson-art" aria-hidden="true"></div>
  <section aria-live="polite"><h2 id="${dialog.id}-heading"></h2><p id="${dialog.id}-copy"></p></section>
  <footer><button data-action="back">Back</button><span></span><button data-action="next" class="primary" autofocus></button></footer>`;
}
export function lessonNav(dialog,index,pages){
 const find=s=>dialog.querySelector(s);
  find('footer span').innerHTML=pages.length===1?'':pages.map((_,i)=>'<i class="'+(index===i?'active':'')+'"></i>').join('');
  find('footer span').setAttribute('aria-label','Page '+(index+1)+' of '+pages.length);
  find('[data-action=back]').disabled=index===0;
  const next=find('.primary');
  next.textContent=index===pages.length-1?'Continue':'Next';
 return next;
}

function focusDiagram(){
 return `<div class="focus-example">${['focus','sword','sword','exfil'].map((key,i)=>
  `<div>${attributeBadge(key,i?10:20)}<b>${i===0?'+20%':i===3?'10':'10 → 12'}</b></div>`).join('')}</div>`;
}
export function hideoutDiagram(compare=false){
 const fire='<div class="camp"><b>2</b></div>',emblem='<div class="emblem"><b>4</b></div>';
 const row=before=>`<div class="route-example">
  ${compare?`<strong>${before?'Before':'After'}</strong>`:''}
  ${before?emblem+fire:fire+emblem}
  <div class="recipient"><img alt="" src="${CHARACTER_ART.Pip.base.idle[0]}"><b>${before?2:6}/min</b></div></div>`;
 return compare?`<div class="slide-example">${row(true)}${row(false)}</div>`:row(false);
}
export function showUnlockDialog(dialog,{completed,recruit,glyph,wire},drawTile,preview,step){
 const pages=[];
 if(recruit){
  const hero=specialties[recruit];
  pages.push(['New Adventurer',hero.fullName,`<img src="${CHARACTER_ART[recruit].base.idle[0]}" alt="">`,introductions[recruit]]);
 }
 if(glyph){
  const label=GLYPHS[glyph].label;
  pages.push(['New Glyph',label,glyph==='focus'?focusDiagram():glyphRow(glyph),introductions[label]]);
 }
 if(wire){
  const tile=tileTypes[wire];
  pages.push(['New Wire',tile.name,`<canvas data-tile="${wire}" width="152" height="76"></canvas>`,tile.rule+' +'+Math.round((wireMultiplier(tile)-1)*100)+'% glyph power.']);
 }
 if(completed===1)pages.push(['Hideout Management','Your Hideout',hideoutDiagram(),'The campfire sends Influence along connected paths to strengthen your crew and facilities.']);
 let i=preview??0;
 lessonLayout(dialog);
 function render(){
  const [title,name,art,copy]=pages[i];
  dialog.querySelector('header strong').textContent=title;
  dialog.querySelector('.lesson-art').innerHTML=art;
  dialog.querySelector('h2').textContent=name;
  dialog.querySelector('p').textContent=copy;
  if(drawTile)drawGuideTiles(dialog,drawTile);
  const next=lessonNav(dialog,i,pages);
  if(!dialog.open)dialog.showModal();
  next.focus();
 }
 dialog.onclick=e=>{
  const action=e.target.closest('button')?.dataset.action;
  if(!action)return;
  const delta=action==='back'?-1:1;
  if(step)return step(delta);
  i+=delta;
  if(i===pages.length)dialog.close();
  else render();
 };
 render();
}
