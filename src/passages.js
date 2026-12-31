import {analyze,passageMarks,portKey} from './engine.js';

// Compare actual wire pairs. A rewire can preserve the set of ports while
// changing which ports connect, and traversal can reverse or start elsewhere.
function route(loop){
 const edges=[];
 for(let i=0;i<loop.path.length;i+=2)edges.push(loop.path.slice(i,i+2).sort().join('/'));
 return edges.sort().join('|');
}

export function passagePreview(state,confirmed,index,site){
 if(!state.awaitingCommit||!state.passages||state.committedAt)return null;
 const passages=state.passages.slice();
 passages[index]=site;
 const next=analyze(state.board,passages,{owner:'Flick',previewPassage:true});
 if(!next.valid)return null;
 const before=new Map(confirmed.loops.map(loop=>[route(loop),loop]));
 const added=next.loops.filter(loop=>!before.delete(route(loop)));
 next.newPorts=new Set(added.flatMap(loop=>loop.path));
 next.lit=new Set(added.flatMap(loop=>loop.rewards.map(r=>r.id)));
 next.broken=[...before.values()];
 next.passages=passages;
 return next;
}

const hues=['#61f6df','#ffc477','#dbaaff','#ff8396'];
export function drawPassage(c,{index,rotation,x,y},cx,cy,size,analysis){
 c.save();c.translate(cx,cy);c.scale(size/76,size/76);c.rotate(rotation*Math.PI/2);
 function circle(r,fill,stroke,w){
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
  c.strokeStyle=stroke;c.lineWidth=w;c.stroke();
 }
 c.lineCap='round';
 for(let j=0;j<4;j++){
  const key=portKey(x,y,(j+rotation)%4);
  const fresh=analysis?.newPorts?.has(key),active=analysis?.activePorts?.has(key),open=analysis?.extendedPorts?.has(key);
  c.beginPath();c.moveTo(0,-38);c.lineTo(0,-27);
  c.strokeStyle='#061719';c.lineWidth=9;c.stroke();
  c.strokeStyle=fresh?'#94ffdb':open?'#ffcf68':active?'#95ffbf':'#80dfcd';c.lineWidth=fresh?7:5;c.stroke();
  c.rotate(Math.PI/2);
 }
 c.shadowColor='#5fface';c.shadowBlur=7;
 circle(31,'#07151b','#07151b',3);c.shadowBlur=0;
 circle(29,'#104343','#95f3da',2.7);
 circle(26,'#06161b','#24716c',1.4);
 circle(8,'#030910','#397771',1);
 for(const k of passageMarks[index]){
  c.strokeStyle=hues[k];c.lineWidth=2.6;c.beginPath();c.arc(0,0,24,-2.04,-1.10);c.stroke();
  c.fillStyle=hues[k];c.beginPath();
  if(k===0)c.arc(0,-15,4.9,0,Math.PI*2);
  if(k===1){c.rect(-5,-19,3.8,8);c.rect(1.2,-19,3.8,8);}
  if(k===2)c.rect(-4.6,-19.6,9.2,9.2);
  if(k===3)for(let t=-1;t<=1;t++){c.moveTo(t*5.8+2.45,-15);c.arc(t*5.8,-15,2.45,0,Math.PI*2);}
  c.fill();c.rotate(Math.PI/2);
 }
 c.lineWidth=2;c.strokeStyle='#b3ffed';c.beginPath();c.moveTo(0,-6);c.lineTo(0,6);c.moveTo(-6,0);c.lineTo(6,0);c.stroke();
 c.restore();
}
