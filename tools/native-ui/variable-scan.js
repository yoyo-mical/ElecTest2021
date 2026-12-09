'use strict';
window.openVariableScan=function(api){
 const d=document.createElement('dialog');d.className='variable-scan';
 d.innerHTML=`<header><strong>参数扫描</strong><span class="vs-project"></span><button id="vs-maximize" aria-label="最大化" title="最大化">□</button><button data-close aria-label="关闭参数扫描">关闭</button></header>
 <div class="vs-tools"><label>测量 <select id="vs-metric"><option value="Lv">亮度 Lv</option><option>Flicker</option></select></label><label><span id="vs-time-label">Step Time</span> <input id="vs-time" type="number" min="0" max="1000000" value="300"></label><label>多参数配置方式 <select id="vs-mode"><option>同步步进</option><option>自动遍历</option><option>指定组合</option></select></label><label hidden><input type="checkbox" id="vs-apply-best">扫描后下发最佳Vcom</label></div>
 <div class="vs-columns"><aside><h3>选择参数</h3><input id="vs-search" placeholder="搜索 Code / 变量" aria-label="搜索 Code / 变量"><div id="vs-tree"></div><h3>图案参数</h3><select id="vs-pattern"><option>纯色灰</option><option>三分之一黑框</option><option>三分之一白框</option></select><label class="vs-gray"><input type="checkbox" id="vs-gray">图案灰阶（DEC）</label></aside>
 <section><div class="vs-heading"><h3>参数设置</h3><button id="vs-code">查看 Code</button></div><div id="vs-params"></div><details id="vs-source"><summary>Code 原文（只读）</summary><div class="script-module-columns"></div></details></section>
 <section><div class="vs-heading"><h3>测点表</h3><button id="vs-copy-points" type="button" disabled>复制测点表</button><button id="vs-generate">生成测点表</button></div><textarea id="vs-combinations" hidden placeholder="每行一组，空格、逗号或 Tab 分隔；列顺序与参数表一致" aria-label="指定组合"></textarea><div id="vs-points"></div></section></div>
 <footer><span id="vs-status" role="status">选择 Code 变量或图案参数。</span><button data-close>取消</button><button id="vs-save" class="primary">添加到配方</button></footer>`;
 const $=s=>d.querySelector(s);
 $('.vs-project').textContent=api.product||'临时项目 · 当前脚本';
 const kind=api.kind||'multi';
 let unit=api.timeUnit;
 if(!unit){try{unit=localStorage.getItem('electest.recipe.time-unit');}catch{}}
 unit=unit==='s'?'s':'ms';
 const timeFactor=unit==='s'?1000:1;
 const timeInput=$('#vs-time');
 const timeLabel='Step Time · '+unit;
 $('#vs-time-label').textContent=timeLabel;
 timeInput.setAttribute('aria-label',timeLabel);
 timeInput.max=1000000/timeFactor;
 timeInput.step=1/timeFactor;
 timeInput.value=300/timeFactor;
 if(kind==='multi'){
  const columns=$('.vs-columns');
  const panels=[...columns.children];
  const layout=[23,44,33],minimum=[15,24,18],handles=[];
  function resize(index,delta){
   const pair=layout[index]+layout[index+1];
   layout[index]=Math.max(minimum[index],Math.min(pair-minimum[index+1],layout[index]+delta));
   layout[index+1]=pair-layout[index];
   columns.style.setProperty('--vs-columns',layout.map(width=>'minmax(0,'+width+'fr)').join(' 8px '));
   handles.forEach((handle,i)=>{
    handle.setAttribute('aria-valuemin',minimum[i]);
    handle.setAttribute('aria-valuemax',Math.round(layout[i]+layout[i+1]-minimum[i+1]));
    handle.setAttribute('aria-valuenow',Math.round(layout[i]));
   });
  }
  for(let i=0;i<2;i++){
   const handle=document.createElement('div');
   handle.className='vs-split';handle.tabIndex=0;
   handle.setAttribute('role','separator');
   handle.setAttribute('aria-orientation','vertical');
   handle.setAttribute('aria-label',i===0?'调整参数选择区域宽度':'调整测点表区域宽度');
   handle.setAttribute('aria-valuemin',minimum[i]);
   handle.setAttribute('aria-valuemax',layout[i]+layout[i+1]-minimum[i+1]);
   handle.setAttribute('aria-valuenow',layout[i]);
   let clientX;
   handle.onpointerdown=event=>{
    if(event.button!==0)return;
    clientX=event.clientX;handle.focus();handle.setPointerCapture(event.pointerId);
    event.preventDefault();
   };
   handle.onpointermove=event=>{
    if(!handle.hasPointerCapture(event.pointerId))return;
    const available=columns.clientWidth-16;
    if(available>0)resize(i,(event.clientX-clientX)*100/available);
    clientX=event.clientX;
   };
   handle.onkeydown=event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();resize(i,event.key==='ArrowLeft'?-2:2);
   };
   panels[i].after(handle);handles.push(handle);
  }
 }
 const source=api.script||'';
 const parsed=ElecCode.parse(source,api.definitions);
 const axes=[],blocks=[];
 const saved=api.saved?.settings;
 let chosenModule=saved?.chosenModule||'';
 const implicit=Object.assign(Object.create(null),structuredClone(saved?.implicit||{}));
 for(const block of parsed.blocks){
  const variables=[];
  for(const p of block.parameters.values()){
   const axis={block:block.name,name:p.name,selected:false,kind:'扫描',start:p.value,end:p.value,step:'01',base:p.value,gray:false};
   const prior=saved?.axes?.find(a=>!a.gray&&a.block===axis.block&&a.name===axis.name);
   if(prior)Object.assign(axis,prior);
   axes.push(axis);variables.push(axis);
  }
  if(variables.length)blocks.push({name:block.name,axes:variables});
 }
 const sendOnly=kind==='send';
 const applyBest=$('#vs-apply-best');
 const writebackLabel=applyBest.parentElement;
 const choices={single:!api.saved,multi:false};
 if(api.saved?.applyBest){
  const savedCount=saved?.axes?.filter(axis=>axis.selected).length??1;
  choices[savedCount>1?'multi':'single']=true;
 }
 let writebackMode='single';
 applyBest.onchange=()=>{choices[writebackMode]=applyBest.checked;};
 function showApplyBest(){
  const configured=selected();
  const includesVcom=configured.some(axis=>!axis.gray&&axis.block.toUpperCase()==='VCOM');
  writebackLabel.hidden=sendOnly||!includesVcom||$('#vs-metric').value!=='Flicker';
  writebackMode=configured.length>1?'multi':'single';
  applyBest.checked=choices[writebackMode];
 }
 $('#vs-metric').addEventListener('change',showApplyBest);
 if(kind!=='multi'){
  d.classList.add('vs-simple');
  d.querySelector('header strong').textContent=sendOnly?'下发 Code':'单参数扫描';
  const simple=document.createElement('div');
  simple.innerHTML='<label>模块 <select id="vs-module" aria-label="选择模块"></select></label><label id="vs-single-label">参数 <select id="vs-single-param" aria-label="选择参数"></select></label>';
  $('.vs-tools').prepend(...simple.children);
  if(sendOnly){$('#vs-metric').parentElement.hidden=true;$('#vs-mode').parentElement.hidden=true;}
  else $('#vs-mode').parentElement.hidden=true;
  const list=sendOnly?parsed.blocks:blocks;
  $('#vs-module').append(...list.map(b=>new Option(b.name,b.name)));
  if(!list.some(b=>b.name===chosenModule))chosenModule=list[0]?.name||'';
  $('#vs-module').value=chosenModule;
  function switchModule(preferred){
   chosenModule=$('#vs-module').value;
   const block=blocks.find(b=>b.name===chosenModule);
   if(!api.saved&&!sendOnly)$('#vs-metric').value=chosenModule.toUpperCase()==='VCOM'?'Flicker':'Lv';
   const select=$('#vs-single-param');
   select.replaceChildren(...(block?.axes||[]).map(a=>new Option(a.name,a.name)));
   if(preferred&&block?.axes.some(a=>a.name===preferred))select.value=preferred;
   $('#vs-single-label').hidden=sendOnly||select.options.length<2;
   axes.forEach(a=>a.selected=!sendOnly&&a.block===chosenModule&&a.name===select.value);
   params();clear();
  }
  $('#vs-module').onchange=()=>switchModule();
  $('#vs-single-param').onchange=()=>switchModule($('#vs-single-param').value);
  // Initialize after the remaining controls and axes have been created.
  queueMicrotask(()=>{if(d.isConnected)switchModule(saved?.axes?.find(a=>a.selected)?.name);});
 }
 const gray={block:'图案',name:'灰阶',gray:true,selected:false,kind:'扫描',start:'64',end:'128',step:'32',base:''};axes.push(gray);
 if(saved?.axes?.some(a=>a.gray))Object.assign(gray,saved.axes.find(a=>a.gray));
 if(sendOnly){$('#vs-generate').hidden=true;$('#vs-points').parentElement.hidden=true;d.classList.add('vs-send');}
 const selected=()=>axes.filter(a=>a.selected);
 const fmt=(a,v)=>a.gray?String(v):v.toString(16).toUpperCase().padStart(2,'0');
 function number(a,s,signed=false){const v=String(s).trim();if(!(a.gray?/^-?\d+$/:/^-?(?:0x)?[\da-f]+$/i).test(v))throw Error(a.name+'：请填写'+(a.gray?'十进制':'HEX')+'数值');const n=parseInt(v,a.gray?10:16);if(!Number.isSafeInteger(n)||(!signed&&n<0)||n>255||n< -255)throw Error(a.name+'：数值超出配置范围');if(a.gray&&(n<0||n>255))throw Error('图案灰阶范围为 0–255');return n;}
 function clear(){$('#vs-points').replaceChildren();$('#vs-copy-points').disabled=true;$('#vs-status').textContent='配置已变化，请生成测点表。';}
 function attempt(fn){try{fn();}catch(e){$('#vs-status').textContent=e.message;}}
 function tree(){
  const box=$('#vs-tree');box.replaceChildren();const search=$('#vs-search').value.trim().toLowerCase();
  blocks.forEach(b=>{if(search&&!b.name.toLowerCase().includes(search)&&!b.axes.some(a=>a.name.toLowerCase().includes(search)))return;
   const group=document.createElement('div');group.className='vs-code-group';const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=b.axes.every(a=>a.selected);check.indeterminate=!check.checked&&b.axes.some(a=>a.selected);check.setAttribute('aria-label','选择整个 '+b.name);label.append(check,document.createTextNode(b.name+' · '+b.axes.length+' 个变量'));group.append(label);
   check.onchange=()=>{b.axes.forEach(a=>a.selected=check.checked);tree();params();clear();};
   b.axes.forEach(a=>{const label=document.createElement('label'),input=document.createElement('input');label.className='vs-child';input.type='checkbox';input.checked=a.selected;input.setAttribute('aria-label','选择 '+b.name+'/'+a.name);input.onchange=()=>{a.selected=input.checked;tree();params();clear();};label.append(input,document.createTextNode(a.name));group.append(label);});box.append(group);
  });if(!blocks.length)box.textContent='当前脚本没有可识别变量。请先载入 Code；变量使用完整名称占位，并保留成对模块标记。';
 }
 function tableFocus(row,column){$('#vs-params table')?.rows[row]?.cells[column]?.querySelector('select,input')?.focus();}
 function params(){
  showApplyBest();
  const table=document.createElement('table'),head=table.createTHead().insertRow();['模块 / 参数','方式','起始 / 固定','结束','步长','基准'].forEach(x=>{const th=document.createElement('th');th.textContent=x;head.append(th);});
  table.className='vs-edit-table';
  const tbody=table.createTBody();
  for(const a of selected()){
   const row=tbody.insertRow();row.insertCell().textContent=a.block+' / '+a.name+' ('+(a.gray?'DEC':'HEX')+')';const mode=document.createElement('select');['扫描','固定','相对增减'].forEach(x=>mode.add(new Option(x)));mode.value=a.kind;mode.setAttribute('aria-label',a.name+' 方式');const modeCell=row.insertCell();modeCell.className='vs-mode-cell';modeCell.append(mode);
   mode.onchange=()=>{const index=row.rowIndex;a.kind=mode.value;params();clear();tableFocus(index,1);};
   for(const key of ['start','end','step','base']){const input=document.createElement('input');input.value=a[key];input.placeholder='未配置';input.setAttribute('aria-label',a.name+' '+key);if(key==='base')input.classList.add('vs-baseline');input.disabled=key==='base'?a.kind!=='相对增减':a.kind==='固定'&&key!=='start';input.oninput=()=>{a[key]=input.value;clear();};row.insertCell().append(input);}
  }
  const fixed=document.createElement('fieldset');fixed.className='vs-bulk';
  const title=document.createElement('legend');title.textContent='模块内固定值';fixed.append(title);
  const used=new Set(sendOnly?[chosenModule]:selected().filter(a=>!a.gray).map(a=>a.block));
  for(const block of parsed.blocks.filter(b=>used.has(b.name))){
   for(const p of block.parameters.values()){
    if(!sendOnly&&selected().some(a=>a.block===block.name&&a.name===p.name))continue;
    const values=implicit[block.name]??=Object.create(null);
    const input=document.createElement(p.options.length?'select':'input');
    if(p.options.length)input.append(new Option('请选择',''),...p.options.map(x=>new Option(x)));
    else {input.maxLength=2;input.placeholder='HEX';}
    input.value=values[p.key]??p.value;input.oninput=()=>{values[p.key]=input.value;clear();};
    input.setAttribute('aria-label',block.name+' / '+p.name+' 固定值');
    const label=document.createElement('label');label.append(block.name+' / '+p.name+' ',input);fixed.append(label);
   }
  }
  $('#vs-params').replaceChildren(...(selected().length?[table]:[]),...(fixed.children.length>1?[fixed]:[]));
 }
 function build(){
  const sel=selected();if(sendOnly)return {axes:[],rows:[[]]};if(!sel.length)throw Error('请至少选择一个参数。');let next;
  if($('#vs-mode').value==='指定组合'){
   const lines=$('#vs-combinations').value.trim().split(/\r?\n/);if(lines.length>4096)throw Error('每步最多 4096 点');
   next=lines.map((line,i)=>{const cols=line.trim().split(/[\s,，]+/);if(cols.length!==sel.length)throw Error('第 '+(i+1)+' 行列数不一致');return cols.map((x,j)=>number(sel[j],x));});
  }else{
   const lists=sel.map(a=>{const relative=a.kind==='相对增减',start=number(a,a.start,relative);if(a.kind==='固定')return[start];const end=number(a,a.end,relative),step=number(a,a.step);if(!step)throw Error(a.name+'：步长必须大于 0');const count=1+Math.floor(Math.abs(end-start)/step);if(count>4096)throw Error('每步最多 4096 点');const base=relative?number(a,a.base):0;return Array.from({length:count},(_,i)=>{const n=base+start+i*step*(end>=start?1:-1);number(a,fmt(a,n));return n;});});
   if($('#vs-mode').value==='同步步进'){const n=Math.max(...lists.map(l=>l.length));if(lists.some(l=>l.length!==1&&l.length!==n))throw Error('同步步进要求扫描点数相同；固定值可保持不变。');next=Array.from({length:n},(_,i)=>lists.map(l=>l.length===1?l[0]:l[i]));}
   else{if(lists.reduce((n,l)=>n*l.length,1)>4096)throw Error('每步最多 4096 点');next=lists.reduce((all,l)=>all.flatMap(row=>l.map(v=>[...row,v])),[[]]);}
  }
  const table=document.createElement('table'),h=table.createTHead().insertRow();const used=new Set(sel.filter(axis=>!axis.gray).map(axis=>axis.block));
  const fixed=parsed.blocks.filter(block=>used.has(block.name)).flatMap(block=>[...block.parameters.values()]
   .filter(p=>!sel.some(axis=>!axis.gray&&axis.block===block.name&&axis.name===p.name))
   .map(p=>({...p,fixed:implicit[block.name]?.[p.key]??p.value})));
  const columns=[...sel,...fixed];
  const labels=columns.map(a=>{const suffix=a.name.startsWith(a.block)?a.name.slice(a.block.length):'';const match=/^(\d+)_([A-Za-z]+)$/.exec(suffix);return a.gray?'灰阶':match?match[2]+' '+match[1]:a.name.replaceAll('_',' ');});
  ['测点',...labels].forEach((x,i)=>{const th=document.createElement('th');const a=columns[i-1];th.textContent=i&&labels.filter(n=>n===x).length>1?a.block+'/'+a.name:x;th.title=a?a.block+' / '+a.name+(a.gray?' (DEC)':' (HEX)'):'测点序号';h.append(th);});const tbody=table.createTBody();next.forEach((values,i)=>{const row=tbody.insertRow();row.tabIndex=0;row.setAttribute('aria-selected',String(i===0));const choose=()=>{tbody.querySelectorAll('tr').forEach(r=>r.setAttribute('aria-selected',String(r===row)));};row.onclick=choose;row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}};[i+1,...values.map((v,j)=>fmt(sel[j],v)),...fixed.map(a=>a.fixed||'—')].forEach(x=>row.insertCell().textContent=x);});$('#vs-points').replaceChildren(table);$('#vs-copy-points').disabled=false;$('#vs-status').textContent='共 '+next.length+' 个测点 · '+sel.length+' 个参数';return {axes:sel,rows:next};
 }
 $('#vs-mode').onchange=()=>{$('#vs-combinations').hidden=$('#vs-mode').value!=='指定组合';clear();};
 $('#vs-search').oninput=tree;$('#vs-gray').onchange=e=>{gray.selected=e.target.checked;params();clear();};$('#vs-pattern').onchange=clear;
 window.ElecRenderScriptColumns($('#vs-source .script-module-columns'),source,api.definitions,true);$('#vs-code').onclick=()=>{$('#vs-source').open=!$('#vs-source').open;};
 $('#vs-copy-points').onclick=async()=>{
  const table=$('#vs-points table');
  if(!table)return;
  const text=Array.from(table.rows,row=>Array.from(row.cells,cell=>cell.textContent).join('\t')).join('\r\n');
  try{
   await navigator.clipboard.writeText(text);
  }catch{
   const buffer=document.createElement('textarea');
   buffer.value=text;buffer.style.cssText='position:fixed;left:-9999px;top:0';
   d.append(buffer);buffer.select();
   let copied=false;
   try{copied=document.execCommand('copy');}
   catch{}
   finally{buffer.remove();$('#vs-copy-points').focus();}
   if(!copied){$('#vs-status').textContent='无法访问剪贴板，请检查剪贴板权限。';return;}
  }
  $('#vs-status').textContent='已复制 '+table.tBodies[0].rows.length+' 个测点（含表头）。';
 };
 $('#vs-generate').onclick=()=>attempt(build);
 $('#vs-combinations').oninput=clear;
 $('#vs-save').onclick=()=>attempt(()=>{const data=build(),time=Math.round(Number(timeInput.value)*timeFactor);if(timeInput.value===''||!timeInput.checkValidity())throw Error('请填写有效的 '+timeLabel+'，最小精度为 1 ms。');
  if(sendOnly&&!chosenModule)throw Error('请先载入并选择一个模块。');
  const options={...data,time,metric:sendOnly?'-':$('#vs-metric').value,pattern:$('#vs-pattern').value,
   applyBest:!applyBest.parentElement.hidden&&applyBest.checked,
   settings:{kind,script:source,definitions:api.definitions,axes,implicit,chosenModule,mode:$('#vs-mode').value,pattern:$('#vs-pattern').value,combinations:$('#vs-combinations').value}};
  api.save(ElecCode.scanStep(options,parsed,implicit,sendOnly?[chosenModule]:[]));d.close();
 });
 const maximize=()=>{const full=d.classList.toggle('vs-maximized');$('#vs-maximize').textContent=full?'❐':'□';$('#vs-maximize').setAttribute('aria-label',full?'还原':'最大化');$('#vs-maximize').title=full?'还原':'最大化';};$('#vs-maximize').onclick=maximize;d.querySelector('header').ondblclick=e=>{if(!e.target.closest('button'))maximize();};
 d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>d.close());d.onclose=()=>d.remove();
 if(api.saved){
  timeInput.value=api.saved.time/timeFactor;
  if(!sendOnly)$('#vs-metric').value=api.saved.metric;
  if(saved){$('#vs-mode').value=saved.mode;$('#vs-pattern').value=saved.pattern;$('#vs-combinations').value=saved.combinations;}
 }
 $('#vs-gray').checked=gray.selected;
 $('#vs-combinations').hidden=$('#vs-mode').value!=='指定组合';
 $('#vs-save').textContent=api.saved?'保存修改':'添加到配方';
 tree();params();document.body.append(d);d.showModal();
};
