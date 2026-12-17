import {inFortress} from './quest.js';
import {adventurerName} from './unlocks.js';
import {freshState,workshopComplete} from './workshop.js';

export function ventureSummary(slots,unlocked){
  const counts={Home:0,Adventuring:0,Danger:0,Returning:0};
  for(let i=0;i<unlocked;i++){
    const q=slots[i];
    if(q?.phase==='returning')counts.Returning++;
    else if(inFortress(q)&&q.alerts>0)counts.Danger++;
    else if(q?.phase==='questing')counts.Adventuring++;
    else counts.Home++;
  }
  return Object.entries(counts).filter(([,count])=>count>0);
}

export function kitLocked(workspace){
  const board=workspace?.state;
  return board?.stage==='puzzle'&&!workshopComplete(board);
}

export function activity(workspace,quest){
  if(quest?.phase==='returning')return 'Returning';
  if(quest?.phase==='questing')return 'Sneaking';
  if(workshopComplete(workspace.state))return 'Ready';
  return kitLocked(workspace)?'Crafting':'Resting';
}

export function ensureWorkspaces(workspaces,kits){
  kits.forEach((ids,i)=>{
    workspaces[i]??={state:freshState(ids),history:[]};
    const session=workspaces[i];
    session.adventurer=adventurerName(i);
    if(session.state.stage==='construction')session.state.packIds=[...ids];
  });
}

// Keep the selected board at the save root for compatibility. Other boards
// contain only workshop data, never nested copies of the roster or quests.
export function workspaceRecords(workspaces,active){
  return workspaces.map(({state,history,viewport},i)=>({
    state:i===active?undefined:state,history,viewport
  }));
}
export function restoreWorkspaces(kits,active,workshop,records=[]){
  const workspaces=kits.map((ids,i)=>{
    const record=records[i];
    const state=i===active?workshop:record?.state??freshState(ids);
    return {state,history:record?.history??[],viewport:record?.viewport};
  });
  ensureWorkspaces(workspaces,kits);
  return workspaces;
}
