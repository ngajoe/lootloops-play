// Uniform logical frame. Reserve expansion room before any panels open.
const baseWidth=740,maxWidth=780,minHeight=1000;
export function fitFrame(hostWidth,hostHeight){
 const scale=Math.min(hostWidth/baseWidth,hostHeight/minHeight);
 const width=scale===hostWidth/baseWidth?baseWidth:Math.min(maxWidth,hostWidth/scale);
 const height=Math.max(minHeight,hostHeight/scale);
 return {scale,width,height,left:(hostWidth-width*scale)/2,top:(hostHeight-height*scale)/2};
}
export function localPoint(x,y,rect,scale){return {x:(x-rect.left)/scale,y:(y-rect.top)/scale};}
export let frame={scale:1,width:baseWidth,height:minHeight,left:0,top:0};
export function installFrame(){
 const fit=()=>{
  const viewport=window.visualViewport;
  const style=getComputedStyle(document.documentElement);
  const inset=edge=>parseFloat(style.getPropertyValue('--safe-'+edge))||0;
  const top=inset('top'),left=inset('left');
  const width=(viewport?viewport.width*viewport.scale:innerWidth)-left-inset('right');
  const height=(viewport?viewport.height*viewport.scale:innerHeight)-top-inset('bottom');
  if(width<=0||height<=0)return;
  frame=fitFrame(width,height);
  frame.top+=top;
  frame.left+=left;
  for(const [key,value] of Object.entries(frame))document.documentElement.style.setProperty(`--frame-${key}`,key==='scale'?value:`${value}px`);
  window.dispatchEvent(new Event('framechange'));
 };
 fit();window.addEventListener('resize',fit);
 window.visualViewport?.addEventListener('resize',fit);
}

// Pre-filter the fine ink lines at the actual display resolution. Direct
// image scaling inside the transformed frame can skip whole rows of hatching.
export function installWordmark(canvas){
 const source=canvas.querySelector('img');
 function paint(){
  const box=canvas.getBoundingClientRect();
  const w=Math.round(box.width*devicePixelRatio),h=Math.round(box.height*devicePixelRatio);
  if(!w||!h||(canvas.width===w&&canvas.height===h))return;
  const crop=source.naturalWidth*canvas.clientHeight/canvas.clientWidth;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,(source.naturalHeight-crop)/2,source.naturalWidth,crop,0,0,w,h);
 }
 function ready(){
  paint();
  window.addEventListener('framechange',paint);
 }
 if(source.complete&&source.naturalWidth)ready();
 else source.addEventListener('load',ready,{once:true});
}

// The top of the clearing corresponds to row 491 in the 1122px sky artwork.
// Keep that seam at the camp's scale. Expand the view toward the stars only.
export async function installTitleSky(canvas){
 const sky=canvas.querySelector('img');
 try{await sky.decode();}catch{if(!sky.naturalWidth)return;}

 const paint=()=>{
  const {clientWidth:w,clientHeight:h}=canvas;
  if(!w||!h||!sky.complete||!sky.naturalWidth)return;
  const width=1092,scale=width/w;
  const height=Math.round(h*scale);
  if(canvas.width===width&&canvas.height===height)return;
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  const seam=height-60*scale;
  const expansion=Math.max(0,seam/491-1);
  for(let y=0;y<height;y++){
   const offset=y-seam;
   const zoom=1+expansion*Math.max(0,-offset/seam);
   const sourceY=491+offset/zoom;
   const span=width*zoom;
   ctx.drawImage(sky,0,sourceY,width,1,(width-span)/2,y,span,1);
  }
 };

 new ResizeObserver(paint).observe(canvas);
 paint();
}
