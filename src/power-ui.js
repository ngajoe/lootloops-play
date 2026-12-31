import {glyphValue} from './attribute-icons.js';
import {gemEncounter,powerScale} from './progression.js';
import {patrolLevel} from './fence.js';

const svg=(body,cls='')=>`<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
const outline=body=>svg('<g fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">'+body+'</g>');
const line=d=>outline(`<path d="${d}"/>`);
const eye='<path d="M23 58Q50 28 77 58Q50 88 23 58Z" stroke-width="6"/><circle cx="50" cy="58" r="7" fill="currentColor" stroke="none"/>';
export const emblems=[
 outline('<path d="M5 43L50 7L95 43M12 38V86H88V38"/>'+eye),
 outline('<path d="M12 86V15H26V29H41V15H59V29H74V15H88V86Z"/>'+eye),
 outline('<path d="M50 7L95 88H5Z"/><path d="M38 42H62Q62 52 50 58Q38 64 38 74H62Q62 64 50 58Q38 52 38 42Z" stroke-width="6"/>'),
 line('M6 44H35V36H94V48Q89 57 67 59Q61 71 80 77V86H26V77Q45 71 39 59Q15 59 6 44ZM45 21L39 11M60 18V6M75 21L82 11'),
];
export const facilityColors=['#a9deb5','#ffb08b','#91c9ed','#e4b3ff'];
const names=['Village','Keep','Alert','Smithy'];
const tile=outline('<g transform="rotate(28 50 50)"><rect x="28" y="7" width="44" height="86" rx="8"/><path d="M28 28Q50 28 50 7M50 93Q50 72 72 72M28 49H72M50 28H72M28 72H50"/></g>');
const gem=svg('<path fill="#49345d" d="M50 3 82 24V76L50 97 18 76V24Z"/><path fill="none" stroke="#dac2fa" stroke-width="4" d="M50 17 71 31V69L50 83 29 69V31Z"/>');
const gemColor='#dabbf8';
export const levelLabel=n=>'<span class="level-prefix">Lv</span>'+glyphValue(n);
function chip(label,icon,color,ratio,lowerBetter=false){
 const delta=Math.round(100*(ratio-1));
 const value=(delta<0?'−':delta>0?'+':'')+glyphValue(Math.abs(delta))+'%';
 const tone=delta===0?'':(delta<0)===lowerBetter?' gain':' loss';
 return `<span class="power-chip${tone}${value.length>5?' compact':value.length>4?' wide':''}" style="--power:${color}" role="img" aria-label="${label} ${value}"><span>${icon}</span><b>${value}</b></span>`;
}
export const tilePowerChip=(level,color)=>chip('Tile power',tile,color,powerScale(level));
export function facilityChip(levels,i,level){
 const ratio=powerScale((levels[8+i]-level)*(i<2?-1:1));
 return chip(names[i],emblems[i],facilityColors[i],ratio,i<2);
}
// Compare the same first gem, including both parts of its rounded target.
function gemChips({prestige,hideout,characterTest}){
 const base=gemEncounter(prestige,0,undefined,characterTest);
 const actual=gemEncounter(prestige,0,hideout.levels.slice(8,11),characterTest);
 return {
  target:chip('Grand Heist target',gem,gemColor,actual.target/base.target,true),
  alert:chip('Grand Heist Alert',emblems[2],facilityColors[2],actual.capacity/base.capacity)
 };
}
export function patrolPowers(levels,level){
 return `<strong>Loot Patrol ${levelLabel(level)}</strong><div class="patrol-powers">`+
  names.map((label,i)=>`<div>${label}${facilityChip(levels,i,level)}</div>`).join('')+'</div>';
}
export function facilityRows(fence,i){
 const levels=fence.kits.map((_,k)=>i===3?fence.stores[k].level:patrolLevel(fence,k));
 const range=(label,level)=>`<div><div>${levelLabel(level)}<small>${label}</small></div>${facilityChip(fence.hideout.levels,i,level)}</div>`;
 return `<div class="facility-range">Loot Patrol${range('Lowest',Math.min(...levels))}${range('Highest',Math.max(...levels))}</div>`+
  (i===3?'':`<div class="heist-power">Grand Heist ${gemChips(fence)[i===2?'alert':'target']}</div>`);
}
export function preparationPowers(fence,kit){
 const level=patrolLevel(fence,kit),heist=gemChips(fence);
 const rows=['Village target','Keep target','Alert capacity'].map((label,i)=>
  `<strong>${label}</strong>${facilityChip(fence.hideout.levels,i,level)}`).join('');
 const sources=[0,1].map(i=>`<span style="--power:${facilityColors[i]}">${emblems[i]}</span>`).join('');
 return rows+`<div class="gem-sources"><div>${sources}</div>${heist.target}</div>`+heist.alert;
}
