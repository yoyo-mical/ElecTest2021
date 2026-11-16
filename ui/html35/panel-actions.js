'use strict';
// Keep operations with the panel that owns their content; retain original handlers.
(() => {
 const bar=document.querySelector('.commandbar'),recipe=document.getElementById('recipe'),edit=recipe.querySelector('.recipe-toolbar'),body=recipe.querySelector('.body');
 const controls=document.createElement('div');controls.className='recipe-run-controls';controls.setAttribute('aria-label','配方运行控制');
 const head=document.getElementById('run-head'),current=document.getElementById('run-current'),pause=bar.querySelector('[data-action=pause]'),stepButton=bar.querySelector('[data-action=step]'),summary=bar.querySelector('.summary');
 head.classList.remove('primary');head.dataset.action='run';head.title='从配方第一行开始';current.title='从选中的步骤或文本行开始';
 actions.resume=()=>actions.run();
 pause.id='recipe-pause-toggle';controls.append(head,current,pause,stepButton);edit.after(controls);
 const area=document.createElement('div');area.className='recipe-command-area';edit.before(area);area.append(edit,controls);
 recipe.querySelector('.panel-actions').prepend(summary);bar.remove();
 edit.classList.add('recipe-edit-toolbar');document.getElementById('recipe-format').after(edit.querySelector('[data-action=up]'),edit.querySelector('[data-action=down]')); edit.querySelector('[data-action=import]').lastChild.textContent='导入配方';edit.querySelector('[data-action=export-recipe]').lastChild.textContent='导出配方';
 for(const button of document.querySelectorAll('#code [data-action=download]')){button.lastChild.textContent='Run Code';button.removeAttribute('title');button.setAttribute('aria-label','Run Code');}
 const target=document.createElement('span');target.id='arm-send-target';document.querySelector('#code .code-footer').insertBefore(target,document.getElementById('line-count'));
 let connectedPort=serial?document.getElementById('port').value:'',hasRun=false;
 const connect=actions.connect;actions.connect=()=>{const was=serial;connect();if(!was&&serial)connectedPort=document.getElementById('port').value;if(!serial)connectedPort='';syncTarget();};
 function syncTarget(){target.textContent=serial?'目标：'+connectedPort:'目标：串口未连接';target.title=serial?'脚本将发送至当前已连接串口 '+connectedPort:'先在串口面板建立连接';}
 const run=actions.run;actions.run=()=>{run();if(running)hasRun=true;sync();};
 const single=actions.step;actions.step=()=>{single();hasRun=true;sync();};
 const reset=actions.reset;actions.reset=()=>{hasRun=false;reset();sync();syncTarget();};
 function sync(){const progress=recipeTextMode?rawCursor:step,total=recipeTextMode?rawLines().length:rows.length,canResume=hasRun&&!running&&progress>0&&progress<total;pause.hidden=false;pause.dataset.action=canResume?'resume':'pause';pause.lastChild.textContent=canResume?'继续':'暂停';pause.setAttribute('aria-label',canResume?'继续配方':'暂停配方');pause.querySelector('use')?.setAttribute('href',canResume?'#i-play':'#i-pause');pause.disabled=!running&&!canResume;head.disabled=!!running;current.disabled=!!running;stepButton.disabled=!!running;}
 new MutationObserver(sync).observe(document.getElementById('run-state'),{childList:true,subtree:true,characterData:true});
 new MutationObserver(sync).observe(document.getElementById('progress'),{childList:true,subtree:true,characterData:true});
 document.getElementById('measurement-export').textContent='导出当前曲线 CSV';document.getElementById('sheet-export-all').textContent='导出全部测量组 CSV';
 syncTarget();sync();
})();
