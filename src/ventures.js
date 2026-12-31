import {inFortress} from './quest.js';
import {adventurerName} from './unlocks.js';
import {freshState,workshopComplete,updateFinishingTouch} from './workshop.js';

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
  if(quest?.phase==='decision'||quest?.phase==='clearing')return 'Gem Captured!';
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
    updateFinishingTouch(session);
    if(session.state.stage==='construction')session.state.packIds=[...ids];
  });
}

// Completed results need the replay inputs, not a second playtest log or board.
function recapRecord(slot){
  if(!slot)return;
  const {snapshot,run,history,...record}=slot;
  return record;
}
// Keep the selected board at the save root for compatibility.
export function workspaceRecords(workspaces,active){
  return workspaces.map(({state,history,viewport,recap},i)=>({
    state:i===active?undefined:state,history,viewport,recap:recapRecord(recap)
  }));
}
export function restoreWorkspaces(kits,active,workshop,records=[]){
  const workspaces=kits.map((ids,i)=>{
    const record=records[i];
    const state=i===active?workshop:record?.state??freshState(ids);
    return {state,history:record?.history??[],viewport:record?.viewport,recap:record?.recap};
  });
  ensureWorkspaces(workspaces,kits);
  return workspaces;
}
