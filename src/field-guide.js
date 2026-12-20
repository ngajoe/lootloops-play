import {CREW_LEVEL,adventurers,featureLevels,species,specialties} from './unlocks.js';
import {GLYPHS} from './glyphs.js';
import {crewIcon,attributeIcon} from './attribute-icons.js';
import {tuning,RUSH_COST,RARITIES,rarityName,SUPPORT_COPIES,wireMultiplier} from './progression.js';

export const descriptions={
 sword:'Adds its value to the current challenge.',
 exfil:'Removes its value in Heat during a fortress. Unused Cover does not carry over.',
 sprint:`Spend ${RUSH_COST} Rush to halve the wait for the next step on every loop.`,
 riposte:'Rolls at half the power of Sneak. Adds the shown value in villages and triple that in Fortresses.',
 swipe:'Adds Sneak. A winning step steals one treasure at the current stage level, up to two per stage.',
 distract:'Adds Sneak to every remaining challenge in the stage. Future challenges keep at least 1 health.',
 focus:'Boosts the next glyph in this loop by the shown percentage. Repeats until the glyph type changes.',
 panache:'Boosts the next non-Panache glyph in every other loop by the shown percentage. Pending bonuses add together.'
};

// Portrait bounds and outlines in the original 320 × 240 campfire study.
const camp='./art/pixel-studies/campfire-320x240.png';
const portraits={
 Bramble:['0 156 105 83','M8 226L3 221V211L9 205H16L23 195V189H33L26 184L31 177L30 163L43 166L47 159H54L58 166L69 161L75 163V172L71 174L75 185H86V188L103 185L97 204L90 219H83L86 233L56 236L47 228H39L37 238H20Z'],
 Pip:['4 100 73 62','M27 159H19L14 154V143L7 139L5 132L7 119L17 113H28L36 117L34 105L42 109L46 114V101L52 103L56 113L63 119V125L68 129H74V137L68 140L67 146L58 151L60 158H42L38 162Z'],
 Clover:['59 60 50 67','M66 121L59 115V109L64 107L67 99L70 97L63 94L66 84L70 81L62 75V64L65 61L75 68L76 61H81L86 65V74L83 77L91 79L95 90L87 98L91 102L97 98L95 89L99 86L109 89V98L102 99L96 107L93 110L98 124L87 126H77L76 121Z'],
 Willa:['90 106 51 53','M103 125L100 120V111L107 107H114L119 113L123 107H131L134 112V120L130 123L133 131L140 132V142L134 150V158H115L112 154H95L91 150V142L95 137H102L103 142H97V147H104L105 137L112 133Z'],
 Vesper:['168 73 86 81','M177 154L181 144L171 134L168 125L174 121L181 123L184 112L190 108L200 111L195 101V95L204 92L203 76L214 83L220 82L227 73L235 85V91H243L245 101L254 98L253 118L246 128L236 134L211 135L210 138L198 139L194 154Z'],
 Brock:['218 106 98 92','M222 195L219 175L224 161L242 159L239 146L245 138H253L251 126L258 118L260 109L269 107L272 112L282 111L291 111L296 115L293 128L302 141V154L312 153L315 172L310 179L304 177L303 194H274L263 188L245 183L245 199H219Z'],
 Flick:['242 181 64 53','M245 217L249 207L252 203L243 194L244 184L252 182L261 183L269 190V197L275 196L276 201L291 200L302 208L306 218L300 227L292 230L274 231L269 234L267 231L273 221L248 220Z'],
 Sylvie:['235 18 76 65','M261 60L247 51L243 43L235 39V30L246 22L252 26L255 35L262 34L254 28L266 19H280L286 25L288 34L299 48L302 59L310 70V83L302 80L283 64L272 62Z']
};
const art=`<image href="${camp}" width="320" height="240" style="image-rendering:pixelated"/>`;
export function portrait(index,known,id=`face-${index}`){
 const [bounds,path]=portraits[adventurers[index]];
 const shape=known?`<clipPath id="${id}"><path d="${path}"/></clipPath><g clip-path="url(#${id})">${art}</g>`:`<path fill="currentColor" d="${path}"/>`;
 return `<svg viewBox="${bounds}" aria-hidden="true">${shape}</svg>`;
}
// Shared coordinates in the 1448 × 1086 clearing. The first seat is
// painted into camp. Brock has a separate pose until Flick joins him.
const seats={
 Pip:'M0 368H166L214 374 272 390 308 453 307 507 343 526 392 537 402 614 330 690 0 673Z',
 Clover:'M280 107H471V361L448 523 329 513 309 480 301 445 282 430Z',
 Willa:'M395 530L444 492 450 403 479 354H650V467L636 540 620 645 395 636Z',
 Vesper:'M716 531L789 443 850 365 891 298 985 232 1134 312 1156 459 1021 549 980 659 752 676 761 580 715 556Z',
 Brock:'M1020 524L1160 456 1188 377 1261 374 1313 409 1330 445 1448 502V860H937V654H1001Z',
 Flick:'M885 1086V885L1120 735H1350L1448 896V1086Z',
 Sylvie:'M1140 0H1448V370L1303 323 1133 235Z'
};
export function campfire(count){
 const roster=adventurers.slice(0,count);
 const layer=(file,clip='')=>`<image href="./art/runtime/title/${file}.webp" width="1448" height="1086" ${clip}/>`;
 const soloCook=roster.includes('Brock')&&!roster.includes('Flick');
 const paths=roster.slice(1).filter(name=>!soloCook||name!=='Brock').map(name=>`<path d="${seats[name]}"/>`).join('');
 const embers=Array.from({length:10},(_,i)=>`<circle cx="${650+i*13}" cy="620" r="${2+i%3}" style="animation-delay:-${i*.73}s"/>`).join('');
 return `<svg viewBox="0 0 1448 1086" role="img" aria-label="Around the campfire — ${roster.join(', ')}">
  ${layer('camp')}
  ${paths?`<clipPath id="band-seats">${paths}</clipPath>${layer('clearing','clip-path="url(#band-seats)"')}`:''}
  ${soloCook?`<clipPath id="cook-seat"><path d="${seats.Brock}"/></clipPath>${layer('brock','clip-path="url(#cook-seat)"')}`:''}
  <g class="embers">${embers}</g>
 </svg>`;
}


