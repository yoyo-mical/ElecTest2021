'use strict';
window.ElecRenderScriptColumns=function(columns,source,definitions,includeUnmarked=false){
 const {blocks}=ElecCode.parse(source,definitions);
 const sections=[];
 const lines=source.split(/\r?\n/);
 let start=0;
 const add=(name,content)=>{if(content.some(line=>line.trim()))sections.push({name,text:content.join('\n')});};
 for(const block of blocks){
  add('其他指令',lines.slice(start,block.start));
  add(block.name,lines.slice(block.start,block.end+1));
  start=block.end+1;
 }
 if(blocks.length||includeUnmarked)add('其他指令',lines.slice(start));
 columns.style.setProperty('--script-columns',Math.min(sections.length||1,3));
 columns.replaceChildren(...sections.map(section=>{
  const card=document.createElement('section'),heading=document.createElement('div'),title=document.createElement('h3'),body=document.createElement('pre');
  title.textContent=section.name;body.textContent=section.text;card.dataset.module=section.name;heading.className='script-module-heading';heading.append(title);card.append(heading,body);return card;
 }));
 return sections;
};
// Browser review only. No hardware sender is called by this module.
(() => {
 const names=['VGH','VGL','VCOM','CKV','CKH','EQ'],editor=document.getElementById('editor'),panel=document.getElementById('code');
 const toolbar=panel.querySelector('.mini-toolbar');
 const codeArea=editor.closest('.code-area');
 const columns=document.createElement('div');
 columns.className='script-module-columns';columns.hidden=true;
 codeArea.after(columns);
 const layout=document.createElement('select');
 layout.setAttribute('aria-label','脚本排列');
 layout.append(new Option('横排','horizontal'),new Option('竖排','vertical'));
 toolbar.prepend(layout);
 let displayedSource=null,sections=[];
 function refreshLayout(){
  const source=editor.value;
  if(source!==displayedSource){
   displayedSource=source;sections=[];
   try{
    sections=window.ElecRenderScriptColumns(columns,source);
   }catch{columns.replaceChildren();}
  }
  const horizontal=layout.value==='horizontal'&&sections.length>0;
  columns.hidden=!horizontal;
  codeArea.classList.toggle('script-vertical-hidden',horizontal);
 }
 function showVertical(){
  layout.value='vertical';refreshLayout();updateParameters();
 }
 window.ElecShowVerticalScript=showVertical;
 layout.addEventListener('change',()=>{refreshLayout();updateParameters();});
 editor.addEventListener('input',refreshLayout);
 addEventListener('native-state',refreshLayout);
 refreshLayout();
 const status=document.createElement('div');status.id='script-run-status';status.setAttribute('role','status');status.hidden=true;panel.querySelector('.voltage').before(status);
 let lastRun=null;
 function message(text,error=false){status.hidden=false;status.textContent=text;status.classList.toggle('error',error);}
 function scan(text){let open=null;const blocks={},rows=text.split('\n');let offset=0;for(let i=0;i<rows.length;i++){const m=rows[i].trim().match(/^\/\/(END)?(VGH|VGL|VCOM|CKV|CKH|EQ)$/i);if(m){const n=m[2].toUpperCase();if(!m[1]){if(open||blocks[n])throw Error('第 '+(i+1)+' 行：模块重复或嵌套 '+n);open={name:n,start:offset,bodyStart:offset+rows[i].length+1};}else{if(!open||open.name!==n)throw Error('第 '+(i+1)+' 行：模块结束标记不匹配 '+n);blocks[n]={...open,bodyEnd:offset,end:offset+rows[i].length};open=null;}}offset+=rows[i].length+1;}if(open)throw Error(open.name+' 缺少结束标记');return blocks;}
 function changed(){editor.dispatchEvent(new Event('input',{bubbles:true}));lines();}
 const voltage=panel.querySelector('.voltage');
 const inputs=[...voltage.querySelectorAll('input')];
 const fields=inputs.map(input=>input.closest('label')||input.parentElement);
 inputs.forEach((input,i)=>{const n=names[i];input.parentNode.firstChild.textContent=n;input.type='text';input.value=Number(input.value)<0?'00':Number(input.value).toString(16).toUpperCase().padStart(2,'0');input.dataset.initialValue=input.value;input.maxLength=16;input.id='script-param-'+n.toLowerCase();input.setAttribute('aria-label',n+' 十六进制参数 00–FF');const wrap=document.createElement('span');wrap.className='script-spin';input.before(wrap);wrap.append(input);const buttons=document.createElement('span');buttons.className='script-spin-buttons';wrap.append(buttons);for(const [label,delta]of [['增加',1],['减少',-1]]){const b=document.createElement('button');b.type='button';b.textContent=delta>0?'▴':'▾';b.setAttribute('aria-label',n+label+'1');b.onclick=()=>step(input,delta);buttons.append(b);}input.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(input,e.key==='ArrowUp'?1:-1);}});input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');status.hidden=true;});});
 function step(input,delta){if(running)return;try{const v=value(input);input.value=Math.max(0,Math.min(255,v+delta)).toString(16).toUpperCase().padStart(2,'0');input.dispatchEvent(new Event('input',{bubbles:true}));}catch(e){invalid(input,e.message);}}
 function value(input){const s=input.value.trim(),n=names[inputs.indexOf(input)];if(!s)throw Error(n+' 不能为空');if(!/^[0-9a-f]{1,2}$/i.test(s))throw Error(n+' 必须是 00–FF 的十六进制整数');return parseInt(s,16);}
 function invalid(input,text){input.setAttribute('aria-invalid','true');if(!panel.classList.contains('expanded'))panel.querySelector('[data-expand=code]').click();document.querySelector('[data-code-tab=code-view]').click();input.focus();input.select();message(text+'；未发送。',true);}
 const reminderKey='electest.runcode.multi-module.skip.v1';
 let reminderPending=false;
 const restore=document.createElement('button');restore.type='button';restore.id='script-restore-run-reminder';restore.textContent='恢复下发提醒';panel.querySelector('.panel-header h2').after(restore);
 function updateReminderButton(){
  try{restore.hidden=localStorage.getItem(reminderKey)!=='true';}catch{restore.hidden=true;}
 }
 updateReminderButton();
 restore.onclick=()=>{try{localStorage.removeItem(reminderKey);updateReminderButton();message('已恢复多模块 Run Code 下发提醒。');}catch(e){message('无法保存提醒设置，请检查本机存储。',true);}};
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
    if(ok&&dialog.querySelector('#script-run-no-remind').checked)try{localStorage.setItem(reminderKey,'true');updateReminderButton();}catch{notify('无法保存“不再提示”。');}
    dialog.close();dialog.remove();focus?.focus();
    resolve(ok?{values:next,modules:selected.length===rows.length?null:selected.map(row=>row.name)}:null);
   }
   dialog.querySelector('#script-run-cancel').onclick=()=>finish(false);
   send.onclick=()=>finish(true);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
   refresh();dialog.showModal();
  });
 }
 const dynamic=document.createElement('section');
 dynamic.id='script-dynamic-parameters';dynamic.hidden=true;
 panel.querySelector('.voltage').before(dynamic);
 const workingValues=new Map(),expanded=new Set(),groups=new Map();
 let dynamicSignature='';
 const paramId=(block,p)=>JSON.stringify([block.name,p.key]);
 function scopedValues(block,p){return workingValues.get(paramId(block,p))??p.value;}
 function parameterInput(block,p,set,adjustable=false){
  const label=document.createElement('label');
  const input=document.createElement(p.options.length?'select':'input');
  if(p.options.length)input.append(new Option('请选择',''),...p.options.map(value=>new Option(value,value)));
  else {input.maxLength=2;input.placeholder='HEX';}
  input.value=scopedValues(block,p);input.setAttribute('aria-label',block.name+' / '+p.name);
  input.oninput=()=>{input.removeAttribute('aria-invalid');set(input.value);};
  const name=document.createElement('span');name.className='script-parameter-name';name.textContent=p.name;
  label.append(name,input);
  if(adjustable&&!p.options.length){
   const spin=document.createElement('span'),buttons=document.createElement('span');
   spin.className='script-spin';buttons.className='script-spin-buttons';
   input.replaceWith(spin);spin.append(input,buttons);
   const adjust=delta=>{
    if(running)return;
    const hexValue=input.value.trim();
    if(hexValue&&!/^[0-9a-f]{1,2}$/i.test(hexValue)){input.setAttribute('aria-invalid','true');input.focus();return;}
    const next=hexValue?Math.min(255,Math.max(0,parseInt(hexValue,16)+delta)):0;
    input.value=hex(next);input.dispatchEvent(new Event('input',{bubbles:true}));
   };
   for(const [caption,delta] of [['增加',1],['减少',-1]]){
    const button=document.createElement('button');button.type='button';button.textContent=delta>0?'▴':'▾';
    button.setAttribute('aria-label',p.name+' '+caption+' 1');button.onclick=()=>adjust(delta);buttons.append(button);
   }
   input.onkeydown=event=>{
    if(event.key!=='ArrowUp'&&event.key!=='ArrowDown')return;
    event.preventDefault();adjust(event.key==='ArrowUp'?1:-1);
   };
  }
  return label;
 }
 function updateParameters(){
  try {
   const parsed=ElecCode.parse(editor.value,window.ElecProjectParameters?.());
   const custom=ElecCode.isScoped(parsed);
   const signature=JSON.stringify([custom,parsed.blocks.map(b=>[b.name,[...b.parameters.values()]])]);
   if(signature!==dynamicSignature){
    dynamicSignature=signature;
    for(const group of groups.values())group.remove();
    groups.clear();
    if(custom)for(const block of parsed.blocks){
     if(!block.parameters.size)continue;
     const group=document.createElement(block.parameters.size>1?'details':'div');
     group.className='script-parameter-group';
     if(block.parameters.size===1&&block.parameters.has(block.name.toUpperCase()))group.classList.add('script-parameter-same-name');
     if(group.tagName==='DETAILS'){
      const summary=document.createElement('summary');summary.textContent=block.parameters.size+' 个参数';
      group.open=expanded.has(block.name);
      group.ontoggle=()=>group.open?expanded.add(block.name):expanded.delete(block.name);
      group.append(summary);
     }
     const caption=document.createElement('span');caption.className='script-parameter-module';caption.textContent=block.name;
     (group.querySelector('summary')||group).prepend(caption);
     const controls=document.createElement('div');controls.className='script-parameter-controls';
     for(const p of block.parameters.values())controls.append(parameterInput(block,p,value=>workingValues.set(paramId(block,p),value),true));
     group.append(controls);
     groups.set(block.name,group);
    }
   }
   const headers=new Map(columns.hidden?[]:[...columns.children].map(card=>[card.dataset.module.toUpperCase(),card.firstElementChild]));
   function place(control,header,fallback){
    const target=header||fallback;
    if(control.parentElement!==target)target.append(control);
    control.classList.toggle('script-inline-parameter',Boolean(header));
   }
   const lines=custom?[]:sourceLines(editor.value);
   fields.forEach((field,i)=>{
    const uses=lines.filter(line=>line.dependencies.includes(names[i]));
    const owners=new Set(uses.map(line=>line.owner));
    field.style.display=uses.length?'':'none';
    const owner=owners.size===1?uses[0].owner:null;
    place(field,headers.get(owner),voltage);
    field.classList.toggle('script-parameter-same-name',owner===names[i]);
   });
   for(const [name,group] of groups)place(group,headers.get(name.toUpperCase()),dynamic);
   voltage.classList.toggle('script-parameters-empty',!fields.some(field=>field.parentElement===voltage&&field.style.display!=='none'));
   dynamic.hidden=!dynamic.childElementCount;
   locks();
  } catch {}
 }
 editor.addEventListener('input',updateParameters);
 addEventListener('native-state',updateParameters);
 addEventListener('electest-script-project-changed',()=>{workingValues.clear();expanded.clear();dynamicSignature='';updateParameters();});
 async function runScoped(snapshot,parsed){
  if(!serial)throw Error('请先打开串口');
  const send=(selected,values)=>{
   const lines=parsed.outside.map(line=>({...line,raw:line.raw.replace(/\s+/g,' ').replace(
    new RegExp(placeholders.source,'gi'),(token,name)=>token.slice(0,token.length-name.length)+'2'+hex(value(inputs[names.indexOf(name.toUpperCase())]))
   )}));
   for(const block of selected)for(const line of block.lines)
    lines.push({index:line.index,raw:ElecCode.renderLine(line,key=>ElecCode.validate(block.parameters.get(key),values.get(paramId(block,block.parameters.get(key)))??scopedValues(block,block.parameters.get(key))))});
   if(running||!serial||editor.value!==snapshot)throw Error('运行状态或脚本已变化，请重新点击 Run Code');
   return command('arm.download',{text:lines.sort((a,b)=>a.index-b.index).map(line=>line.raw).join('\n')});
  };
  if(parsed.blocks.length===1){
   await send(parsed.blocks,new Map());message('Run Code 已下发 '+parsed.blocks[0].name+'。');
  }else{
   const dialog=document.createElement('dialog');dialog.id='script-run-confirm';
   dialog.innerHTML='<div class="run-confirm-heading"><h2>Run Code · 下发确认</h2></div><div class="run-confirm-table"></div><p class="run-confirm-note" role="status"></p><footer><button>取消</button><button class="primary">确认下发</button></footer>';
   const values=new Map(),items=[];
   for(const block of parsed.blocks){
    const line=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input');
    check.type='checkbox';check.checked=true;check.disabled=parsed.outside.length>0;
    label.append(check,block.name);line.append(label);
    for(const p of block.parameters.values())line.append(parameterInput(block,p,value=>values.set(paramId(block,p),value)));
    dialog.querySelector('.run-confirm-table').append(line);items.push({block,check});
   }
   if(parsed.outside.length)dialog.querySelector('[role=status]').textContent='脚本包含模块外指令，需整组下发。';
   document.body.append(dialog);const buttons=dialog.querySelectorAll('button');dialog.showModal();
   await new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve();};buttons[0].onclick=()=>dialog.close();
    buttons[1].onclick=async()=>{
     const selected=items.filter(item=>item.check.checked).map(item=>item.block);
     if(!selected.length){dialog.querySelector('[role=status]').textContent='请选择要下发的模块。';return;}
     buttons[1].disabled=true;
     try{await send(selected,values);for(const block of selected)for(const p of block.parameters.values()){const key=paramId(block,p);if(values.has(key))workingValues.set(key,values.get(key));}dynamicSignature='';updateParameters();message('Run Code 已下发 '+selected.map(b=>b.name).join('、')+'。');dialog.close();}
     catch(e){dialog.querySelector('[role=status]').textContent=e.message;buttons[1].disabled=false;}
    };
   });
  }
 }
 actions.download=async()=>{
  if(reminderPending)return;reminderPending=true;
  try{
   if(running)throw Error('配方运行中，不能执行 Run Code。');
   const snapshot=editor.value;
   if(snapshot.length>100000)throw Error('脚本过长，最多100000字符');
   const parsed=ElecCode.parse(snapshot,window.ElecProjectParameters?.());
   if(ElecCode.isScoped(parsed)){await runScoped(snapshot,parsed);return;}
   const values={};
   const lines=sourceLines(snapshot);
   const used=new Set(lines.flatMap(line=>[line.owner,...line.dependencies]));
   for(const [i,input] of inputs.entries()){
    try{values[names[i]]=value(input);}
    catch(e){if(used.has(names[i])){invalid(input,e.message);return;}}
   }
   if(!serial)throw Error('请先打开串口');
   const choice=await confirmMultiple(values,lines);if(!choice)return;
   if(running||!serial||editor.value!==snapshot||inputs.some((input,i)=>used.has(names[i])&&value(input)!==values[names[i]]))throw Error('运行状态或脚本参数已变化，请重新点击 Run Code');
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
 function formatScript(text){
  const segments=/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|[^/\r\n]+|\/(?![/*])/g;
  const cleaned=text.replace(segments,segment=>segment.startsWith('//')||segment.startsWith('/*')?segment:
   segment.replace(/[０-９Ａ-Ｆａ-ｆＸｘ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0))
    .replace(/\{\{[a-z][\w]*\}\}|["'“”‘’＂＇,，、;；{}｛｝\[\]［］()（）]/gi,token=>token.startsWith('{{')?token:' ').replace(/\b0x(?=[0-9a-f]+(?=\s|$))/gi,'').replace(/[^\S\r\n]+/g,' '));
  return cleaned.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).join('\n');
 }
 window.ElecFormatScript=formatScript;
 actions.format=()=>{
  if(running)return;
  editor.value=formatScript(editor.value);changed();
  message('已清理双引号、逗号和十六进制前缀。');
 };
 actions.comment=()=>{if(running)return;showVertical();const a=editor.selectionStart,b=editor.selectionEnd,start=editor.value.lastIndexOf('\n',a-1)+1;let end=editor.value.indexOf('\n',b>a&&editor.value[b-1]==='\n'?b-1:b);if(end<0)end=editor.value.length;const rows=editor.value.slice(start,end).split('\n'),mark=l=>/^\s*\/\/(?:END)?(?:VGH|VGL|VCOM|CKV|CKH|EQ)\s*$/i.test(l);const eligible=rows.filter(l=>l.trim()&&!mark(l));const remove=eligible.length&&eligible.every(l=>/^\s*\/\//.test(l));const next=rows.map(l=>!l.trim()||mark(l)?l:remove?l.replace(/^(\s*)\/\//,'$1'):'//'+l).join('\n');editor.value=editor.value.slice(0,start)+next+editor.value.slice(end);changed();editor.focus();editor.setSelectionRange(start,start+next.length);};
 const reset=actions.reset;actions.reset=function(){lastRun=null;const result=reset.apply(this,arguments);status.hidden=true;for(const input of inputs){input.value=input.dataset.initialValue;input.removeAttribute('aria-invalid');}return result;};
 function locks(){for(const node of panel.querySelectorAll('.script-spin input,.script-spin button,.script-parameter-controls select'))node.disabled=!!running;}
 new MutationObserver(locks).observe(document.getElementById('run-state'),{childList:true,subtree:true,characterData:true});
 window.ElecScriptModules={scan,snapshot:()=>lastRun?JSON.parse(JSON.stringify(lastRun)):null};
})();
