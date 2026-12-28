import {glyphValue} from './attribute-icons.js';

const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const animate=(el,frames,duration,delay=0)=>el.animate(frames,{duration,delay,easing:'ease-in-out'});

// Same four-point cutout and alternating ink/white burst as pack reveals.
function burst(el,color,speed,top){
 const layer=document.createElement('span');
 layer.className='trade-effect hideout-sparks';
 layer.style.top=top;
 el.append(layer);
 for(let i=0;i<14;i++){
  const star=document.createElement('i'),a=i*2.4,d=44+(i%5)*9;
  star.className='spark';
  star.style.background=i%2?color:'#fff';
  star.style.width=star.style.height=(9+i%4*3)+'px';
  layer.append(star);
  animate(star,[{opacity:0,transform:'scale(.2)'},{opacity:1,offset:.28},
   {opacity:0,transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) scale(.55)`}],600*speed,i*6*speed);
 }
 setTimeout(()=>layer.remove(),710*speed);
}
export function celebrate(node){
 if(reduced())return;
 burst(node,'#ffdd88',1,'40%');
 animate(node.querySelector('.face'),[{filter:'none'},{filter:'brightness(2) drop-shadow(0 0 18px #ffdc83)'},{filter:'none'}],850);
 animate(node.querySelector('.lv'),[{scale:1},{scale:1.3,background:'#78501e'},{scale:1}],780);
}
function count(el,from,to,duration){
 const start=performance.now();
 function update(now){
  const progress=Math.min(1,Math.max(0,(now-start)/duration));
  el.textContent=glyphValue(from+(to-from)*(1-(1-progress)**2));
  if(progress<1&&el.isConnected)requestAnimationFrame(update);
 }
 requestAnimationFrame(update);
}
export async function rewardRound(tiles,chosen,speed,render){
 if(reduced()){render();return;}
 const cells=tiles.map((t,j)=>{
  if(!t)return;
  const el=document.querySelector('#map [data-tile="'+j+'"]');
  const old=Number(el.dataset.points);
  const rank=Math.ceil(4*t.value/Math.max(...tiles.map(a=>a?.value??0)))-1;
  const order=chosen.indexOf(t);
  const delay=(order<0?880:order*300)*speed;
  el.style.transition='--base '+550*speed+'ms ease '+delay+'ms, --edge '+550*speed+'ms ease '+delay+'ms';
  el.style.setProperty('--base',palette[rank][0]);
  el.style.setProperty('--edge',palette[rank][1]);
  return {el,old};
 });
 // Preserve the old route until the changed tile is edge-on.
 const rewards=chosen.map(async(t,index)=>{
  const {el,old}=cells[tiles.indexOf(t)];
  await sleep(index*300*speed);
  const capsule=el.querySelector('.value b');
  el.style.zIndex=2;
  animate(capsule,[{scale:1},{scale:1.32,filter:'brightness(1.6) drop-shadow(0 0 12px #ffda68)',offset:.26},
   {scale:1.2,filter:'brightness(1.2) drop-shadow(0 0 8px #ffda68)',offset:.72},{scale:1}],820*speed);
  burst(el,'#ffe199',speed,el.closest('.low-values')?'77%':'50%');
  await sleep(110*speed);
  count(capsule,old,t.value,500*speed);
  if(index===2){
   await sleep(520*speed);
   animate(el,[{transform:'perspective(500px) rotateY(0)',filter:'none'},
    {transform:'perspective(500px) rotateY(20deg)',filter:'brightness(3) drop-shadow(0 0 14px white)',offset:.55},
    {transform:'perspective(500px) rotateY(90deg)',filter:'brightness(6)'}],320*speed);
  }
 });
 await Promise.all(rewards);
 await sleep(320*speed);
 render();
 const flipped=document.querySelector('#map [data-tile="'+tiles.indexOf(chosen[2])+'"]');
 animate(flipped,[{transform:'perspective(500px) rotateY(-90deg)',filter:'brightness(6)'},
  {transform:'perspective(500px) rotateY(0deg)',filter:'none'}],380*speed);
 await sleep(490*speed);
}
export const palette=[['#283b45','#638496'],['#265148','#72af92'],['#605332','#d2af65'],['#8a5528','#ffc56c']];
