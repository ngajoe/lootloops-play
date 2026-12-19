import {forgeExample,qualityRow} from './market.js';
import {crewIcon,attributeIcon,sealedPackIcon,glyphValue} from './attribute-icons.js';
import {GLYPHS} from './glyphs.js';
import {CHARACTER_ART} from './illustrations.js';
import {crewRule,descriptions,portrait,tileTypes} from './field-guide.js';
import {wireMultiplier} from './progression.js';
import {SPEED_BONUS,rewardAt,specialties,stashCapacity,tickSpeed} from './unlocks.js';

const comparisons={
 riposte:['Village','10 Sneak','Fortress','30 Sneak'],
 swipe:['Fortress',sealedPackIcon+' 2','With Swipe',sealedPackIcon+' 3'],
 focus:['Sneak','10','Focus 20','12'],
 panache:['Other loop','10 Sneak','Panache 100','20 Sneak']
};
const gameRate=level=>glyphValue(tickSpeed(level)*100)+'%';

export function unlockDetails({level,crew,slots=stashCapacity(level)}){
 if(crew)return {
  type:'crew',category:'New bonus',title:'Crew Bonus',color:'#eac488',
  picture:`<div class="glyph-example" style="color:var(--tint)">${crewIcon}</div>`,
  copy:crewRule()
 };
 const {kind,key,name,index}=rewardAt(level);
 if(kind==='facility')return {
  type:'facility',category:'New facility',title:name,color:'#d5aeff',
  picture:forgeExample,
  copy:'You can Forge a Pack at the current Fence level by discarding used Packs or new Treasure.',
  detail:'Discarding more will increase the new Pack\'s quality. Any leftover credit will carry over.'
 };
 if(kind==='stash')return {
  type:'stash',category:'Equipment Stash',title:'+1 Stash slot',color:'#d2e3ef',
  comparison:['Before',glyphValue(slots-1)+' slots','Now',glyphValue(slots)+' slots']
 };
 if(kind==='speed')return {
  type:'speed',category:'Speed upgrade',title:`+${SPEED_BONUS}% game time`,color:'#83dfbb',
  comparison:['Before',gameRate(level-1),'Now',gameRate(level)],
  copy:'Game time runs faster for all adventurers. Fortress Heat also builds faster.'
 };
 if(kind==='recruit'){
  const {title,effect,accent}=specialties[name];
  const src=CHARACTER_ART[name]?.base?.ready?.[0];
  return {
   type:'adventurer',category:'New adventurer',title:name+' '+title.replace(/^The /,'the '),color:accent,
   picture:src?`<img src="${src}" alt="${name} at camp">`:portrait(index,true,'unlock-portrait'),
   copy:effect
  };
 }
 if(GLYPHS[key])return {
  type:'glyph',category:'New glyph',title:name,color:GLYPHS[key].color,
  picture:`<div class="glyph-example">${attributeIcon(key)}</div>`,
  copy:descriptions[key],
  comparison:comparisons[key]
 };
 const tile=tileTypes[key];
 return {
  type:'wire',category:'New wire type',title:name,color:'#c9a1ff',
  picture:`<canvas width="768" height="192" aria-label="${name} example"></canvas>`,
  copy:tile.rule,bonus:`+${Math.round(100*(wireMultiplier(tile)-1))}% glyph power`,
  tiles:key==='alternate'||key==='both'?
   [{...tile,patterns:[0,1],altCell:1},{...tile,patterns:[1,2],altCell:0}]:[tile]
 };
}

export function showUnlockDialog(dialog,entry,drawTile){
 const {type,category,title,color,picture,copy,detail,comparison,bonus,tiles}=unlockDetails(entry);
 dialog.style.setProperty('--tint',color);
 dialog.dataset.type=type;
 const pair=comparison?`<div class="comparison"><div>${comparison[0]}<b>${comparison[1]}</b></div>
  <span aria-hidden="true">→</span><div>${comparison[2]}<b>${comparison[3]}</b></div></div>`:'';
 dialog.innerHTML=`<header><strong>${category}</strong><span>Fence <span class="level-prefix">Lv</span>${glyphValue(entry.level)}</span></header>
  ${picture?`<div class="picture">${picture}</div>`:''}
  <form method="dialog"><h2 id="unlock-title">${title}</h2>${copy?`<p>${copy}</p>`:''}
  ${detail?`<p>${detail}</p><div class="tiers">${qualityRow}</div>`:''}
  ${bonus?`<strong class="bonus">${bonus}</strong>`:''}${pair}<button class="primary" autofocus>Continue</button></form>`;
 if(tiles){
  const ctx=dialog.querySelector('canvas').getContext('2d');
  ctx.scale(2,2);
  tiles.forEach((tile,i)=>drawTile(ctx,{
   ...tile,x:tiles.length===1?1:2*i,y:0,rotation:0,attribute:'sword',value:Math.round(10*wireMultiplier(tile))
  },96));
 }
 dialog.showModal();
}
