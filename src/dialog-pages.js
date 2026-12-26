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
 fence:'Visit Hideout with a Haul or after banking loot.',
 kit:'Open Home with a spare pack in the Stash.',
 heistIntro:'Unlock the Grand Heist after the Hideout level-up animation.',
 heist:'Start the first Grand Heist.',
 capture:'Capture a Gem and reach the decision.',
 retry:'Uncover Grand Heist while this adventurer already has secured Gems.'
};
export const dialogPages={
 tutorial:Object.entries(lessons).flatMap(([id,lesson])=>{
  const items=lesson.pages.map(([title],page)=>({id,title,page,cycle:1}));
  if(id==='heistIntro')items.push({...items[0],cycle:2,title:'The Grand Heist · later cycles'});
  if(id==='capture')items.push({...items[0],full:true,title:'Return · no Gem available'});
  return items;
 }),
 unlock:adventurers.map((_,i)=>{
  const cycle=i+1;
  return {cycle,title:'Prestige '+cycle+' · '+(prestigeRewards(cycle).recruit??'Full crew')};
 })
};

export function triggerText({id,page,full,cycle}){
 if(!id)return 'After Prestige '+cycle+', continue from the title screen.';
 return (page?'Next page · ':'')+triggers[id]+
   (id==='heistIntro'?' Hideout Lv '+heistUnlockLevel(cycle)+'.':'')+
   (id==='capture'?(full?' No Gem is available.':' Another Gem is available.'):'');
}

const t=lessonTiming;
export const timingText='Once per save · Pauses play until dismissed. Checks every '+t.check+' ms after gestures and dialogs clear. Waits '+t.clear/1000+' s after CLEAR!, '+t.capture/1000+' s after capture and '+t.spooked/1000+' s after SPOOKED! Page order follows player actions.';