function entry(icon,name,description,planned=false){
 const content=name?`<div><strong>${name}</strong>${planned?'<small>Planned</small>':''}${description?`<p>${description}</p>`:''}</div>`:'<strong>?</strong>';
 return `<li class="${name?'known':'unknown'}"><span>${icon}</span>${content}</li>`;
}
export const tileTypes={
 straight:{name:'Double straight',patterns:[1,1],rule:'Only signature tiles can have this shape.'},
 direction:{name:'Directional',patterns:[1,2],direction:1,rule:'All arrows along a connected wire must point in the same direction.'},
 alternate:{name:'Alt gauge',patterns:[0,1],altCell:1,rule:'Double wires must connect to other double wires. The gauge changes at the glyph.'},
 both:{name:'Dual wire',patterns:[1,0],direction:1,altCell:0,rule:'Match both the wire gauge and direction.'}
};

export function discoverTile(seen,tile){
 if(!tile||tile.blank)return;
 seen.add(tile.attribute);
 if(tile.patterns?.[0]===1&&tile.patterns[1]===1)seen.add('straight');
 if(tile.direction)seen.add('direction');
 if(tile.altCell!=null)seen.add('alternate');
 if(tile.direction&&tile.altCell!=null)seen.add('both');
}

function packRows(level,seen){
 const packIcon=`<svg viewBox="0 0 60 60" aria-hidden="true">
  <rect x="4" y="7" width="23" height="46" rx="4" fill="#344750" stroke="#93abb3"/>
  <path d="M15.5 9V51M15.5 21l9 9-9 9-9-9Z" fill="#ffab68" stroke="#ffab68" stroke-width="2"/>
  <rect x="31" y="7" width="25" height="46" rx="4" fill="#50636a"/>
  <rect x="35" y="10" width="17" height="30" rx="3" fill="#22343d"/>
  <path d="M43.5 11V39M37 31V24A6.5 6.5 0 0 1 50 24V31Z" fill="#8caeff" stroke="#8caeff" stroke-width="2"/>
  <text x="43.5" y="51" fill="white" text-anchor="middle" font-size="12" font-weight="bold">×3</text>
 </svg>`;
 const intro=entry(packIcon,'Tile packs','The left tile is the signature. The right shows the support tile and its copy count. Equipped packs refill every puzzle.');
 const ranks=Object.entries(RARITIES).map(([rank,{share}],i)=>{
  const marks=`<span class="pack-marks ${rank}" aria-hidden="true">${'<i></i>'.repeat(i+1)}</span>`;
  return entry(marks,rarityName(rank),
   `${SUPPORT_COPIES.join('–')} supports · The signature gets ${share.join('–')}% of base power.`);
 }).join('');
 const tiles=Object.entries(tileTypes).map(([key,tile])=>{
  if(level<featureLevels[key]&&!seen.has(key))return entry('<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M7 16h46q5 0 5 5v18q0 5-5 5H7q-5 0-5-5V21q0-5 5-5"/></svg>');
  const bonus=Math.round((wireMultiplier(tile)-1)*100);
  return entry(`<canvas data-tile="${key}" width="152" height="76" aria-hidden="true"></canvas>`,
   tile.name,`${tile.rule} +${bonus}% glyph power.`);
 }).join('');
 return intro+ranks+'<li class="guide-heading">Specialty tiles</li>'+tiles;
}

export function drawGuideTiles(list,drawTile){
 for(const canvas of list.querySelectorAll('canvas[data-tile]')){
  const tile=tileTypes[canvas.dataset.tile];
  drawTile(canvas.getContext('2d'),{...tile,x:0,y:0,rotation:0,attribute:'sword',value:Math.round(10*wireMultiplier(tile))},76);
 }
}

export function crewRule(){
 return `Each adventurer with a Fortress record above the Fence level boosts Invest, Forge and Spoils by ${tuning.crewPercent}%. Bonuses compound.`;
}

export function guideRows(section,fence,seen=new Set()){
 if(section==='packs')return packRows(fence.level,seen);
 if(section==='adventurers'){
  const bonus=fence.level>=CREW_LEVEL?entry(crewIcon,'Crew Bonus',crewRule()):'';
  return bonus+adventurers.map((name,i)=>{
   if(i>=fence.kits.length)return entry(portrait(i,false));
   const {title,effect,live}=specialties[name];
   return entry(portrait(i,true),`${name} ${title.replace(/^The /,'the ')} · ${species[i]}`,effect,!live);
  }).join('');
 }
 return Object.entries(descriptions).map(([key,description])=>{
  const known=fence.level>=(featureLevels[key]??1)||seen.has(key);
  return known?entry(attributeIcon(key),GLYPHS[key].label,description):entry(attributeIcon(key));
 }).join('');
}
