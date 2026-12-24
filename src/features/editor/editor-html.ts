/**
 * The rich-text editing surface: one self-contained HTML document hosted in a WebView on iOS
 * and an iframe on web. React Native talks to it with small JSON messages:
 *
 *   in : {type:'set', html} {type:'exec', cmd, arg?} {type:'focus'} {type:'blur'} {type:'find', q, replace?, all?}
 *   out: {type:'ready'} {type:'change', html} {type:'state', s:{bold,italic,underline,block,list}} {type:'selection', text}
 *
 * Content is always sanitized by the app before `set` and after `change`; the page never loads
 * remote resources (CSP default-src 'none') and links are not followed while editing.
 */

export type EditorColors = { bg: string; text: string; muted: string; accent: string; line: string; fill: string; soft: string };

export function editorHtml(c: EditorColors, placeholder: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
html,body{margin:0;padding:0;background:${c.bg};color:${c.text};-webkit-text-size-adjust:100%;overscroll-behavior:none}
body{font:17px/1.55 -apple-system,system-ui,"Segoe UI",sans-serif;letter-spacing:-.2px}
#ed{min-height:60vh;outline:none;padding:4px 18px 140px;word-wrap:break-word;overflow-wrap:anywhere;caret-color:${c.accent}}
#ed:empty:before{content:attr(data-ph);color:${c.muted}}
h1,h2,h3{font-family:Georgia,serif;line-height:1.2;letter-spacing:-.4px;margin:.9em 0 .3em}
h1{font-size:28px}h2{font-size:22px}h3{font-size:19px}
p,div{margin:0 0 .35em}
ul,ol{padding-left:1.4em;margin:.2em 0 .5em}
blockquote{margin:.5em 0;padding:.1em 0 .1em 14px;border-left:3px solid ${c.accent};color:${c.muted}}
pre{background:${c.fill};padding:12px;border-radius:12px;white-space:pre-wrap;font:14px/1.5 ui-monospace,Menlo,monospace}
code{background:${c.fill};padding:1px 5px;border-radius:6px;font:15px ui-monospace,Menlo,monospace}
hr{border:none;border-top:1px solid ${c.line};margin:1em 0}
img{max-width:100%;height:auto;border-radius:12px;display:block;margin:.5em 0}
a{color:${c.accent}}
table{border-collapse:collapse;width:100%;margin:.5em 0;table-layout:fixed}
td,th{border:1px solid ${c.line};padding:8px;vertical-align:top;overflow-wrap:anywhere}
th{background:${c.soft};text-align:left}
details{background:${c.fill};border-radius:12px;padding:10px 12px;margin:.5em 0}
summary{font-weight:600;cursor:pointer}
input[type=checkbox]{width:20px;height:20px;margin:0 8px 0 0;vertical-align:-4px;accent-color:${c.accent}}
mark.jv-find{background:#ffd76a;color:#14213D;border-radius:3px}
#draw{position:fixed;inset:0;z-index:9;background:${c.bg};display:none;flex-direction:column;touch-action:none}
#draw canvas{flex:1;width:100%;background:#fff;touch-action:none;border-top:1px solid ${c.line};border-bottom:1px solid ${c.line}}
#draw .bar{display:flex;gap:8px;align-items:center;padding:10px 12px;flex-wrap:wrap}
#draw button{font:600 15px -apple-system,system-ui,sans-serif;border:0;border-radius:999px;padding:9px 14px;background:${c.fill};color:${c.text};min-height:40px}
#draw button.primary{background:${c.accent};color:#fff}
#draw .sw{width:30px;height:30px;min-height:30px;padding:0;border:3px solid transparent}
#draw .sw.on{border-color:${c.accent}}
#draw .grow{flex:1}
::selection{background:${c.soft}}
</style></head><body>
<div id="ed" contenteditable="true" data-ph="${placeholder.replace(/"/g, '&quot;')}" autocapitalize="sentences" spellcheck="true"></div>
<div id="draw" role="dialog" aria-label="Drawing"><div class="bar"><button data-a="close">Close</button><span class="grow"></span><button data-a="undo">Undo</button><button data-a="clear">Clear</button><button data-a="insert" class="primary">Insert</button></div><canvas aria-label="Drawing canvas"></canvas><div class="bar" id="draw-tools"></div></div>
<script>
(function(){
var ed=document.getElementById('ed'),timer=null;
function post(m){var s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage({__jv:s},'*');}
function clean(){ed.querySelectorAll('mark.jv-find').forEach(function(m){m.replaceWith(document.createTextNode(m.textContent));});ed.normalize();}
function html(){var c=ed.cloneNode(true);c.querySelectorAll('mark.jv-find').forEach(function(m){m.replaceWith(document.createTextNode(m.textContent));});return ed.textContent.trim()||c.querySelector('img,input,table,hr')?c.innerHTML:'';}
function changed(){clearTimeout(timer);timer=setTimeout(function(){post({type:'change',html:html()});},220);}
function block(){var s=getSelection();if(!s.rangeCount)return'';var n=s.anchorNode;while(n&&n!==ed){if(n.nodeType===1&&/^(H1|H2|H3|BLOCKQUOTE|PRE|LI|TD|TH)$/.test(n.nodeName))return n.nodeName;n=n.parentNode;}return'';}
function listKind(){var s=getSelection();var n=s.anchorNode;while(n&&n!==ed){if(n.nodeName==='UL'||n.nodeName==='OL')return n.nodeName;n=n.parentNode;}return'';}
function state(){try{var bk=block();post({type:'state',s:{bold:document.queryCommandState('bold')&&!/^H[1-3]$/.test(bk),italic:document.queryCommandState('italic'),underline:document.queryCommandState('underline'),block:bk,list:listKind()}});}catch(e){}
 var t=String(getSelection()||'').trim();post({type:'selection',text:t.slice(0,500)});}
function ins(h){document.execCommand('insertHTML',false,h);changed();}
function toggleBlock(tag){var b=block();document.execCommand('formatBlock',false,b===tag.toUpperCase()?'<div>':'<'+tag+'>');changed();}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
var cmds={
 bold:function(){document.execCommand('bold');},italic:function(){document.execCommand('italic');},underline:function(){document.execCommand('underline');},
 h1:function(){toggleBlock('h1');},h2:function(){toggleBlock('h2');},h3:function(){toggleBlock('h3');},
 quote:function(){toggleBlock('blockquote');},code:function(){toggleBlock('pre');},
 ul:function(){document.execCommand('insertUnorderedList');},ol:function(){document.execCommand('insertOrderedList');},
 checkbox:function(){var s=getSelection();var n=s.anchorNode;var line=n&&n.nodeType===3?n.textContent:(n&&n.textContent)||'';if(line.trim())document.execCommand('insertParagraph');ins('<input type="checkbox">&nbsp;');},
 table:function(){ins('<table><tbody><tr><th>Heading</th><th>Heading</th></tr><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><p><br></p>');},
 hr:function(){ins('<hr><p><br></p>');},
 toggle:function(){ins('<details open><summary>Toggle</summary><p><br></p></details><p><br></p>');},
 undo:function(){document.execCommand('undo');},redo:function(){document.execCommand('redo');},
 image:function(a){if(/^data:image\\/(png|jpeg|webp|gif);base64,/.test(a))ins('<img src="'+a+'"><p><br></p>');},
 link:function(a){if(!/^https?:\\/\\//i.test(a.url))return;var t=String(getSelection())||a.text||a.url;ins('<a href="'+esc(a.url)+'">'+esc(t)+'</a>&nbsp;');},
 insertHtml:function(a){ins(a);},
 paragraph:function(){document.execCommand('formatBlock',false,'<p>');},
 moveUp:function(){move(-1);},moveDown:function(){move(1);},
 draw:function(){openDraw();},
 text:function(a){ins(esc(a).replace(/\\n/g,'<br>'));}
};
function top(){var s=getSelection();if(!s.rangeCount)return null;var n=s.anchorNode;while(n&&n.parentNode!==ed)n=n.parentNode;return n&&n.parentNode===ed?n:null;}
function move(d){var b=top();if(!b)return;var r=getSelection().getRangeAt(0).cloneRange();
 if(b.nodeType===3){var p=document.createElement('p');b.replaceWith(p);p.appendChild(b);b=p;}
 var o=d<0?b.previousSibling:b.nextSibling;while(o&&o.nodeType===3&&!o.textContent.trim())o=d<0?o.previousSibling:o.nextSibling;if(!o)return;
 if(d<0)ed.insertBefore(b,o);else ed.insertBefore(b,o.nextSibling);try{var s=getSelection();s.removeAllRanges();s.addRange(r);}catch(e){}b.scrollIntoView({block:'nearest'});}
var dw=document.getElementById('draw'),cv=dw.querySelector('canvas'),cx=cv.getContext('2d'),strokes=[],cur=null,ink='#14213D',width=4,savedRange=null;
var inks=['#14213D','#3A5A40','#2F5D8A','#B5523B','#7B5EA7'],widths=[2,4,8];
(function(){var t=document.getElementById('draw-tools');inks.forEach(function(c,i){var b=document.createElement('button');b.className='sw'+(i===0?' on':'');b.style.background=c;b.setAttribute('aria-label','Ink '+(i+1));b.onclick=function(){ink=c;t.querySelectorAll('.sw').forEach(function(x){x.classList.toggle('on',x===b);});};t.appendChild(b);});
 widths.forEach(function(w){var b=document.createElement('button');b.textContent=w===2?'Fine':w===4?'Medium':'Bold';b.onclick=function(){width=w;t.querySelectorAll('.wd').forEach(function(x){x.classList.toggle('primary',x===b);});};b.className='wd'+(w===4?' primary':'');t.appendChild(b);});})();
function size(){var r=cv.getBoundingClientRect(),k=window.devicePixelRatio||1;cv.width=r.width*k;cv.height=r.height*k;cx.setTransform(k,0,0,k,0,0);paint();}
function paint(){cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.lineCap='round';cx.lineJoin='round';strokes.forEach(function(st){cx.strokeStyle=st.c;cx.lineWidth=st.w;cx.beginPath();st.p.forEach(function(q,i){if(i)cx.lineTo(q[0],q[1]);else cx.moveTo(q[0],q[1]);});if(st.p.length===1)cx.lineTo(st.p[0][0]+.1,st.p[0][1]);cx.stroke();});}
function pt(e){var r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];}
cv.addEventListener('pointerdown',function(e){cv.setPointerCapture(e.pointerId);cur={c:ink,w:width,p:[pt(e)]};strokes.push(cur);paint();});
cv.addEventListener('pointermove',function(e){if(!cur)return;cur.p.push(pt(e));paint();});
cv.addEventListener('pointerup',function(){cur=null;});cv.addEventListener('pointercancel',function(){cur=null;});
function openDraw(){var s=getSelection();savedRange=s.rangeCount?s.getRangeAt(0).cloneRange():null;ed.blur();strokes=[];dw.style.display='flex';size();post({type:'drawing',open:true});}
function closeDraw(){dw.style.display='none';post({type:'drawing',open:false});}
dw.querySelector('.bar').addEventListener('click',function(e){var a=e.target.getAttribute&&e.target.getAttribute('data-a');if(!a)return;
 if(a==='close')closeDraw();else if(a==='undo'){strokes.pop();paint();}else if(a==='clear'){strokes=[];paint();}
 else if(a==='insert'){if(!strokes.length){closeDraw();return;}var url=cv.toDataURL('image/png');closeDraw();ed.focus();if(savedRange){var s=getSelection();s.removeAllRanges();s.addRange(savedRange);}ins('<img src="'+url+'" alt="Drawing"><p><br></p>');}});
window.addEventListener('resize',function(){if(dw.style.display==='flex')size();});
function find(q,rep,all){clean();if(!q){post({type:'found',count:0});return;}
 var walker=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT),nodes=[],n,count=0,lq=q.toLowerCase();while(n=walker.nextNode())nodes.push(n);
 nodes.forEach(function(t){var s=t.textContent,i,lower=s.toLowerCase(),frag=null,last=0;
  while((i=lower.indexOf(lq,last))>=0){if(rep!=null&&!all&&count>0)break;frag=frag||document.createDocumentFragment();frag.appendChild(document.createTextNode(s.slice(last,i)));
   if(rep!=null){frag.appendChild(document.createTextNode(rep));}else{var m=document.createElement('mark');m.className='jv-find';m.textContent=s.slice(i,i+q.length);frag.appendChild(m);}
   last=i+q.length;count++;if(rep!=null&&!all)break;}
  if(frag){frag.appendChild(document.createTextNode(s.slice(last)));t.replaceWith(frag);}});
 var first=ed.querySelector('mark.jv-find');if(first)first.scrollIntoView({block:'center'});
 if(rep!=null)changed();post({type:'found',count:count});}
window.__jv=function(m){
 if(m.type==='set'){ed.innerHTML=m.html||'';}
 else if(m.type==='exec'){if(m.cmd!=='draw')ed.focus();var f=cmds[m.cmd];if(f){f(m.arg);changed();state();}}
 else if(m.type==='focus'){ed.focus();var r=document.createRange();r.selectNodeContents(ed);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);}
 else if(m.type==='blur'){ed.blur();}
 else if(m.type==='find'){find(m.q,m.replace,m.all);}
 else if(m.type==='clearFind'){clean();}
};
ed.addEventListener('input',changed);
document.addEventListener('selectionchange',state);
ed.addEventListener('click',function(e){var t=e.target;
 if(t.nodeName==='INPUT'&&t.type==='checkbox'){if(t.checked)t.setAttribute('checked','');else t.removeAttribute('checked');changed();}
 if(t.closest&&t.closest('a'))e.preventDefault();});
ed.addEventListener('keydown',function(e){
 if(e.key!==' ')return;var s=getSelection();if(!s.rangeCount)return;var n=s.anchorNode;if(n.nodeType!==3)return;
 var before=n.textContent.slice(0,s.anchorOffset);var map={'#':'h1','##':'h2','###':'h3','>':'quote','-':'ul','*':'ul','1.':'ol','[]':'checkbox'};
 var k=before.trim();if(map[k]&&before===k&&(n.parentNode===ed||n.parentNode.parentNode===ed)){e.preventDefault();n.textContent=n.textContent.slice(s.anchorOffset);cmds[map[k]]();changed();}
});
ed.addEventListener('paste',function(e){var d=e.clipboardData;if(!d)return;e.preventDefault();var t=d.getData('text/plain');ins(esc(t).replace(/\\n/g,'<br>'));});
post({type:'ready'});
})();
</script></body></html>`;
}
