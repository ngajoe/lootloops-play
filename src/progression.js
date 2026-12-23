import {featureLevels} from './unlocks.js';

export const SET_SIZE=2;
export const EXFIL_COST=10;
export const RUSH_COST=10;
const fortressDefaults={heatSeconds:10,heatGrowth:45,coverGrowth:40};
const economyDefaults={sealedPercent:120,goalPercent:100,goalGrowth:120,salePercent:75};
export const DEFAULT_TUNING=Object.freeze({
 target:200,difficulty:45,increase:100,base:10,growth:40,...economyDefaults,...fortressDefaults
});
export let tuning=DEFAULT_TUNING;
export let BASE_SNEAK=tuning.base;

// One active save per game page. Draft edits never reach these bindings.
export function validateTuning(values){
  const result={};
  // Preserve existing combat and growth settings. Older shop-only inputs
  // have different units and must not be interpreted as Haul multipliers.
  for(const key of Object.keys(DEFAULT_TUNING)){
    const optional=Object.hasOwn(fortressDefaults,key)||Object.hasOwn(economyDefaults,key);
    const value=optional&&values?.[key]===undefined?DEFAULT_TUNING[key]:values?.[key];
    const range={
      target:[1,100000],base:[1,100000],heatSeconds:[1,120],
      sealedPercent:[25,500],goalPercent:[10,500],increase:[0,300],goalGrowth:[0,300],salePercent:[1,100]
    }[key]??[0,Object.hasOwn(fortressDefaults,key)?100:50];
    const growth=['growth','difficulty','increase'].includes(key);
    if(!Number.isFinite(value)||(!growth&&!Number.isInteger(value))||value<range[0]||value>range[1])return null;
    result[key]=value;
  }
  return Object.freeze(result);
}
export function loadTuning(values){
  tuning=validateTuning(values)??DEFAULT_TUNING;
  BASE_SNEAK=tuning.base;
}
export function challenge(defeated){
  const level=Math.floor(defeated/SET_SIZE)+1,index=defeated%SET_SIZE;
  const boss=index===SET_SIZE-1;
  const raw=tuning.target*(boss?2.5:1)*(1+tuning.difficulty/100)**(level-1);
  const target=Math.ceil(raw-raw*Number.EPSILON);
  return {level,index,boss,target};
}

// Discovery is permanent. Pack level controls the frequency within the unlocked pool.
export function wiringOdds(level,cycle=1){
  const chance=(key,initial,cap)=>cycle<featureLevels[key]?0:Math.min(cap,initial+level);
  return [chance('direction',10,25),chance('alternate',10,25),chance('both',5,10)];
}
export function rollWiring(level,random,cycle=1){
  const [directional,alternate,both]=wiringOdds(level,cycle);
  const roll=random()*100;
  const type=roll<directional?'direction':roll<directional+alternate?'alternate':
    roll<directional+alternate+both?'both':null;
  if(!type)return null;
  // Only direction needs a choice between signature and supports.
  const signature=type==='alternate' || random() < (type==='both' ? .8 : .75);
  const wire={};
  if(type!=='alternate')wire.direction=random()<.5?1:-1;
  if(type!=='direction')wire.altCell=random()<.5?0:1;
  return {signature,wire};
}
export function wireMultiplier({direction,altCell}){
  return (direction?1.6:1)*(altCell!=null?1.6:1);
}
export const roundPoints=Math.round;
export const CARRY_LIMIT=5;
export const referenceValue=(level,cycle=1)=>10*(1+tuning.increase/100)**level*2**(cycle-1);
export const sealedValue=(level,cycle=1)=>referenceValue(level,cycle)*tuning.sealedPercent/100;
export const saleValue=(level,cycle=1)=>Math.max(1,roundPoints(sealedValue(level,cycle)*tuning.salePercent/100));

const signatureShares={riposte:10,swipe:10,distract:10,focus:15,panache:15};
// Each cell pairing rolls once, except double crosses get two signature slots.
const supportShapes=[0,1,2,3,5,6,7,8];
const signatureShapes=[...supportShapes,4,4];
// Start at one fifth of the mature chance and reach full weight four levels later.
const ramp=(level,unlock)=>Math.max(0,Math.min(5,level-unlock+1))/5;

function rollSignature(level,roll,cycle){
  // Locked attacks stay with Sneak. Modifiers draw equally from Sneak and utility.
  let remaining=100,utility=35;
  for(const [key,share] of Object.entries(signatureShares)){
    const weight=cycle>=featureLevels[key]?share*ramp(level,0):0;
    remaining-=weight;
    if(roll*100>=remaining)return key;
    if(key==='focus'||key==='panache')utility-=weight/2;
  }
  if(roll*100<remaining-utility)return 'sword';
  return roll*100<remaining-utility/2?'sprint':'exfil';
}

const utilitySignature=key=>key==='sprint'||key==='exfil';
function rollSupport(signature,roll){
  if(utilitySignature(signature))return 'sword';
  return roll<.30?'sword':roll<.50?'sprint':'exfil';
}

