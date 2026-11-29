'use strict';
(()=>{
 const sampleName='示例项目 · 图案灰阶';
 const sampleTest='黑框背景灰阶 · 3 点';
 const sample={script:'// 示例只扫描图案背景灰阶，不写入 GIP Code。',recipe:'MultiScan 300 Lv 01 GRAY 40;80;C0'};
 let catalog={},workbook=false,modules={},sequenceRunning=false,sequenceStopped=false,projectBusy=false;
 const catalogKey='electest.recipe.catalog.v1';
 try{catalog=JSON.parse(localStorage.getItem(catalogKey)||'{}');}catch{}
 const product=document.createElement('select');
 product.setAttribute('aria-label','产品项目');
 product.add(new Option('无项目',''));
 function listProducts(){product.replaceChildren(new Option('无项目',''),...[...new Set([sampleName,...Object.keys(catalog)])].map(name=>new Option(name)));}
 listProducts();
 const top=document.createElement('label');
 top.className='lab-product';top.append(product);
 const file=document.createElement('input');file.type='file';file.accept='.json';file.hidden=true;
 const browse=document.createElement('button');browse.type='button';browse.textContent='导入项目配置';
 browse.onclick=()=>file.click();
 file.onchange=async()=>{
  const selected=file.files[0];file.value='';
  if(!selected||state?.busy||projectBusy||sequenceRunning)return;
  try{
   if(selected.size>4*1024*1024)throw Error('项目配置文件最多 4 MB。');
   const incoming=JSON.parse(await selected.text());
   if(state?.busy)throw Error("请在配方停止后导入项目。");
   const validated=Object.create(null);
   const projects=Object.entries(incoming.products||{});
   if(!projects.length)throw Error('项目配置缺少 products。');
   for(const [name,tests] of projects){
    const mapped=Object.create(null),entries=Object.entries(tests||{});
    if(!name.trim()||!entries.length)throw Error('产品名称或测试项目为空。');
    for(const [title,template] of entries){
     if(!title.trim()||typeof template?.script!=='string'||typeof template.recipe!=='string'||
        !template.script.trim()||!template.recipe.trim())throw Error('项目配置缺少 Code 或 Recipe：'+title);
     mapped[title]={script:template.script,recipe:template.recipe};
    }
    validated[name]=mapped;
   }
   localStorage.setItem(catalogKey,JSON.stringify(validated));catalog=validated;workbook=false;modules={};
   listProducts();loadTests();notify('已导入项目配置。');
  }catch(error){notify(error.message);}
 };
 const excel=document.createElement('button');excel.type='button';excel.textContent='打开项目 Excel';
 excel.onclick=async()=>{
  if(state?.busy||sequenceRunning||projectBusy)return;
  projectBusy=true;updateProjectButtons();
  let opened=false;
  try{
   const reply=await native('project.open',{});if(!reply.projectTables)return;
   opened=true;
   const [products,codes,recipes]=reply.projectTables;
   const entries=Object.create(null),parts=Object.create(null);
   for(const [raw] of products){
    const name=raw.trim();if(!name||Object.hasOwn(entries,name))throw Error('产品名称为空或重复：'+name);
    entries[name]=Object.create(null);parts[name]=Object.create(null);
   }
   for(const [raw,label,value,body] of codes){
    const name=raw.trim(),key=label.trim(),hex=value.trim().toUpperCase();
    if(!parts[name]||!key||Object.hasOwn(parts[name],key)||!body.trim()||(hex&&!/^[0-9A-F]{1,2}$/.test(hex)))throw Error('请核对 Code 表：'+name+' / '+key);
    parts[name][key]={body,hex};
   }
   for(const [raw,title,references,recipe] of recipes){
    const name=raw.trim(),key=title.trim(),refs=references.split(/[;；]/).map(x=>x.trim()).filter(Boolean);
    if(!entries[name]||!key||Object.hasOwn(entries[name],key)||!recipe.trim())throw Error('请核对 Recipe 表：'+name+' / '+key);
    for(const ref of refs)if(!Object.hasOwn(parts[name],ref))throw Error(key+' 引用了找不到的 Code：'+ref);
    entries[name][key]={refs,script:combinedCode(parts[name],refs),recipe:recipe.replace(/\r\n?/g,'\n')};
   }
   catalog=entries;modules=parts;workbook=true;
   listProducts();loadTests();notify('已打开项目 Excel。');
  }catch(e){
   if(opened){catalog={};modules={};workbook=false;listProducts();loadTests();}
   notify(e.message);
  }
  finally{projectBusy=false;updateProjectButtons();}
 };
 top.append(excel,browse,file);
 document.querySelector('.top-right').prepend(top);
 const recipe=document.querySelector('#recipe'),body=recipe.querySelector('.body');
 const workspace=recipe.querySelector('.recipe-workspace');
 const context=document.createElement('div');context.className='lab-context';
 context.innerHTML='<label>测试项目 <select id="lab-test" disabled></select></label><button type="button" id="lab-reload">重新载入测试</button><button type="button" id="lab-sequence">顺序测试</button><button type="button" id="lab-open">添加扫描步骤</button><button type="button" id="lab-project-save" class="primary" disabled>保存到当前测试项目</button><button type="button" id="lab-save-new">另存为新测试</button>';
 recipe.querySelector(".panel-actions").before(context);
 const lab=document.createElement('fieldset');lab.id='recipe-lab';lab.hidden=true;
 lab.innerHTML='<legend>Code参数</legend><div class="lab-tools"><label>测量 <select id="lab-metric"><option>Flicker</option><option value="Lv">亮度</option></select></label><label>Step Time · ms <input id="lab-delay" type="number" min="0" max="1000000" value="300"></label><label>配置方式 <select id="lab-mode"><option>同步步进</option><option>指定组合</option><option>自动遍历</option></select></label><button type="button" id="lab-build">生成测点表</button><button type="button" id="lab-save">保存步骤</button></div><div id="lab-settings"></div><small id="lab-status" role="status"></small>';
 const points=document.createElement('section');points.className='lab-points';points.hidden=true;
 points.innerHTML='<b>当前步骤测点表</b><div id="lab-entry"></div><div id="lab-result"></div><small id="lab-frame"></small>';
 const split=document.createElement('div');split.className='lab-split';split.hidden=true;split.tabIndex=0;split.setAttribute('role','separator');split.setAttribute('aria-label','调整测点表宽度');split.setAttribute('aria-orientation','vertical');
 workspace.append(split,points);
 const test=context.querySelector('#lab-test'),mode=lab.querySelector('#lab-mode'),settings=lab.querySelector('#lab-settings'),result=points.querySelector('#lab-result'),status=lab.querySelector('#lab-status'),entry=points.querySelector('#lab-entry');
 const metric=lab.querySelector('#lab-metric'),delay=lab.querySelector('#lab-delay');
 const stepSettings=body.querySelector('.recipe-settings');
 const extras=body.querySelector('.control-inputs');
 const modes=recipe.querySelector('.recipe-modes');
 const arrangeTools=recipe.querySelector('.recipe-arrange-tools');
 function group(name){
  const box=document.createElement('fieldset');box.className='lab-group';
  const legend=document.createElement('legend');legend.textContent=name;box.append(legend);
  return box;
 }
 const stepGroup=group('步骤参数'),extraGroup=group('附加参数');
 for(const box of [lab,stepGroup,extraGroup]){
  const legend=box.querySelector('legend'),title=legend.textContent;
  const toggle=document.createElement('button');toggle.type='button';
  toggle.className='lab-group-toggle';toggle.textContent=title;toggle.setAttribute('aria-expanded','true');
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(!box.classList.toggle('lab-collapsed')));
  legend.replaceChildren(toggle);
 }
 let current=null;
 function place(){
  const full=recipe.classList.contains('expanded');
  (full?workspace.querySelector('.recipe-workspace-left'):body).prepend(lab);
  if(full){
   workspace.append(points);
   const left=workspace.querySelector('.recipe-workspace-left');
   left.append(stepGroup,extraGroup);stepGroup.append(stepSettings);extraGroup.append(extras);
   arrangeTools?.append(modes);
  }else{
   lab.after(points);stepGroup.remove();extraGroup.remove();
  }
  split.hidden=!full||!current;points.hidden=!current;lab.hidden=!current;
  recipe.classList.toggle('lab-editing',!!current);
 }
 new MutationObserver(()=>{const full=recipe.classList.contains('expanded');if(full!==(points.parentElement===workspace)){if(full&&!current&&!state?.busy)openScan(null);else place();}}).observe(recipe,{attributes:true,attributeFilter:['class']});
 function width(delta){const w=workspace.clientWidth;if(w)workspace.style.setProperty('--lab-points',Math.max(220,Math.min(w*.50,points.offsetWidth+delta))+'px');}
 split.onpointerdown=e=>{if(e.button===0)split.setPointerCapture(e.pointerId);};
 split.onpointermove=e=>{if(split.hasPointerCapture(e.pointerId))width(-e.movementX);};
 split.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();width(e.key==='ArrowLeft'?20:-20);}};
 let rows=[],config={axes:[]},loadedProduct='',loadedTest='',loadedScript='',loadedRecipe='';
 const gip=['CKH','VGH','VGL','VCOM','CKV','EQ'];
 const patterns={'纯色灰':'纯色灰阶','三分之一黑框':'背景灰阶','三分之一白框':'背景灰阶'};
 let pattern='纯色灰';
 function fillAxes(saved){
  axisPicker.replaceChildren();
  const gipBox=document.createElement('div'),patternBox=document.createElement('div');
  gipBox.className=patternBox.className='lab-code-category';
  const gipTitle=document.createElement('b');gipTitle.textContent='GIP Code';gipBox.append(gipTitle);
  const patternTitle=document.createElement('b');patternTitle.textContent='Pattern Code';patternBox.append(patternTitle);
  const select=document.createElement('select');select.setAttribute('aria-label','扫描图案');
  Object.keys(patterns).forEach(name=>select.add(new Option(name)));select.value=pattern;
  patternBox.append(select);
  axisPicker.append(gipBox,patternBox);
  const defaults=saved?.axes||config.axes;
  gip.forEach(axis=>addAxis(axis,gipBox,defaults));
  addAxis(patterns[pattern],patternBox,defaults);
  select.onchange=()=>{

   const checked=activeAxes().filter(axis=>!isGray(axis));
   if(activeAxes().some(isGray))checked.push(patterns[select.value]);
   pattern=select.value;fillAxes({axes:checked});paintSettings();
  };
 }
 const axisPicker=document.createElement('div');axisPicker.className='lab-axes';settings.before(axisPicker);
 function activeAxes(){return [...axisPicker.querySelectorAll('input:checked')].map(e=>e.value);}
 function isGray(axis){return axis.endsWith('灰阶');}
 const format=(axis,n)=>isGray(axis)?String(n):n.toString(16).toUpperCase().padStart(2,'0');
 function parse(axis,value){
  const v=value.trim();
  if(!(isGray(axis)?/^\d{1,3}$/:/^(?:0x)?[\da-f]{1,2}$/i).test(v))throw Error(axis+' 数值格式错误');
  const n=parseInt(v,isGray(axis)?10:16);if(n>255)throw Error(axis+' 超出范围');return n;
 }
 function resetTable(){rows=[];result.replaceChildren();points.querySelector('#lab-frame').textContent='';}
 function paintSettings(){
  resetTable();settings.replaceChildren();entry.replaceChildren();

  const selected=activeAxes();
  if(mode.value==='指定组合'){
   const input=document.createElement('textarea');input.rows=2;
   input.setAttribute('aria-label','指定组合');
   input.placeholder='每行一组，按列用空格、逗号或 Tab 分隔';
   input.value=[0,1,2].map(i=>selected.map(a=>format(a,isGray(a)?64+i*64:1+i)).join('\t')).join('\n');
   input.addEventListener('input',()=>{resetTable();});
   const heading=document.createElement('p');heading.textContent=selected.map(a=>a+(isGray(a)?'（十进制）':'（HEX）')).join(' / ');
   const hint=document.createElement('small');
   hint.textContent='从 Excel 复制数据行并粘贴到这里。每行一个测点，不含表头。支持 Tab、逗号或空格分隔。';
   entry.append(heading,hint,input);return;
  }
  for(const axis of selected){
   const line=document.createElement('div');line.className='lab-axis';
   const title=document.createElement('b');title.textContent=axis+(isGray(axis)?' · DEC':' · HEX');line.append(title);
   for(const [label,value] of [['起始',isGray(axis)?'64':'01'],['结束',isGray(axis)?'192':'03'],['步长',isGray(axis)?'64':'01']]){
    const field=document.createElement('label');field.textContent=label+' ';const input=document.createElement('input');
    input.value=value;input.setAttribute('aria-label',axis+' '+label);input.addEventListener('input',()=>{resetTable();});field.append(input);line.append(field);
   }
   settings.append(line);
  }
 }
 const editor=document.querySelector('#editor');
 const codePicker=document.createElement('button');codePicker.type='button';codePicker.textContent='载入项目 Code';
 document.querySelector('#code .mini-toolbar').prepend(codePicker);
 const reload=context.querySelector('#lab-reload'),sequence=context.querySelector('#lab-sequence');
 const saveNew=context.querySelector('#lab-save-new'),saveCurrent=context.querySelector('#lab-project-save');
 const productTests=()=>catalog[product.value]||(product.value===sampleName?{[sampleTest]:sample}:{});
 let activeRefs=[];
 function moduleAxes(body){
  return [...body.matchAll(/^\s*\/\/(VGH|VGL|VCOM|CKV|CKH|EQ)\s*$/gim)].map(match=>match[1].toUpperCase());
 }
 function combinedCode(parts,refs){
  const axes=new Set(),scripts=[];
  for(const ref of refs){
   const body=parts[ref].body;
   for(const axis of moduleAxes(body)){
    if(axes.has(axis))throw Error('同一脚本中 '+axis+' 只能选一个版本。');
    axes.add(axis);
   }
   scripts.push(body);
  }
  return scripts.join('\n');
 }
 function setScript(script,refs){
  activeRefs=refs||[];editor.value=script;editor.dispatchEvent(new Event('input',{bubbles:true}));
 }
 window.ElecProjectDefaults=()=>{
  if(!activeRefs.length)return {};
  const table=modules[product.value]||{},defaults={};
  for(const axis of gip){
   const matches=activeRefs.filter(key=>Object.hasOwn(table,key)&&moduleAxes(table[key].body).includes(axis));
   const selected=matches.length===1?table[matches[0]]:null;
   if(selected?.hex)defaults[axis]=selected.hex;
  }
  return defaults;
 };
 function updateProjectButtons(){
  const locked=!!state?.busy||sequenceRunning||projectBusy;
  codePicker.disabled=locked||!Object.keys(modules[product.value]||{}).length;
  reload.disabled=locked||!test.value;sequence.disabled=locked||!Object.keys(productTests()).length;
  saveNew.disabled=locked||!workbook||!Object.hasOwn(catalog,product.value);
  saveCurrent.disabled=locked||!loadedTest||product.value!==loadedProduct||test.value!==loadedTest;
  product.disabled=locked;test.disabled=locked||!product.value;excel.disabled=browse.disabled=locked;
 }
 function loadTests(){
  test.replaceChildren(new Option('选择测试项目',''),...Object.keys(productTests()).map(name=>new Option(name)));
  activeRefs=[];updateProjectButtons();current=null;place();resetTable();
 }
 product.onchange=loadTests;loadTests();
 function loadTest(name,warn=true){
  if(!name||state?.busy)return false;
  const template=productTests()[name];if(!template)return false;
  try{compileReadable([{text:template.recipe}]);}catch(e){notify(e.message);return false;}
  if(warn&&(editor.value!==loadedScript||recipeText()!==loadedRecipe)&&(recipeText().trim()||editor.value.trim())
     &&!confirm('载入会替换当前 Code 和配方。继续载入？')){
   test.value=product.value===loadedProduct?loadedTest:'';updateProjectButtons();return false;
  }
  loadedProduct=product.value;loadedTest=test.value=name;
  loadedScript=template.script;loadedRecipe=template.recipe;
  setScript(loadedScript,template.refs);
  renderRichText([{text:loadedRecipe}]);recipeDirty=true;
  closeScan();updateProjectButtons();
  if(document.querySelector('#text-mode').getAttribute('aria-pressed')!=='true')window.ElecNormalizeRecipe();
  loadedRecipe=recipeText();
  const scanLine=loadedRecipe.split('\n').findIndex(line=>parseStep(line));
  if(scanLine>=0){selectedLine=scanLine;openScan(scanLine);renderRecipe();}
  return true;
 }
 test.onchange=()=>{loadTest(test.value);updateProjectButtons();};
 reload.onclick=()=>loadTest(test.value);
 function choose(title){
  const dialog=document.createElement('dialog');dialog.className='lab-choice';
  const heading=document.createElement('h2');heading.textContent=title;
  const list=document.createElement('div'),footer=document.createElement('footer');
  const cancel=document.createElement('button');cancel.textContent='取消';cancel.onclick=()=>dialog.close();
  footer.append(cancel);dialog.append(heading,list,footer);document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});return {dialog,list,footer};
 }
 function addChoice(list,name,checked=false){
  const row=document.createElement('div'),label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.checked=checked;box.value=name;label.append(box,name);row.append(label);list.append(row);return row;
 }
 function actionButton(parent,text,fn){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;parent.append(b);return b;
 }
 const checkedNames=list=>[...list.querySelectorAll('input:checked')].map(box=>box.value);
 function chooseCodes(title,refs,callback){
  const parts=modules[product.value]||{}, {dialog,list,footer}=choose(title);
  Object.keys(parts).forEach(name=>addChoice(list,name,refs.includes(name)));
  actionButton(footer,'全选',()=>list.querySelectorAll('input').forEach(x=>x.checked=true));
  actionButton(footer,'确定',()=>{const keys=checkedNames(list);dialog.close();callback(keys);});
  dialog.showModal();
 }
 codePicker.onclick=()=>chooseCodes('载入项目 Code',activeRefs,keys=>{
  if(!keys.length||state?.busy||sequenceRunning)return;
  if(editor.value.trim()&&!confirm('用选中的 Code 替换脚本编辑区？'))return;
  try{setScript(combinedCode(modules[product.value],keys),keys);}catch(e){notify(e.message);}
 });
 async function saveRecipe(name,append,refs){
  if(state?.busy||sequenceRunning||projectBusy)return;
  const productName=product.value,recipeTextValue=recipeText();
  if(!recipeTextValue.trim()){notify('配方为空。');return;}
  projectBusy=true;updateProjectButtons();
  try{
   const previous=productTests()[name];
   const script=workbook?combinedCode(modules[productName],refs):editor.value;
   if(workbook)await native('project.save',{projectRow:[productName,name,refs.join('; '),recipeTextValue],savePath:append});
   const updated={...catalog,[productName]:{...catalog[productName],[name]:{...previous,script,recipe:recipeTextValue,refs}}};
   if(!workbook)localStorage.setItem(catalogKey,JSON.stringify(updated));
   catalog=updated;
   if(append)test.add(new Option(name));
   loadedProduct=productName;loadedTest=test.value=name;loadedScript=script;loadedRecipe=recipeTextValue;
   updateProjectButtons();notify('已保存到 '+productName+' / '+name);
  }catch(e){notify(e.message);}
  finally{projectBusy=false;updateProjectButtons();}
 }
 saveCurrent.onclick=()=>{
  if(saveCurrent.disabled)return;
  if(!workbook){saveRecipe(loadedTest,false,[]);return;}
  chooseCodes('保存当前测试 · 选择配方引用的 Code',productTests()[loadedTest].refs||[],refs=>saveRecipe(loadedTest,false,refs));
 };
 saveNew.onclick=()=>{
  const name=prompt('新测试名称')?.trim();if(!name)return;
  if(Object.hasOwn(productTests(),name)){notify('测试名称已存在。');return;}
  chooseCodes('另存为 '+name+' · 选择配方引用的 Code',activeRefs,refs=>saveRecipe(name,true,refs));
 };
 function stopSequence(){if(sequenceRunning)sequenceStopped=true;}
 document.querySelector('#native-stop').addEventListener('click',stopSequence);
 sequence.onclick=()=>{
  const key='electest.sequence.v1:'+product.value,available=Object.keys(productTests());
  let saved=[];try{saved=JSON.parse(localStorage.getItem(key)||'[]').filter(name=>available.includes(name));}catch{}
  const {dialog,list,footer}=choose('顺序测试');
  for(const name of new Set([...saved,...available])){
   const row=addChoice(list,name,saved.includes(name));
   const up=actionButton(row,'↑',()=>{if(row.previousElementSibling)row.before(row.previousElementSibling);});
   const down=actionButton(row,'↓',()=>{if(row.nextElementSibling)row.after(row.nextElementSibling);});
   up.setAttribute('aria-label',name+' 上移');down.setAttribute('aria-label',name+' 下移');
  }
  actionButton(footer,'全选',()=>list.querySelectorAll('input').forEach(x=>x.checked=true));
  actionButton(footer,'保存为完整测试',()=>{
   const names=checkedNames(list);if(!names.length){notify('请先选择测试。');return;}
   try{localStorage.setItem(key,JSON.stringify(names));notify('已保存完整测试顺序。');}catch(e){notify(e.message);}
  });
  actionButton(footer,'开始测试',async()=>{
   const names=checkedNames(list);if(!names.length){notify('请先选择测试。');return;}
   if(!state?.serialConnected||!state?.meterConnected){notify('请先连接串口和色度分析仪。');return;}
   dialog.close();if(!loadTest(names[0]))return;
   sequenceRunning=true;sequenceStopped=false;updateProjectButtons();
   try{
    for(const [i,name] of names.entries()){
     if(sequenceStopped)break;
     if(!state?.serialConnected||!state?.meterConnected)throw Error('设备连接已断开。');
     if(i&&!loadTest(name,false))throw Error('无法载入测试：'+name);
     await command('recipe.run');
    }
    notify(sequenceStopped?'顺序测试已停止。':'顺序测试已完成。');
   }catch(e){notify('顺序测试停止：'+e.message);}
   finally{sequenceRunning=false;updateProjectButtons();}
  });
  dialog.showModal();
 };
 function addAxis(axis,parent,defaults){
  const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.value=axis;box.checked=defaults.includes(axis);box.onchange=()=>{paintSettings();};label.append(box,axis);parent.append(label);
 }
 mode.onchange=()=>{paintSettings();};
 function build(){
  const selected=activeAxes();if(!selected.length)throw Error('请至少选择一个扫描参数。');
  if(mode.value==='指定组合'){
   rows=entry.querySelector('textarea').value.trim().split(/\r?\n/).filter(l=>l.trim()).map((line,i)=>{
    const cols=line.trim().split(/[\s,，]+/);if(cols.length!==selected.length)throw Error('第 '+(i+1)+' 行列数与所选参数不一致');
    return cols.map((v,k)=>parse(selected[k],v));
   });
  }else{
   const lists=[...settings.querySelectorAll('.lab-axis')].map((line,i)=>{
    const [start,end,step]=[...line.querySelectorAll('input')].map(input=>parse(selected[i],input.value));
    if(!step)throw Error('步长必须大于 0');
    const direction=start<=end?1:-1;
    return Array.from({length:1+Math.floor(Math.abs(end-start)/step)},(_,j)=>start+j*step*direction);
   });
   if(mode.value==='同步步进'){
    if(lists.some(list=>list.length!==lists[0].length))throw Error('同步步进要求各轴档位数相同。');
    rows=lists[0].map((_,i)=>lists.map(list=>list[i]));
   }else{
    if(lists.reduce((n,list)=>n*list.length,1)>4096)throw Error('每个扫描步骤最多 4096 点，请缩小范围。');
    rows=lists.reduce((acc,list)=>acc.flatMap(row=>list.map(v=>[...row,v])),[[]]);
   }
  }
  if(!rows.length||rows.length>4096)throw Error('请输入 1–4096 个测点。');
  const table=document.createElement('table'),head=table.createTHead().insertRow();
  ['测点',...selected].forEach(value=>{const th=document.createElement('th');th.textContent=value;head.append(th);});
  const body=table.createTBody();
  rows.forEach((row,i)=>{const tr=body.insertRow();[i+1,...row.map((v,k)=>format(selected[k],v))].forEach(v=>tr.insertCell().textContent=v);});
  result.replaceChildren(table);status.textContent='共 '+rows.length+' 点，按表格顺序执行。';
 }
 function action(fn){try{fn();}catch(e){resetTable();status.textContent=e.message;}}
 lab.querySelector('#lab-build').onclick=()=>action(build);
 function closeScan(){current=null;place();}
 function parseStep(line){
  const match=/^MultiScan (\d+) (Lv|Flicker) (00|01|07|-) ([A-Z,]+) ([\dA-F;]+)(?: ([A-Za-z0-9+/=]+))?$/.exec(line||'');
  if(!match)return null;
  const names=match[4].split(',');
  let saved={};
  try{saved=JSON.parse(atob(match[6]||''));}catch{}
  return {delay:match[1],metric:match[2],pattern:saved.pattern||({'01':'三分之一黑框','07':'三分之一白框'})[match[3]]||'纯色灰',
   axes:names.map(axis=>axis==='GRAY'?(match[3]==='00'?'纯色灰阶':'背景灰阶'):axis),
   mode:mode.options[saved.mode]?.value||'指定组合',values:saved.values,
   rows:match[5].split(';').map(row=>row.match(/../g).map(v=>parseInt(v,16)))};
 }
 const patternCodes={'纯色灰':'00','三分之一黑框':'01','三分之一白框':'07'};
 const byteHex=n=>n.toString(16).toUpperCase().padStart(2,'0');
 function compileReadable(runs){
  const source=runs.map(run=>run.text).join('');
  const lines=source.split('\n'),changes=[];
  let offset=0;
  for(let i=0;i<lines.length;i++){
   const start=offset,line=lines[i].trim();
   offset+=lines[i].length+1;
   const named=line.match(/^Pattern (纯色灰|三分之一黑框|三分之一白框) (纯色灰阶|背景灰阶)=(\d+)$/);
   if(named){
    if(patterns[named[1]]!==named[2])throw Error('第 '+(i+1)+' 行图案参数不匹配。');
    const code=patternCodes[named[1]],v=byteHex(parse(named[2],named[3]));
    changes.push({start,end:offset-1,text:'Pattern '+(code==='00'?'00 00 '+v+' '+v+' '+v:'01 '+code+' '+v),line:i,count:1});
    continue;
   }
   if(line==='EndMultiScan')throw Error('第 '+(i+1)+' 行缺少对应的 MultiScan。');
   if(line!=='MultiScan 指定组合')continue;
   const first=i;
   const end=lines.findIndex((value,index)=>index>i&&value.trim()==='EndMultiScan');
   if(end<0)throw Error('第 '+(first+1)+' 行缺少 EndMultiScan。');
   const block=lines.slice(i+1,end).map(value=>value.trim()).filter(Boolean);
   const patternName=block[0]?.match(/^图案=(.+)$/)?.[1];
   const measurement=block[1]?.match(/^测量=(Lv|Flicker)$/)?.[1];
   const time=block[2]?.match(/^StepTime=(\d+)\s*ms$/)?.[1];
   if((patternName!=='-'&&!Object.hasOwn(patternCodes,patternName))||!measurement||time==null||Number(time)>1000000)
    throw Error('第 '+(first+1)+' 行后请依次填写图案、测量和 StepTime。');
   const axes=(block[3]||'').split(/[\s,，]+/).map(token=>{
    const match=token.match(/^(.+)\((HEX|DEC)\)$/);
    if(!match||!(match[2]==='HEX'?gip.includes(match[1]):patterns[patternName]===match[1]))
     throw Error('第 '+(first+1)+' 行扫描列无效：'+token);
    return match[1];
   });
   if(new Set(axes).size!==axes.length||axes.some(isGray)!==(patternName!=='-'))
    throw Error('第 '+(first+1)+' 行扫描列重复或与图案不匹配。');
   const points=block.slice(4);
   if(!points.length||points.length>4096)throw Error('扫描要求 1–4096 个测点。');
   const data=points.map((point,index)=>{
    const values=point.split(/[\s,，]+/);
    if(values.length!==axes.length)throw Error('第 '+(first+1)+' 步的测点 '+(index+1)+' 列数不一致。');
    return values.map((value,j)=>byteHex(parse(axes[j],value))).join('');
   });
   for(;i<end;i++)offset+=lines[i+1].length+1;
   changes.push({start,end:offset-1,text:['MultiScan',Number(time),measurement,patternCodes[patternName]||'-',axes.map(axis=>isGray(axis)?'GRAY':axis).join(','),data.join(';')].join(' '),line:first,count:end-first+1});
  }
  if(!changes.length)return null;
  const result=[];
  function copy(start,end){
   let offset=0;
   for(const run of runs){
    const stop=offset+run.text.length;
    if(stop>start&&offset<end)result.push({...run,text:run.text.slice(Math.max(0,start-offset),end-offset)});
    offset=stop;
   }
  }
  let cursor=0;
  for(const change of changes){copy(cursor,change.start);result.push({text:change.text});cursor=change.end;}
  copy(cursor,source.length);
  return {runs:result,lineAt(line){
   let skipped=0;
   for(const change of changes){
    if(line<change.line)break;
    if(line<change.line+change.count)return change.line-skipped;
    skipped+=change.count-1;
   }
   return line-skipped;
  }};
 }
 window.ElecNormalizeRecipe=()=>{
  const compiled=compileReadable(recipeRuns());
  if(!compiled)return;
  selectedLine=compiled.lineAt(selectedLine);
  renderRichText(compiled.runs);recipeDirty=true;
  rawSelection={selectionStart:recipeText().split('\n').slice(0,selectedLine).reduce((sum,line)=>sum+line.length+1,0),selectionLength:0};
 };
 const tableMode=document.querySelector('#table-mode');
 tableMode.addEventListener('click',event=>{
  try{window.ElecNormalizeRecipe();}
  catch(e){event.stopImmediatePropagation();notify(e.message);}
 },true);
 const readable=actionButton(modes,'展开扫描文本',()=>{
  if(state?.busy||sequenceRunning)return;
  try{
   window.ElecNormalizeRecipe();
   const text=recipeText().split('\n').map(line=>{
    const step=parseStep(line);if(!step||step.mode!=='指定组合')return line;
    const patternName=step.axes.some(isGray)?step.pattern:'-';
    return ['MultiScan 指定组合','  图案='+patternName,'  测量='+step.metric,'  StepTime='+step.delay+'ms',
     '  '+step.axes.map(axis=>axis+(isGray(axis)?'(DEC)':'(HEX)')).join('\t'),
     ...step.rows.map(values=>'  '+values.map((v,i)=>format(step.axes[i],v)).join('\t')),'EndMultiScan'].join('\n');
   }).join('\n');
   document.querySelector('#text-mode').click();
   renderRichText([{text}]);recipeDirty=true;
  }catch(e){notify(e.message);}
 });
 readable.title='将指定组合展开成每行一个测点的可读文本';
 const steps=document.querySelector('#recipe-rows');
 function saveScan(){
  build();
  if(!delay.validity.valid||delay.value==='')throw Error('请填写有效的 Step Time（ms）。');
  const selected=activeAxes();
  const axes=selected.map(axis=>isGray(axis)?'GRAY':axis);
  const code=axes.includes('GRAY')?({'纯色灰':'00','三分之一黑框':'01','三分之一白框':'07'})[pattern]:'-';
  const data=rows.map(row=>row.map(v=>v.toString(16).toUpperCase().padStart(2,'0')).join('')).join(';');
  const meta=btoa(JSON.stringify({mode:mode.selectedIndex,values:[...settings.querySelectorAll('input')].map(e=>e.value)}));
  const line=['MultiScan',delay.value,metric.value,code,axes.join(','),data,meta].join(' ');
  const lines=recipeText().trim()?recipeText().split('\n'):[];
  const at=current.line;
  if(at!==null&&lines[at]!==current.source)throw Error('配方行已变化，请重新选中需要编辑的步骤。');
  const offset=at===null?recipeText().length:lines.slice(0,at).reduce((n,text)=>n+text.length+1,0);
  const cut=offset+(at===null?0:lines[at].length);
  const left=[],right=[];
  let position=0;
  for(const run of recipeRuns()){
   const end=position+run.text.length;
   if(position<offset)left.push({...run,text:run.text.slice(0,offset-position)});
   if(end>cut)right.push({...run,text:run.text.slice(Math.max(0,cut-position))});
   position=end;
  }
  const needsBreak=at===null&&offset>0&&!recipeText().endsWith('\n');
  current={line:at??(needsBreak?lines.length:Math.max(0,lines.length-1)),source:line};
  selectedLine=current.line;
  rawSelection={selectionStart:offset+(needsBreak?1:0),selectionLength:0};
  renderRichText([...left,{text:(needsBreak?'\n':'')+line},...right]);recipeDirty=true;
  status.textContent='已应用到配方 · '+rows.length+' 点';
 }
 function openScan(line){
  const source=line===null?'':recipeText().split('\n')[line];
  const saved=parseStep(source);
  current={line,source};
  config={axes:saved?.axes||['VGH']};
  pattern=saved?.pattern||'纯色灰';
  metric.value=saved?.metric||'Flicker';delay.value=saved?.delay||'300';
  mode.value=saved?.mode||'同步步进';fillAxes(saved);place();paintSettings();
  if(saved){
   if(saved.values)settings.querySelectorAll('input').forEach((e,i)=>e.value=saved.values[i]??e.value);
   if(mode.value==='指定组合')entry.querySelector('textarea').value=saved.rows.map(row=>row.map((v,i)=>format(saved.axes[i],v)).join('\t')).join('\n');
   action(build);
  }
 }
 context.querySelector('#lab-open').onclick=()=>{if(!state?.busy)openScan(null);};
 lab.querySelector('#lab-save').onclick=()=>{if(!state?.busy)action(saveScan);};
 const render=renderRecipe;renderRecipe=function(){
  render();const lines=recipeText().split('\n');
  [...steps.rows].forEach((row,i)=>{
   const scan=parseStep(lines[i]);
   if(!scan)return;
   row.cells[1].textContent='多参数扫描';
   row.cells[2].textContent=scan.axes.map(axis=>isGray(axis)?scan.pattern+' · '+axis:axis).join(' + ')+' · '+scan.mode+' · '+scan.rows.length+' 点';
   row.cells[2].textContent+=' · '+(scan.metric==='Lv'?'亮度':'Flicker');
   row.cells[5].textContent=scan.delay+' ms';
  });
 };
 steps.addEventListener('click',e=>{
  const row=e.target.closest('tr');if(!row||state?.busy)return;
  const i=row.sectionRowIndex;
  if(parseStep(recipeText().split('\n')[i]))openScan(i);else closeScan();
 });
 let lastPoint=0,lastLine=-1;
 addEventListener('native-state',()=>{
  const busy=!!state?.busy;
  updateProjectButtons();
  for(const control of lab.querySelectorAll('input,select,button:not(.lab-group-toggle)'))control.disabled=busy;
  const input=entry.querySelector('textarea');if(input)input.disabled=busy;
  context.querySelector('#lab-open').disabled=busy||sequenceRunning;
  const point=Number(state?.fields?.['recipe.scanPoint']||0),line=state?.currentLine;
  if(!point){lastPoint=0;lastLine=-1;return;}
  if(point===lastPoint&&line===lastLine)return;
  if(current?.line!==line){
   openScan(line);
   for(const control of lab.querySelectorAll('input,select,button:not(.lab-group-toggle)'))control.disabled=busy;
   const paste=entry.querySelector('textarea');if(paste)paste.disabled=busy;
  }
  if(point!==lastPoint||line!==lastLine){
   result.querySelector('.lab-running-point')?.classList.remove('lab-running-point');
   const target=result.querySelector('tbody')?.rows[point-1];
   target?.classList.add('lab-running-point');target?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  lastPoint=point;lastLine=line;
 });
 for(const button of recipe.querySelectorAll('button'))if(['加粗','斜体'].includes(button.textContent.trim()))button.classList.add('lab-hide-format');
 place();
})();
