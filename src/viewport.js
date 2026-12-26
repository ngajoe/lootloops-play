import {circuitTiles,legalGhost} from './crossings.js';
import { cellsOf,DELTAS,wrapX,WRAP_WIDTH } from './engine.js';

// Controls use board coordinates. Only reserve space under the candidate cell.
function clearance(left,right,height,controls){
  if(!controls)return Math.min(64,height/4);
  let bottom=16;
  for(const box of controls){
    if(left<box.right&&right>box.left)bottom=Math.max(bottom,box.bottom);
  }
  return Math.min(bottom,height/2);
}

// Clamp to the union of views that show a real piece, not the board's bounding
// box (which can contain large empty areas). Prefer the nearest valid view.
export function keepTilesVisible(tiles, camera, width, height, cellSize = 76, controls) {
  return keepGroupsVisible(tiles.length ? tiles.map(cellsOf) : [[{x:0,y:0}]],camera,width,height,cellSize,controls);
}

function keepGroupsVisible(groups,camera,width,height,cellSize,controls) {
  if (!width || !height || !groups.length) return camera;
  const step = cellSize * camera.zoom;
  const padX = Math.min(16,width/4), padTop = Math.min(16,height/4);
  const clamp = (value,min,max) => min>max ? (min+max)/2 : Math.max(min,Math.min(max,value));
  let best = camera, distance = Infinity;
  for (const cells of groups) {
    const minX = Math.min(...cells.map(c=>c.x)), maxX = Math.max(...cells.map(c=>c.x))+1;
    const minY = Math.min(...cells.map(c=>c.y)), maxY = Math.max(...cells.map(c=>c.y))+1;
    const x = clamp(camera.x,padX-minX*step,width-padX-maxX*step);
    const padBottom=clearance(x+minX*step,x+maxX*step,height,controls);
    const y = clamp(camera.y,padTop-minY*step,height-padBottom-maxY*step);
    const d = (x-camera.x)**2+(y-camera.y)**2;
    if (d < distance) { best = {...camera,x,y}; distance = d; }
  }
  return best;
}

// Use the nearest visible copy of a wrapped pair, including its seam.
export function nearestCopy(tile,camera,width,step){
 if(!tile.wrap)return tile;
 const center=tile.x+(tile.cross||tile.rotation%2 ? .5 : 1);
 const offset=Math.round(((width/2-camera.x)/step-center)/WRAP_WIDTH);
 return {...tile,wrap:false,x:tile.x+offset*WRAP_WIDTH};
}
export function obscured(tile,camera,width,height,step,controls){
 if(!tile||!width||!height)return false;
 return cellsOf(nearestCopy(tile,camera,width,step)).some(({x,y})=>{
  const left=camera.x+x*step,top=camera.y+y*step;
  return left<0||top<0||left+step>width||top+step>height||controls.some(box=>
   left<box.right&&left+step>box.left&&top+step>height-box.bottom&&top<box.end);
 });
}

// Enumerate adjacent anchors once per draw. Check wire legality lazily,
// nearest first, so normal drags reuse an already verified placement.
const bounds=new WeakMap();
function placements(state,tile){
 const board=state.board;
 const cache=bounds.get(board);
 if(cache?.id===tile.id&&cache.count===board.length)return cache.anchors;
 const cells=circuitTiles(state).flatMap(cellsOf);
 const occupied=new Set(cells.filter(c=>state.field?.layout!=='garden'||!c.tile.blank).map(c=>c.x+','+c.y));
 const candidates=new Map();
 function add(x,y){
  if(tile.wrap)x=wrapX(x);
  const key=x+','+y;
  if(occupied.has(key))return;
  for(const [dx,dy] of tile.cross?[[0,0]]:[[0,0],[1,0],[0,1]]){
   const left=tile.wrap?wrapX(x-dx):x-dx;
   candidates.set(left+','+(y-dy),{x:left,y:y-dy});
  }
 }
 if(!cells.length)add(0,0);
 for(const cell of cells)for(const [dx,dy] of DELTAS)add(cell.x+dx,cell.y+dy);
 const anchors=[...candidates.values()];
 bounds.set(board,{id:tile.id,count:board.length,anchors});
 return anchors;
}
export function clampGhostPosition(state,tile,width,height,step){
 if(!width||!height)return tile;
 const anchors=placements(state,tile);
 const dx=Math.floor(width/step),dy=Math.floor(height/step);
 for(const a of anchors){
  const x=tile.wrap?tile.x+wrapX(a.x-tile.x):a.x;
  a.left=Math.max(x-dx,Math.min(x+dx,tile.x));
  a.top=Math.max(a.y-dy,Math.min(a.y+dy,tile.y));
  a.distance=(a.left-tile.x)**2+(a.top-tile.y)**2;
  if(!a.distance&&a.valid)return tile;
 }
 anchors.sort((a,b)=>a.distance-b.distance);
 const nearest=anchors.find(a=>a.valid??=[0,1,2,3].some(rotation=>
  legalGhost({...state,hand:{...tile,x:a.x,y:a.y,rotation}})))??anchors[0];
 return !nearest||!nearest.distance?tile:{...tile,x:nearest.left,y:nearest.top};
}