export const SUPPORT_COPIES=[3,6];
// Display names are independent of saved pack keys.
const rarityNames={ordinary:'Ordinary',strong:'Superior',excellent:'Exquisite',exceptional:'Sublime'};
export const rarityName=key=>rarityNames[key]??rarityNames.ordinary;
export const RARITIES={
  ordinary:   {until:.55, share:[30,40], power:100, premium:100},
  strong:     {until:.85, share:[40,50], power:130, premium:130},
  excellent:  {until:.97, share:[50,60], power:160, premium:160},
  exceptional:{until:1,   share:[60,70], power:190, premium:190},
};

export const packPowerLevel=(level,cycle=1)=>level+cycle-1;

export function rollPack(id,level,random=Math.random,{tier,discovery=1}={}){
  const integer=([min,max])=>min+Math.floor(random()*(max-min+1));
  const wiring=rollWiring(level,random,discovery);
  const signatureType=rollSignature(level,random(),discovery);
  const supportType=rollSupport(signatureType,random());
  const signatureShape=signatureShapes[Math.floor(random()*signatureShapes.length)];
  const supportShape=supportShapes[Math.floor(random()*supportShapes.length)];
  const roll=random();
  const rarity=tier??Object.keys(RARITIES).find(key=>roll<RARITIES[key].until);
  const rule=RARITIES[rarity];
  // The sum of two uniform rolls gives a triangular distribution around 40.
  const budget=34+integer([0,6])+integer([0,6]);
  const supports=integer(SUPPORT_COPIES);
  // Keep the original budget for pricing. Split boosted power before rounding glyphs.
  const share=integer(rule.share);
  const signaturePower=budget*rule.power*share/10000;
  const supportPower=budget*rule.power*(100-share)/(10000*supports);
  const tiles=designTiles(packPowerLevel(level,discovery),signatureType,signatureShape,supportType,supportShape,
    supports,signaturePower,supportPower,wiring);
  return {id,level,rarity,budget,tiles};
}

// Starter patterns keep their original allocation and copy counts.
export function buildPack(id,level,signatureType,signatureShape,supportType,supportShape,supportPower=2,wiring=null,cycle=1){
  if((utilitySignature(signatureType)&&supportType!=='sword')||
     supportShape===4||!['sword','exfil','sprint'].includes(supportType)||
     !(supportPower===2||(supportPower===1&&supportType==='sword')))throw Error('Invalid support design');
  const supports=supportPower===1?4:3;
  return {id,level,tiles:designTiles(packPowerLevel(level,cycle),signatureType,signatureShape,supportType,supportShape,
    supports,40-supports*supportPower*5,supportPower*5,wiring)};
}

export function coverPower(level){
  return EXFIL_COST*(1+tuning.coverGrowth/100)**level;
}
export function sneakPower(level){
  return BASE_SNEAK*(1+tuning.growth/100)**level;
}
function designTiles(level,signatureType,signatureShape,supportType,supportShape,
                     supports,signaturePower,supportPower,wiring){
  function design(attribute,power,signature,shape){
    const wire={};
    if(wiring?.wire.altCell!=null)wire.altCell=wiring.wire.altCell;
    if(wiring?.signature===signature&&wiring.wire.direction)wire.direction=wiring.wire.direction;
    const patterns=[Math.floor(shape/3),shape%3];
    const scale=power/10;
    const sneak=sneakPower(level)*scale;
    const base={
      sword:sneak,riposte:sneak*.75,distract:sneak*.75,swipe:sneak*.7,
      // Percentage bonuses start at their base when their glyph enters the pool.
      focus:scale*(20+Math.floor(level/3)),
      panache:scale*(100+Math.floor(level/5)),
      exfil:scale*coverPower(level),sprint:scale*(RUSH_COST+Math.floor(level/5)),
    }[attribute];
    // Store the final face value so draws, short entries and reloads never
    // reapply the wiring premium.
    const value=Math.max(1,roundPoints(base*wireMultiplier(wire)));
    return {patterns,attribute,value,rotation:0,...wire};
  }
  const signature=design(signatureType,signaturePower,true,signatureShape),support=design(supportType,supportPower,false,supportShape);
  return [signature,...Array.from({length:supports},()=>structuredClone(support))];
}

// Unlocks now coincide with the first Gem's baseline. Changing access
// should never change an encounter's Sneak or Alert requirements.
const gemBaseLevel=prestige=>prestige===1?5:13+10*(prestige-2);
export const heistUnlockLevel=prestige=>gemBaseLevel(prestige);
export function gemEncounter(prestige,occupied=0){
  const level=gemBaseLevel(prestige);
  return {...encounter(level,true,occupied),index:occupied};
}

// Patrol encounters and Heist reservations share the same baseline.
// An occupied slot only changes the next Gem, never an active challenge.
export function encounter(level,boss,occupied=0){
  const multiplier=1.1**occupied;
  const raw=tuning.target*(boss?2.5:1)*(1+tuning.difficulty/100)**(level-1)*multiplier;
  return {level,boss,index:Number(boss),target:Math.ceil(raw-raw*Number.EPSILON),
    capacity:30*(1+tuning.heatGrowth/100)**(level-1)*multiplier};
}
