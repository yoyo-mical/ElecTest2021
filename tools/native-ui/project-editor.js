'use strict';
window.openProjectEditor=function(api){
 let tables=api.tables,product=api.selected||tables[0][0]?.[0]||'',kind=1,original='',drafts=[],dirty=false,busy=false;
 const dialog=document.createElement('dialog');
 dialog.className='project-editor';
 dialog.innerHTML='<header><h2>ElecTest2026　项目配置</h2><button data-id="maximize" aria-pressed="false">最大化</button><button data-id="close">关闭</button></header><section class="pe-project"><label for="pe-product">产品项目</label><select id="pe-product" aria-label="配置产品"></select><button data-id="create">新建项目</button><details><summary>⋯</summary><button data-id="openOther">打开其他项目配置</button><button data-id="drop">删除项目</button><button data-id="merge">合并配置</button></details><small></small></section><div class="pe-grid"><aside><nav><button data-id="codes">Code 库</button><button data-id="recipes">测试 Recipe</button></nav><div class="pe-search"><input type="search" aria-label="搜索名称"><button data-id="add"></button></div><button class="pe-template-entry" data-id="templates" hidden>从模板添加</button><div data-id="list"></div></aside><div class="pe-split" role="separator" aria-label="调整项目列表宽度" aria-orientation="vertical" tabindex="0"></div><main><h3 data-id="title"></h3><div data-id="chunks"></div><div class="pe-fields"><label>显示名称 <input data-id="name"></label><label data-id="hexLabel">默认值（HEX） <input data-id="hex" placeholder="可留空"></label></div><div data-id="refs"></div><div data-id="recipeTools" hidden><label>添加步骤类型 <select data-id="newStepType" aria-label="添加步骤类型"><option value="">请选择</option><option value="multi">参数扫描</option><option value="send">下发项目 Code</option><option value="Pattern">Pattern · 图案</option><option value="DownLoad">DownLoad · 原始下发</option><option value="Read">Read · 读取代码文件</option><option value="Save">Save · 保存结果</option><option value="Goto">Goto · 跳转</option><option value="Lv">Lv · 亮度</option><option value="Position">Position · 移动位置</option><option value="Flicker">Flicker · 闪烁</option><option value="DelayMs">Delay · 延时</option></select></label><button data-id="moveStepUp" title="上移当前步骤">↑ 上移</button><button data-id="moveStepDown" title="下移当前步骤">↓ 下移</button><small data-id="insertHint"></small></div><nav><strong data-id="heading"></strong><div data-id="recipeViews" aria-label="配方视图" hidden><button data-id="tableView" aria-pressed="true">步骤表</button><button data-id="sourceView" aria-pressed="false">原文</button></div><button data-id="format">格式刷</button><button data-id="delete">删除</button><button data-id="cancel">取消</button><button data-id="copy">另存为新测试</button><button data-id="save" class="primary"></button></nav><div class="pe-step-sheet" hidden><table aria-label="配方步骤"><thead><tr><th scope="col">#</th><th scope="col">步骤</th><th scope="col">设置</th></tr></thead><tbody></tbody></table></div><div class="pe-source"><pre class="pe-line-numbers" aria-hidden="true"></pre><div class="pe-source-stack"><pre class="pe-code-ink" aria-hidden="true"></pre><textarea wrap="off" spellcheck="false" aria-label="原文"></textarea></div></div></main><div class="pe-split pe-step-split" role="separator" aria-label="调整步骤参数宽度" aria-orientation="vertical" tabindex="0" hidden></div><section id="pe-code-parameters" class="pe-step-parameters pe-code-parameters" hidden><h3>参数默认值</h3><p data-id="noParameters">此模块没有可配置参数。</p><div data-id="parameters" hidden><div></div></div></section><section id="pe-step-parameters" class="pe-step-parameters" hidden><div class="pe-step-heading"><h3>步骤参数</h3><label>时间单位 <select data-id="timeUnit" aria-label="时间单位"><option value="ms">ms</option><option value="s">s</option></select></label></div><div data-id="ordinaryStep"></div></section></div><output role="status"></output>';
 document.body.append(dialog);
 const get=id=>dialog.querySelector('[data-id="'+id+'"]'),select=dialog.querySelector('select'),search=dialog.querySelector('[type=search]'),body=dialog.querySelector('textarea'),msg=dialog.querySelector('output');
 const gutter=dialog.querySelector('.pe-line-numbers');
 const ink=dialog.querySelector('.pe-code-ink');
 const codeSource=dialog.querySelector('.pe-source');
 const stepSheet=dialog.querySelector('.pe-step-sheet');
 const stepPanel=dialog.querySelector('#pe-step-parameters');
 const stepSplit=dialog.querySelector('.pe-step-split');
 const codePanel=dialog.querySelector('.pe-code-parameters');
 const rightPanel=()=>kind===1?codePanel:stepPanel;
 let recipeView='table',selectedStep=-1,selectionAnchor=-1;
 let selectedSteps=new Set(),stepKeys=[],copiedSteps=[];
 const timeUnitPicker=get('timeUnit');
 let timeUnit='ms';
 try{if(localStorage.getItem('electest.recipe.time-unit')==='s')timeUnit='s';}catch{}
 timeUnitPicker.value=timeUnit;
 const timeFactor=()=>timeUnit==='s'?1000:1;
 const displayTime=milliseconds=>(Number(milliseconds)/timeFactor())+' '+timeUnit;
 function updateTimeField(control,milliseconds){
  const quantum=Number(control.dataset.quantum),maximum=Number(control.dataset.maximum);
  const label=control.dataset.timeLabel+' · '+timeUnit;
  control.parentElement.firstChild.textContent=label;
  control.setAttribute('aria-label',label);
  control.step=String(quantum/timeFactor());
  control.max=String(maximum/timeFactor());
  control.value=milliseconds===''?'':String(milliseconds/timeFactor());
 }
 timeUnitPicker.onchange=()=>{
  const fields=[...stepPanel.querySelectorAll('input[data-time-label]')];
  if(fields.some(field=>field.value&&!field.checkValidity())){
   timeUnitPicker.value=timeUnit;
   fields.find(field=>field.value&&!field.checkValidity()).reportValidity();
   return;
  }
  const values=fields.map(field=>field.value===''?'':Math.round(Number(field.value)*timeFactor()));
  timeUnit=timeUnitPicker.value;
  fields.forEach((field,i)=>updateTimeField(field,values[i]));
  try{localStorage.setItem('electest.recipe.time-unit',timeUnit);}catch{}
  dispatchEvent(new CustomEvent('electest-recipe-time-unit',{detail:timeUnit}));
  recipeSteps();
  const scanTime=stepPanel.querySelector('[data-scan-preview-time]');
  if(scanTime)scanTime.textContent=displayTime(scanTime.dataset.scanPreviewTime);
 };

 function scrollSource(){
  gutter.scrollTop=body.scrollTop;
  ink.scrollTop=body.scrollTop;
  ink.scrollLeft=body.scrollLeft;
 }
 function numberLines(){
  const lines=body.value.split('\n');
  gutter.textContent=lines.map((_,i)=>String(i+1).padStart(2,'0')).join('\n');
  if(kind===1){
   const marks=new Set(lines.map(line=>line.trim().toUpperCase()));
   ink.replaceChildren();
   const fragment=document.createDocumentFragment();
   for(const line of lines){
    const marker=/^\/\/([\w\u3400-\u9fff][\w\u3400-\u9fff .-]*)$/.exec(line.trim());
    const name=marker?.[1].toUpperCase();
    const isEnd=name?.startsWith('END')&&marks.has('//'+name.slice(3));
    if(!name||(!isEnd&&!marks.has('//END'+name))){fragment.append(line+'\n');continue;}
    const span=document.createElement('span');
    span.className=isEnd?'pe-module-end':'pe-module-start';
    span.textContent=line+'\n';
    fragment.append(span);
   }
   ink.append(fragment);
  }else ink.replaceChildren();
  codeSource.classList.toggle('pe-has-ink',kind===1);
  scrollSource();
 }
 body.addEventListener('input',numberLines);
 body.addEventListener('scroll',scrollSource);
 const header=dialog.querySelector('header'),maximize=get('maximize');
 let position=null,drag=null;
 function placeWindow(){
  if(!position||dialog.classList.contains('pe-maximized'))return;
  const rect=dialog.getBoundingClientRect();
  position.x=Math.max(0,Math.min(position.x,innerWidth-rect.width));
  position.y=Math.max(0,Math.min(position.y,innerHeight-rect.height));
  dialog.style.setProperty('--pe-x',position.x+'px');
  dialog.style.setProperty('--pe-y',position.y+'px');
  dialog.classList.add('pe-positioned');
 }
 function toggleSize(){
  const full=dialog.classList.toggle('pe-maximized');
  maximize.textContent=full?'还原':'最大化';maximize.setAttribute('aria-pressed',String(full));
  placeWindow();
 }
 maximize.onclick=toggleSize;
 header.ondblclick=e=>{if(!e.target.closest('button'))toggleSize();};
 header.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button')||dialog.classList.contains('pe-maximized'))return;
  const rect=dialog.getBoundingClientRect();drag={x:e.clientX-rect.left,y:e.clientY-rect.top};
  header.setPointerCapture(e.pointerId);
 };
 header.onpointermove=e=>{
  if(!drag||!header.hasPointerCapture(e.pointerId))return;
  position={x:e.clientX-drag.x,y:e.clientY-drag.y};placeWindow();
 };
 header.onlostpointercapture=()=>{drag=null;};
 window.addEventListener('resize',placeWindow);
 dialog.addEventListener('close',()=>window.removeEventListener('resize',placeWindow),{once:true});
 const grid=dialog.querySelector('.pe-grid'),split=grid.querySelector('.pe-split');
 const sidebar=grid.querySelector('aside');
 function resizeSidebar(width){
  const min=stepSplit.hidden?.24:.18,max=stepSplit.hidden?.55:.34;
  const ratio=Math.max(min,Math.min(max,width/grid.clientWidth));
  grid.style.setProperty('--pe-sidebar',ratio*100+'%');
  split.setAttribute('aria-valuenow',String(Math.round(ratio*100)));
 }
 split.setAttribute('aria-valuemin','24');
 split.setAttribute('aria-valuemax','55');
 split.setAttribute('aria-valuenow','29');
 let splitterStart=null;
 split.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  splitterStart={x:e.clientX,width:sidebar.getBoundingClientRect().width};
  split.setPointerCapture(e.pointerId);
 };
 split.onpointermove=e=>{
  if(splitterStart&&split.hasPointerCapture(e.pointerId))
   resizeSidebar(splitterStart.width+e.clientX-splitterStart.x);
 };
 split.onlostpointercapture=()=>{splitterStart=null;};
 split.onkeydown=e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();
  resizeSidebar(sidebar.getBoundingClientRect().width+(e.key==='ArrowRight'?20:-20));
 };
 function updateStepSplit(){
  if(stepSplit.hidden||!grid.clientWidth)return;
  stepSplit.setAttribute('aria-valuemin',String(Math.ceil(225/grid.clientWidth*100)));
  stepSplit.setAttribute('aria-valuenow',String(Math.round(rightPanel().offsetWidth/grid.clientWidth*100)));
 }
 function resizeStepPanel(width){
  if(!grid.clientWidth)return;
  const ratio=Math.min(.38,Math.max(225/grid.clientWidth,width/grid.clientWidth));
  grid.style.setProperty('--pe-step-width',ratio*100+'%');
  updateStepSplit();
 }
 stepSplit.setAttribute('aria-controls',stepPanel.id);
 stepSplit.setAttribute('aria-valuemax','38');
 let stepDrag=null;
 stepSplit.onpointerdown=event=>{
  if(!event.isPrimary||event.button!==0)return;
  stepDrag={x:event.clientX,width:rightPanel().getBoundingClientRect().width};
  stepSplit.setPointerCapture(event.pointerId);
 };
 stepSplit.onpointermove=event=>{
  if(stepDrag&&stepSplit.hasPointerCapture(event.pointerId))
   resizeStepPanel(stepDrag.width+stepDrag.x-event.clientX);
 };
 stepSplit.onlostpointercapture=()=>{stepDrag=null;};
 stepSplit.onkeydown=event=>{
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();
  resizeStepPanel(rightPanel().getBoundingClientRect().width+(event.key==='ArrowLeft'?20:-20));
 };
 const stepSizeObserver=new ResizeObserver(updateStepSplit);
 stepSizeObserver.observe(stepPanel);
 stepSizeObserver.observe(codePanel);
 dialog.addEventListener('close',()=>stepSizeObserver.disconnect(),{once:true});
 const items=()=>tables[kind].filter(row=>row[0]===product);
 const refs=text=>text.split(/[;；]/).map(s=>s.trim()).filter(Boolean);
 const note=text=>msg.textContent=text;
 const discard=()=>!dirty||ElecConfirm('本次修改还没有保存。放弃后，这些修改将丢失。',{
  title:'放弃未保存的更改？',cancel:'继续编辑',submit:'放弃更改',danger:true
 });
 function button(parent,label,fn,active=false){const el=document.createElement('button');el.textContent=label;el.onclick=fn;el.setAttribute('aria-pressed',String(active));parent.append(el);return el;}
 function action(id,fn){get(id).onclick=async()=>{if(busy)return;try{await fn();}catch(e){note(e.message);}};}
 let parameterDraft=[];
 function codeDefinitions(){
  return ElecCode.definitions(body.value,JSON.stringify(parameterDraft),get('hex').value.trim().toUpperCase());
 }
 function drawParameters(){
  const details=get('parameters'),content=details.querySelector('div');
  if(kind!==1){details.hidden=true;return;}
  let parsed;
  try{parsed=codeDefinitions();}catch(e){note(e.message);return;}
  const axes=parsed.flatMap(d=>Object.entries(d.values).map(([key,config])=>({module:d.module,key,config})));
  const scoped=ElecCode.isScoped(ElecCode.parse(body.value));
  details.hidden=!axes.length;get('noParameters').hidden=!!axes.length;get('hexLabel').hidden=true;
  content.replaceChildren();
  for(const {module,key,config} of axes){
   const row=document.createElement('label'),value=document.createElement('input'),options=document.createElement('input');
   row.append(module+' / '+key+' ',value,options);value.value=config.value;
   value.placeholder='默认值（HEX）';value.maxLength=2;value.setAttribute('aria-label',module+' / '+key+' 默认值');
   options.value=config.options.join(', ');options.placeholder='允许档位，例如 00, 30, 20';
   options.setAttribute('aria-label',module+' / '+key+' 档位');
   function update(){
    let group=parameterDraft.find(d=>d.module===module);
    if(!group){group={module,values:Object.create(null)};parameterDraft.push(group);}
    group.values[key]={value:value.value.trim().toUpperCase(),options:options.value.split(/[\s,，]+/).filter(Boolean).map(v=>v.toUpperCase().padStart(2,'0'))};
    if(!scoped&&axes.length===1)get('hex').value=value.value;
   }
   value.oninput=options.oninput=update;content.append(row);
  }
 }
 function current(){
  const row=[product,get('name').value.trim(),kind===1?get('hex').value.trim().toUpperCase():[...get('refs').querySelectorAll(':checked')].map(el=>el.value).join('; '),body.value];
  if(kind===1&&parameterDraft.length)row.push(JSON.stringify(codeDefinitions()));
  return row;
 }
 function showRecipeView(view){
  closeStepMenu();
  recipeView=view;
  const isRecipe=kind===2,table=isRecipe&&view==='table';
  get('recipeViews').hidden=!isRecipe;
  get('tableView').setAttribute('aria-pressed',String(table));
  get('sourceView').setAttribute('aria-pressed',String(isRecipe&&!table));
  get('heading').hidden=isRecipe;
  stepSheet.hidden=!table;
  codeSource.hidden=table;
  stepPanel.hidden=!table;
  codePanel.hidden=isRecipe;
  stepSplit.hidden=isRecipe&&!table;
  stepSplit.setAttribute('aria-controls',rightPanel().id);
  stepSplit.setAttribute('aria-label',isRecipe?'调整步骤参数宽度':'调整 Code 参数宽度');
  updateStepSplit();
  split.setAttribute('aria-valuemin',stepSplit.hidden?'24':'18');
  split.setAttribute('aria-valuemax',stepSplit.hidden?'55':'34');
  split.setAttribute('aria-valuenow',String(Math.round(sidebar.offsetWidth/grid.clientWidth*100)));
  get('recipeTools').hidden=!table;
  if(table)showSelectedParameters();
  else scrollSource();
 }
 function bestVcomText(enabled){return enabled?'下发最佳 Vcom':'保留最后测点的 Vcom';}
 function scanWritebackText(scan){
  const axes=scan?.settings?.axes?.filter(axis=>axis.selected);
  if(scan?.metric!=='Flicker'||!axes?.some(axis=>!axis.gray&&axis.block.toUpperCase()==='VCOM'))return '';
  if(axes.length===1)return bestVcomText(scan.applyBest===true);
  return scan.applyBest?'下发 Flicker 最佳整组参数':'保留最后测点的整组参数';
 }
 function describeStep(line){
  const step=ElecCode.readStep(line);
  if(step&&Array.isArray(step.modules)&&Array.isArray(step.values)){
   const type=step.metric==='-'?'下发 Code':'参数扫描';
   const subject=[...step.modules,...(step.gray!=='-'?['图案灰阶']:[])].join(' + ');
   const setting=scanWritebackText(step);
   return [type,step.metric==='-'?subject:[subject,step.values.length+' 点',step.metric,displayTime(step.time),setting].filter(Boolean).join(' · ')];
  }
  const [name,...args]=line.trim().split(/\s+/);
  if(name==='DelayMs')return ['延时',displayTime(args[0])];
  if(name==='Delay')return ['延时',displayTime(Number(args[0])*1000)];
  if(name==='Goto')return ['Goto · 跳转','第 '+args[0]+' 步 · 重复 '+args[1]+' 次'];
  if(name==='Lv'||name==='Flicker')return [name==='Lv'?'Lv · 测亮度':'Flicker · 测闪烁','测量一次'];
  if(name==='Position')return ['Position · 移动位置','运行时提示移动位置'];
  if(name==='Pattern')return ['图案',args.join(' ')];
  if(name==='MultiScan'&&args.length>=5)return ['多参数扫描',[args[3],args[4].split(';').length+' 点',args[1],displayTime(args[0])].join(' · ')];
  if(/^(CKH|CKV|VGH|VGL|VCOM)$/i.test(name)&&args.length>=4){
   const summary=args[0]+' → '+args[1]+' · 步长 '+args[2]+' · '+displayTime(args[3]);
   return [name+' 单参数扫描',name.toUpperCase()==='VCOM'?summary+' · '+bestVcomText(args[4]?.toLowerCase()==='true'):summary];
  }
  return [name,args.join(' ')];
 }
 const ordinaryTypes=new Set(['Pattern','DownLoad','Read','Save','Goto','Lv','Flicker','DelayMs','Delay','Position','CKH','CKV','VGH','VGL','VCOM']);
 function previewTable(title,labels,rows){
  const wrap=document.createElement('div'),table=document.createElement('table');
  wrap.className='pe-point-preview';wrap.tabIndex=0;wrap.setAttribute('aria-label',title);
  const header=table.createTHead().insertRow();
  for(const name of labels){
   const cell=document.createElement('th');cell.scope='col';cell.textContent=name;header.append(cell);
  }
  const body=table.createTBody();
  for(const values of rows){
   const row=body.insertRow();
   for(const value of values)row.insertCell().textContent=value;
  }
  wrap.append(table);
  return wrap;
 }
 function showPointPreview(fields,line){
  const points=ElecCode.pointData(line);
  if(!points)return;
  const heading=document.createElement('strong');
  heading.textContent='测点表 · '+points.rows.length+' 点';
  fields.append(heading,previewTable('扫描测点预览',['测点',...points.labels],points.rows.map((values,i)=>[i+1,...values])));
 }
 function showScanConfig(fields,scan,legacy){
  const settings=scan?.settings;
  const configuration=settings?.mode||legacy?.mode;
  const mode=configuration==='自动遍历'?'指定组合':configuration;
  const pattern=(scan&&scan.gray!=='-'||legacy?.axes.some(axis=>axis.endsWith('灰阶')))?(settings?.pattern||legacy?.pattern):'';
  const time=scan?.time??legacy.delay;
  const metric=scan?.metric??legacy.metric;
  const rows=[
   ['步骤',scan?.modules?.length?scan.modules.join(' + '):'参数扫描',''],
   ['测量',metric==='Lv'?'亮度 Lv':metric,''],
   ['Step Time',displayTime(time),'']
  ];
  const writeback=scanWritebackText(scan);
  if(writeback)rows.push(['扫描结束',writeback,'']);
  if(mode)rows.push(['配置方式',mode,'']);
  if(pattern)rows.push(['图案',pattern,'']);
  const axes=settings?.axes?.filter(axis=>axis.selected)||[];
  const active=new Set(axes.map(axis=>axis.gray?'灰阶':axis.block+'/'+axis.name));
  const parameterTables=mode==='分段扫描'&&settings?.segments?.length?settings.segments:[axes];
  parameterTables.forEach((table,index)=>{
   const tableMode=Array.isArray(table)?(mode==='分段扫描'?'按行嵌套':mode):table.mode;
   const parameters=tableMode==='指定组合'?axes:Array.isArray(table)?table:table.axes;
   if(mode==='分段扫描')rows.push(['参数表 '+(index+1),tableMode,'']);
   for(const axis of parameters){
    const name=axis.gray?'灰阶':axis.block+'/'+axis.name;
    let value=axis.start+' → '+axis.end+' · 步长 '+axis.step;
    if(axis.kind==='固定')value=axis.start;
    if(axis.kind==='序列')value=axis.sequence;
    const specified=tableMode==='指定组合';
    const relative=axis.kind==='相对增减';
    rows.push([name,specified?'指定组合':relative?'扫描':axis.kind,specified||relative?'见测点表':value]);
   }
  });
  for(const [i,name] of (scan?.labels??legacy?.axes??[]).entries()){
   if(active.has(name))continue;
   const values=scan?.values?.map(point=>point.slice(i*2,i*2+2));
   const fixed=values?.length&&values.every(value=>value===values[0]);
   rows.push([name,fixed?'固定值':'见测点表',fixed?values[0]:'']);
  }
  const title=document.createElement('strong');title.textContent='配置表';
  const table=previewTable('扫描配置表',['项目 / 参数','方式 / 值','设置'],rows);
  table.classList.add('pe-scan-config');
  table.querySelector('tbody').rows[2].cells[1].dataset.scanPreviewTime=time;
  fields.append(title,table);
 }
 function showSelectedParameters(){
  const fields=get('ordinaryStep');
  const line=body.value.split('\n')[selectedStep]?.trim();
  const type=line?.split(/\s+/)[0];
  if(type&&ordinaryTypes.has(type)){
   configureOrdinaryStep(type,selectedStep);
   showPointPreview(fields,line);
   return;
  }
  const hint=document.createElement('p');
  hint.textContent=line?describeStep(line).join(' · '):'选择步骤，或添加一个新步骤。';
  fields.replaceChildren(hint);
  if(line){
   const scan=ElecCode.readStep(line);
   const legacy=ElecCode.readLegacyScan(line);
   if(scan&&scan.metric!=='-'||legacy){
    fields.replaceChildren();
    showScanConfig(fields,scan,legacy);
   }
   const edit=document.createElement('button');
   edit.textContent=ElecCode.readStep(line)?'打开参数设置':'定位原文';
   edit.onclick=editSelectedStep;
   fields.append(edit);
   showPointPreview(fields,line);
  }
 }
 function editSelectedStep(){
  const lines=body.value.split('\n');
  const line=lines[selectedStep];
  if(!line?.trim())return;
  if(ElecCode.readStep(line))configureStep('multi',selectedStep);
  else if(ordinaryTypes.has(line.trim().split(/\s+/)[0]))showSelectedParameters();
  else{
   showRecipeView('source');
   const start=lines.slice(0,selectedStep).reduce((offset,text)=>offset+text.length+1,0);
   body.focus();
   body.setSelectionRange(start,start+line.length);
   body.scrollTop=Math.max(0,(selectedStep-2)*parseFloat(getComputedStyle(body).lineHeight));
  }
 }
 function selectOnlyStep(index){
  selectedStep=selectionAnchor=index;
  selectedSteps=new Set(index<0?[]:[index]);
 }
 function resetStepClipboard(){
  selectOnlyStep(-1);
  stepKeys=[];
  copiedSteps=[];
  closeStepMenu();
 }
 function stepKey(index){
  return stepKeys[index]??=Symbol();
 }
 function selectTableStep(index,event){
  if(event?.shiftKey&&selectionAnchor>=0){
   const first=Math.min(selectionAnchor,index),last=Math.max(selectionAnchor,index);
   selectedSteps=new Set(body.value.split('\n').flatMap((line,i)=>line.trim()&&i>=first&&i<=last?[i]:[]));
  }else if(event?.ctrlKey||event?.metaKey){
   if(selectedSteps.has(index))selectedSteps.delete(index);
   else selectedSteps.add(index);
   selectionAnchor=index;
  }else{
   selectOnlyStep(index);
  }
  selectedStep=selectedSteps.has(index)?index:[...selectedSteps].at(-1)??-1;
  get('newStepType').value='';
  for(const row of stepSheet.querySelectorAll('tbody tr'))
   row.classList.toggle('selected',selectedSteps.has(Number(row.dataset.stepIndex)));
  updateStepActions();showSelectedParameters();
 }
 function jumpReference(text){
  return /^(\s*Goto[ \t]+)([0-9]+)(?=[ \t])/i.exec(text);
 }
 function copySteps(){
  const rows=stepRows();
  const chosen=[...selectedSteps].sort((a,b)=>a-b);
  if(!chosen.length)return;
  copiedSteps=chosen.map(index=>{
   const row=rows[index];
   const jump=jumpReference(row.text);
   const target=jump?Number(jump[2])-1:-1;
   const targetKey=target>=0&&target<index&&rows[target]?.text.trim()?rows[target].key:null;
   return {text:row.text,key:row.key,targetKey};
  });
  note('已复制 '+copiedSteps.length+' 步');
 }
 function pasteSteps(){
  if(!copiedSteps.length)return;
  const index=insertionIndex();
  const rows=body.value?stepRows():[];
  const newKeys=new Map(copiedSteps.map(step=>[step.key,Symbol()]));
  const additions=copiedSteps.map(step=>({text:step.text,original:null,key:newKeys.get(step.key),
   jumpTo:newKeys.get(step.targetKey)??step.targetKey}));
  rows.splice(index,0,...additions);
  if(!applyStepOrder(rows))return;
  selectedSteps=new Set(additions.map((_,offset)=>index+offset));
  selectionAnchor=index;selectedStep=index+additions.length-1;
  refreshSteps();
  stepSheet.querySelector('[data-step-index="'+selectedStep+'"]')?.focus();
  note('已粘贴 '+additions.length+' 步');
 }
 function closeStepMenu(){
  stepMenu.hidden=true;
 }
 function openStepMenu(x,y){
  copyStepButton.disabled=!selectedSteps.size;
  pasteStepButton.disabled=!copiedSteps.length;
  stepMenu.hidden=false;
  stepMenu.style.left=Math.max(0,Math.min(x,innerWidth-stepMenu.offsetWidth-8))+'px';
  stepMenu.style.top=Math.max(0,Math.min(y,innerHeight-stepMenu.offsetHeight-8))+'px';
  (copyStepButton.disabled?pasteStepButton:copyStepButton).focus();
 }
 const stepMenu=document.createElement('div');
 stepMenu.className='pe-step-context';
 stepMenu.hidden=true;
 stepMenu.setAttribute('role','menu');
 stepMenu.setAttribute('aria-label','步骤操作');
 function stepMenuAction(label,handler){
  const item=document.createElement('button');
  item.type='button';item.textContent=label;item.setAttribute('role','menuitem');
  item.onclick=()=>{
   closeStepMenu();
   stepSheet.querySelector('[data-step-index="'+selectedStep+'"]')?.focus();
   handler();
  };
  stepMenu.append(item);
  return item;
 }
 const copyStepButton=stepMenuAction('复制步骤',copySteps);
 const pasteStepButton=stepMenuAction('粘贴步骤',pasteSteps);
 dialog.append(stepMenu);
 dialog.addEventListener('pointerdown',event=>{if(!stepMenu.contains(event.target))closeStepMenu();});
 stepMenu.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
   event.preventDefault();event.stopPropagation();closeStepMenu();
   stepSheet.querySelector('[data-step-index="'+selectedStep+'"]')?.focus();
  }else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
   event.preventDefault();
   const other=document.activeElement===copyStepButton?pasteStepButton:copyStepButton;
   if(!other.disabled)other.focus();
  }
 });
 stepSheet.addEventListener('contextmenu',event=>{
  if(busy||!(event.target instanceof HTMLElement))return;
  const row=event.target.closest('tbody tr');
  if(!row)return;
  event.preventDefault();window.getSelection()?.removeAllRanges();
  const index=Number(row.dataset.stepIndex);
  if(!selectedSteps.has(index))selectTableStep(index);
  else{selectedStep=index;updateStepActions();showSelectedParameters();}
  openStepMenu(event.clientX,event.clientY);
 });
 stepSheet.addEventListener('keydown',event=>{
  if(busy)return;
  if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'){
   const row=event.target.closest('tbody tr');
   if(!row)return;
   event.preventDefault();
   const index=Number(row.dataset.stepIndex);
   if(!selectedSteps.has(index))selectTableStep(index);
   else{selectedStep=index;updateStepActions();showSelectedParameters();}
   const box=row.getBoundingClientRect();openStepMenu(box.left+16,box.bottom);
  }else if((event.ctrlKey||event.metaKey)&&!event.altKey){
   const key=event.key.toLowerCase();
   if(key==='c'){event.preventDefault();copySteps();}
   if(key==='v'){event.preventDefault();pasteSteps();}
  }
 });
 function recipeSteps(){
  if(kind!==2)return;
  const tbody=stepSheet.querySelector('tbody');
  tbody.replaceChildren();
  const lines=body.value.split('\n');
  if(!lines[selectedStep]?.trim())selectOnlyStep(-1);
  for(const [index,line] of lines.entries()){
   if(!line.trim())continue;
   const row=tbody.insertRow();
   row.tabIndex=0;
   row.dataset.stepIndex=index;
   row.classList.toggle('selected',selectedSteps.has(index));
   for(const text of [String(index+1),...describeStep(line)])row.insertCell().textContent=text;
   row.onclick=event=>selectTableStep(index,event);
   row.ondblclick=event=>{
    if(event.shiftKey||event.ctrlKey||event.metaKey)return;
    selectTableStep(index);editSelectedStep();
   };
   row.onkeydown=event=>{
    if(event.key==='Enter'){event.preventDefault();selectTableStep(index);editSelectedStep();}
    else if(event.key===' '){event.preventDefault();selectTableStep(index,event);}
   };
  }
  updateStepActions();
 }
 function neighboringStep(direction){
  const lines=body.value.split('\n');
  for(let i=selectedStep+direction;i>=0&&i<lines.length;i+=direction)if(lines[i].trim())return i;
  return -1;
 }
 function updateStepActions(){
  get('moveStepUp').disabled=selectedStep<0||neighboringStep(-1)<0;
  get('moveStepDown').disabled=selectedStep<0||neighboringStep(1)<0;
  get('insertHint').textContent=selectedStep<0?'添加到配方末尾':'新步骤插在第 '+(selectedStep+1)+' 步之后';
 }
 function applyStepOrder(rows){
  const positions=new Map(rows.map((row,i)=>[row.original,i]));
  const keyPositions=new Map(rows.map((row,i)=>[row.key,i]));
  for(const [i,row] of rows.entries()){
   const target=jumpReference(row.text);
   if(!target)continue;
   const copied='jumpTo' in row;
   let next;
   if(copied)next=row.jumpTo?keyPositions.get(row.jumpTo):undefined;
   else{
    const originalTarget=Number(target[2])-1;
    if(row.original===null||originalTarget<0||originalTarget>=row.original)continue;
    next=positions.get(originalTarget);
   }
   if(next===undefined||next>=i){
    note('此操作会让 Goto 找不到前面的目标步骤，请调整粘贴位置或先修改跳转目标。');
    return false;
   }
   row.text=target[1]+(next+1)+row.text.slice(target[0].length);
  }
  body.value=rows.map(row=>row.text).join('\n');
  stepKeys=rows.map(row=>row.key??Symbol());
  return true;
 }
 function stepRows(){
  return body.value.split('\n').map((text,original)=>({text,original,key:stepKey(original)}));
 }
 function refreshSteps(){
  dirty=true;numberLines();recipeSteps();showRecipeView('table');note('');
 }
 function moveStep(direction){
  const next=neighboringStep(direction);
  if(selectedStep<0||next<0)return;
  const rows=stepRows();
  [rows[selectedStep],rows[next]]=[rows[next],rows[selectedStep]];
  if(applyStepOrder(rows)){selectOnlyStep(next);refreshSteps();}
 }
 function insertionIndex(){
  return selectedStep<0?body.value.split('\n').findLastIndex(line=>line.trim())+1:selectedStep+1;
 }
 function writeStep(text,index=null){
  if(index===null){
   const rows=body.value?stepRows():[];
   index=insertionIndex();
   rows.splice(index,0,{text,original:null});
   if(!applyStepOrder(rows))return;
  }else{
   const lines=body.value.split('\n');
   lines[index]=text;
   body.value=lines.join('\n');
  }
  selectOnlyStep(index);
  refreshSteps();
 }
 function configureOrdinaryStep(type,index=null){
  const fields=get('ordinaryStep');
  const lines=body.value.split('\n');
  const before=index??insertionIndex();
  const previous=index===null?[]:lines[index].trim().split(/\s+/).slice(1);
  fields.replaceChildren();
  const descriptions={Pattern:'Pattern · 图案',DownLoad:'DownLoad · 原始下发',Read:'Read · 读取代码文件',Save:'Save · 保存结果',Goto:'Goto · 跳转',Lv:'Lv · 亮度',Position:'Position · 移动位置',Flicker:'Flicker · 闪烁',DelayMs:'延时',Delay:'延时'};
  const heading=document.createElement('strong');
  heading.textContent=(index===null?'添加 ':'编辑 ')+(descriptions[type]||type+' 单参数扫描');
  fields.append(heading);
  const input=(tag,label)=>{
   const field=document.createElement('label'),control=document.createElement(tag);
   control.setAttribute('aria-label',label);
   field.append(label,control);fields.append(field);
   return control;
  };
  const number=(label,min,max,value)=>{
   const control=input('input',label);
   control.type='number';control.min=min;control.max=max;control.step='1';
   control.required=true;control.value=value;return control;
  };
  const duration=(label,max,quantum,milliseconds)=>{
   const control=number(label,0,max,'');
   control.dataset.timeLabel=label;
   control.dataset.maximum=max;
   control.dataset.quantum=quantum;
   updateTimeField(control,milliseconds);
   return control;
  };
  const readTime=control=>Math.round(Number(control.value)*timeFactor());
  const hint=text=>{const p=document.createElement('p');p.textContent=text;fields.append(p);};
  const actions=document.createElement('div');actions.className='pe-step-actions';
  function applyStep(text){
   writeStep(text,index);
   get('newStepType').value='';note('');
  }
  function addApply(callback){
   const apply=document.createElement('button');apply.className='primary';
   apply.textContent=index===null?'添加到配方':'应用到当前步骤';apply.onclick=callback;
   actions.append(apply);fields.append(actions);
  }
  if(['Pattern','DownLoad','Read','Save'].includes(type)){
   const title=document.createElement('strong');title.textContent='附加参数';fields.append(title);
   if(type==='Pattern'){
    const presets=window.ElecRecipePatternPresets||[];
    const preset=input('select','图案预设');
    preset.append(new Option('自定义指令',''),...presets.map(row=>new Option(row.name,row.id)));
    const raw=input('input','图案指令（HEX）');
    const normalize=value=>value.trim().replace(/\s+/g,' ').toUpperCase();
    raw.value=previous.join(' ');
    preset.value=presets.find(row=>row.code===normalize(raw.value))?.id||'';
    const channels=document.createElement('div');channels.className='pe-pattern-channels';fields.append(channels);
    function showChannels(){
     const [kind,id,...values]=normalize(raw.value).split(' ');
     const labels=kind==='00'&&id==='00'?['R','G','B']:kind==='01'?['灰阶 / 背景']:kind==='02'?['参数 1','参数 2']:[];
     channels.replaceChildren();
     labels.forEach((label,index)=>{
      const field=document.createElement('label'),value=document.createElement('input');
      value.maxLength=2;value.value=values[index]||'';
      value.oninput=()=>{values[index]=value.value.toUpperCase();raw.value=[kind,id,...values].join(' ');};
      field.append(label,value);channels.append(field);
     });
    }
    preset.onchange=()=>{const row=presets.find(item=>item.id===preset.value);if(row)raw.value=row.code;showChannels();};
    raw.oninput=()=>{preset.value=presets.find(row=>row.code===normalize(raw.value))?.id||'';showChannels();};
    showChannels();
    addApply(()=>{
     const code=normalize(raw.value),parts=code.split(' ');
     const counts={'00':5,'01':3,'02':4,'03':2};
     if(counts[parts[0]]!==parts.length||parts.some(v=>!/^[0-9A-F]{2}$/.test(v))){note('请填写完整的 Pattern 十六进制参数。');return;}
     applyStep('Pattern '+code);
    });
    return;
   }
   const raw=input('input',type==='DownLoad'?'下发内容（HEX）':type==='Read'?'代码文件路径':'结果保存目录');
   raw.value=previous.join(' ');
   if(type==='Read'||type==='Save'){
    const browse=document.createElement('button');browse.textContent=type==='Save'?'选择目录':'选择文件';
    browse.onclick=async()=>{
     try{const reply=await native('recipe.browse',{scope:type==='Save'?'save':'read'});if(reply.path)raw.value=reply.path;}
     catch(error){note(error.message);}
    };
    fields.append(browse);
   }
   addApply(()=>{
    let value=raw.value.trim();
    if(type==='DownLoad'){
     value=value.replace(/\s+/g,'').toUpperCase();
     if(!/^(?:[0-9A-F]{2})+$/.test(value)){note('请输入完整的 HEX 字节。');return;}
    }else if(!value||/[\r\n]/.test(value)){note('请填写有效路径。');return;}
    applyStep(type+' '+value);
   });
   return;
  }
  if(type==='Lv'||type==='Flicker'||type==='Position'){
   hint(type==='Position'?'运行到此处时，提示操作员移动位置。':'运行到此处时，测量一次'+(type==='Lv'?'亮度。':'闪烁。'));
   if(index===null)addApply(()=>applyStep(type));
   return;
  }
  if(type==='Goto'){
   const target=input('select','跳到步骤');
   target.append(...lines.slice(0,before).flatMap((line,i)=>line.trim()?[new Option((i+1)+' · '+describeStep(line)[0],String(i+1))]:[]));
   if(previous[0])target.value=previous[0];
   const amount=number('重复次数',0,3000,previous[1]??'1');
   if(!target.options.length){hint('请先添加一个步骤，Goto 需要指向前面的步骤。');amount.disabled=true;return;}
   addApply(()=>{
    if(!amount.reportValidity())return;
    if(!target.value){note('请选择当前步骤之前的跳转目标。');return;}
    applyStep('Goto '+target.value+' '+Number(amount.value));
   });
   return;
  }
  if(type==='DelayMs'||type==='Delay'){
   const ms=type==='DelayMs';
   const quantum=ms?1:1000;
   const amount=duration('延时',ms?1000000:32767000,quantum,Number(previous[0]??'300')*quantum);
   addApply(()=>{if(amount.reportValidity())applyStep(type+' '+readTime(amount)/quantum);});
   return;
  }
  hint('模块 '+type+' · 参数 '+type);
  const values=['起始（HEX）','结束（HEX）','步长（HEX）'].map((label,i)=>{
   const control=input('input',label);control.value=previous[i]??'';
   control.required=true;control.pattern='[0-9A-Fa-f]{1,2}';control.maxLength=2;return control;
  });
  const delay=duration('Step Time',32767,1,Number(previous[3]??'300'));
  const isVcom=type.toUpperCase()==='VCOM';
  hint(isVcom?'测量 · Flicker':'测量 · 亮度 Lv');
  let applyBest;
  if(isVcom){
   applyBest=input('input','扫描后下发最佳Vcom');
   applyBest.type='checkbox';
   applyBest.style.width='auto';
   applyBest.checked=previous[4]?.toLowerCase()==='true';
  }
  addApply(()=>{
   if(![...values,delay].every(control=>control.reportValidity()))return;
   if(parseInt(values[2].value,16)===0){note('步长必须大于 0。');return;}
   applyStep([type,...values.map(control=>control.value.toUpperCase()),String(readTime(delay)),...(isVcom?[String(applyBest.checked)]:previous.slice(4))].join(' '));
  });
 }
 function configureStep(mode,index=null){
  const lines=body.value.split('\n');
  const saved=index===null?null:ElecCode.readStep(lines[index]);
  const chosen=[...get('refs').querySelectorAll(':checked')].map(el=>el.value);
  const code=tables[1].filter(row=>row[0]===product&&chosen.includes(row[1]));
  const script=api.combine(code);
  window.openVariableScan({kind:saved?.metric==='-'?'send':mode,saved,product,timeUnit,script:saved?.settings?.script??script,
   definitions:saved?.settings?.definitions??code.flatMap(row=>ElecCode.definitions(row[3],row[4],row[2])),
   save:text=>{
    writeStep(text,index);
   }});
 }
 function draw(row){
  get('name').value=row[1];get('hex').value=kind===1?row[2]:'';body.value=row[3];parameterDraft=kind===1&&row[4]?JSON.parse(row[4]):[];numberLines();drawParameters();get('recipeTools').hidden=kind!==2;get('newStepType').value='';resetStepClipboard();recipeSteps();showRecipeView(recipeView);
  const refBox=get('refs');refBox.replaceChildren();
  if(kind===2){
   refBox.append('引用的 Code ');
   for(const item of tables[1].filter(r=>r[0]===product)){
    const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.value=item[1];box.checked=refs(row[2]).includes(item[1]);label.append(box,item[1]);refBox.append(label);
   }
  }
 }
 function list(){const box=get('list');box.replaceChildren();
  for(const row of items().filter(r=>r[1].toLowerCase().includes(search.value.toLowerCase()))){
   const item=button(box,row[1],async()=>{if(await discard())show(row);},row[1]===original);
   const icon=document.createElement('span');
   icon.className=kind===1?'pe-list-icon pe-list-code':'pe-list-icon pe-list-recipe';
   icon.setAttribute('aria-hidden','true');
   item.prepend(icon);
  }
 }
 function show(row){
  select.replaceChildren(...tables[0].map(([name])=>new Option(name,name)));select.value=product;
  get('codes').setAttribute('aria-pressed',String(kind===1));get('recipes').setAttribute('aria-pressed',String(kind===2));
  const type=kind===1?'Code':'Recipe';search.placeholder='搜索 '+type;get('title').textContent=(row?'编辑 ':'新建 ')+type;get('add').textContent='＋ 新建 '+type;get('save').textContent='保存 '+type;
  get('heading').textContent=kind===1?'脚本原文':'Recipe 原文';get('hexLabel').hidden=kind!==1;get('copy').hidden=kind!==2;
  original=row?.[1]||'';drafts=[];get('chunks').replaceChildren();dirty=false;note('');
  draw(row||[product,'','','']);list();get('delete').disabled=!original;get('drop').disabled=!product;
  dialog.querySelector('main').inert=!product;get('add').disabled=!product;get('templates').hidden=kind!==2;
 }
 let chunk=0;
 function batch(rows){
  drafts=rows;chunk=0;original='';dirty=true;draw(rows[0]);get('delete').disabled=true;
  const box=get('chunks');box.replaceChildren();box.append('已识别 '+rows.length+' 项 ');
  rows.forEach((r,i)=>button(box,r[1],()=>{drafts[chunk]=current();chunk=i;draw(drafts[i]);[...box.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));},i===0));
  get('save').textContent='保存 '+rows.length+' 项';
 }
 function blocks(text){
  const lines=text.replace(/\r\n?/g,'\n').split('\n'),rows=[];let name='',begin=0,outside=false;
  for(const [i,line] of lines.entries()){
   const mark=line.trim().match(/^\/\/(END)?(CKH|CKV|VGH|VGL|VCOM|EQ)$/i);
   if(!mark){if(!name&&line.trim())outside=true;continue;}
   const key=mark[2].toUpperCase();
   if(mark[1]){
    if(name!==key)throw Error('第 '+(i+1)+' 行结束标记不匹配。');
    rows.push([product,key,'',lines.slice(begin,i+1).join('\n')]);name='';
   }else{if(name)throw Error(name+' 缺少结束标记。');name=key;begin=i;}
  }
  if(name)throw Error(name+' 缺少结束标记。');
  if(outside&&rows.length>1)throw Error('段外还有脚本，请先核对。');
  return outside?[]:rows;
 }
 function recipeRows(text){
  // Spreadsheet TSV allows quoted cells with embedded line breaks and doubled quotes.
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(c==='"'&&(quoted||!cell)){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
   else if(!quoted&&(c==='\t'||c==='\n')){row.push(cell);cell='';if(c==='\n'){rows.push(row);row=[];}}
   else cell+=c;
  }
  row.push(cell);rows.push(row);
  return !quoted&&rows.every(r=>r.length===2&&r.every(s=>s.trim()))?rows.map(([n,b])=>[product,n.trim(),'',b]):[];
 }
 body.onpaste=async e=>{
  const text=e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n').trim();
  try{const rows=kind===1?blocks(text):recipeRows(text);
   if(rows.length>1){e.preventDefault();if(!dirty||await ElecConfirm('用粘贴的内容替换当前草稿？'))batch(rows);}
  }catch(err){note(err.message);}
 };
 async function write(next,nextProduct=product){
  busy=true;dialog.querySelector('.pe-grid').inert=true;dialog.querySelector('.pe-project').inert=true;
  try{await api.save(next,nextProduct);tables=next;product=nextProduct;}
  finally{busy=false;dialog.querySelector('.pe-grid').inert=false;dialog.querySelector('.pe-project').inert=false;}
 }
 function openTemplates(){
  const standard=[
   ['', '亮度 Lv', '', 'DelayMs 300\nLv'],
   ['', '闪烁 Flicker', '', 'DelayMs 300\nFlicker'],
   ['', '纯色灰亮度', '', 'Pattern 00 00 7F 7F 7F\nDelayMs 300\nLv'],
   ['', '定位后测亮度', '', 'Position\nDelayMs 300\nLv']
  ];
  const modal=document.createElement('dialog');
  modal.className='project-editor pe-template-dialog';
  modal.innerHTML='<header><h2>从模板添加 Recipe</h2><button data-close>关闭</button></header><section><label>模板来源 <select></select></label><button data-all>全选可添加项</button><div class="pe-template-list"></div></section><footer><span role="status"></span><button class="primary" data-apply>添加到当前项目</button></footer>';
  const find=selector=>modal.querySelector(selector);
  const source=find('select'),list=find('.pe-template-list'),status=find('[role=status]'),apply=find('[data-apply]');
  const sources=[...new Set(tables[2].map(row=>row[0]))];
  source.append(new Option('基础测试',''),...sources.map(name=>new Option(name,name)));
  const names=new Set(items().map(row=>row[1]));
  const codes=tables[1].filter(row=>row[0]===product);
  const signatures=new Map();
  let choices=[];
  function legacySignature(code){
   if(!code)return '';
   if(!signatures.has(code)){
    let signature='';
    try{
     const {blocks,outside}=ElecCode.parse(code[3]);
     if(!outside.length&&blocks.length&&blocks.every(block=>ElecCode.legacy.test(block.name)
       &&block.parameters.has(block.name.toUpperCase()))){
      signature=JSON.stringify(blocks.map(block=>[block.name.toUpperCase(),[...block.parameters.keys()].sort()]).sort());
     }
    }catch{}
    signatures.set(code,signature);
   }
   return signatures.get(code);
  }
  function dependency(row){
   const lines=row[3].split(/\r?\n/).map(line=>line.trim());
   if(lines.some(line=>/^ScopedScan(?:\s|$)/i.test(line)))
    return {blocked:'含内嵌 Code，请在目标项目重新配置扫描或下发步骤'};
   const sourceCodes=tables[1].filter(code=>code[0]===row[0]);
   const resolved=[],mappings=[],missing=[],ambiguous=[];
   for(const name of refs(row[2])){
    const exact=codes.find(code=>code[1]===name);
    if(exact){resolved.push(exact);continue;}
    const signature=legacySignature(sourceCodes.find(code=>code[1]===name));
    const matches=signature?codes.filter(code=>legacySignature(code)===signature):[];
    if(matches.length===1){
     resolved.push(matches[0]);mappings.push(name+' → '+matches[0][1]);
    }else if(matches.length>1)ambiguous.push(name+'（'+matches.map(code=>code[1]).join('、')+'）');
    else missing.push(name);
   }
   const problems=[];
   if(missing.length)problems.push('缺少 Code：'+missing.join('、'));
   if(ambiguous.length)problems.push('有多个匹配 Code：'+ambiguous.join('、'));
   if(problems.length)return {blocked:problems.join('；')};
   const targetCodes=[...new Set(resolved)];
   const scanned=new Set(lines.flatMap(line=>{
    const legacy=line.match(/^(CKH|CKV|VGH|VGL|VCOM|EQ)\s+\S/i);
    if(legacy)return [legacy[1].toUpperCase()];
    return ElecCode.readLegacyScan(line)?.axes.filter(axis=>ElecCode.legacy.test(axis))||[];
   }));
   let script;
   try{script=api.combine(targetCodes);}
   catch(error){return {blocked:'目标项目 Code 无法合并：'+error.message};}
   if(scanned.size){
    let blocks;
    try{({blocks}=ElecCode.parse(script));}
    catch(error){return {blocked:'目标项目 Code 无法解析：'+error.message};}
    const unresolved=[...scanned].filter(key=>!blocks.some(block=>block.name.toUpperCase()===key&&block.parameters.has(key)));
    if(unresolved.length)return {blocked:'缺少扫描模块或参数：'+unresolved.join('、')};
   }
   return {references:targetCodes.map(code=>code[1]).join('; '),mappings};
  }
  function update(){
   const count=choices.filter(choice=>choice.check.checked).length;
   apply.disabled=!count;
   status.textContent='当前项目：'+product+' · 已选 '+count+' 项';
  }
  function drawTemplates(){
   choices=[];
   list.replaceChildren();
   for(const row of source.value?tables[2].filter(item=>item[0]===source.value):standard){
    const {blocked,references,mappings}=dependency(row),duplicate=names.has(row[1]);
    const entry=document.createElement('div'),check=document.createElement('input'),label=document.createElement('label');
    const name=document.createElement('input'),info=document.createElement('small');
    check.type='checkbox';check.disabled=Boolean(blocked);check.onchange=update;
    label.append(check,row[1]);
    name.value=row[1];name.setAttribute('aria-label',row[1]+' 添加名称');name.disabled=Boolean(blocked);
    const binding=mappings?.length?'匹配 Code：'+mappings.join('、'):references?'引用 Code：'+references:'可直接添加';
    info.textContent=blocked||((duplicate?'同名，改名后可添加 · ':'')+binding);
    entry.append(label,info,name);list.append(entry);
    choices.push({row,check,name,references});
   }
   update();
  }
  source.onchange=drawTemplates;
  find('[data-all]').onclick=()=>{
   choices.forEach(({check,name})=>{check.checked=!check.disabled&&!names.has(name.value.trim());});
   update();
  };
  find('[data-close]').onclick=()=>modal.close();
  modal.onclose=()=>modal.remove();
  apply.onclick=async()=>{
   if(busy)return;
   const next=structuredClone(tables),used=new Set(names),added=[];
   for(const {row,name,references} of choices.filter(choice=>choice.check.checked&&!choice.check.disabled)){
    const value=name.value.trim();
    if(!value||/[;；\r\n]/.test(value)||used.has(value)){
     status.textContent='请填写有效且不重复的名称：'+(value||row[1]);name.focus();return;
    }
    used.add(value);added.push([product,value,references,row[3]]);
   }
   if(!added.length)return;
   next[2].push(...added);
   modal.inert=true;
   try{await write(next);modal.close();show(added[0]);note('已添加 '+added.length+' 个 Recipe 到 '+product);}
   catch(error){status.textContent=error.message;}
   finally{modal.inert=false;}
  };
  modal.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  drawTemplates();
  document.body.append(modal);modal.showModal();
 }
 async function save(asNew){
  const next=structuredClone(tables);
  if(drafts.length)drafts[chunk]=current();
  const rows=drafts.length?drafts:[current()],seen=new Set();
  for(const raw of rows){
   const r=[...raw];
   if(asNew){const name=await ElecPrompt('新测试名称',r[1]);if(!name)return;r[1]=name.trim();}
   if(!r[1]||!r[3].trim()||/[;；\r\n]/.test(r[1]))throw Error('请填写有效名称和原文。');
   if(kind===1){blocks(r[3]);if(r[2]&&!/^[\dA-F]{1,2}$/.test(r[2]))throw Error('默认值请输入 00 到 FF，或留空。');}
   if(seen.has(r[1]))throw Error('本批次名称重复：'+r[1]+'，请逐项命名。');seen.add(r[1]);
   const idx=next[kind].findIndex(x=>x[0]===product&&x[1]===r[1]);
   if(idx>=0&&r[1]!==original||idx>=0&&asNew){if(asNew)throw Error('名称已存在。');if(!await ElecConfirm('替换 '+product+' 中已有的 '+r[1]+'？'))return;}
   if(idx>=0)next[kind][idx]=r;else next[kind].push(r);
   if(original&&!asNew&&original!==r[1]){
    next[kind]=next[kind].filter(x=>x[0]!==product||x[1]!==original);
    if(kind===1)for(const test of next[2].filter(x=>x[0]===product))test[2]=refs(test[2]).map(k=>k===original?r[1]:k).join('; ');
   }
  }
  await write(next);show(items().find(r=>r[1]===[...seen][0]));note('已保存到 '+product);
 }
 async function remove(all){
  const next=structuredClone(tables);
  if(all){
   const count=i=>next[i].filter(r=>r[0]===product).length;
   if(!await ElecConfirm('删除 '+product+' 及其 '+count(1)+' 条 Code、'+count(2)+' 项 Recipe？'))return;
   await write(next.map(t=>t.filter(r=>r[0]!==product)), '');product=tables[0][0]?.[0]||'';
  }else{
   const used=kind===1?next[2].filter(r=>r[0]===product&&refs(r[2]).includes(original)):[];
   if(used.length)throw Error('请先修改引用该 Code 的测试：'+used.map(r=>r[1]).join('、'));
   if(!await ElecConfirm('从 '+product+' 删除 '+original+'？'))return;
   next[kind]=next[kind].filter(r=>r[0]!==product||r[1]!==original);await write(next);
  }
  show(items()[0]);
 }
 async function merge(){
  if(!await discard())return;
  const file=await native('project.pick',{});if(!file.projectJson)return;
  let incoming;try{incoming=api.decode(file.projectJson);}catch(e){throw Error('非有效的项目 Code / Recipe 配置，无法合并。'+e.message);}
  const next=structuredClone(tables),changes=[];
  for(const [p] of incoming[0]){
   if(!next[0].some(r=>r[0]===p)){next[0].push([p]);changes.push('新增产品 '+p);}
   const map=new Map();
   for(const k of [1,2])for(const source of incoming[k].filter(r=>r[0]===p)){
    const r=[...source];if(k===2)r[2]=refs(r[2]).map(ref=>map.get(ref)||ref).join('; ');
    const old=next[k].find(x=>x[0]===p&&x[1]===r[1]);
    if(old){
     if(JSON.stringify(old)===JSON.stringify(r))continue;
     const choice=await ElecPrompt('处理同名项目项','1',p+' / '+r[1]+' 内容不同。输入 1 保留本地，2 使用导入，或输入新名称保留两份。\n本地：'+old.slice(2).join('\n')+'\n导入：'+r.slice(2).join('\n'));
     if(choice===null)return;if(choice==='1')continue;
     if(choice==='2'){old.splice(0,old.length,...r);changes.push('更新 '+p+' / '+r[1]);continue;}
     const name=choice.trim();if(!name||/[;；\n]/.test(name)||next[k].some(x=>x[0]===p&&x[1]===name))throw Error('新名称为空或重复。');
     if(k===1)map.set(r[1],name);r[1]=name;
    }
    next[k].push(r);changes.push('新增 '+p+' / '+r[1]);
   }
  }
  if(!changes.length){note('两个配置内容相同，或已选择保留本地内容。');return;}
  if(!await ElecConfirm('确认将以下改动保存到当前配置？\n'+changes.join('\n')))return;
  await write(next,product||next[0][0]?.[0]||'');show(items()[0]);note('合并完成。');
 }
 select.onchange=async()=>{const target=select.value;select.value=product;if(await discard()){product=target;show(items()[0]);}};
 for(const [id,k] of [['codes',1],['recipes',2]])action(id,async()=>{if(await discard()){kind=k;search.value='';show(items()[0]);}});
 body.addEventListener('input',()=>{drawParameters();if(kind===2){resetStepClipboard();recipeSteps();}});
 get('hex').onchange=()=>{if(!ElecCode.isScoped(ElecCode.parse(body.value))){parameterDraft=[];drawParameters();}};
 action('moveStepUp',()=>moveStep(-1));
 action('moveStepDown',()=>moveStep(1));
 get('newStepType').onchange=event=>{
  const type=event.target.value;
  if(type==='multi'||type==='send'){
   event.target.value='';
   configureStep(type);
  }else if(type)configureOrdinaryStep(type);
  else showSelectedParameters();
 };
 action('tableView',()=>showRecipeView('table'));action('sourceView',()=>showRecipeView('source'));
 codePanel.addEventListener('input',()=>{dirty=true;});
 search.oninput=list;dialog.querySelector('main').oninput=()=>dirty=true;
 action('add',async()=>{if(await discard())show();});
 action('templates',async()=>{if(await discard())openTemplates();});
 action('create',async()=>{if(!await discard())return;const name=(await ElecPrompt('新产品名称'))?.trim();if(!name)return;
  if(tables[0].some(r=>r[0]===name))throw Error('产品名称已存在。');
  const next=structuredClone(tables);next[0].push([name]);await write(next,name);show();});
 action('save',()=>save(false));action('copy',()=>save(true));action('drop',()=>remove(true));action('delete',()=>remove(false));
 action('cancel',()=>show(items().find(r=>r[1]===original)||items()[0]));
 action('format',()=>{body.value=kind===1?window.ElecFormatScript(body.value):body.value.split('\n').map(l=>l.trim().replace(/\s+/g,' ')).join('\n');numberLines();recipeSteps();dirty=true;});
 action('openOther',async()=>{
  get('openOther').closest('details').open=false;
  if(!await discard())return;
  busy=true;
  dialog.querySelector('.pe-grid').inert=true;
  dialog.querySelector('.pe-project').inert=true;
  try{
   const opened=await api.openOther();
   if(!opened)return;
   tables=opened.tables;product=opened.selected;
   dialog.querySelector('.pe-project small').textContent=opened.path;
   search.value='';show(items()[0]);
   note('已打开 '+opened.path);
  }finally{
   busy=false;
   dialog.querySelector('.pe-grid').inert=false;
   dialog.querySelector('.pe-project').inert=false;
  }
 });
 action('merge',merge);action('close',async()=>{if(await discard())dialog.close();});
 dialog.oncancel=async e=>{e.preventDefault();if(!busy&&await discard())dialog.close();};dialog.onclose=()=>dialog.remove();
 dialog.querySelector('small').textContent=api.path||'project-config.json';show(items()[0]);dialog.showModal();
};
