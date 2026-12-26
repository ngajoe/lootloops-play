import { GLYPHS } from './glyphs.js';

// Mix 65% white into each glyph hue once for both canvas and SVG labels.
const valueTints=Object.fromEntries(Object.entries(GLYPHS).map(([key,{color}])=>[
  key,color.replace(/[a-f0-9]{2}/gi,channel=>Math.round(255*.65+parseInt(channel,16)*.35).toString(16)),
]));
export const glyphTint=key=>valueTints[key];

const compact = new Intl.NumberFormat('en-US', {
  notation:'compact', minimumSignificantDigits:3, maximumSignificantDigits:3,
});
export const crewIcon='<svg width="25" height="21" viewBox="0 0 32 24" fill="currentColor" aria-hidden="true"><circle cx="16" cy="6" r="5"/><circle cx="5.5" cy="9" r="3.6"/><circle cx="26.5" cy="9" r="3.6"/><path d="M7 22Q7 13 16 13T25 22ZM0 20Q0 13 7 14Q5 16 5 20ZM32 20Q32 13 25 14Q27 16 27 20Z"/></svg>';

export function glyphValue(value) {
  const points=Math.round(value);
  if(Math.abs(points)<1000)return String(points);
  // English compact notation stops at trillions. Avoid a fourth digit at 1000T.
  if(Math.abs(points)>=999.5e12)return points.toExponential(2).replace('e+','e');
  return compact.format(points);
}

export function attributeLabel(key,value) {
  return GLYPHS[key].label+' '+value+(GLYPHS[key].unit??'');
}

function shape(key) {
  const {path,color,inset} = GLYPHS[key];
  return `<path fill="${color}" fill-rule="evenodd" d="${path}"/>` +
    (inset ? `<path fill="black" d="${inset}"/>` : '');
}
// The sealed Stash pack marks carried loot. The star coin marks value.
export const sealedPackIcon=`<svg class="icon-sealed-pack" viewBox="0 0 26 32" aria-hidden="true">
 <rect x="1" y="1" width="24" height="30" rx="4" fill="#51311f" stroke="#f4cd90" stroke-width="2"/>
 <rect x="4" y="5" width="8" height="22" rx="2" fill="#c58a50"/>
 <rect x="15" y="5" width="7" height="17" rx="2" fill="#c58a50"/>
 <path d="M15 24H22V27H15Z" fill="#c58a50"/>
 <path d="M11 0H15V32H11ZM0 14H26V18H0Z" fill="#ffe0a4"/>
 <circle cx="13" cy="16" r="7" fill="#d73528" stroke="#702017" stroke-width="1.5"/>
 <path d="M13 11Q14 15 18 16Q14 17 13 21Q12 17 8 16Q12 15 13 11Z" fill="#fff0bc"/>
</svg>`;
export function attributeIcon(key) {
  return `<svg class="attribute-icon icon-${key}" viewBox="0 0 32 32" aria-hidden="true">${shape(key)}</svg>`;
}
export function attributeBadge(key,value,coin=false) {
  const text=glyphValue(value), color=GLYPHS[key].color;
  const width=46;
  const capsule=Math.min(width-2,Math.max(22,text.length*9+8));
  const fit=text.length>3?' textLength="38" lengthAdjust="spacingAndGlyphs"':'';
  return `<svg class="attribute-badge" width="${width}" height="${width}" viewBox="0 0 ${width} ${width}" aria-hidden="true">
    ${coin?'<circle cx="23" cy="23" r="21.5" fill="#482f15" stroke="#ffd374" stroke-width="3"/>':`
    <rect x=".5" y=".5" width="${width-1}" height="45" rx="8" fill="#142126" stroke="${color}" stroke-opacity=".65"/>
    <rect x="1" y="1" width="${width-2}" height="44" rx="7.5" fill="${color}" fill-opacity=".24"/>`}
    <g transform="translate(${width/2-13} ${coin?4:2}) scale(.8125)">${shape(key)}</g>
    <rect x="${(width-capsule)/2}" y="26" width="${capsule}" height="19" rx="9.5" fill="#000"/>
    <text x="${width/2}" y="40.5" text-anchor="middle" font-family="system-ui" font-size="14" font-weight="900" fill="${glyphTint(key)}"${fit}>${text}</text>
  </svg>`;
}

const paths = new Map();
function pathFor(d) {
  if (!paths.has(d)) paths.set(d,new Path2D(d));
  return paths.get(d);
}
function drawIcon(ctx,key,x,y,size) {
  const {path,color,inset} = GLYPHS[key];
  ctx.save();
  ctx.translate(x-size/2,y-size/2);
  ctx.scale(size/32,size/32);
  ctx.fillStyle=color;
  ctx.fill(pathFor(path),'evenodd');
  if(inset) {
    ctx.fillStyle='black';
    ctx.fill(pathFor(inset));
  }
  ctx.restore();
}

export function drawAttributeBadge(ctx,key,value,x,y,background,size=76) {
  const text=glyphValue(value);
  ctx.save();
  ctx.translate(x,y);
  const scale=Math.min(1,size/76);
  ctx.scale(scale,scale);
  ctx.fillStyle=background;
  ctx.beginPath();
  ctx.roundRect(-17,-17,34,34,10);
  ctx.fill();
  drawIcon(ctx,key,0,0,32);

  // Keep the caption proportional to its tile, including smaller supports.
  ctx.translate(0,13);
  const captionScale=76/66;
  ctx.scale(captionScale,captionScale);
  ctx.font='900 14px system-ui';
  const width=Math.min(50,Math.max(22,Math.ceil(ctx.measureText(text).width)+10));
  ctx.fillStyle='#000';
  ctx.beginPath();
  ctx.roundRect(-width/2,0,width,19,9.5);
  ctx.fill();
  ctx.textAlign='center';
  ctx.textBaseline='alphabetic';
  ctx.fillStyle=glyphTint(key);
  ctx.fillText(text,0,14.5,width-8);
  ctx.restore();
}

export function drawReward(ctx,{attribute,value}) {
  const text=glyphValue(value);
  ctx.save();
  ctx.font='800 14px system-ui';
  const width=Math.ceil(ctx.measureText(text).width)+40;
  ctx.beginPath();
  ctx.roundRect(-width/2,-14,width,28,9);
  ctx.fillStyle='#101b20';
  ctx.fill();
  ctx.strokeStyle=GLYPHS[attribute].color;
  ctx.lineWidth=1.4;
  ctx.stroke();
  drawIcon(ctx,attribute,16-width/2,0,20);
  ctx.textAlign='left';
  ctx.textBaseline='middle';
  ctx.fillStyle=glyphTint(attribute);
  ctx.fillText(text,32-width/2,0);
  ctx.restore();
}
