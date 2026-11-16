'use strict';
// Highlight the most recently accepted run-control action, not an implied execution mode.
(() => {
 const panel=document.getElementById('recipe'),buttons=[...panel.querySelectorAll('.recipe-run-controls>button')];
 function clear(){for(const b of buttons){b.classList.remove('primary');b.removeAttribute('data-active-operation');b.setAttribute('aria-pressed','false');}}
 function mark(button){clear();button.classList.add('primary');button.dataset.activeOperation='true';button.setAttribute('aria-pressed','true');}
 for(const button of buttons){const previous=button.onclick;button.onclick=function(event){const wasRunning=running,hasRows=recipeTextMode?rawLines().some(line=>line.trim()):rows.length>0;const action=button.id==='run-head'||button.id==='run-current'?'run':button.dataset.action;const result=previous?.call(this,event);if((action==='run'||action==='resume')&&running)mark(button);else if(action==='pause'&&wasRunning&&!running)mark(button);else if(action==='step'&&hasRows&&!wasRunning)mark(button);return result;};}
 const reset=actions.reset;actions.reset=function(){const result=reset.apply(this,arguments);clear();return result;};clear();
})();
