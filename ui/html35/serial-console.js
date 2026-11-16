'use strict';
// Public UI prototype only: raw byte display and manual send preview, no hardware access.
(() => {
 const uart=document.getElementById('uart'),body=uart.querySelector('.body'),rx=document.getElementById('serial-log');
 const heading=rx.previousElementSibling,receive=document.createElement('section');receive.className='serial-receive';receive.setAttribute('aria-label','数据接收');heading.before(receive);receive.append(heading);
 const demo=document.createElement('button');demo.id='rx-demo';demo.type='button';demo.textContent='演示回复';demo.title='加入一条示例设备回复，不读取真实硬件';heading.append(demo);
 const toolbar=document.createElement('div');toolbar.className='serial-receive-toolbar';toolbar.innerHTML='<div class="serial-view-modes" role="group" aria-label="接收显示格式"><button id="rx-hex" type="button" aria-pressed="false">HEX</button><button id="rx-ascii" type="button" aria-pressed="true">ASCII</button></div><span class="spacer"></span><button id="rx-copy" type="button" title="复制当前接收显示">复制</button>';
 const clear=document.querySelector('[data-action="clear-log"]');toolbar.append(clear);receive.append(toolbar,rx);rx.setAttribute('aria-label','串口接收内容');rx.setAttribute('tabindex','0');
 const stats=document.createElement('p');stats.id='rx-stats';stats.className='serial-console-info';receive.append(stats,document.getElementById('serial-ascii'));
 const send=document.createElement('section');send.className='serial-manual-send';send.setAttribute('aria-label','手动发送');receive.after(send);
 send.innerHTML='<p class="section-label">SEND / 手动发送</p>';
 const modes=body.querySelector('.radio-row');send.append(modes);modes.setAttribute('aria-label','手动发送格式');modes.querySelector('input[value="字符串"]').parentElement.lastChild.textContent='文本（ASCII）';
 const row=body.querySelector('.send-row'),input=document.getElementById('send-data'),sendButton=row.querySelector('button');send.append(row);sendButton.textContent='发送';sendButton.setAttribute('aria-label','发送输入的手动指令');
 const ending=document.createElement('label');ending.className='serial-ending';ending.innerHTML='<span>文本结尾</span><select id="send-ending" aria-label="文本发送结尾"><option value="none">不追加</option><option value="cr">CR · 回车</option><option value="lf">LF · 换行</option><option value="crlf">CRLF · 回车换行</option></select>';send.append(ending);
 const note=document.createElement('p');note.id='serial-send-status';note.className='serial-console-info';note.setAttribute('role','status');send.append(note);
 let bytes=[],display='ASCII',txCount=0,lastTx=[],events=[];
 const max=32768,hex=values=>values.map(v=>v.toString(16).toUpperCase().padStart(2,'0')).join(' ');
 function rawHex(){return hex(bytes);}
 function textView(){return ElecSerialAscii.decode(rawHex()).text;}
 function render(){
  const view=display==='HEX'?bytes.reduce((rows,b,i)=>{if(i%16===0)rows.push([]);rows.at(-1).push(b.toString(16).toUpperCase().padStart(2,'0'));return rows;},[]).map(r=>r.join(' ')).join('\n'):textView();
  rx.textContent=bytes.length?view:(serial?'等待串口数据…（演示）':'打开演示串口后可查看示例回复');
  rx.dataset.format=display;stats.textContent='接收 '+bytes.length+' 字节 · '+display+' 显示';
  for(const mode of ['HEX','ASCII'])document.getElementById('rx-'+mode.toLowerCase()).setAttribute('aria-pressed',String(mode===display));
  document.getElementById('rx-copy').disabled=!bytes.length;demo.disabled=!serial;rx.scrollTop=rx.scrollHeight;
 }
 function append(values){
  if(!Array.isArray(values)||values.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('接收数据应为 0–255 字节数组');
  if(bytes.length+values.length>max){toast('演示接收记录已达 32 KiB，请先复制或清空。');return;}
  bytes.push(...values);render();dispatchEvent(new CustomEvent('electest:serial-rx',{detail:{bytes:values}}));
 }
 function mark(text,error=false){note.textContent=text;note.classList.toggle('error',error);}
 function sendMode(){return modes.querySelector('input:checked').value==='HEX'?'HEX':'ASCII';}
 function updateLock(){const busy=!!running;input.disabled=busy;sendButton.disabled=busy;for(const el of modes.querySelectorAll('input'))el.disabled=busy;document.getElementById('send-ending').disabled=busy||sendMode()==='HEX';}
 function modeChanged(){updateLock();input.placeholder=sendMode()==='HEX'?'例如 AA 55 01 00':'输入 ASCII 文本指令';mark(sendMode()==='HEX'?'HEX 按字节发送，不追加结尾。':'文本按 ASCII 发送；默认不追加结尾。');}
 document.getElementById('rx-hex').onclick=()=>{display='HEX';render();};document.getElementById('rx-ascii').onclick=()=>{display='ASCII';render();};
 document.getElementById('rx-copy').onclick=async()=>{try{await navigator.clipboard.writeText(display==='HEX'?rawHex():textView());toast('已复制接收内容');}catch{toast('无法访问剪贴板，请选中接收内容复制。');}};
 const clearRx=()=>{bytes=[];render();dispatchEvent(new Event('electest:serial-rx-cleared'));toast('已清空接收记录；发送输入保留。');};actions['clear-log']=clearRx;clear.onclick=clearRx;
 demo.onclick=()=>{if(!serial)return;append(ElecSerialAscii.decode('52 65 61 64 20 53 6C 61 76 65 20 49 43 2D 50 61 67 65 5B 31 30 48 5D 20 52 45 47 5B 30 38 48 5D 20 3D 20 30 78 31 38 0D 0A').bytes);toast('已加入示例回复 · 非硬件数据');};
 document.getElementById('ascii-from-log').onclick=()=>{const source=document.getElementById('ascii-source');source.value=rawHex();source.dispatchEvent(new Event('input',{bubbles:true}));};
 for(const el of modes.querySelectorAll('input'))el.addEventListener('change',modeChanged);
 document.getElementById('send-ending').onchange=()=>mark('文本结尾：'+document.getElementById('send-ending').selectedOptions[0].textContent+'；HEX 不受影响。');
 function previewSend(){
  if(running){mark('配方运行期间手动发送已锁定。',true);return;}
  try{
   const mode=sendMode(),out=ElecSerialInput.parse(input.value,mode,document.getElementById('send-ending').value).bytes;
   if(!input.value.trim()||!out.length)throw Error('请输入要发送的数据。');
   if(!serial)throw Error('请先打开演示串口。');
   window.ElecSerialLink?.beforeSend(out);
   lastTx=out.slice();txCount+=out.length;dispatchEvent(new CustomEvent('electest:serial-tx',{detail:{bytes:out}}));
   mark('演示发送 '+out.length+' 字节：'+hex(out.slice(0,32))+(out.length>32?' …':'')+'（未发送硬件）');note.dataset.bytes=hex(out);note.dataset.mode=mode;toast('已模拟手动发送，接收记录不变。');
  }catch(error){mark(error.message+' 未发送。',true);if(error.name==='SerialInputError')dispatchEvent(new CustomEvent('electest:serial-input-error',{detail:error}));else if(error.name==='SerialWriteError')dispatchEvent(new CustomEvent('electest:serial-write-error',{detail:{message:error.message}}));}
 }
 actions.send=previewSend;sendButton.onclick=previewSend;
 const connect=actions.connect;actions.connect=()=>{connect();render();dispatchEvent(new CustomEvent('electest:serial-connection',{detail:{connected:serial,port:document.getElementById('port').value}}));};
 // Old pattern/recipe demo events become status messages, not received device bytes.
 log=text=>{events.push(String(text));if(events.length>100)events.shift();toast(String(text));};
 const reset=actions.reset;actions.reset=()=>{reset();bytes=[];txCount=0;lastTx=[];events=[];display='ASCII';modes.querySelector('input[value=HEX]').checked=true;document.getElementById('send-ending').value='none';render();modeChanged();};
 new MutationObserver(updateLock).observe(document.getElementById('run-state'),{childList:true,subtree:true,characterData:true});
 window.ElecSerialConsole=Object.freeze({receive:append,snapshot:()=>({bytes:bytes.slice(),display,txCount,lastTx:lastTx.slice(),events:events.slice(),mode:sendMode()})});
 render();modeChanged();
})();
