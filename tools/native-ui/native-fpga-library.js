'use strict';
(()=>{
const panel=document.querySelector('#patterns');
const library=document.querySelector('#pattern-grid');
const categories=panel.querySelector('.pattern-categories');
categories.previousElementSibling?.querySelector('#pattern-count')?.parentElement.setAttribute('hidden','');
const controls=document.createElement('section');
controls.id='fpga-controls';
controls.innerHTML='<div class="fpga-library-heading"><b>PATTERN LIBRARY</b><small></small></div><div class="row"><select aria-label="图案分类"></select><input type="search" placeholder="搜索名称或 HEX 编号" aria-label="搜索图案"></div>';
categories.replaceWith(controls);
const layout=document.createElement('div');layout.className='fpga-layout';
const catalog=document.createElement('div');catalog.className='fpga-catalog';
controls.before(layout);layout.append(catalog);catalog.append(controls,library);
const select=controls.querySelector('select'),search=controls.querySelector('input');
const tabs=document.createElement('div');tabs.className='fpga-tabs';controls.append(tabs);
const organize=document.createElement('button');
organize.type='button';organize.textContent='整理图案';organize.hidden=true;
controls.querySelector('.fpga-library-heading').append(organize);
select.hidden=true;
const details=document.createElement('section');
details.id='fpga-details';
const adjustment=document.createElement('details');adjustment.open=true;adjustment.className='fpga-adjustment';
const summary=document.createElement('summary');summary.textContent='参数调整';adjustment.append(summary,details);
const splitter=document.createElement('div');
splitter.className='fpga-splitter';
splitter.tabIndex=0;
splitter.setAttribute('role','separator');
splitter.setAttribute('aria-orientation','vertical');
splitter.setAttribute('aria-label','调整图案库宽度');
catalog.after(splitter);
function resizeCatalog(width){
 const total=layout.clientWidth-12;
 const min=Math.min(260,total*.35),max=Math.max(min,total-320);
 const size=Math.min(max,Math.max(min,width));
 layout.style.setProperty('--fpga-catalog-width',size/total*100+'%');
 splitter.setAttribute('aria-valuenow',String(Math.round(size/total*100)));
}
splitter.onpointerdown=event=>{
 if(event.button!==0)return;
 event.preventDefault();
 splitter.setPointerCapture(event.pointerId);
};
splitter.onpointermove=event=>{
 if(splitter.hasPointerCapture(event.pointerId))resizeCatalog(event.clientX-layout.getBoundingClientRect().left);
};
splitter.onkeydown=event=>{
 if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
 event.preventDefault();
 resizeCatalog(catalog.clientWidth+(event.key==='ArrowLeft'?-20:20));
};
function arrange(){
 const expanded=panel.classList.contains('expanded');
 organize.hidden=!expanded;
 if(expanded)layout.append(adjustment);
 else layout.prepend(adjustment);
}
new MutationObserver(arrange).observe(panel,{attributes:true,attributeFilter:['class']});arrange();
for(const id of ["red","gray","back"])panel.querySelector("#"+id)?.closest("fieldset")?.setAttribute("hidden","");
const legacy=[...library.children];
const originalActions=legacy.map(card=>card.onclick);
const commonSingleValueCodes=new Set(patternDefinitions.map(def=>String(def[3]).split(',').filter(Boolean))
 .filter(([kind])=>kind==='1').map(([,code])=>code));
const flickerRows=fpgaRows.filter(row=>/^flicker\s*-/i.test(row.name)&&!commonSingleValueCodes.has(row.code));

const shortNames={red:'红',green:'绿',blue:'蓝',gray128:'灰'};
const labels={
 '00':['红 R','绿 G','蓝 B'],'20':['偶数行灰阶'],'45':['奇数行灰阶','偶数行灰阶'],
 '68':['红 R','绿 G','蓝 B'],'69':['红 R','绿 G','蓝 B'],'7E':['上段灰阶','中段灰阶','下段灰阶'],
 '6F':['首格灰阶','横向格数','纵向格数'],'5D':['左上角灰阶'],'6D':['白边宽度（行）','横向格数','纵向格数'],
 '5E':['背景灰阶',null],'5F':['背景灰阶',null],'60':['背景灰阶',null],
 'A2':['背景灰阶',null,null],'7F':['红段亮度','绿段亮度','蓝段亮度'],
 '90':['第一灰阶','第二灰阶'],'1E':['中间区域灰阶'],'1F':[null],
 '80':['红 R','绿 G','蓝 B'],'85':['红 R','绿 G','蓝 B'],
 '26':['起始灰阶','阶数',null],'28':['起始灰阶','阶数',null],
 '3A':['红 R','绿 G','蓝 B'],'3C':['红 R','绿 G','蓝 B'],'39':['红 R','绿 G','蓝 B'],'3B':['红 R','绿 G','蓝 B'],
 '8F':['中心点 R','中心点 G','中心点 B'],'91':['线条灰阶','背景灰阶',null],
 'A4':['白框灰阶','左右白框宽度','上下白框宽度'],'A1':['背景灰阶','左右边距','上下边距'],
 'A0':['离边界位置','水平参数','垂直参数']
};
for(const code of ['01','02','03','04','05','06','07','08','09','0A','0B','0C','58','59','4A','50','53','5B'])labels[code]=['背景灰阶'];
for(const code of ['15','16','17','18','19','1A','1B','1C','4B','4C','9C','9F','A7'])labels[code]=['图案灰阶'];
for(const code of ['64','65','66','67'])labels[code]=['外围图案灰阶','中心窗灰阶'];
const hex=n=>n.toString(16).toUpperCase().padStart(2,'0');
const normalizeFrame=frame=>frame.replace(/\s+/g,' ').toUpperCase();
function supportsAdjustment(row){
 return ['00','01','07','20'].includes(row.code)||flickerRows.includes(row);
}
let selectedId=null;
addEventListener('native-state',markSelected);
function show(entry){
 const row=entry.row;
 const source=entry.source||entry;
 details.replaceChildren();
 const title=document.createElement('strong');title.textContent=entry.source?entry.label:({'01':'三分之一黑框','07':'三分之一白框'})[row.code]||row.name;details.append(title);summary.textContent='参数调整 · '+title.textContent;
 const preview=document.createElement('figure');preview.className='fpga-annotated';details.append(preview);
 if(['01','07'].includes(row.code)){
  const drawing=document.createElement('div');drawing.className='fpga-window';drawing.style.setProperty('--window',row.code==='01'?'#000':'#fff');
  drawing.innerHTML='<span class="fpga-window-center"></span><span class="fpga-bg-label">↙ 背景灰阶</span><span class="fpga-fixed-label">中心窗 · 固定</span>';preview.append(drawing);
 }else if(row.code==='00'){const swatch=document.createElement('div');swatch.className='fpga-solid';preview.append(swatch);}else if(row.image){const img=new Image();img.src=row.image;img.alt=row.name;preview.append(img);}else if(row.swatch){const swatch=document.createElement('div');swatch.className='fpga-solid';swatch.style.background=row.swatch;preview.append(swatch);}
 const note=document.createElement('small');note.textContent=row.note||'';note.hidden=!row.note;details.append(note);
 const frame=normalizeFrame(row.frame);
 const tokens=frame.split(' ');
 const valid=/^AA 02(?: [A-F0-9]{2})+ 0F 00 12 48$/.test(frame)&&tokens[3]===row.code&&(tokens.length-8)%2===0;
 const pending=row.yellow||!valid||['25','27','A3','1F','5A','A5','3E','42','C9','CA'].includes(row.code);
 const form=document.createElement('div');form.className='fpga-params';details.append(form);
 const out=document.createElement('code');details.append(out);
 const status=document.createElement('small');details.append(status);
 const params=valid?tokens.slice(4,-4).filter((_,i)=>i%2===1).map(v=>parseInt(v,16)):[];
 const controls=[];
 const solid=row.code==='00';
 let grayInput,useGray=false,saveButton;
 if(solid&&params.length===3){
  form.classList.add('fpga-solid-params');
  ['R','G','B'].forEach((label,i)=>number(label,params[i],255,(bytes,value)=>bytes[i]=value));
  const grayLabel=document.createElement('label');grayLabel.className='fpga-solid-gray';grayLabel.textContent='灰阶';
  const gray=document.createElement('input');gray.type='number';gray.min=0;gray.max=255;gray.step=1;
  gray.setAttribute('aria-label','纯色灰阶');gray.value=params.every(value=>value===params[0])?params[0]:'';
  gray.placeholder='0–255';
  grayInput=gray;
  gray.oninput=()=>{useGray=true;update();};
  grayLabel.append(gray);form.append(grayLabel);
 }
 function number(label,value,max,apply){
  const el=document.createElement('label');el.textContent=label;
  const input=document.createElement('input');input.type='number';input.min=0;input.max=max;input.step=1;input.value=value;
  input.oninput=()=>{useGray=false;update();};input.onfocus=()=>preview.classList.add('parameter-focused');input.onblur=()=>preview.classList.remove('parameter-focused');el.append(input);form.append(el);controls.push({input,apply,max});
 }
 function adjustedBytes(gray=false){
  if(gray){
   const value=grayInput.valueAsNumber;
   return grayInput.value!==''&&grayInput.validity.valid?[value,value,value]:null;
  }
  const bytes=[...params];
  for(const {input,apply,max} of controls){
   const value=input.valueAsNumber;
   if(!Number.isInteger(value)||value<0||value>max)return null;
   apply(bytes,value);
  }
  return bytes;
 }
 function makeFrame(bytes){
  return ['AA','02',...tokens.slice(2,-4).map((v,i)=>i>=2&&i%2?hex(bytes[(i-3)/2]):v),'0F','00','12','48'].join(' ');
 }
 function update(){
  const bytes=adjustedBytes(useGray);
  if(saveButton)saveButton.disabled=!bytes;
  if(!bytes){out.textContent='参数超出范围';return;}
  preview.style.setProperty("--gray", "rgb("+bytes[0]+","+bytes[0]+","+bytes[0]+")");
  if(solid)preview.style.setProperty("--solid","rgb("+bytes.join(",")+")");
  out.textContent=valid?makeFrame(bytes):row.frame||'资料未提供可用示例帧';
 }
 if(!pending){
  if(['6B','6C','81','84','A6','A8'].includes(row.code)&&params.length===3){
   const window=['6B','6C'].includes(row.code),mask=window?15:['81','84'].includes(row.code)?3:255;
   number('背景灰阶',params[0],255,(b,v)=>b[0]=v);
   if(window){const label=document.createElement('label');label.textContent='窗口颜色';const color=document.createElement('select');color.add(new Option('黑色','0'));color.add(new Option('白色','128'));color.value=String(params[1]&128);color.onchange=()=>{params[1]=(params[1]&127)|Number(color.value);update();};label.append(color);form.append(label);}
   number(window?(row.code==='6B'?'窗口垂直起点':'窗口水平起点'):row.code==='A6'?'行分界':row.code==='A8'?'列分界':row.code==='81'?'红框边长':'红框宽度',((params[1]&mask)<<8)|params[2],(mask<<8)|255,(b,v)=>{b[1]=(b[1]&~mask)|(v>>8);b[2]=v&255;});
  }else if(['51','73','4F'].includes(row.code)&&params.length===3){
   number('背景灰阶',params[0],255,(b,v)=>b[0]=v);
   for(const [label,index,shift] of [['上边线颜色',1,4],['下边线颜色',1,0],['左边线颜色',2,4],['右边线颜色',2,0]]){
    number(label+'（0–7）',(params[index]>>shift)&7,7,(b,v)=>b[index]=(b[index]&~(7<<shift))|(v<<shift));
   }
  }else if(!solid){
   const channel={103:0,104:1,105:2,108:0,109:1,110:2,113:0,118:0,119:1,120:2}[row.row];
   params.forEach((v,i)=>{
    const label=labels[row.code]?.[i];
    if(channel!==undefined){if(i===channel)number('灰阶',v,255,(b,n)=>b[i]=n);}
    else if(label)number(label,v,255,(b,n)=>b[i]=n);
   });
  }
 }
 const unverified=params.length>0&&!solid&&!['6B','6C','81','84','A6','A8','51','73','4F'].includes(row.code)&&params.length>(labels[row.code]?.length||0);
 if(unverified){form.replaceChildren();controls.length=0;}
 status.textContent=pending||unverified?'待确认 · 查看资料示例':controls.length?'':'固定画面';
 const button=document.createElement('button');
 button.type='button';button.textContent='应用到设备';
 const allowedCustom=valid&&!pending&&!unverified&&supportsAdjustment(source.row);
 const canApply=allowedCustom||!!row.original;
 button.disabled=!canApply;
 if(!canApply)status.textContent='仅预览 · 指令待实机确认';
 async function sendFrame(commandFrame){
  const reply=await native('serial.send',{fields:{'serial.send':commandFrame,'serial.sendMode':'HEX','serial.ending':'none'}});
  applyState(reply.state,true);
  status.textContent='已发送';
 }
 async function applyPattern(gray=false){
  const bytes=adjustedBytes(gray);
  if(!bytes)return;
  const commandFrame=makeFrame(bytes);
  const edited=controls.length>0&&commandFrame!==frame;
  if(row.original&&!edited&&!gray){await row.original();return;}
  if(!allowedCustom){status.textContent='调整值仅供预览。请重新选择图案以应用原预设。';return;}
  await sendFrame(commandFrame);
 }
 button.onclick=safe(()=>{useGray=false;update();return applyPattern();});
 if(solid&&grayInput){
  button.textContent='应用 RGB';
  form.append(button);
  const grayButton=document.createElement('button');grayButton.type='button';grayButton.textContent='应用 Gray';
  grayButton.disabled=!canApply;
  grayButton.onclick=safe(async()=>{
   if(!grayInput.reportValidity()||grayInput.value==='')return;
   useGray=true;update();await applyPattern(true);
  });
  form.append(grayButton);
 }else details.append(button);
 if(allowedCustom&&controls.length){
  saveButton=document.createElement('button');saveButton.type='button';saveButton.className='fpga-save-pattern';
  saveButton.textContent='另存为图案';
  saveButton.onclick=()=>{
   const bytes=adjustedBytes(useGray);
   if(bytes)openSavePattern(source,makeFrame(bytes),entry.label);
  };
  details.append(saveButton);
 }
 update();
 return async()=>{
  if(!state?.authorized||!state?.serialConnected)return;
  const paused=state.runningRecipe&&state.paused&&state.pauseRequested;
  if(row.original?(!state.busy||paused):(allowedCustom&&!state.busy)){
   try{await applyPattern();}catch(error){status.textContent=error.message;notify(error.message);}
  }
 };
}
const commonCards=legacy.map((card,index)=>{
 const [label,,,rawTag,source]=patternDefinitions[index];
 const tag=String(rawTag).split(',').filter(Boolean);
 const usable=/^[0-3]$/.test(tag[0]);
 const name=({'1/3黑框':'Crosstalk 1/3 黑框','1/3白框':'Crosstalk 1/3 白框'})[label]||label;
 card.lastElementChild.textContent=name;
 const row={name,code:tag[1]||'',frame:usable?'AA 02 '+tag.slice(1).map(value=>'00 '+value).join(' ')+' 0F 00 12 48':'',
  note:'',swatch:patternDefinitions[index][2],original:usable?originalActions[index]:null,
  row:({'pictureBox5':12,'pictureBox6':13,'pictureBox7':14,'preset.r100':12,'preset.g100':13,'preset.b100':14})[source]};
 return {id:source,card,row,label:name,category:'常用'};
});
const flickerCards=flickerRows.map(row=>{
 const card=document.createElement('button');
 card.type='button';card.className='pattern-card';
 if(row.image){
  const img=new Image();
  img.loading='lazy';img.src=row.image;img.alt='';card.append(img);
 }
 const label=shortNames[row.name]||({'01':'Crosstalk 1/3 黑框','07':'Crosstalk 1/3 白框','20':'1×1 Bar','45':'1×1 Bar（双灰阶）'})[row.code]||row.name;
 const caption=document.createElement('span');
 caption.textContent=label;card.append(caption);
 return {id:'fpga:'+row.row,card,row,label,category:'Flicker 和重载'};
});
const cards=new Map();
function registerCard(entry){
 cards.set(entry.id,entry);
 entry.card.dataset.patternId=entry.id;
 entry.card.onclick=safe(()=>{
  selectedId=entry.id;markSelected();
  return show(entry)();
 });
}
for(const entry of [...commonCards,...flickerCards])registerCard(entry);

const layoutKey='electest.pattern-catalog.v1';
function readStorage(){
 try{return JSON.parse(localStorage.getItem(layoutKey)||'null');}
 catch{return null;}
}
function loadPreset(preset){
 const source=cards.get(preset?.source);
 if(!source||source.source||!supportsAdjustment(source.row)||!/^custom:[\da-f-]{36}$/.test(preset.id)||cards.has(preset.id)
  ||typeof preset.name!=='string'||!preset.name.trim()||preset.name.length>48||typeof preset.frame!=='string'||typeof preset.category!=='string')return false;
 const original=normalizeFrame(source.row.frame).split(' ');
 const tokens=preset.frame.split(' ');
 if(tokens.length!==original.length||!tokens.every((value,index)=>/^[A-F0-9]{2}$/.test(value)
  &&((index>=5&&index<tokens.length-4&&index%2===1)||value===original[index])))return false;
 const card=source.card.cloneNode(true);
 card.removeAttribute('data-source');
 card.removeAttribute('title');
 card.classList.remove('active');
 card.setAttribute('aria-label',preset.name);
 card.lastElementChild.textContent=preset.name;
 if(['00','01','07'].includes(source.row.code)){
  const swatch=document.createElement('span');swatch.className='swatch';
  const rgb=source.row.code==='00'?[tokens[5],tokens[7],tokens[9]]:Array(3).fill(tokens[5]);
  swatch.style.backgroundColor='#'+rgb.join('');
  if(source.row.code!=='00'){
   swatch.classList.add('fpga-custom-window');
   swatch.style.setProperty('--window',source.row.code==='01'?'#000':'#fff');
  }
  card.replaceChildren(swatch,card.lastElementChild);
 }
 registerCard({id:preset.id,card,label:preset.name,category:preset.category,source,
  row:{...source.row,frame:preset.frame,original:null}});
 return true;
}
const stored=readStorage();
let presets=Array.isArray(stored?.presets)?stored.presets.filter(loadPreset):[];
function writeCatalog(nextGroups,nextPresets=presets){
 localStorage.setItem(layoutKey,JSON.stringify({groups:nextGroups,presets:nextPresets}));
}
function readCatalog(saved){
 const groups=[],seen=new Set();
 for(const group of saved){
  if(typeof group?.name!=='string'||!group.name.trim()||!Array.isArray(group.ids)||groups.some(item=>item.name===group.name))continue;
  const ids=[];
  for(const id of group.ids){
   if(cards.has(id)&&!seen.has(id)){ids.push(id);seen.add(id);}
  }
  groups.push({name:group.name,ids});
 }
 for(const entry of cards.values()){
  if(seen.has(entry.id))continue;
  let group=groups.find(item=>item.name===entry.category);
  if(!group){group={name:entry.category,ids:[]};groups.push(group);}
  group.ids.push(entry.id);
 }
 return groups;
}
let groups=readCatalog(Array.isArray(stored)?stored:Array.isArray(stored?.groups)?stored.groups:[]);
function renderTabs(preferred){
 select.replaceChildren(...groups.map(group=>new Option(group.name)));
 if(groups.some(group=>group.name===preferred))select.value=preferred;
 tabs.replaceChildren(...groups.map(group=>{
  const tab=document.createElement('button');
  tab.type='button';tab.textContent=group.name;tab.title=group.name;
  tab.onclick=()=>{select.value=group.name;render();};
  return tab;
 }));
}
function markSelected(){
 const paused=state?.runningRecipe&&state.paused&&state.pauseRequested;
 for(const card of library.children){
  card.classList.toggle('active',card.dataset.patternId===selectedId);
  card.disabled=!state?.authorized||!!state.busy&&!paused;
 }
}
function render(){
 for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.textContent===select.value));
 const q=search.value.trim().toLowerCase().replace(/^0x/,'');
 const visible=(groups.find(group=>group.name===select.value)?.ids||[])
  .map(id=>cards.get(id)).filter(entry=>!q||(entry.row.code+' '+entry.row.name+' '+entry.label).toLowerCase().includes(q));
 library.replaceChildren(...visible.map(entry=>entry.card));
 controls.querySelector('small').textContent=visible.length+' 个图案';
 const selected=visible.find(entry=>entry.id===selectedId)||visible[0];
 selectedId=selected?.id??null;
 if(selected)show(selected);
 else{details.textContent='没有匹配的图案';summary.textContent='参数调整';}
 markSelected();
}
function openSavePattern(source,frame,label){
 const dialog=document.createElement('dialog');
 dialog.className='fpga-organizer fpga-save-dialog';
 dialog.setAttribute('aria-label','另存为图案');
 dialog.innerHTML='<form><header><h2>另存为图案</h2></header>'
  +'<label>图案名称 <input aria-label="图案名称" maxlength="48" required></label>'
  +'<label>保存到 <select aria-label="保存分类"></select></label>'
  +'<footer><output role="status"></output><button type="button">取消</button><button class="primary" type="submit">保存</button></footer></form>';
 const name=dialog.querySelector('input'),category=dialog.querySelector('select'),feedback=dialog.querySelector('output');
 name.value=label.slice(0,43)+' 自定义';
 category.replaceChildren(...groups.map(group=>new Option(group.name)));
 category.value=select.value;
 dialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  const title=name.value.trim();
  if(!title){feedback.textContent='请输入图案名称。';name.focus();return;}
  const preset={id:'custom:'+crypto.randomUUID(),source:source.id,frame,name:title,category:category.value};
  const next=structuredClone(groups);
  next.find(group=>group.name===preset.category).ids.push(preset.id);
  if(!loadPreset(preset)){feedback.textContent='无法保存此图案的参数。';return;}
  try{writeCatalog(next,[...presets,preset]);}
  catch{
   cards.delete(preset.id);feedback.textContent='无法保存图案，请检查本地存储权限。';return;
  }
  presets.push(preset);groups=next;selectedId=preset.id;
  search.value='';renderTabs(preset.category);render();dialog.close();
  cards.get(preset.id).card.focus();
 };
 const trigger=document.activeElement;
 dialog.querySelector('button[type=button]').onclick=()=>dialog.close();
 dialog.onclose=()=>{dialog.remove();if(trigger?.isConnected)trigger.focus();};
 document.body.append(dialog);dialog.showModal();name.select();
}
function openOrganizer(){
 const draft=structuredClone(groups);
 let current=draft.find(group=>group.name===select.value)||draft[0];
 let picked=current.ids[0]??null,dragged=null;
 const dialog=document.createElement('dialog');
 dialog.className='fpga-organizer';
 dialog.setAttribute('aria-label','整理图案');
 dialog.innerHTML='<header><h2>整理图案</h2><button data-cancel type="button">关闭</button></header>'
  +'<div class="fpga-organizer-tools"><label>分类 <select aria-label="整理分类"></select></label>'
  +'<button data-add type="button">新增分类</button><button data-rename type="button">重命名</button>'
  +'<button data-delete type="button">删除空分类</button></div>'
  +'<ol aria-label="图案顺序"></ol>'
  +'<div class="fpga-organizer-tools"><button data-up type="button">上移</button><button data-down type="button">下移</button>'
  +'<label>移动到 <select aria-label="目标分类"></select></label><button data-move type="button">移动</button></div>'
  +'<footer><output role="status"></output><button data-cancel type="button">取消</button><button data-save class="primary" type="button">保存</button></footer>';
 const find=selector=>dialog.querySelector(selector);
 const category=find('[aria-label="整理分类"]'),target=find('[aria-label="目标分类"]'),list=find('ol');
 const feedback=message=>{find('output').textContent=message;};
 function refresh(){
  category.replaceChildren(...draft.map(group=>new Option(group.name)));
  category.value=current.name;
  const destination=target.value;
  target.replaceChildren(...draft.filter(group=>group!==current).map(group=>new Option(group.name)));
  if([...target.options].some(option=>option.value===destination))target.value=destination;
  list.replaceChildren(...current.ids.map(id=>{
   const entry=cards.get(id),item=document.createElement('li'),button=document.createElement('button');
   item.draggable=true;button.type='button';button.textContent=entry.label;
   button.title=entry.label;
   button.setAttribute('aria-pressed',String(id===picked));
   button.onclick=()=>{picked=id;refresh();list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};
   item.ondragstart=event=>{
    dragged=id;
    event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',id);
   };
   item.ondragend=()=>{dragged=null;};
   item.ondragover=event=>{if(dragged&&dragged!==id){event.preventDefault();event.dataTransfer.dropEffect='move';}};
   item.ondrop=event=>{
    event.preventDefault();
    const from=current.ids.indexOf(dragged),to=current.ids.indexOf(id);
    if(from>=0&&from!==to){
     [picked]=current.ids.splice(from,1);
     current.ids.splice(to,0,picked);
     refresh();
    }
    dragged=null;
   };
   item.append(button);return item;
  }));
  const index=current.ids.indexOf(picked);
  find('[data-up]').disabled=index<=0;
  find('[data-down]').disabled=index<0||index>=current.ids.length-1;
  find('[data-move]').disabled=index<0||!target.options.length;
  find('[data-delete]').disabled=!!current.ids.length||draft.length===1;
 }
 function switchCategory(group,selected=group.ids[0]??null){
  current=group;picked=selected;list.scrollTop=0;feedback('');refresh();
 }
 async function editName(create){
  const entered=await ElecPrompt(create?'新增图案分类':'重命名分类',create?'':current.name);
  if(entered===null)return;
  const name=entered.trim();
  if(!name||name.length>32||draft.some(group=>group.name===name&&(create||group!==current))){
   feedback('分类名称不能为空或重复，最多 32 个字符。');return;
  }
  if(create){
   const group={name,ids:[]};
   draft.push(group);switchCategory(group);
  }else{current.name=name;feedback('');refresh();}
 }
 function reorder(delta){
  const index=current.ids.indexOf(picked),next=index+delta;
  if(index<0||next<0||next>=current.ids.length)return;
  [current.ids[index],current.ids[next]]=[current.ids[next],current.ids[index]];
  refresh();list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
 }
 category.onchange=()=>switchCategory(draft.find(group=>group.name===category.value));
 find('[data-add]').onclick=()=>editName(true);
 find('[data-rename]').onclick=()=>editName(false);
 find('[data-delete]').onclick=()=>{
  if(current.ids.length||draft.length<2)return;
  draft.splice(draft.indexOf(current),1);switchCategory(draft[0]);
 };
 find('[data-up]').onclick=()=>reorder(-1);
 find('[data-down]').onclick=()=>reorder(1);
 find('[data-move]').onclick=()=>{
  const destination=draft.find(group=>group.name===target.value);
  const index=current.ids.indexOf(picked);
  if(!destination||index<0)return;
  destination.ids.push(...current.ids.splice(index,1));
  switchCategory(destination,picked);
 };
 find('[data-save]').onclick=()=>{
  try{writeCatalog(draft);}
  catch{feedback('无法保存图案分类，请检查本地存储权限。');return;}
  groups=draft;renderTabs(current.name);render();dialog.close();
 };
 dialog.querySelectorAll('[data-cancel]').forEach(button=>button.onclick=()=>dialog.close());
 dialog.onclose=()=>{dialog.remove();organize.focus();};
 refresh();document.body.append(dialog);dialog.showModal();
}
organize.onclick=openOrganizer;
select.onchange=render;search.oninput=render;
renderTabs();
render();
})();
