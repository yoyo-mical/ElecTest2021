'use strict';
// Browser review only. No hardware sender is called by this module.
(() => {
 const names=['VGH','VGL','VCOM','CKV','CKH','EQ'],editor=document.getElementById('editor'),panel=document.getElementById('code');
 const toolbar=panel.querySelector('.mini-toolbar');
 const entry=document.createElement('button');entry.type='button';entry.id='script-modules-toggle';entry.textContent='模块';entry.className='subtle';entry.dataset.workspaceSecondary='true';entry.setAttribute('aria-expanded','false');toolbar.prepend(entry);
 const area=document.createElement('section');area.id='script-modules';area.hidden=true;area.innerHTML='<div class="module-tools"><label>模块<select id="script-module-name" aria-label="脚本模块"></select></label><button id="script-module-locate">定位原文</button><button id="script-module-apply">应用到脚本</button><button id="script-module-close" aria-label="收起模块编辑">收起</button></div><textarea id="script-module-body" aria-label="模块代码内容" spellcheck="false" placeholder="在这里粘贴模块内的代码，不需要起止标记"></textarea><small id="script-module-state" role="status"></small>';
 panel.querySelector('.tabs').after(area);const select=area.querySelector('select'),draft=area.querySelector('textarea'),note=area.querySelector('small');for(const n of names)select.add(new Option(n,n));
 const status=document.createElement('div');status.id='script-run-status';status.setAttribute('role','status');status.hidden=true;panel.querySelector('.voltage').before(status);
 let baseline='',dirty=false,lastRun=null;
 function message(text,error=false){status.hidden=false;status.textContent=text;status.classList.toggle('error',error);}
 function scan(text){let open=null;const blocks={},rows=text.split('\n');let offset=0;for(let i=0;i<rows.length;i++){const m=rows[i].trim().match(/^\/\/(END)?(VGH|VGL|VCOM|CKV|CKH|EQ)$/i);if(m){const n=m[2].toUpperCase();if(!m[1]){if(open||blocks[n])throw Error('第 '+(i+1)+' 行：模块重复或嵌套 '+n);open={name:n,start:offset,bodyStart:offset+rows[i].length+1};}else{if(!open||open.name!==n)throw Error('第 '+(i+1)+' 行：模块结束标记不匹配 '+n);blocks[n]={...open,bodyEnd:offset,end:offset+rows[i].length};open=null;}}offset+=rows[i].length+1;}if(open)throw Error(open.name+' 缺少结束标记');return blocks;}
 function sync(){try{const block=scan(editor.value)[select.value];baseline=editor.value;draft.value=block?editor.value.slice(block.bodyStart,block.bodyEnd).replace(/\n$/,''):'';dirty=false;draft.disabled=false;area.querySelector('#script-module-apply').disabled=false;area.querySelector('#script-module-locate').disabled=!block;note.textContent=block?'编辑 '+select.value+' 内容后点击“应用到脚本”；不会发送。':'输入或粘贴 '+select.value+' 的代码，再点击“应用到脚本”；自动添加模块及起止标记。';}catch(e){draft.disabled=true;for(const b of area.querySelectorAll('button:not(#script-module-close)'))b.disabled=true;note.textContent=e.message;}}
 function changed(){editor.dispatchEvent(new Event('input',{bubbles:true}));lines();}
 function show(){area.hidden=false;entry.setAttribute('aria-expanded','true');if(!panel.classList.contains('expanded'))panel.querySelector('[data-expand=code]').click();sync();}
 entry.onclick=()=>{if(area.hidden)show();else area.querySelector('#script-module-close').click();};
 area.querySelector('#script-module-close').onclick=()=>{if(dirty&&!confirm('放弃尚未应用的模块修改？'))return;dirty=false;area.hidden=true;entry.setAttribute('aria-expanded','false');};
 let selected=select.value;select.onchange=()=>{if(dirty&&!confirm('放弃尚未应用的模块修改？')){select.value=selected;return;}selected=select.value;sync();};draft.oninput=()=>{dirty=true;note.textContent='模块内容尚未应用到完整脚本。';};
 area.querySelector('#script-module-apply').onclick=()=>{if(running)return;try{if(editor.value!==baseline)throw Error('完整脚本已变化，请先重新选择模块再编辑，避免覆盖。');if(/^\s*\/\/(?:END)?(?:VGH|VGL|VCOM|CKV|CKH|EQ)\s*$/im.test(draft.value))throw Error('模块内容中不要放起止标记。');const b=scan(editor.value)[select.value],content=draft.value.replace(/\n*$/,'');if(b){editor.value=editor.value.slice(0,b.bodyStart)+content+'\n'+editor.value.slice(b.bodyEnd);}else{const n=select.value;editor.value+=(editor.value&&!editor.value.endsWith('\n')?'\n':'')+'//'+n+'\n'+content+'\n//END'+n;}dirty=false;changed();sync();}catch(e){message(e.message,true);}};
 area.querySelector('#script-module-locate').onclick=()=>{try{const b=scan(editor.value)[select.value];document.querySelector('[data-code-tab=code-view]').click();editor.focus();editor.setSelectionRange(b.start,b.end);editor.scrollTop=Math.max(0,(editor.value.slice(0,b.start).split('\n').length-2)*22);}catch(e){message(e.message,true);}};
 const inputs=[...panel.querySelectorAll('.voltage input')];
 inputs.forEach((input,i)=>{const n=names[i];input.parentNode.firstChild.textContent=n;input.type='text';input.value=Number(input.value)<0?'00':Number(input.value).toString(16).toUpperCase().padStart(2,'0');input.dataset.initialValue=input.value;input.maxLength=16;input.id='script-param-'+n.toLowerCase();input.setAttribute('aria-label',n+' 十六进制参数 00–FF');const wrap=document.createElement('span');wrap.className='script-spin';input.before(wrap);wrap.append(input);const buttons=document.createElement('span');buttons.className='script-spin-buttons';wrap.append(buttons);for(const [label,delta]of [['增加',1],['减少',-1]]){const b=document.createElement('button');b.type='button';b.textContent=delta>0?'▴':'▾';b.setAttribute('aria-label',n+label+'1');b.onclick=()=>step(input,delta);buttons.append(b);}input.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(input,e.key==='ArrowUp'?1:-1);}});input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');status.hidden=true;});});
 function step(input,delta){if(running)return;try{const v=value(input);input.value=Math.max(0,Math.min(255,v+delta)).toString(16).toUpperCase().padStart(2,'0');input.dispatchEvent(new Event('input',{bubbles:true}));}catch(e){invalid(input,e.message);}}
 function value(input){const s=input.value.trim(),n=names[inputs.indexOf(input)];if(!s)throw Error(n+' 不能为空');if(!/^[0-9a-f]{1,2}$/i.test(s))throw Error(n+' 必须是 00–FF 的十六进制整数');return parseInt(s,16);}
 function invalid(input,text){input.setAttribute('aria-invalid','true');if(!panel.classList.contains('expanded'))panel.querySelector('[data-expand=code]').click();document.querySelector('[data-code-tab=code-view]').click();input.focus();input.select();message(text+'；未发送。',true);}
 const reminderKey='electest.runcode.multi-module.skip.v1';
 let reminderPending=false;
 const restore=document.createElement('button');restore.type='button';restore.id='script-restore-run-reminder';restore.textContent='恢复下发提醒';restore.dataset.workspaceSecondary='true';toolbar.append(restore);
 restore.onclick=()=>{try{localStorage.removeItem(reminderKey);message('已恢复多模块 Run Code 下发提醒。');}catch(e){message('无法保存提醒设置，请检查本机存储。',true);}};
 const hex=n=>n.toString(16).toUpperCase().padStart(2,'0');
 const markers=/^\/\/(END)?(VGH|VGL|VCOM|CKV|CKH|EQ)$/i;
 const placeholders=/(?:^|\s)(VGH|VGL|VCOM|CKV|CKH|EQ)\b/gi;
 function dependencies(raw){return [...raw.matchAll(placeholders)].map(m=>m[1].toUpperCase());}
 function sourceLines(text){
  const source=text.replace(/\/\*[\s\S]*?\*\//g,'');
  if(source.includes('/*')||source.includes('*/'))throw Error('块注释不完整');
  scan(source);let owner=null;
  return source.split('\n').map((line,i)=>{
   const match=line.trim().match(markers);
   if(match)owner=match[1]?null:match[2].toUpperCase();
   const raw=line.replace(/\/\/.*$/,'').trim();
   return {owner,raw,dependencies:dependencies(raw),line:i+1};
  }).filter(line=>line.raw);
 }
 async function confirmMultiple(values,lines){
  const involved=names.filter(n=>lines.some(line=>line.owner===n||line.dependencies.includes(n)));
  const defaults=window.ElecProjectDefaults?.()||{};
  let skip=false;try{skip=localStorage.getItem(reminderKey)==='true';}catch{}
  const hasDefault=involved.some(name=>defaults[name]);
  if(involved.length<2||skip&&!hasDefault)return {values,modules:null};
  const dialog=document.createElement('dialog');dialog.id='script-run-confirm';dialog.setAttribute('aria-labelledby','script-run-confirm-title');
  dialog.innerHTML='<div class="run-confirm-heading"><h2 id="script-run-confirm-title">Run Code · 下发确认</h2></div><p class="run-confirm-description">勾选本次要下发的 Code，填写 HEX 或使用项目默认值。</p><div class="run-confirm-table"><table><thead><tr><th>下发</th><th>Code</th><th>编辑器值（HEX）</th><th>项目默认值</th><th>下发值</th></tr></thead><tbody></tbody></table></div><p class="run-confirm-note" role="status"></p><label class="run-confirm-checkbox"><input id="script-run-no-remind" type="checkbox">不再提示</label><footer><button id="script-run-cancel" autofocus>取消</button><button id="script-run-send" class="primary">确认下发</button></footer>';
  const body=dialog.querySelector('tbody'),note=dialog.querySelector('[role=status]'),send=dialog.querySelector('#script-run-send');
  const cannotSplit=lines.some(line=>!line.owner);
  const linked=involved.map(n=>new Set([n]));
  for(const line of lines){
   const group=[line.owner,...line.dependencies].filter(Boolean);
   if(group.length>1){
    const merged=new Set(group.flatMap(n=>[...linked[involved.indexOf(n)]]));
    for(const n of merged)linked[involved.indexOf(n)]=merged;
   }
  }
  const rows=involved.map((name,i)=>{
   const row=body.insertRow(),check=document.createElement('input'),field=document.createElement('input');
   check.type='checkbox';check.checked=true;check.disabled=cannotSplit;check.setAttribute('aria-label','下发 '+name);
   field.value=hex(values[name]);field.maxLength=2;field.setAttribute('aria-label',name+' 下发 HEX 值');
   row.insertCell().append(check);row.insertCell().textContent=name;row.insertCell().textContent=hex(values[name]);
   const cell=row.insertCell(),useDefault=document.createElement('button');
   useDefault.type='button';useDefault.textContent=defaults[name]?defaults[name].padStart(2,'0')+' · 使用':'未配置';
   cell.append(useDefault);row.insertCell().append(field);
   check.onchange=()=>{for(const other of rows)if(linked[i].has(other.name))other.check.checked=check.checked;refresh();};
   field.oninput=()=>refresh();
   useDefault.onclick=()=>{field.value=defaults[name].padStart(2,'0');refresh();};
   return {name,check,field,useDefault};
  });
  function refresh(){
   const selected=rows.filter(row=>row.check.checked),remind=dialog.querySelector('#script-run-no-remind');
   for(const row of rows){row.field.disabled=!row.check.checked;row.useDefault.disabled=!row.check.checked||!defaults[row.name];}
   const invalid=selected.some(row=>!/^[0-9A-F]{1,2}$/i.test(row.field.value.trim()));
   send.disabled=!selected.length||invalid;
   remind.disabled=hasDefault||selected.length!==rows.length||selected.some(row=>row.field.value!==hex(values[row.name]));
   if(remind.disabled)remind.checked=false;
   note.textContent=invalid?'请输入 00–FF 的十六进制值。':cannotSplit?'脚本包含模块外指令，需整组下发。':selected.length?'本次下发 '+selected.map(row=>row.name).join('、')+(linked.some(group=>group.size>1)?' · 互相引用的模块一起勾选':''):'请选择要下发的 Code。';
  }
  document.getElementById('app').append(dialog);const focus=document.activeElement;
  return new Promise(resolve=>{
   function finish(ok){
    const selected=rows.filter(row=>row.check.checked);
    const next={...values};for(const row of selected)next[row.name]=parseInt(row.field.value,16);
    if(ok&&dialog.querySelector('#script-run-no-remind').checked)try{localStorage.setItem(reminderKey,'true');}catch{notify('无法保存“不再提示”。');}
    dialog.close();dialog.remove();focus?.focus();
    resolve(ok?{values:next,modules:selected.length===rows.length?null:selected.map(row=>row.name)}:null);
   }
   dialog.querySelector('#script-run-cancel').onclick=()=>finish(false);
   send.onclick=()=>finish(true);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
   refresh();dialog.showModal();
  });
 }
 actions.download=async()=>{
  if(reminderPending)return;reminderPending=true;
  try{
   if(running)throw Error('配方运行中，不能执行 Run Code。');
   if(dirty)throw Error('模块修改尚未应用，请先点击“应用到脚本”。');
   const values={};
   for(const [i,input] of inputs.entries()){
    try{values[names[i]]=value(input);}catch(e){invalid(input,e.message);return;}
   }
   const snapshot=editor.value;
   if(snapshot.length>100000)throw Error('脚本过长，最多100000字符');
   const lines=sourceLines(snapshot);
   if(!serial)throw Error('请先打开串口');
   const choice=await confirmMultiple(values,lines);if(!choice)return;
   if(running||!serial||editor.value!==snapshot||inputs.some((input,i)=>value(input)!==values[names[i]]))throw Error('运行状态或脚本参数已变化，请重新点击 Run Code');
   const output=lines.filter(line=>!choice.modules||choice.modules.includes(line.owner)).map(line=>{
    const raw=(' '+line.raw.replace(/\s+/g,' ')).replace(new RegExp(placeholders.source,'gi'),(_,n)=>'02'+hex(choice.values[n.toUpperCase()]));
    const bytes=raw.replace(/\s/g,'0').toUpperCase();
    if(!/^[0-9A-F]+$/.test(bytes)||bytes.length%2)throw Error('第 '+line.line+' 行代码不能组成完整十六进制字节');
    return bytes;
   });
   if(!output.length)throw Error('没有有效指令');
   const frame='AA01'+output.join('')+'0F001248';if(frame.length>200000)throw Error('脚本过长');
   for(const [i,input] of inputs.entries())if(choice.values[names[i]]!==values[names[i]]){
    input.value=hex(choice.values[names[i]]);input.dispatchEvent(new Event('input',{bubbles:true}));
   }
   await command('arm.download',{scriptModules:choice.modules});
   lastRun={parameters:{...choice.values},frame,source:snapshot};
   message('Run Code 已下发 '+frame.length/2+' 字节。');
  }catch(e){message(e.message+'；Run Code 未完成。',true);}
  finally{reminderPending=false;}
 };
 actions.format=()=>{if(running)return;editor.value=editor.value.split('\n').filter(l=>l.trim()).map(l=>l.trim().replace(/[ \t]+/g,' ')).join('\n');changed();message('已整理排版，未发送；Run Code 会重新读取当前参数。');};
 actions.comment=()=>{if(running)return;const a=editor.selectionStart,b=editor.selectionEnd,start=editor.value.lastIndexOf('\n',a-1)+1;let end=editor.value.indexOf('\n',b>a&&editor.value[b-1]==='\n'?b-1:b);if(end<0)end=editor.value.length;const rows=editor.value.slice(start,end).split('\n'),mark=l=>/^\s*\/\/(?:END)?(?:VGH|VGL|VCOM|CKV|CKH|EQ)\s*$/i.test(l);const eligible=rows.filter(l=>l.trim()&&!mark(l));const remove=eligible.length&&eligible.every(l=>/^\s*\/\//.test(l));const next=rows.map(l=>!l.trim()||mark(l)?l:remove?l.replace(/^(\s*)\/\//,'$1'):'//'+l).join('\n');editor.value=editor.value.slice(0,start)+next+editor.value.slice(end);changed();editor.focus();editor.setSelectionRange(start,start+next.length);};
 const reset=actions.reset;actions.reset=function(){dirty=false;lastRun=null;const result=reset.apply(this,arguments);area.hidden=true;entry.setAttribute('aria-expanded','false');status.hidden=true;for(const input of inputs){input.value=input.dataset.initialValue;input.removeAttribute('aria-invalid');}return result;};
 editor.addEventListener('input',()=>{if(!area.hidden&&!dirty)sync();});
 function locks(){for(const node of area.querySelectorAll('button,select,textarea'))node.disabled=!!running;if(!running&&!dirty)sync();for(const node of panel.querySelectorAll('.script-spin input,.script-spin button'))node.disabled=!!running;entry.disabled=!!running;}
 new MutationObserver(locks).observe(document.getElementById('run-state'),{childList:true,subtree:true,characterData:true});
 window.ElecScriptModules={scan,snapshot:()=>lastRun?JSON.parse(JSON.stringify(lastRun)):null};sync();
})();
