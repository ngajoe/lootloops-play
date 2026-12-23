import {packTileId} from './packs.js';
import {cellsOf} from './engine.js';
import {attributeLabel,attributeIcon,glyphValue} from './attribute-icons.js';
import {RARITIES,rarityName} from './progression.js';

export const investmentIcon=`<svg class="icon-investment" width="20" height="20" viewBox="0 0 20 20" fill="#caa4ff" aria-hidden="true">
  <path d="M3 12V3Q3 1 5 1H15Q17 1 17 3V5L10 9V7Z"/>
  <path d="M17 8V17Q17 19 15 19H5Q3 19 3 17V15L10 11V13Z"/>
</svg>`;

export const investmentLabel=glyphValue;

const ranks=Object.keys(RARITIES);
const borders=['',`<svg aria-hidden="true" class="ornament" viewBox="0 0 132 174" fill="#60baff"><g transform="translate(0 0) scale(1 1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#a0d8ff" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    </g>
    <g transform="translate(132 0) scale(-1 1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#a0d8ff" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    </g></svg>`,`<svg aria-hidden="true" class="ornament" viewBox="0 0 132 174" fill="#c18aff"><g transform="translate(0 0) scale(1 1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#e0beff" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    </g>
    <g transform="translate(132 0) scale(-1 1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#e0beff" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    </g>
    <g transform="translate(0 174) scale(1 -1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#e0beff" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    </g>
    <g transform="translate(132 174) scale(-1 -1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#e0beff" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    </g></svg>`,`<svg aria-hidden="true" class="ornament" viewBox="0 0 132 174" fill="#ffc05a"><g transform="translate(0 0) scale(1 1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#ffda91" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    <path d="M0 76Q7 62 0 42Q-6 49 0 64Q1 56 0 51Q5 61 0 76ZM42 0Q51-6 61 1Q50 6 42 0Z"/>
    </g>
    <g transform="translate(132 0) scale(-1 1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#ffda91" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    <path d="M0 76Q7 62 0 42Q-6 49 0 64Q1 56 0 51Q5 61 0 76ZM42 0Q51-6 61 1Q50 6 42 0Z"/>
    </g>
    <g transform="translate(0 174) scale(1 -1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#ffda91" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    <path d="M0 76Q7 62 0 42Q-6 49 0 64Q1 56 0 51Q5 61 0 76ZM42 0Q51-6 61 1Q50 6 42 0Z"/>
    </g>
    <g transform="translate(132 174) scale(-1 -1)">
    <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
    <path fill="#ffda91" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
    <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    <path d="M0 76Q7 62 0 42Q-6 49 0 64Q1 56 0 51Q5 61 0 76ZM42 0Q51-6 61 1Q50 6 42 0Z"/>
    </g>
    <path fill="#ffda91" d="M0 79L4 87 0 95-4 87ZM132 79L136 87 132 95 128 87Z"/>
    <path d="M43 174Q51 165 66 174Q81 165 89 174Q77 180 66 174Q55 180 43 174ZM66 174L61 169 66 163 71 169Z"/></svg>`];
export const packBorder=rank=>borders[ranks.indexOf(rank)]??'';
export function packFace(pack){
  const rarity=String(pack.rarity??'ordinary').toLowerCase();
  const rank=Math.max(0,ranks.indexOf(rarity));
  const level=Number.isSafeInteger(pack.level)&&pack.level>=0?pack.level:1;
  const tiles=pack.tiles;
  return {level,rarity:ranks[rank],marks:rank+1,signature:tiles[0],support:tiles[1],copies:tiles.length-(tiles.at(-1).cross?2:1)};
}

function tileDescription(tile){
  return attributeLabel(tile.attribute,tile.value)+', wiring '+tile.patterns.join(', ')+
    (tile.direction?', one-way':'')+(tile.altCell!=null?', alternate gauge':'');
}

