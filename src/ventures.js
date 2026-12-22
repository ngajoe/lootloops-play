import {inFortress} from './quest.js';
import {adventurerName} from './unlocks.js';
import {freshState,workshopComplete} from './workshop.js';

export function ventureSummary(slots,unlocked){
  const away=slots.slice(0,unlocked).filter(q=>q&&q.phase!=='home').length;
  return [['Home',unlocked-away],['Away',away]];
}

export function kitLocked(workspace,assignment){
  return workspace?.state.stage==='puzzle'||!!(assignment&&assignment.phase!=='home');
}

export function activity(workspace,quest){
  if(quest?.phase==='hiding')return 'In Hiding';
  if(quest?.phase==='returning')return 'Returning';
  if(quest?.phase==='decision'||quest?.phase==='clearing')return 'Gem captured';
  if(quest?.assignment==='heist')return 'Grand Heist';
  if(quest?.phase==='questing')return 'Loot Patrol';
  if(workshopComplete(workspace.state))return 'Ready';
  return workspace.crafting||kitLocked(workspace)?'Crafting':'Resting';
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
