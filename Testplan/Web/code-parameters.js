'use strict';
window.ElecCode = (() => {
 const legacy = /^(CKH|CKV|VGH|VGL|VCOM|EQ)$/i;
 const placeholder = /^(?:([0-9a-f])?\{\{([a-z][\w]*)\}\}|([a-z][\w]*))$/i;
 const hex = n => n.toString(16).toUpperCase().padStart(2,'0');
 function encode(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  return btoa(binary);
 }
 const decode = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value), c => c.charCodeAt(0))));
 function parse(source, definitions = []) {
  const lines = source.replace(/\/\*[\s\S]*?\*\//g,comment=>comment.replace(/[^\n]/g,'')).split(/\r?\n/);
  const blocks = [], outside = [];
  const ends = new Map(lines.map((line,index)=>[line.trim().toUpperCase(),index]));
  let block;
  for (const [index,line] of lines.entries()) {
   const marker = /^\/\/([\w\u3400-\u9fff][\w\u3400-\u9fff .-]*)$/.exec(line.trim());
   const end = block && marker?.[1].toUpperCase() === ('END'+block.name).toUpperCase();
   if (end) { block.end=index;blocks.push(block); block = null; continue; }
   if (marker && ends.get(('//END'+marker[1]).toUpperCase())>index) {
    if (block || blocks.some(b=>b.name.toUpperCase()===marker[1].toUpperCase())) throw Error('模块重复或嵌套：'+marker[1]);
    block = {name:marker[1], start:index, lines:[], parameters:new Map()};
    continue;
   }
   const raw = line.split('//')[0].trim();
   if (!raw) continue;
   if (!block) { outside.push({index,raw}); continue; }
   const tokens = raw.split(/\s+/);
   const parameters = tokens.map(token => {
    const match = placeholder.exec(token);
    if (!match || (!match[2] && /^[0-9A-F]+$/i.test(token))) return null;
    const name = match[2]||match[3];
    const key = name.toUpperCase();
    if (!block.parameters.has(key)) {
     const config = definitions.find(d=>d.module.toUpperCase()===block.name.toUpperCase())?.values?.[key];
     block.parameters.set(key,{name,key,block:block.name,value:config?.value||'',options:config?.options||[]});
    }
    return {key,prefix:match[1]||'2'};
   });
   block.lines.push({index,tokens,parameters});
  }
  if (block) throw Error('模块缺少结束标记：'+block.name);
  return {blocks,outside};
 }
 function validate(parameter, value) {
  const text = String(value??'').trim().toUpperCase().padStart(2,'0');
  if (!/^[\dA-F]{1,2}$/i.test(String(value??'').trim()) || (parameter.options.length&&!parameter.options.includes(text)))
   throw Error(parameter.block+' / '+parameter.name+'：请填写有效的两位 HEX 值');
  return text;
 }
 function renderLine(line, replace) {
  return line.tokens.map((token,i)=>line.parameters[i] ? line.parameters[i].prefix+replace(line.parameters[i].key) : token).join(' ');
 }
 function definitions(body, metadata='', legacyDefault='') {
  const parsed = parse(body);
  const saved = metadata ? JSON.parse(metadata) : [];
  if(!Array.isArray(saved))throw Error('参数配置格式无效。');
  return parsed.blocks.map(block=>{
   const previous = saved.find(d=>d.module===block.name)?.values || {};
   const values = Object.fromEntries([...block.parameters].map(([key,p])=>{
    const config = previous[key] || {};
    const options = config.options || [];
    if(!Array.isArray(options)||options.some(v=>typeof v!=='string'||!/^[0-9A-F]{2}$/.test(v)))throw Error('档位应为两位 HEX。');
    const value = config.value ?? (parsed.blocks.length===1&&block.parameters.size===1?legacyDefault:'');
    return [key,{value:value?validate({...p,options},value):'',options}];
   }));
   return {module:block.name,values};
  });
 }
 function scanStep({axes,rows,time,metric,pattern,settings,applyBest}, parsed, implicit, fixed = []) {
  const selected = new Set([...axes.filter(a=>!a.gray).map(a=>a.block),...fixed]);
  const modules = parsed.blocks.filter(b=>selected.has(b.name));
  const parameters = [];
  if(modules.length!==selected.size)throw Error('配方引用的模块已不存在。');
  const template = modules.flatMap(block=>block.lines.map(line=>renderLine(line,key=>{
   const parameter = block.parameters.get(key);
   let at = parameters.findIndex(p=>p.parameter===parameter);
   if(at<0) {
    const axis = axes.findIndex(a=>!a.gray&&a.block===block.name&&a.name.toUpperCase()===key);
    at = parameters.push({parameter,axis,fixed:axis<0?validate(parameter,implicit?.[block.name]?.[key]??parameter.value):null})-1;
   }
   return '@'+at+'@';
  })));
  if(parameters.length>128)throw Error('每步最多 128 个参数。');
  const byteLength=template.reduce((sum,line)=>{
   const sample=line.replace(/@[0-9]+@/g,'00');
   if(!/^[0-9a-f]+(?: [0-9a-f]+)*$/i.test(sample)||(sample.length+1)%4)
    throw Error('模块包含无效指令，扫描要求完整的 16 位字。');
   return sum+(sample.length+1)/2;
  },0);
  if(byteLength>1024)throw Error('单点 Code 最多 512 字。');
  const gray = axes.findIndex(a=>a.gray);
  const values = rows.map(row=>parameters.map(p=>p.axis<0?p.fixed:validate(p.parameter,hex(row[p.axis]))).join('')+(gray<0?'':hex(row[gray])));
  const data = {modules:modules.map(m=>m.name), labels:parameters.map(p=>p.parameter.block+'/'+p.parameter.name),
   template, values, gray:gray<0?'-':({'纯色灰':'00','三分之一黑框':'01','三分之一白框':'07'})[pattern],
   settings};
  if(applyBest)data.applyBest=true;
  if (JSON.stringify(data).length>250000) throw Error('扫描数据过长，请缩小测点范围。');
  return 'ScopedScan '+time+' '+metric+' '+encode(data);
 }
 function readStep(line) {
  const m=/^ScopedScan (\d+) (Lv|Flicker|-) ([A-Za-z0-9+/=]+)$/.exec(line||'');
  if(!m)return null;
  try {return {...decode(m[3]),time:Number(m[1]),metric:m[2]};} catch {return null;}
 }
 function readLegacyScan(line){
  const match=/^MultiScan (\d+) (Lv|Flicker) (00|01|07|-) ([A-Z,]+) ([\dA-F;]+)(?: ([A-Za-z0-9+/=]+))?$/.exec(line||'');
  if(!match)return null;
  const names=match[4].split(',');
  let saved={};
  try{saved=JSON.parse(atob(match[6]||''));}catch{}
  return {delay:match[1],metric:match[2],pattern:saved.pattern||({'01':'三分之一黑框','07':'三分之一白框'})[match[3]]||'纯色灰',
   axes:names.map(axis=>axis==='GRAY'?(match[3]==='00'?'纯色灰阶':'背景灰阶'):axis),
   mode:['同步步进','指定组合','自动遍历'][saved.mode]||'指定组合',
   rows:match[5].split(';').map(row=>(row.match(/../g)||[]).map(v=>parseInt(v,16)))};
 }
 function pointData(line){
  const scoped=readStep(line.trim());
  if(scoped?.metric==='-')return null;
  if(Array.isArray(scoped?.labels)&&Array.isArray(scoped.values)){
   const gray=scoped.gray!=='-';
   return {labels:[...scoped.labels,...(gray?['灰阶'] : [])],rows:scoped.values.map(value=>[
    ...scoped.labels.map((_,i)=>value.slice(i*2,i*2+2)),
    ...(gray?[parseInt(value.slice(-2),16)]:[])
   ])};
  }
  const scan=readLegacyScan(line.trim());
  if(scan)return {labels:scan.axes,rows:scan.rows.map(row=>row.map((value,i)=>scan.axes[i].endsWith('灰阶')?value:hex(value)))};
  const [type,first,last,increment]=line.trim().split(/\s+/);
  const gamma=type==='Gamma';
  if(!gamma&&!['VCOM','VGH','VGL','CKH','CKV'].includes(type))return null;
  const start=gamma?0:parseInt(first,16),end=gamma?255:parseInt(last,16),step=parseInt(gamma?first:increment,16);
  if(![start,end,step].every(Number.isFinite)||step<=0||start<0||end<0||start>255||end>255||type==='VCOM'&&start>end)return null;
  const direction=start<=end?1:-1;
  return {labels:[gamma?'灰阶':type+'（HEX）'],rows:Array.from({length:1+Math.floor(Math.abs(end-start)/step)},(_,i)=>{
   const value=start+i*step*direction;
   return [gamma?value:hex(value)];
  })};
 }
 function projectSource(name, source) {
  if(parse(source).blocks.length)return source;
  const lines=source.trim().split(/\r?\n/);
  // Older project sheets put the preset title above its fixed instructions.
  if(lines[0].trim()===name)lines.shift();
  const commands=lines.map(line=>line.split('//')[0].trim()).filter(Boolean);
  if(!commands.length||!commands.every(line=>/^[\da-f]+(?:\s+[\da-f]+)*$/i.test(line)))return source;
  const marker=name.replace(/[^\w\u3400-\u9fff .-]/g,'_').trim()||'Code';
  return '//'+marker+'\n'+lines.join('\n')+'\n//END'+marker;
 }
 function isScoped(parsed) {
  return parsed.blocks.some(b=>!legacy.test(b.name)||[...b.parameters.values()].some(p=>!legacy.test(p.name)||p.options.length)||b.lines.some(l=>l.tokens.some(t=>t.includes('{{'))));
 }
 return {parse,projectSource,definitions,validate,renderLine,scanStep,readStep,readLegacyScan,pointData,isScoped,legacy,hex};
})();
