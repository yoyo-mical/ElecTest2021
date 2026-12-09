'use strict';
(() => {
 let active=null;
 function show(message,{title='确认操作',defaultValue,submit='确认',cancel='取消',danger=false}={}){
  if(active)return Promise.resolve(null);
  const dialog=document.createElement('dialog');
  dialog.className='project-editor pe-discard-dialog';
  dialog.setAttribute('aria-labelledby','workspace-dialog-title');
  dialog.setAttribute('aria-describedby','workspace-dialog-message');
  dialog.innerHTML='<form method="dialog"><h2 id="workspace-dialog-title"></h2><p id="workspace-dialog-message"></p><footer><button value="cancel" formnovalidate></button><button value="accept"></button></footer></form>';
  const form=dialog.querySelector('form');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('p').textContent=message;
  const [cancelButton,acceptButton]=dialog.querySelectorAll('button');
  cancelButton.textContent=cancel;acceptButton.textContent=submit;
  acceptButton.className=danger?'pe-discard-action':'primary';
  let input;
  if(defaultValue!==undefined){
   input=document.createElement('input');input.type='text';input.value=defaultValue;
   input.setAttribute('aria-label',title);input.autofocus=true;
   form.querySelector('footer').before(input);
  }else cancelButton.autofocus=true;
  active=dialog;
  document.body.append(dialog);
  return new Promise(resolve=>{
   dialog.addEventListener('close',()=>{
    const value=dialog.returnValue==='accept'?(input?input.value:true):null;
    active=null;dialog.remove();resolve(value);
   },{once:true});
   dialog.showModal();
   input?.select();
  });
 }
 window.ElecConfirm=async(message,options)=>await show(message,options)===true;
 window.ElecPrompt=(title,defaultValue='',message='')=>show(message,{title,defaultValue});
})();
