'use strict';
// Non-destructive, per-run deletion masks. Raw samples remain untouched for session undo.
(() => {
 let masks=new Map(),history=[],version=0;const key=id=>String(id),limit=20;
 function copy(map){return new Map([...map].map(([id,m])=>[id,{group:m.group,points:new Set(m.points)}]));}
 function canEdit(){return !(typeof running!=='undefined'&&running)&&!(typeof sampling!=='undefined'&&sampling);}
 function changed(){version++;dispatchEvent(new CustomEvent('electest:measurement-edits',{detail:{version}}));}
 function begin(){if(!canEdit())return false;history.push(copy(masks));if(history.length>limit)history.shift();return true;}
 function mask(id){const k=key(id);if(!masks.has(k))masks.set(k,{group:false,points:new Set()});return masks.get(k);}
 function deleted(id){return !!masks.get(key(id))?.group;}
 function indices(id,total){const m=masks.get(key(id));return m?.group?[]:Array.from({length:total},(_,i)=>i).filter(i=>!m?.points.has(i+1));}
 function filter(raw){const m=masks.get(key(raw.runId)),points=m?.group?[]:raw.points.filter(p=>!m?.points.has(p.index));const wanted=raw.points[raw.selectedIndex]?.index;let selected=points.findIndex(p=>p.index===wanted);if(selected<0)selected=points.length-1;return {...raw,sourcePointCount:raw.points.length,deleted:!!m?.group,selectedIndex:selected,points:points.map(p=>({...p}))};}
 function deleteGroups(ids){const unique=[...new Set(ids.map(key))].filter(id=>!deleted(id));if(!unique.length||!begin())return false;for(const id of unique)mask(id).group=true;changed();return true;}
 function deletePoints(id,ids){const unique=[...new Set(ids)].filter(n=>Number.isInteger(n)&&n>0&&!masks.get(key(id))?.points.has(n));if(deleted(id)||!unique.length||!begin())return false;const m=mask(id);for(const n of unique)m.points.add(n);changed();return true;}
 function undo(){if(!canEdit()||!history.length)return false;masks=history.pop();changed();return true;}
 addEventListener('electest:measurements-cleared',()=>{masks.clear();history=[];version++;});
 window.ElecMeasurementEdits=Object.freeze({canEdit,isGroupDeleted:deleted,indices,filter,deleteGroups,deletePoints,undo,state:()=>({version,undoCount:history.length,undoLimit:limit})});
})();
