import { cellsOf } from './engine.js';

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

export function keepGhostVisible(ghost,camera,width,height,cellSize=76,controls) {
  if(!width||!height)return camera;
  // Keep either cell visible; the other half may extend past the viewport.
  const fit=Math.min((width-32)/cellSize,(height-80)/cellSize);
  const zoom=Math.max(.05,Math.min(camera.zoom,fit));
  return keepGroupsVisible(cellsOf(ghost).map(cell=>[cell]),{...camera,zoom},width,height,cellSize,controls);
}
export function clampGhostPosition(ghost,camera,width,height,cellSize=76,controls) {
  const step=cellSize*camera.zoom,w=ghost.cross||ghost.rotation%2?1:2,h=!ghost.cross&&ghost.rotation%2?2:1;
  const minX=Math.ceil((16-camera.x)/step)-(w-1),maxX=Math.floor((width-16-camera.x)/step)-1;
  const x=Math.max(minX,Math.min(maxX,ghost.x));
  // A horizontal pair can straddle a button if its other cell is accessible.
  let bottom=height;
  for(let column=Math.max(minX+w-1,x);column<=Math.min(maxX,x+w-1);column++){
    const left=camera.x+column*step;
    bottom=Math.min(bottom,clearance(left,left+step,height,controls));
  }
  const minY=Math.ceil((16-camera.y)/step)-(h-1),maxY=Math.floor((height-bottom-camera.y)/step)-1;
  return {...ghost,x,y:Math.max(minY,Math.min(maxY,ghost.y))};
}
