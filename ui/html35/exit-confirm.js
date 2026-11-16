'use strict';
(() => {
 const app=document.getElementById('app'),button=document.createElement('button');button.id='app-exit';button.type='button';button.textContent='退出';button.title='退出前确认';button.setAttribute('aria-label','退出 ElecTest2026');document.querySelector('.topbar .top-right').append(button);
 const dialog=document.createElement('dialog');dialog.id='exit-confirm-dialog';dialog.setAttribute('aria-labelledby','exit-confirm-title');dialog.setAttribute('aria-describedby','exit-confirm-detail');
 dialog.innerHTML='<form method="dialog"><div class="exit-dialog-mark" aria-hidden="true">?</div><h2 id="exit-confirm-title">确认退出 ElecTest2026？</h2><p id="exit-confirm-detail"></p><p class="exit-data-note">关闭页面后，本次编辑和测量记录不会自动保留。需要保存的数据请先导出。</p><div class="exit-dialog-actions"><button id="exit-cancel" type="button" autofocus>取消</button><button id="exit-approve" type="button" class="primary">确认退出</button></div></form>';
 document.body.append(dialog);
 const ended=document.createElement('section');ended.id='exit-preview-screen';ended.hidden=true;ended.innerHTML='<div class="exit-ended-card"><h2>本次体验已结束</h2><p>现在可以关闭此标签页。</p><button id="exit-return" type="button">返回工作台</button></div>';document.body.append(ended);
 let approved=false;
 function cancel(){dialog.close();button.focus();}
 button.onclick=()=>{document.getElementById('exit-confirm-detail').textContent=running||sampling?'当前配方或演示采样正在运行，确认后将停止并退出本次体验。':'是否结束本次体验？';dialog.showModal();document.getElementById('exit-cancel').focus();};
 document.getElementById('exit-cancel').onclick=cancel;dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
 document.getElementById('exit-approve').onclick=()=>{approved=true;stop();pauseSampling();if(serial)actions.connect();if(ca)actions['ca-connect']();dialog.close();app.inert=true;ended.hidden=false;document.getElementById('exit-return').focus();};
 document.getElementById('exit-return').onclick=()=>{approved=false;ended.hidden=true;app.inert=false;button.focus();};
 // Browser-controlled close/reload confirmation; cancellation must never stop the task.
 addEventListener('beforeunload',e=>{if(approved)return;e.preventDefault();e.returnValue='';});
})();
