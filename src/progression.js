import {featureLevels} from './unlocks.js';

export const SET_SIZE=8;
export const EXFIL_COST=10;
export const RUSH_COST=10;
const fortressDefaults={heatSeconds:10,heatGrowth:6,coverGrowth:5,fatigueRecovery:50};
const economyDefaults={sealedPercent:120,forgePercent:50,goalPercent:100,goalGrowth:2,crewPercent:5,salePercent:75};
export const DEFAULT_TUNING=Object.freeze({
 target:50,difficulty:18,increase:20,base:10,growth:15,...economyDefaults,...fortressDefaults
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
      sealedPercent:[25,500],forgePercent:[10,100],goalPercent:[10,500],goalGrowth:[0,100],crewPercent:[0,100],salePercent:[1,100]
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
  const raw=tuning.target*(boss?5:1)*(1+tuning.difficulty/100)**(level-1);
  const target=Math.ceil(raw-raw*Number.EPSILON);
  return {level,index,boss,target};
}

const {direction,alternate,both}=featureLevels;
const rates=[[direction,10,0,0],[direction+5,20,0,0],[alternate,20,10,0],
  [alternate+5,20,20,0],[both,20,25,5],[both+20,25,25,10]];
export function wiringOdds(level){
  const i=rates.findLastIndex(row=>row[0]<=level);
  if(i<0)return [0,0,0];
  const row=rates[i],next=rates[i+1];
  return row.slice(1).map((v,j)=>!v||!next?v:v+(next[j+1]-v)*(level-row[0])/(next[0]-row[0]));
}
export function rollWiring(level,random){
  const [directional,alternate,both]=wiringOdds(level);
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
export function wireMultiplier({direction,altCell,patterns}){
  const doubleStraight=patterns?.[0]===1&&patterns[1]===1;
  return (direction?1.2:1)*(altCell!=null?1.3:1)*(doubleStraight?1.1:1);
}
export const roundPoints=Math.round;
export const CARRY_LIMIT=5;
export const referenceValue=level=>10*(1+tuning.increase/100)**(level-1);
export const sealedValue=level=>referenceValue(level)*tuning.sealedPercent/100;
export const saleValue=level=>Math.max(1,roundPoints(sealedValue(level)*tuning.salePercent/100));

const signatureShares={riposte:10,swipe:10,distract:10,focus:15,panache:15};
// Two entries per hook, one per double bend. Shape 4 has its own signature roll.
const ordinaryShapes=[0,1,1,2,3,3,5,5,6,7,7,8];
// Start at one fifth of the mature chance and reach full weight four levels later.
const ramp=(level,unlock)=>Math.max(0,Math.min(5,level-unlock+1))/5;

function rollSignature(level,roll){
  // Locked attacks stay with Sneak. Split locked modifiers across Sneak and Rush.
  let remaining=100,rush=35;
  for(const [key,share] of Object.entries(signatureShares)){
    const weight=share*ramp(level,featureLevels[key]);
    remaining-=weight;
    if(roll*100>=remaining)return key;
    if(key==='focus'||key==='panache')rush-=weight/2;
  }
  return roll*100<remaining-rush?'sword':'sprint';
}

function rollShape(roll,straightChance=0){
  if(roll>=1-straightChance)return 4;
  return ordinaryShapes[Math.floor(roll/(1-straightChance)*ordinaryShapes.length)];
}

export const SUPPORT_COPIES=[3,6];
// Display names are independent of saved pack keys.
const rarityNames={ordinary:'Ordinary',strong:'Superior',excellent:'Exquisite',exceptional:'Sublime'};
export const rarityName=key=>rarityNames[key]??rarityNames.ordinary;
export const RARITIES={
  ordinary:   {until:.55, share:[30,40], power:100, premium:100},
  strong:     {until:.85, share:[40,50], power:110, premium:115},
  excellent:  {until:.97, share:[50,60], power:120, premium:135},
  exceptional:{until:1,   share:[60,70], power:130, premium:160},
};

export function rollPack(id,level,random=Math.random,{tier,discovery=level}={}){
  const integer=([min,max])=>min+Math.floor(random()*(max-min+1));
  const pool=Math.min(level,discovery);
  const wiring=rollWiring(pool,random);
  const signatureType=rollSignature(pool,random());
  const supportRoll=random();
  const supportType=supportRoll<.30?'sword':supportRoll<.50?'sprint':'exfil';
  const signatureShape=rollShape(random(),ramp(pool,featureLevels.straight)/9);
  const supportShape=rollShape(random());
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
  const tiles=designTiles(level,signatureType,signatureShape,supportType,supportShape,
    supports,signaturePower,supportPower,wiring);
  return {id,level,rarity,budget,tiles};
}

// Starter patterns keep their original allocation and copy counts.
export function buildPack(id,level,signatureType,signatureShape,supportType,supportShape,supportPower=2,wiring=null){
  if(supportShape===4||!['sword','exfil','sprint'].includes(supportType)||
     !(supportPower===2||(supportPower===1&&supportType==='sword')))throw Error('Invalid support design');
  const supports=supportPower===1?4:3;
  return {id,level,tiles:designTiles(level,signatureType,signatureShape,supportType,supportShape,
    supports,40-supports*supportPower*5,supportPower*5,wiring)};
}

export function coverPower(level){
  return EXFIL_COST+Math.floor(EXFIL_COST*level*tuning.coverGrowth/100);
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
      sword:sneak,riposte:sneak*.5,distract:sneak*.25,swipe:sneak*.7,
      // Percentage bonuses start at their base when their glyph enters the pool.
      focus:scale*(20+Math.floor(Math.max(0,level-featureLevels.focus)/3)),
      panache:scale*(100+Math.floor(Math.max(0,level-featureLevels.panache)/5)),
      exfil:scale*coverPower(level),sprint:scale*(RUSH_COST+Math.floor(level/5)),
    }[attribute];
    // Store the final face value so draws, short entries and reloads never
    // reapply the wiring premium.
    const value=Math.min(Number.MAX_SAFE_INTEGER,Math.max(1,roundPoints(base*wireMultiplier({...wire,patterns}))));
    return {patterns,attribute,value,rotation:0,...wire};
  }
  const signature=design(signatureType,signaturePower,true,signatureShape),support=design(supportType,supportPower,false,supportShape);
  return [signature,...Array.from({length:supports},()=>structuredClone(support))];
}
