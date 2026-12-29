import {PAIRINGS} from './engine.js';
import {glyphValue} from './attribute-icons.js';
import {adventurers,specialties} from './unlocks.js';
import {CHARACTER_ART} from './illustrations.js';
import {celebrate,rewardRound,palette} from './hideout-motion.js';
import {campfireValue,income,cost,price as target,funded,accrue,slide,upgradeHideout} from './hideout.js';

const svg=(body,cls='')=>`<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
const spark=svg('<path fill="#adf1d3" fill-rule="evenodd" d="M50 1 99 37 80 95H20L1 37Z M50 18Q54 46 84 52Q55 56 50 86Q45 56 16 52Q46 46 50 18Z"/>');
const lock=svg('<path fill="none" stroke="currentColor" stroke-width="11" d="M28 48V32a22 22 0 1 1 44 0V48"/><rect x="15" y="42" width="70" height="52" rx="9" fill="currentColor"/><path fill="#152027" d="M46 69a8 8 0 1 1 8 0l2 13H44Z"/>');
const coin=svg('<circle cx="50" cy="50" r="44" fill="#ffdf91"/><path fill="#2e251b" d="M50 9Q58 42 91 50Q58 58 50 91Q42 58 9 50Q42 42 50 9"/>');
const outline=body=>svg('<g fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">'+body+'</g>');
const line=d=>outline(`<path d="${d}"/>`);
const eye='<path d="M23 58Q50 28 77 58Q50 88 23 58Z" stroke-width="6"/><circle cx="50" cy="58" r="7" fill="currentColor" stroke="none"/>';
const icons=[
 outline('<path d="M5 43L50 7L95 43M12 38V86H88V38"/>'+eye),
 outline('<path d="M12 86V15H26V29H41V15H59V29H74V15H88V86Z"/>'+eye),
 outline('<path d="M50 7L95 88H5Z"/><path d="M38 42H62Q62 52 50 58Q38 64 38 74H62Q62 64 50 58Q38 52 38 42Z" stroke-width="6"/>'),
 line('M6 44H35V36H94V48Q89 57 67 59Q61 71 80 77V86H26V77Q45 71 39 59Q15 59 6 44ZM45 21L39 11M60 18V6M75 21L82 11'),
].map(icon=>'<span class="emblem">'+icon+'</span>');
const colors=[...adventurers.map(name=>specialties[name].accent),'#a9deb5','#ffb08b','#91c9ed','#e4b3ff'];
const pics=adventurers.map(name=>new URL('../'+CHARACTER_ART[name].base.idle[0],import.meta.url).href);
const places=[[1,0],[3,0],[4,1],[4,3],[3,4],[1,4],[0,3],[0,1],[2,0],[4,2],[2,4],[0,2]];
// Each tile keeps its wear pattern when it slides or changes rank.
function wornFace(id){
 let state=167+id*2371;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
 let marks='';
 for(let i=0;i<12;i++){
  const x=rand()*100,y=rand()*100,angle=rand()*130-65;
  let cuts='';
  for(let k=0;k<1+Math.floor(rand()*3);k++){
   const length=4+rand()*22,start=rand()*8;
   cuts+='M'+start+' '+(k*2.4)+'l'+length+' -0.7 -'+(length*.73)+' 1.6Z';
  }
  marks+='<g transform="translate('+x+' '+y+') rotate('+angle+')" opacity="'+(.35+rand()*.6)+'"><path fill="#ffebbc" transform="translate(0 1)" d="'+cuts+'"/><path fill="#071016" d="'+cuts+'"/></g>';
 }
 return '<span class="wear">'+svg(marks)+'</span>';
}
// Three faces per wire shape. Only a rewired tile needs a new face.
const wear=PAIRINGS.map((_,shape)=>Array.from({length:3},(_,variant)=>wornFace(shape*3+variant)));
const paths=['M71 0Q71 71 142 71','M71 0V142','M71 0Q71 71 0 71','M142 71Q71 71 71 142','M142 71H0','M71 142Q71 71 0 71'];
const lv=n=>'<span class="level-prefix">Lv</span>'+glyphValue(n);
const pos=(x,y)=>`--x:${x};--y:${y};--dx:${x===0?-10:x===4?10:0}px;--dy:${y===0?-10:y===4?10:0}px;`;
const css=i=>`--rim:${colors[i]};--pos:${i?'44%':'33%'} center;--pic:${pics[i]?'url('+pics[i]+')':'none'};`;
export function countdown(s){
 return s<60?pad(s)+'s':s<3600?pad(s/60)+'m '+pad(s%60)+'s':s<86400?pad(s/3600)+'h '+pad(s/60%60)+'m':s<2592000?pad(s/86400)+'d '+pad(s/3600%24)+'h':'+30d';
}
const pad=n=>String(Math.floor(n)).padStart(2,'0');
function roll(el,value){
 const old=el.dataset.value;
 if(old===String(value))return;
 el.dataset.value=value;
 el.textContent=value;
 if(old==null||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const reel=document.createElement('span');
 reel.innerHTML=`<span>${old}</span><span>${value}</span>`;
 el.replaceChildren(reel);
 const animation=reel.animate([{transform:'translateY(0)'},{transform:'translateY(-50%)'}],
  {duration:370,easing:'ease-out',fill:'forwards'});
 animation.onfinish=()=>{if(reel.isConnected)el.textContent=value;};
}
const fireEmbers=Array.from({length:7},(_,i)=>
 `<circle cx="${(i-3)*23}" cy="0" r="${5+i%3}" style="animation-delay:-${i*.71}s"/>`
).join('');


export function mountHideout(root,getFence,persist,summary){
 const $=s=>root.querySelector(s);
 const names=[...adventurers.map((name,i)=>i<getFence().kits.length?name:''),'Scouts','Spies','Lookouts','Smithy'];
 root.innerHTML=`<section class="head"><strong id="level"></strong><div class="meter"><i></i></div><b id="funds"></b><button id="apply"></button></section>
 <div class="grove"><section id="map" class="low-values"></section></div>
 <section id="details"></section>`;
 let selected=0,tracks,rates,busy=false,tiles,points,levels,pending,last,next;
 const tickMs=2000,price=i=>target(i,levels[i]);
 function sync(){
  const fence=getFence(),h=fence.hideout;
  accrue(fence);
  ({tiles,levels,points,pending,last,next}=h);
 }
 function time(i){
  if(!rates[i])return '—';
  const remaining=60000*(price(i)-points[i]-pending[i])/rates[i];
  const s=Math.ceil((next-last+tickMs*Math.max(0,Math.ceil((remaining-(next-last))/tickMs-1e-8)))/1000);
  return countdown(s);
 }
 const meter=(i,label='')=>`<div class="meter" style="--pct:${points[i]/price(i)*100}%"><i></i>${label}</div>`;
 function refreshDetail(){
  roll($('#balance'),glyphValue(Math.floor(points[selected]+1e-8)));
  roll($('#earning'),glyphValue(rates[selected]));
  $('#details .meter').style.setProperty('--pct',points[selected]/price(selected)*100+'%');
  $('#details time').textContent=time(selected);
 }
 function details(){
  const key=selected+'-'+levels[selected];
  if($('#details').dataset.key===key)return refreshDetail();
  $('#details').dataset.key=key;
  const i=selected,n=levels[i];
  // Compare facilities with Patrol Lv1 (pack Lv1 for Smithy).
  const exponent=i<8?n:i<10?1-n:n-1;
  const delta=Math.round(100*(1.1**exponent-1));
  const mod=(i<8||delta>0?'+':'')+glyphValue(delta)+'%';
  const label=i<8?'Glyph power':['Lv 1 Village','Lv 1 Keep','Lv 1 Alert capacity','Lv 1 quality bonus'][i-8];
  const title=names[i];
  $('#details').innerHTML=`<div style="${css(i)}"><h2><span>${title} · ${lv(n)}</span> <span class="rate">${spark}<span><span class="roll" id="earning"></span>/min</span></span></h2>
  <div class="stats"><div class="picture" style="${pics[i]?'background-image:var(--pic)':''}">${icons[i-8]??''}</div><div>
  <div class="line boost">${label}<b>${mod}</b></div><div class="line">Influence<b class="balance">${spark}<span class="roll" id="balance"></span> / ${glyphValue(Math.ceil(price(i)))}</b></div>${meter(i)}
  <div class="line">Next level<b><time></time></b></div></div></div></div>`;
  refreshDetail();
 }

 function refreshHeader(){
  const fence=getFence(),h=fence.level,funds=fence.progress,queued=funded(fence);
  summary.innerHTML='<b>'+lv(h)+'</b> · '+spark+glyphValue(tiles.reduce((s,t)=>s+(t?.value??0),0))+'/min';
  $('#level').innerHTML='Hideout '+lv(h);
  $('.head .meter').style.setProperty('--pct',Math.min(100,funds/cost(h)*100)+'%');
  $('#funds').innerHTML=coin+glyphValue(Math.floor(funds))+' / '+glyphValue(Math.ceil(cost(h)));
  $('#apply').disabled=busy||!queued;
  $('#apply').textContent='Upgrade'+(queued>1?' ×'+queued:'');
 }
 function render(){
  sync();
  tracks={};
  const {kits,level}=getFence();
  rates=income(tiles,kits.length,level,tracks,selected);
  refreshHeader();
  const map=$('#map');
  if(!map.childElementCount)map.innerHTML=places.map(([x,y],i)=>names[i]?
  `<button data-node="${i}" class="node ${i<8?'hero':'facility'} ${rates[i]?'':'off'} ${i===selected?'selected':''}" style="${pos(x,y)+css(i)}"><span class="face">${icons[i-8]??''}</span><span class="lv">${lv(levels[i])}</span><b>${names[i]}</b>${meter(i,'<time>'+time(i)+'</time>')}</button>`:
  `<button disabled aria-label="Locked" class="locked" style="${pos(x,y)}">${lock}</button>`).join('');
  map.querySelectorAll('.wire,.fire').forEach(el=>el.remove());
  map.insertAdjacentHTML('beforeend',tiles.map((t,j)=>{
   const p=pos(j%3+1,Math.floor(j/3)+1);
   if(!t)return `<div class="fire" tabindex="0" role="group" aria-label="Campfire" aria-keyshortcuts="ArrowUp ArrowRight ArrowDown ArrowLeft" style="${p}">
   <svg class="rim" viewBox="0 0 142 142" aria-hidden="true">
    ${[0,90,180,270].map(angle=>`<g transform="rotate(${angle} 71 71) translate(9 9)" fill="#e8af57">
     <path d="M-1 26Q-5 7 4 2Q10-3 29 0Q9 2 6 6Q1 11-1 26Z"/>
     <path fill="#ffda91" d="M-3 13Q-5-4 12-3Q7 6-3 13Z"/>
     <path d="M-1 39Q-6 23 3 17Q5 27-1 39ZM17 3Q23-6 40-1Q30 5 17 3Z"/>
    </g>`).join('')}
   </svg>
   <svg viewBox="0 0 142 142" aria-hidden="true">
    <g transform="translate(71 83) scale(.21)"><g class="embers">${fireEmbers}</g></g>
   </svg>
   <svg class="channels" viewBox="0 0 142 142" aria-hidden="true">
    ${['M71 0V54','M142 71H88','M71 142V88','M0 71H54'].map((path,d)=>
     `<path class="${tracks[j+'-'+d]??'dormant'}" d="${path}"/>`).join('')}
   </svg><span class="value"><b>${glyphValue(campfireValue(level))}</b></span></div>`;
   const rank=Math.ceil(4*t.value/Math.max(...tiles.map(a=>a?.value??0)))-1;
   const channels=PAIRINGS[t.shape].map((pair,k)=>{
    const key=pair.join('');
    const d=paths[['01','02','03','12','13','23'].indexOf(key)];
    const nick=12+((t.variant*27+t.shape*19+k*37)%72);
    const state=tracks[j+'-'+key];
    return {state,svg:`<g>
     <path d="${d}" class="lip"/>
     <path d="${d}" class="cut"/>
     <path d="${d}" class="bed"/>
     <path d="${d}" pathLength="100" class="nick" stroke-dasharray="0 ${nick} 1.6 2.4 .8 100"/>
     <path class="${state??'dormant'}" d="${d}"/>
    </g>`};
   });
   // At crossings keep a powered channel visible above a dormant one.
   const wire=channels.sort((a,b)=>Number(!!a.state)-Number(!!b.state)).map(c=>c.svg).join('');
   return `<div data-tile="${j}" data-points="${t.value}" data-face="${t.shape}-${t.variant}" class="wire" style="${p}--base:${palette[rank][0]};--edge:${palette[rank][1]}"><span class="imprint">${spark}</span>${wear[t.shape][t.variant]}<svg viewBox="0 0 142 142">${wire}</svg><span class="value"><b>${glyphValue(t.value)}</b></span></div>`;
  }).join(''));
  updateNodes();
 }
 const map=$('#map'),pitch=142;
 const shift=(dx,dy)=>`translate(${dx}px,${dy}px)`;
 const col=i=>i%3,row=i=>Math.floor(i/3);
 const pieces=()=>Array.from(map.querySelectorAll('.wire,.fire'));
 let drag;
 map.onpointerdown=e=>{
  const piece=e.target.closest('.fire,.wire');
  if(!piece||busy||drag||!e.isPrimary||e.button!==0)return;
  const origin=tiles.indexOf(null),nodes=pieces(),from=nodes.indexOf(piece);
  if(col(from)!==col(origin)&&row(from)!==row(origin))return;
  map.setPointerCapture(e.pointerId);
  for(const node of nodes)node.getAnimations().forEach(a=>a.cancel());
  nodes[origin].classList.add('lifted');
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,size:map.getBoundingClientRect().width/5,
   origin,from,nodes,gap:origin,order:nodes.map((_,i)=>i),offsets:[]};
 };
 // Preview a permutation only. A cancelled gesture never changes income or the save.
 function swap(to){
  const {order,gap}=drag;
  [order[gap],order[to]]=[order[to],order[gap]];
  drag.gap=to;
 }
 function position(i,x,y){
  const dx=(x-col(i))*pitch,dy=(y-row(i))*pitch;
  drag.offsets[i]=[dx,dy];
  drag.nodes[i].style.transform=shift(dx,dy);
 }
 function preview(e){
  const {origin,from,order}=drag;
  const dx=(e.clientX-drag.x)/drag.size,dy=(e.clientY-drag.y)/drag.size;
  if(from!==origin){
   // Pull a single emblem or a whole line one cell into the campfire.
   const x=Math.sign(col(origin)-col(from)),y=Math.sign(row(origin)-row(from));
   const fraction=Math.max(0,Math.min(1,x*dx+y*dy)),step=x+3*y;
   for(let i=from;i!==origin;i+=step)position(i,col(i)+x*fraction,row(i)+y*fraction);
   position(origin,col(origin)+(col(from)-col(origin))*fraction,row(origin)+(row(from)-row(origin))*fraction);
   if(e.type==='pointerup'&&fraction>=1/3)while(drag.gap!==from)swap(drag.gap-step);
   return;
  }
  // Re-evaluate the nearest axis at each crossing, including skipped pointer events.
  const clamp=v=>Math.max(0,Math.min(2,v));
  const x=clamp(col(origin)+dx),y=clamp(row(origin)+dy);
  for(;;){
   const a=x-col(drag.gap),b=y-row(drag.gap);
   const next=drag.gap+(Math.abs(a)>Math.abs(b)?Math.sign(a):3*Math.sign(b));
   if(Math.max(Math.abs(a),Math.abs(b))<=.5){
    order.forEach((tile,i)=>position(tile,col(i),row(i)));
    if(next!==drag.gap)position(order[next],col(next)-(col(next)-col(drag.gap))*Math.abs(a),row(next)-(row(next)-row(drag.gap))*Math.abs(b));
    position(origin,x,y);
    break;
   }
   swap(next);
  }
 }
 map.onpointermove=e=>{if(e.pointerId===drag?.id)preview(e);};
 function settle(el,dx,dy){
  if(!el)return;
  el.style.removeProperty('transform');
  if((dx||dy)&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   el.animate([{transform:shift(dx,dy)},{transform:'none'}],{duration:180,easing:'ease-out'});
 }
 function finish(e){
  if(e.pointerId!==drag?.id)return;
  if(e.type==='pointerup')preview(e);
  const {origin,nodes,offsets,order}=drag;
  drag=null;
  nodes[origin].classList.remove('lifted');
  if(!offsets.length)return;
  const moved=e.type==='pointerup'&&order.some((tile,i)=>tile!==i);
  if(moved){
   if(!change(f=>{
    accrue(f,Date.now());
    f.hideout.tiles=order.map(i=>f.hideout.tiles[i]);
    return true;
   }))return;
   render();
  }
  const targets=moved?pieces():nodes;
  targets.forEach((node,i)=>{
   const tile=moved?order[i]:i;
   if(!offsets[tile])return;
   const [dx,dy]=offsets[tile];
   settle(node,dx+(col(tile)-col(i))*pitch,dy+(row(tile)-row(i))*pitch);
  });
 }
 map.onpointerup=map.onpointercancel=map.onlostpointercapture=finish;
 map.onclick=e=>{
  const node=e.target.closest('[data-node]');
  if(!busy&&!drag&&node){selected=+node.dataset.node;render();}
 };
 map.onkeydown=e=>{
  const step={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]}[e.key];
  if(!step||busy||drag||!e.target.matches('.fire'))return;
  e.preventDefault();
  const [x,y]=step,gap=tiles.indexOf(null);
  if(!change(f=>slide(f,gap+x+3*y)))return;
  render();
  settle($('.fire'),-x*pitch,-y*pitch);
  settle($('[data-tile="'+gap+'"]'),x*pitch,y*pitch);
  $('.fire').focus({preventScroll:true});
 };
 // A write failure must leave both the previous routes and investment intact.
 function change(action){
  const fence=getFence();
  const previous={level:fence.level,progress:fence.progress,hideout:structuredClone(fence.hideout)};
  const result=action(fence);
  if(!result)return false;
  if(persist())return result;
  Object.assign(fence,previous);
  render();
  return false;
 }
 $('#apply').onclick=async()=>{
  if(busy||drag)return;
  busy=true;
  $('#apply').disabled=true;
  try{
   let speed=1;
   const count=funded(getFence());
   for(let i=0;i<count;i++){
    const chosen=change(upgradeHideout);
    if(!chosen)break;
    await rewardRound(getFence().hideout.tiles,chosen,speed,render);
    speed=Math.max(.56,speed*.87);
   }
  }finally{
   busy=false;
   render();
  }
 };
 render();
 setInterval(()=>{
  if(document.hidden||!root.getClientRects().length||busy)return;
  sync();
  updateNodes();
 },1000);
 return ()=>{
  if(busy)return;
  sync();
  refreshHeader();
  updateNodes();
 };
 function updateNodes(){
  for(const node of root.querySelectorAll('[data-node]')){
   const i=+node.dataset.node;
   node.classList.toggle('off',!rates[i]);
   node.classList.toggle('selected',selected===i);
   const label=node.querySelector('.lv');
   if(label.textContent!=='Lv'+levels[i]){
    label.innerHTML=lv(levels[i]);
    celebrate(node);
   }
   node.querySelector('time').textContent=time(i);
   node.querySelector('.meter').style.setProperty('--pct',points[i]/price(i)*100+'%');
  }
  details();
 }
}
