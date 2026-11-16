'use strict';
(() => {
  const inputs=['red','green','blue'].map(id=>document.getElementById(id));
  const gray=document.getElementById('gray');
  const rgbButton=document.getElementById('pattern-apply-rgb');
  const grayButton=document.getElementById('pattern-apply-gray');
  const status=document.getElementById('pattern-apply-status');
  function message(text,error=false){status.textContent=text;status.classList.toggle('error',error);}
  function byte(input){
    const value=Number(input.value);
    if(input.value.trim()===''||!Number.isInteger(value)||value<0||value>255)throw Error('请输入 0–255 的整数；数值尚未应用。');
    return value;
  }
  const hex=value=>value.toString(16).toUpperCase().padStart(2,'0');
  function selectedPattern(){
    const card=document.querySelector('.pattern-card.active');
    const tag=card?.dataset.tag?.split(',');
    if(!tag||tag[0]!=='0'||!/^[0-9a-f]{1,2}$/i.test(tag[1])||!Number.isFinite(parseInt(tag[1],16)))throw Error('当前图案不支持 RGB 或 Gray 调整，请选择支持的图案。');
    return hex(parseInt(tag[1],16));
  }
  function apply(mode){
    try{
      const pattern=selectedPattern();
      const values=mode==='gray'?Array(3).fill(byte(gray)):inputs.map(byte);
      // Each group keeps its own input values; Gray only expands its output to three channels.
      document.getElementById('pattern-preview').style.background='rgb('+values.join(',')+')';
      document.getElementById('pattern-label').textContent=(mode==='gray'?'GRAY / '+values[0]:'RGB / '+values.join(', '))+' · 演示';
      document.getElementById('current-pattern-name').textContent=mode==='gray'?'灰度 '+values[0]:'自定义 RGB';
      // Same mode-0 AA02 layout as original Pattern.patterncode; display only, never sent.
      const command=['AA','02','00',pattern,...values.flatMap(v=>['00',hex(v)]),'0F','00','12','48'].join(' ');
      const parameters=['00',pattern,...values.map(hex)].join(' ');
      const field=document.getElementById('pattern-params');if(field)field.value=parameters;
      status.dataset.mode=mode;status.dataset.values=values.join(',');
      message((mode==='gray'?'已应用 Gray，RGB 输入值保留':'已应用整组 RGB')+'（演示，未发送设备）');
      if(typeof log==='function')log('[TX 演示 · 未实际发送 · '+(mode==='gray'?'Gray':'RGB')+'] '+command);
    }catch(error){message(error.message,true);}
  }
  function availability(){
    rgbButton.disabled=inputs.some(input=>input.disabled);
    grayButton.disabled=gray.disabled;
    delete status.dataset.mode;delete status.dataset.values;
    message(rgbButton.disabled?'当前图案不支持 RGB／Gray 调整。':'修改后点击应用 · 仅演示，不发送设备');
  }
  inputs.forEach(input=>input.addEventListener('input',()=>message('RGB 已修改，点击本组“应用”后生效。')));
  gray.addEventListener('input',()=>message('Gray 待应用；输出三个相同值，不修改 RGB 输入。'));
  rgbButton.onclick=()=>apply('rgb');grayButton.onclick=()=>apply('gray');
  document.getElementById('pattern-grid').addEventListener('click',e=>{if(e.target.closest('.pattern-card'))availability();});
  document.querySelector('[data-action="reset"]').addEventListener('click',()=>{gray.value=gray.defaultValue;availability();});
  availability();
})();
