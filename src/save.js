// Older playtest formats start fresh. Never overwrite a newer or unreadable save.
export const SAVE_VERSION=5;
// The envelope is independent of the game schema. Base64 is reversible.
const prefix='LL1:';
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
function encode(json){
 const bytes=encoder.encode(json);
 if(bytes.toBase64)return prefix+bytes.toBase64();
 // Older mobile browsers limit the number of arguments per call.
 let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return prefix+btoa(binary);
}
function decode(raw){
 if(!raw.startsWith(prefix))return raw;
 const data=raw.slice(prefix.length);
 if(data.length%4)throw Error('Incomplete save');
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 return decoder.decode(bytes);
}
export function openSave(storage,key){
 let raw=storage.getItem(key),replaced=false;
 const record=raw===null?null:JSON.parse(decode(raw));
 if(raw!==null&&(!Array.isArray(record?.board)||!Array.isArray(record?.bag)||
    (record.saveVersion!==undefined&&(!Number.isInteger(record.saveVersion)||record.saveVersion>SAVE_VERSION)))){
   throw Error('Unsupported or damaged save');
 }
 return {
   record:record?.saveVersion===SAVE_VERSION?record:null,
   write(next,backup=false){
     if(replaced||storage.getItem(key)!==raw)throw Error('Save changed in another tab');
     const data=encode(JSON.stringify({...next,saveVersion:SAVE_VERSION}));
     if(backup&&raw!==null)storage.setItem(key+'-previous',raw.startsWith(prefix)?raw:encode(raw));
     storage.setItem(key,data);
     raw=data;
     // pagehide on the retiring tab must not write the previous session back.
     replaced=backup;
   }
 };
}
