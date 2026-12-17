// First supported phone format. Versionless records are development saves.
export const SAVE_VERSION=1;
export function openSave(storage,key){
 let raw=storage.getItem(key),replaced=false;
 const record=raw===null?null:JSON.parse(raw);
 if(raw!==null&&(!Array.isArray(record?.board)||!Array.isArray(record?.bag)||
    (record.saveVersion!==undefined&&record.saveVersion!==SAVE_VERSION))){
   throw Error('Unsupported or damaged save');
 }
 return {
   record,
   write(next,backup=false){
     if(replaced||storage.getItem(key)!==raw)throw Error('Save changed in another tab');
     const data=JSON.stringify({...next,saveVersion:SAVE_VERSION});
     if(backup&&raw!==null)storage.setItem(key+'-previous',raw);
     storage.setItem(key,data);
     raw=data;
     // pagehide on the retiring tab must not write the previous session back.
     replaced=backup;
   }
 };
}
