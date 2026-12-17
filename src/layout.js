// Uniform logical frame. Reserve expansion room before any panels open.
const baseWidth=740,maxWidth=780,frameHeight=1000;
export function fitFrame(hostWidth,hostHeight){
 const scale=Math.min(hostWidth/baseWidth,hostHeight/frameHeight);
 const width=scale===hostWidth/baseWidth?baseWidth:Math.min(maxWidth,hostWidth/scale);
 const height=frameHeight;
 return {scale,width,height,left:(hostWidth-width*scale)/2,top:(hostHeight-height*scale)/2};
}
export function localPoint(x,y,rect,scale){return {x:(x-rect.left)/scale,y:(y-rect.top)/scale};}
export let frame={scale:1,width:baseWidth,height:frameHeight,left:0,top:0};
export function installFrame(){
 const fit=()=>{
  const viewport=window.visualViewport;
  frame=fitFrame(viewport?viewport.width*viewport.scale:innerWidth,viewport?viewport.height*viewport.scale:innerHeight);
  for(const [key,value] of Object.entries(frame))document.documentElement.style.setProperty(`--frame-${key}`,key==='scale'?value:`${value}px`);
  window.dispatchEvent(new Event('framechange'));
 };
 fit();window.addEventListener('resize',fit);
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