export function createPackCard(pack,drawTile,{area,slot,kit,selected}={}){
  const {level,rarity,marks,signature,support,copies}=packFace(pack);
  const singleton=!!pack.tiles.at(-1).cross;
  const interactive=area!==undefined;
  const card=document.createElement(interactive?'button':'div');
  card.className='pack-card '+rarity;
  if(interactive){
    card.dataset.pack=pack.id;
    if(slot!==undefined)card.dataset.slot=slot;
    if(kit!==undefined)card.dataset.kit=kit;
    card.setAttribute('aria-pressed',String(selected));
  }else card.setAttribute('role','img');
  const value=investmentLabel(pack.price);
  const description=[area,rarityName(rarity)+' level '+level,'Investment value '+value,pack.tiles.length+' tiles',
    tileDescription(signature),copies+' × '+tileDescription(support)+(singleton?', plus one 1×1 support':'')];
  card.setAttribute('aria-label',description.filter(Boolean).join(', '));
  card.innerHTML=`${borders[marks-1]}<strong aria-hidden="true"><span><span class="level-prefix">Lv</span>${glyphValue(level)}</span><span class="pack-price${value.length>3?' compact-price':''}">${attributeIcon('treasure')}${value}</span></strong>
    <span class="pack-design" aria-hidden="true"></span>`;
  const design=card.lastElementChild;
  design.append(picture(signature,drawTile));
  design.append(supportBox(picture(support,drawTile),copies));
  return card;
}

function supportBox(canvas,copies){
  const box=document.createElement('span');
  box.className='pack-support';
  const count=document.createElement('b');
  count.textContent='×'+copies;
  box.append(canvas,count);
  return box;
}

function picture(tile,drawTile){
  const canvas=document.createElement('canvas');
  canvas.width=132;canvas.height=tile.cross?132:264;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  drawTile(ctx,{...tile,x:0,y:0,rotation:1},66);
  return canvas;
}

// Keep kit order visible without revealing the shuffled draw order.
export function renderDrawTiles(packs,remaining,drawTile){
  const ids=remaining&&new Set(remaining.map(tile=>tile.id));
  const signatures=[],supports=[];
  function mini(tile,count){
    const pic=picture(tile,drawTile);
    pic.classList.toggle('drawn',!count);
    pic.setAttribute('aria-label',attributeLabel(tile.attribute,tile.value)+', '+count+' left');
    return pic;
  }
  for(const pack of packs){
    const {signature,support,copies,rarity}=packFace(pack);
    const available=i=>!ids||ids.has(packTileId(pack.id,i));
    signatures.push(mini(signature,Number(available(0))));
    let left=0;
    for(let i=1;i<=copies;i++)if(available(i))left++;
    const group=supportBox(mini(support,left),left);
    group.classList.add(rarity);
    const last=pack.tiles.length-1;
    if(pack.tiles[last].cross){
      const {pairs}=cellsOf(pack.tiles[last])[0];
      const exit=pairs.find(pair=>pair.includes(0)).find(port=>port!==0);
      const shape=exit===2?'cross':'curve';
      const path=exit===2?'M10 2V18 M2 10H18':exit===1
        ?'M10 2A8 8 0 0 0 18 10 M2 10A8 8 0 0 1 10 18'
        :'M10 2A8 8 0 0 1 2 10 M18 10A8 8 0 0 0 10 18';
      const emblem=document.createElement('span');
      emblem.className='single-support';
      emblem.innerHTML=`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}" fill="none" stroke="#101519" stroke-width="4"/></svg>`;
      emblem.classList.toggle('drawn',!available(last));
      emblem.setAttribute('role','img');
      emblem.setAttribute('aria-label',`1×1 ${shape} tile ${available(last)?'available':'drawn'}`);
      group.append(emblem);
    }
    supports.push(group);
  }
  document.getElementById('bag-signatures').replaceChildren(...signatures);
  document.getElementById('bag-supports').replaceChildren(...supports);
}
