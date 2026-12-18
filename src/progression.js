import {featureLevels} from './unlocks.js';

export const SET_SIZE=8;
export const EXFIL_COST=10;
export const RUSH_COST=10;
const fortressDefaults={heatSeconds:10,heatGrowth:5,coverGrowth:5,fatigueRecovery:50};
export const DEFAULT_TUNING=Object.freeze({target:40,difficulty:15,loot:12,increase:20,base:10,growth:15,packPercent:70,rerollPercent:10,fencePercent:50,...fortressDefaults});
export let tuning=DEFAULT_TUNING;
export let BASE_SNEAK=tuning.base;

// One active save per game page. Draft edits never reach these bindings.
export function validateTuning(values){
  const result={};
  // Saved independent Fence curves retain their original units and pricing.
  const defaults={...DEFAULT_TUNING};
  if(values?.fencePercent===undefined&&(values?.fenceGrowth!==undefined||values?.investPercent!==undefined)){
    delete defaults.fencePercent;
    defaults.fenceGrowth=15;
    defaults.packPercent=80;
  }
  for(const key of Object.keys(defaults)){
    if(Object.hasOwn(fortressDefaults,key)){
      const value=values?.[key]===undefined?defaults[key]:values[key];
      if(!Number.isInteger(value)||value<(key==='heatSeconds'?1:0)||value>(key==='heatSeconds'?120:100))return null;
      result[key]=value;
      continue;
    }
    const percent=key.endsWith('Percent');
    // Legacy investPercent was a share of treasure, not a growth rate.
    const optional=percent||key==='fenceGrowth';
    const value=optional&&values?.[key]===undefined?defaults[key]:values?.[key];
    const amount=['target','loot','base'].includes(key);
    if(percent ? !Number.isInteger(value)||value<1||value>1000 :
      amount ? !Number.isInteger(value)||value<1||value>100000 :
      !Number.isFinite(value)||value<0||value>50)return null;
    result[key]=value;
  }
  return Object.freeze(result);
}
export function loadTuning(values){
  tuning=validateTuning(values)??DEFAULT_TUNING;
  BASE_SNEAK=tuning.base;
}
export function growthSum(first,percent,level){
  const rate=percent/100;
  return rate?first*Math.expm1(level*Math.log1p(rate))/rate:first*level;
}
export function cumulative(level){
  return growthSum(tuning.loot,tuning.increase,level);
}
export function packLevel(balance){
  if(!Number.isFinite(balance)||balance<1)return 1;
  // A flat treasure curve can make even small balances buy many levels.
  let low=1,high=2;
  while(high<Number.MAX_SAFE_INTEGER&&Math.round(cumulative(high))<=balance){
    low=high;high=Math.min(high*2,Number.MAX_SAFE_INTEGER);
  }
  if(Math.round(cumulative(high))<=balance)return high;
  while(high-low>1){
    const middle=low+Math.floor((high-low)/2);
    if(Math.round(cumulative(middle))<=balance)low=middle;
    else high=middle;
  }
  return low;
}
export function challenge(defeated){
  const level=Math.floor(defeated/SET_SIZE)+1,index=defeated%SET_SIZE;
  const boss=index===SET_SIZE-1;
  const raw=tuning.target*(boss?5:1)*(1+tuning.difficulty/100)**(level-1);
  const target=Math.ceil(raw-raw*Number.EPSILON);
  const start=cumulative(level-1);
  // Split 75% among regulars. Round the running total so the boss closes
  // the set at the exact cumulative payout used for pack prices.
  const regularPool=.75*tuning.loot*(1+tuning.increase/100)**(level-1);
  const total=n=>Math.round(start+regularPool*(n/(SET_SIZE-1)));
  const end=boss?Math.round(cumulative(level)):total(index+1);
  return {level,index,boss,target,loot:end-total(index)};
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
  const signature=random() < ({direction:.75,alternate:.25,both:.8})[type];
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

const specialtyLevels=['riposte','swipe','distract','focus','panache'];
const coreSignatures=['sword','sprint','exfil'];
const ordinaryShapes=[0,1,2,3,5,6,7,8];
// Start at one fifth of the mature chance and reach full weight four levels later.
const ramp=(level,unlock)=>Math.max(0,Math.min(5,level-unlock+1))/5;

function rollSignature(level,roll){
  // Each specialty gets its own share. Core glyphs split the remainder.
  let coreShare=1;
  for(const key of specialtyLevels){
    coreShare-=ramp(level,featureLevels[key])/8;
    if(roll>=coreShare)return key;
  }
  return coreSignatures[Math.floor(roll/coreShare*coreSignatures.length)];
}

function rollShape(roll,straightChance=0){
  if(roll>=1-straightChance)return 4;
  return ordinaryShapes[Math.floor(roll/(1-straightChance)*ordinaryShapes.length)];
}

export const SUPPORT_COPIES=[3,6];
export const RARITIES={
  ordinary:   {until:.55, share:[30,40], power:100, premium:100},
  strong:     {until:.85, share:[40,50], power:110, premium:115},
  excellent:  {until:.97, share:[50,60], power:120, premium:135},
  exceptional:{until:1,   share:[60,70], power:130, premium:160},
};

export function rollPack(id,level,random=Math.random){
  const integer=([min,max])=>min+Math.floor(random()*(max-min+1));
  const wiring=rollWiring(level,random);
  const signatureType=rollSignature(level,random());
  const supportType=['sword','sword','sword','sprint','exfil'][Math.floor(random()*5)];
  const signatureShape=rollShape(random(),ramp(level,featureLevels.straight)/9);
  const supportShape=rollShape(random());
  const roll=random();
  const rarity=Object.keys(RARITIES).find(key=>roll<RARITIES[key].until);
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
    const wire=wiring?.signature===signature?wiring.wire:{};
    const patterns=[Math.floor(shape/3),shape%3];
    const scale=power/10;
    const sneak=sneakPower(level)*scale;
    const base={
      sword:sneak,riposte:sneak*.75,distract:sneak*.25,swipe:sneak*.7,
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

// Pre-integer saves used one charge per step. Convert stored charges and
// outstanding costs together, retaining the player's existing pack rolls.
export function migratePoints(save){
  if(save.pointsVersion===1)return;
  const scale=key=>key==='exfil'?EXFIL_COST:key==='sprint'?RUSH_COST:1;
  function convert(tile){
    if(tile)tile.value=Math.max(1,roundPoints(tile.value*scale(tile.attribute)));
  }
  function workshop(record){
    if(!record)return;
    for(const group of [record.board,record.bag,record.discarded])group?.forEach(convert);
    convert(record.hand);
  }
  workshop(save);
  for(const pack of save.fence?.packs||[])pack.tiles.forEach(convert);
  for(const offer of save.fence?.offers||[])offer?.pack?.tiles.forEach(convert);
  save.fenceTreasure=roundPoints(save.fenceTreasure||0);
  for(const slot of save.questSlots||[save.questSlot||save.quest]){
    if(!slot)continue;
    workshop(slot.snapshot);
    for(const loop of slot.loops||[]){
      loop.actions.forEach(convert);
      if(loop.focus)loop.focus.percent=roundPoints(loop.focus.percent);
      if(loop.panache)loop.panache=roundPoints(loop.panache);
    }
    for(const key of ['damage','treasure','secured','remaining','sprint']){
      slot[key]=roundPoints((slot[key]||0)*(key==='remaining'?EXFIL_COST:scale(key)));
    }
    for(const key of Object.keys(slot.futureDamage||{}))slot.futureDamage[key]=roundPoints(slot.futureDamage[key]);
    for(const key of Object.keys(slot.lastEffects||{}))slot.lastEffects[key]=roundPoints(slot.lastEffects[key]*scale(key));
    for(const events of [slot.lastActions,...(slot.history||[]).map(row=>row.actions)]){
      for(const event of events||[]){
        const action=slot.loops[event.loop].actions[event.index];
        event.value=roundPoints(event.value*scale(action.attribute));
      }
    }
  }
  save.pointsVersion=1;
}
