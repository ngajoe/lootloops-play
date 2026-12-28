import {lessons,lessonTiming} from './tutorial.js';
import {adventurers,prestigeRewards} from './unlocks.js';
import {heistUnlockLevel} from './progression.js';

const triggers={
 build:'Open an adventurer’s Home for the first time.',
 board:'Start crafting, before the first Bag draw.',
 loop:'Confirm the first tile by drawing the next one.',
 glyphs:'The first confirmed loop closes.',
 ready:'Commit the circuit and finish the board roll-up.',
 venture:'Start the first assignment of either kind.',
 patrol:'Start Loot Patrol, after the Action Track introduction.',
 fortress:'Enter a Keep on Loot Patrol.',
 fence:'Return Home with the first Haul.',
 forge:'First Forge pack available at Home.',
 hideout:'First visit to the Hideout.',
 invest:'First Haul at Home with investment available.',
 spoils:'First overflow on Loot Patrol.',
 kit:'Open Home with a spare pack in the Stash.',
 heistIntro:'Unlock the Grand Heist.',
 heist:'Start the first Grand Heist.',
 capture:'Capture a Gem and reach the decision.',
 retry:'Uncover Grand Heist while this adventurer already has secured Gems.'
};
export const dialogPages={
 tutorial:Object.entries(lessons).flatMap(([id,lesson])=>{
  const cycle=['capture','retry','hideout','invest','spoils'].includes(id)?2:1;
  const items=lesson.pages.map(([title],page)=>({id,title,page,cycle}));
  if(id==='heist'){
   items.push({...items[0],cycle:2,title:'Steal the Gems · later cycles'});
   items[0].title='Steal the Gem';
  }
  if(id==='heistIntro')items.push({...items[0],cycle:2,title:'The Grand Heist · later cycles'});
  if(id==='capture')items.push({...items[0],full:true,title:'Return · no Gem available'});
  return items;
 }),
 unlock:adventurers.flatMap((_,i)=>{
  const cycle=i+1;
  const {recruit,glyph,wire}=prestigeRewards(cycle);
  return [recruit,glyph,wire,cycle===1?'Hideout':null].filter(Boolean).map((name,page)=>({cycle,page,title:'Prestige '+cycle+' · '+name}));
 })
};

export function triggerText({id,page,full,cycle}){
 if(!id)return 'After Prestige '+cycle+', continue from the title screen.';
 return (page?'Next page · ':'')+triggers[id]+
   (id==='heistIntro'?' Patrol Lv '+heistUnlockLevel(cycle)+'.':'')+
   (id==='capture'?(full?' No Gem is available.':' Another Gem is available.'):'');
}

const t=lessonTiming;
export const timingText='Once per save · Pauses play until dismissed. Checks every '+t.check+' ms after gestures and dialogs clear. Waits '+t.clear/1000+' s after CLEAR!, '+t.capture/1000+' s after capture and '+t.spooked/1000+' s after SPOOKED! Page order follows player actions.';
