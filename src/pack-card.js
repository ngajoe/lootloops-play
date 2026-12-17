import {investmentValue} from './fence.js';
import {attributeLabel,attributeIcon,glyphValue} from './attribute-icons.js';
import {RARITIES} from './progression.js';

export const investmentIcon=`<svg class="icon-investment" width="20" height="20" viewBox="0 0 20 20" fill="#caa4ff" aria-hidden="true">
  <path d="M3 12V3Q3 1 5 1H15Q17 1 17 3V5L10 9V7Z"/>
  <path d="M17 8V17Q17 19 15 19H5Q3 19 3 17V15L10 11V13Z"/>
</svg>`;

export const investmentLabel=price=>glyphValue(investmentValue(price));

const ranks=Object.keys(RARITIES);
export function packFace(pack){
  const rarity=String(pack.rarity??'ordinary').toLowerCase();
  const rank=Math.max(0,ranks.indexOf(rarity));
  const level=Number.isSafeInteger(pack.level)&&pack.level>=0?pack.level:1;
  const tiles=pack.tiles;
  return {level,rarity:ranks[rank],marks:rank+1,signature:tiles[0],support:tiles[1],copies:tiles.length-1};
}

function tileDescription(tile){
  return attributeLabel(tile.attribute,tile.value)+', wiring '+tile.patterns.join(', ')+
    (tile.direction?', one-way':'')+(tile.altCell!=null?', alternate gauge':'');
}

export function createPackCard(pack,drawTile,{area,slot,kit,selected,offer=false}={}){
  const {level,rarity,marks,signature,support,copies}=packFace(pack);
  const interactive=area!==undefined;
  const card=document.createElement(interactive?'button':'div');
  card.className='pack-card '+rarity;
  if(interactive){
    card.dataset.pack=pack.id;
    if(slot!==undefined)card.dataset.slot=slot;
    if(kit!==undefined)card.dataset.kit=kit;
    card.setAttribute('aria-pressed',String(selected));
  }else card.setAttribute('role','img');
  const value=offer?glyphValue(pack.price):investmentLabel(pack.price);
  const description=[area,rarity+' level '+level,offer?pack.price+' treasure':'Investment value '+value,(copies+1)+' tiles',
    tileDescription(signature),copies+' × '+tileDescription(support)];
  card.setAttribute('aria-label',description.filter(Boolean).join(', '));
  const marksHtml='<span class="pack-marks">'+ '<i></i>'.repeat(marks)+'</span>';
  card.innerHTML=`<strong aria-hidden="true"><span><span class="level-prefix">Lv</span>${glyphValue(level)}</span>${marksHtml}<span class="pack-price${value.length>3?' compact-price':''}">${offer?attributeIcon('treasure'):investmentIcon}${value}</span></strong>
    <span class="pack-design" aria-hidden="true"></span>`;
  const design=card.lastElementChild;
  function picture(tile){
    const canvas=document.createElement('canvas');
    canvas.width=132;canvas.height=264;
    const ctx=canvas.getContext('2d');
    ctx.scale(2,2);
    drawTile(ctx,{...tile,x:0,y:0,rotation:1},66);
    return canvas;
  }
  design.append(picture(signature));
  const box=document.createElement('span');
  box.className='pack-support';
  const count=document.createElement('b');
  count.textContent='×'+copies;
  box.append(picture(support),count);
  design.append(box);
  return card;
}
