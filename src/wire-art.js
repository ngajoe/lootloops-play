import { DELTAS } from './engine.js';

export function strandColor({loaded,active},alternate=false){
  if(alternate)return active?'#52e2d5':'#bb90ff';
  return active?(loaded?'#a8e4c5':'#8bc9e8'):(loaded?'#dec183':'#779299');
}

// Local x points out of the tile. The nearest triangle edge is three units
// inside the rim even on a bend, where the strand meets that rim normally.
export function arrowhead(c,end,active,x,y,size){
  const [dx,dy]=DELTAS[end.port];
  const half=end.alternate?13.125:10.5;
  const base=end.flow>0?-11:0,tip=end.flow>0?0:-11;
  c.save();
  c.translate(x+size/2+dx*(size/2-6),y+size/2+dy*(size/2-6));
  c.rotate(Math.atan2(dy,dx));
  c.scale(size/76,size/76);
  c.fillStyle=end.alternate?(active?'#20b5ac':'#dfc5ff'):(active?'#5ec8a1':'#ffdd8a');
  c.beginPath();
  c.moveTo(base,-half);c.lineTo(tip,0);c.lineTo(base,half);c.closePath();
  c.fill();
  c.restore();
}
