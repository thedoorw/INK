/* #824 design-only interaction translation. No Native commands, document data, or CORE. */
(() => {
  const data=window.INK_DESIGN_TEMPLATES;
  if(!data || !document.querySelector('#shell')) return;
  const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
  const esc=CSS.escape, compact=()=>innerWidth<=760;
  const template=(kind,key)=>data[kind]?.[key+(compact()?'-compact':'')] || data[kind]?.[key];
  const parse=markup=>{const t=document.createElement('template');t.innerHTML=markup;return t.content.firstElementChild};
  const doc=()=>$('#app')?.dataset.documentActive==='true';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const setPressed=(b,on)=>b?.setAttribute('aria-pressed',String(on));
  // Preserve the captured starting state without repainting the acceptance snapshots.
  function readSwatch(key,fallback){
    const n=$('#colorState .'+key);
    const v=n?.style.backgroundColor||n?.style.background||'';
    if(/^#[0-9a-f]{6}$/i.test(v))return v.toLowerCase();
    const m=v.match(/rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)/i);
    return m?'#'+m.slice(1,4).map(x=>clamp(Number(x),0,255).toString(16).padStart(2,'0')).join(''):fallback;
  }
  const colors={fg:readSwatch('fg','#000000'),bg:readSwatch('bg','#ffffff')};
  let toolbarDraft=null, toolbarPreferences=null;
  let currentGroup=$('.tool-button.active')?.dataset.group||'drawing', currentCategory=$('.menu-category.active')?.dataset.category||'file', toolOpener=null, noteTimer, holdTimer, suppressClick=false, hoverOpenedSubmenu=null, hoverBlockedSubmenu=null;
  const chosen=new Map(), panelCache=new Map(), contextCache=new Map();
  function note(message){
    let el=$('#inkDesignNotice');
    if(!el){el=document.createElement('div');el.id='inkDesignNotice';el.setAttribute('role','status');Object.assign(el.style,{position:'fixed',bottom:'12px',left:'50%',transform:'translateX(-50%)',zIndex:'10000',padding:'8px 14px',background:'var(--panel-bg,#292929)',color:'#eee',border:'1px solid #777',borderRadius:'4px',pointerEvents:'none'});document.body.append(el)}
    el.textContent=message;el.hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>el.hidden=true,2800);
  }
  function hideMenu(focus=false){hoverOpenedSubmenu=null;hoverBlockedSubmenu=null;const m=$('#mainMenu');if(m)m.hidden=true;$('#logoButton')?.setAttribute('aria-expanded','false');if(focus)$('#logoButton')?.focus()}
  function subTemplate(label,category){
    // Select only the captured branch for the active responsive presentation.
    for(const key of Object.keys(data.submenu)){
      if(key.endsWith('-compact')!==compact())continue;
      const m=parse(data.submenu[key]);
      if($('.menu-category.active',m)?.dataset.category===category && $('[data-submenu][aria-expanded="true"]',m)?.dataset.submenu===label)return m;
    }
  }
  function menu(category='file',label=null,focus=true){
    const markup=template('menu',category),m=$('#mainMenu');if(!m||!markup)return false;
    let next=label?subTemplate(label,category):null;
    if(!next&&doc()){
      // A document-state submenu contains the authoritative enabled top-level rows.
      const key={file:'export',image:'adjustments',view:'multiview',edit:'preferences'}[category];
      if(key) next=parse(template('submenu',key));
      if(next){$$('.menu-submenu',next).forEach(x=>x.remove());$$('[data-submenu]',next).forEach(x=>x.setAttribute('aria-expanded','false'))}
    }
    next ||= parse(markup);
    if(!doc()&&label&&next){
      // Submenu children from document capture; retain empty-state parent/control availability.
      const base=parse(markup),expanded=$('[data-submenu][aria-expanded="true"]',next),parent=$('[data-submenu="'+esc(label)+'"]',base);
      if(parent&&expanded){parent.setAttribute('aria-expanded','true');const child=$('.menu-submenu',expanded.parentElement);if(child){const clone=child.cloneNode(true);$$('[data-command]',clone).forEach(x=>{if(!['branding','history-limit','recipe-engine','recipe-workflow'].includes(x.dataset.command)){x.disabled=true;x.setAttribute('aria-disabled','true')}});parent.parentElement.append(clone)}next=base}
    }
    m.replaceWith(next);next.hidden=false;currentCategory=category;
    $('#logoButton')?.setAttribute('aria-expanded','true');
    if(focus)(label?$('[data-submenu="'+esc(label)+'"]',next):$('[data-category="'+esc(category)+'"]',next))?.focus({preventScroll:true});
    return true;
  }
  function closeTools(focus=false){
    const m=$('#toolGroupMenu');if(m?.matches(':popover-open'))m.hidePopover();
    for(const b of $$('.tool-button[aria-expanded]'))b.setAttribute('aria-expanded','false');
    if(focus)toolOpener?.focus({preventScroll:true});
  }
  function tools(group,trigger){
    const markup=template('tool',group),m=$('#toolGroupMenu');if(!markup||!m)return false;
    closeTools();m.replaceWith(parse(markup));
    const target=$('#toolGroupMenu'),r=trigger.getBoundingClientRect();
    target.style.left=Math.max(2,Math.min(r.right+4,innerWidth-190))+'px';
    target.style.top=Math.max(2,r.top)+'px';
    target.removeAttribute('data-ink-preview-popover');target.showPopover?.();
    target.style.top=Math.max(2,Math.min(r.top,innerHeight-target.offsetHeight-8))+'px';
    if(chosen.has(group))$$('.drawing-tool-option',target).forEach(b=>b.setAttribute('aria-checked',String(b.dataset.variant===chosen.get(group))));
    trigger.setAttribute('aria-expanded','true');toolOpener=trigger;
    $('.drawing-tool-option:not(:disabled)',target)?.focus({preventScroll:true});return true;
  }
  const legacyGroup={select:'move',wand:'magic',stamp:'clone',local:'retouch','vector-pen':'pen',nodes:'node',pan:'hand'};
  function field([name,type,value,choices],disabled=false){
    const row=document.createElement('label');row.className='field-row';
    const cap=document.createElement('span');cap.textContent=name;row.append(cap);
    const node=document.createElement(type==='sel'?'select':type==='btn'?'button':'input');node.setAttribute('aria-label',name);node.disabled=disabled;
    if(type==='sel'){for(const v of (choices||value).split('|'))node.add(new Option(v,v,v===value,v===value))}
    else if(type==='btn'){node.type='button';node.textContent=name;node.dataset.legacyPreview='true';cap.remove()}
    else {node.type={num:'number',range:'range',check:'checkbox',color:'color'}[type]||'text';if(type==='check')node.checked=value==='true';else node.value=value;if(type==='range'){node.min='0';node.max='100';node.className='shared-slider'}}
    row.append(node);return row;
  }
  function renderContext(group,variant,label){
    const ctx=$('#contextControls'),identity=$('#contextIdentity');if(!ctx||!identity)return;
    identity.textContent=label;
    if(!doc())return;
    const cacheKey=group+':'+(variant||'default');
    const previous=ctx.dataset.designContext;
    if(previous)contextCache.set(previous,ctx.cloneNode(true));
    let next=contextCache.get(cacheKey)?.cloneNode(true);
    if(!next && group==='drawing'&&(!variant||variant==='pen')){
      next=parse(template('context','drawing')); // authoritative captured drawing controls
      if(next){const pop=$('#toolOptionsMore',next);if(pop){pop.removeAttribute('data-ink-preview-popover');$('.context-drawing-more',next)?.setAttribute('aria-expanded','false')}}
    }
    if(!next){
      // Old MASTER C/CP tables, not fabricated Native state; preserve its preview-only feedback.
      next=document.createElement('div');next.id='contextControls';const host=document.createElement('div');host.id='contextToolOptions';host.dataset.previewSource='legacy-context-d294640';const box=document.createElement('div');box.className='context-parameter-group';box.setAttribute('role','group');box.setAttribute('aria-label',label+'（舊稿示意）');
      const tables=window.INK_LEGACY_CONTEXT||{},key=legacyGroup[group]||group;
      for(const f of tables.C?.[key]||[])box.append(field(f));
      host.append(box);const pending=tables.CP?.[key]||[];
      if(pending.length){const more=document.createElement('button');more.type='button';more.className='context-drawing-more';more.textContent='更多';more.setAttribute('aria-controls','toolOptionsMore');more.setAttribute('aria-expanded','false');const pop=document.createElement('div');pop.id='toolOptionsMore';pop.className='context-more-menu';pop.setAttribute('popover','auto');pop.setAttribute('aria-label','舊稿待補控制');const fs=document.createElement('fieldset');fs.disabled=true;for(const f of pending)fs.append(field(f,true));pop.append(fs);host.append(more,pop)}
      next.append(host);
    }
    // The legacy table is a preview-only fallback; keep its shape selection
    // consistent with the selected real tool variant rather than its old default.
    if(group==='shape'){
      const mode=$('select[aria-label="形狀"]',next),shapeNames={line:'直線',arrow:'箭頭',rect:'矩形',ellipse:'橢圓',triangle:'三角形'};
      if(mode){const selected=shapeNames[variant]||label;if([...mode.options].some(x=>x.value===selected))mode.value=selected}
    }
    next.dataset.designContext=cacheKey;next.hidden=!$('#contextToggle')?.matches('[aria-expanded="true"]');ctx.replaceWith(next);
  }
  function chooseTool(button,variant){
    if(!button||button.disabled)return;
    for(const b of $$('.tool-button')){b.classList.remove('active');setPressed(b,false)}
    button.classList.add('active');setPressed(button,true);
    const group=button.dataset.group;
    const v=variant||chosen.get(group);
    currentGroup=group;renderContext(group,v,button.getAttribute('aria-label')||button.title); 
  }
  function selectVariant(button){
    if(button.disabled||!toolOpener)return;
    const selected=toolOpener,group=selected.dataset.group;
    chosen.set(group,button.dataset.variant);
    $$('.drawing-tool-option').forEach(b=>b.setAttribute('aria-checked',String(b===button)));
    const label=button.getAttribute('title')||button.textContent.trim();
    selected.setAttribute('aria-label',label);selected.setAttribute('title',label+'（按住或右鍵展開）');
    const svg=button.querySelector('svg');if(svg)selected.querySelector('svg')?.replaceWith(svg.cloneNode(true));
    chooseTool(selected,button.dataset.variant);closeTools(true);
  }
  function activateTool(group,variant){
    const button=$('.tool-button[data-group="'+esc(group)+'"]');if(!button||button.disabled)return;
    if(variant){const t=template('tool',group),v=t&&$('[data-variant="'+esc(variant)+'"]',parse(t));if(v&&!v.disabled){toolOpener=button;selectVariant(v);return}}
    chooseTool(button)
  }
  function dismiss(){
    const d=$('#nativeFunctionDialog dialog,dialog.ink-toolbar-customize,#inkDesignLocalDialog');
    if(toolbarDraft){applyToolbarLayout(toolbarDraft.before);toolbarDraft=null}
    if(d?.open)d.close();$('#nativeFunctionDialog')?.remove();$('dialog.ink-toolbar-customize')?.remove();$('#inkDesignLocalDialog')?.remove();
    const branding=$('#inkDesignBranding');branding?.__designCleanup?.();branding?.remove()
  }
  function dialog(name){
    const markup=template('dialog',name);if(!markup)return false;
    hideMenu();closeTools();dismiss();
    const section=parse(markup);$('#shell').append(section);
    const d=section.matches('dialog')?section:section.querySelector('dialog');
    if(d){d.removeAttribute('data-ink-preview-modal');d.removeAttribute('open');d.showModal?.();if(name==='customize')beginToolbar(d)}
    return true;
  }
  // #824 design-only visual projection of the *blank* Native 210×297 mm page.
  // The real Canvas, Renderer, pixels, document data and thumbnails remain Host-owned.
  function syncDesignBlankPage(){
    const workspace=$('#workspace');
    workspace?.querySelector('[data-ink-design-document-stage]')?.remove();
    if(!workspace||!doc())return;
    const stage=document.createElement('div');
    stage.className='ink-design-document-stage';
    stage.dataset.inkDesignDocumentStage='blank-local-210x297';
    stage.setAttribute('aria-hidden','true');
    stage.setAttribute('inert','');
    const paper=document.createElement('div');
    paper.className='ink-design-document-paper';
    stage.append(paper);workspace.append(stage);
  }
  function setDocument(on){
    dismiss();const markup=template('shell',on?'document':'empty');if(!markup)return;
    const old=$('#shell'),double=old.classList.contains('rail-double'),logo=$('#logoButton')?.textContent;
    const next=parse(markup);old.replaceWith(next);$('#app')?.setAttribute('data-document-active',String(on));
    if(double)next.classList.add('rail-double');if(logo&&$('#logoButton'))$('#logoButton').textContent=logo;
    panelCache.clear();contextCache.clear();chosen.clear();currentGroup='drawing';
    if(toolbarPreferences)applyToolbarLayout(toolbarPreferences);
    syncDesignBlankPage();
    syncRailColorHitTargets();paintColors();hideMenu();$('#logoButton')?.focus({preventScroll:true});
  }
  function activateDock(key){
    const button=$('.tab[data-tab="'+esc(key)+'"]'),zone=button?.closest('.dock-zone');if(!zone)return false;
    const oldPanel=$('.panel-host',zone),oldKey=oldPanel?.dataset.panel;
    if(oldKey===key)return true;
    if(oldPanel)panelCache.set(oldKey,oldPanel);
    const markup=template(doc()?'dock':'emptyDock',key)||(key==='navigator'&&template(doc()?'shell':'shell',doc()?'document':'empty'));
    const target=markup&&$('.dock-zone[data-zone="'+zone.dataset.zone+'"]',parse(markup));
    const replacement=panelCache.get(key)||target&&$('.panel-host',target);
    if(!oldPanel||!replacement)return false;
    oldPanel.replaceWith(replacement);
    for(const b of $$('.tab',zone)){const selected=b===button;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1}
    const label=button.getAttribute('aria-label'),trigger=$('.panel-menu-trigger',zone),pop=$('.panel-menu',zone);
    trigger?.setAttribute('aria-label',label+'面板選單');if(trigger)trigger.title=label+'面板選單';
    pop?.setAttribute('aria-label',label+'面板選單');const a=$('[data-expand]',zone);if(a)a.textContent=$('#rightDock')?.dataset.expanded===zone.dataset.zone?'還原三區':'展開'+label+'面板區';
    paintColors();button.focus({preventScroll:true});return true;
  }
  function closePanelMenus(){for(const b of $$('.panel-menu-trigger'))b.setAttribute('aria-expanded','false');for(const p of $$('.panel-menu'))p.hidden=true}
  function panelMenu(button){
    const pop=document.getElementById(button.getAttribute('aria-controls'));if(!pop)return;
    const opening=pop.hidden;closePanelMenus();pop.hidden=!opening;button.setAttribute('aria-expanded',String(opening));if(opening)$('[data-expand]',pop)?.focus()
  }
  function expandPanel(b){
    const dock=$('#rightDock'),key=b.dataset.expand;dock.dataset.expanded=dock.dataset.expanded===key?'':key;
    for(const a of $$('[data-expand]',dock)){const active=dock.dataset.expanded===a.dataset.expand;a.setAttribute('aria-expanded',String(active));a.textContent=active?'還原三區':'展開'+($('.tab[aria-selected="true"]',a.closest('.dock-zone'))?.textContent||'')+'面板區'}
    closePanelMenus();$('.panel-menu-trigger',b.closest('.dock-zone'))?.focus()
  }
  function syncRailColorHitTargets(){
    // In the captured double rail the color-state button overlaps the swap
    // button's center by 14×10px. Raise the two smaller actions above that hit
    // box after a design toggle, without changing any capture CSS/markup.
    const double=$('#shell')?.classList.contains('rail-double');
    for(const b of $$('#swapColors,#resetColors'))b.style.zIndex=double?'1':'';
  }
  function paintColors(){
    for(const [key,name] of [['fg','Foreground'],['bg','Background']]){
      for(const sw of $$('#colorState .'+key))sw.style.background=colors[key];
      for(const inp of $$('input[aria-label="'+name+'"]')){inp.value=colors[key];inp.parentElement.style.backgroundColor=colors[key]}
    }
    for(const b of $$('[data-color]'))setPressed(b,b.dataset.color.toLowerCase()===colors.fg.toLowerCase());
  }
  function hsv(h,s,v){const c=v*s,x=c*(1-Math.abs(h/60%2-1)),m=v-c;const a=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+a.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('')}
  let hue=0;
  function setHue(value,b=$('.ps-native-hue')){
    if(!b||b.getAttribute('aria-disabled')==='true')return;
    hue=clamp(Math.round(value),0,360);
    const y=1-hue/360,indicator=$('.ps-native-hue-indicator',b);
    b.setAttribute('aria-valuenow',String(hue));
    // The captured vertical strip runs 360° at the top and 0° at the bottom.
    // Keep the 11px arrow inside the track at both endpoints.
    if(indicator)indicator.style.top='calc('+(y*100).toFixed(4)+'% + '+(5.5*(1-2*y)).toFixed(3)+'px)';
    $('.color-plane')?.style.setProperty('--hue','hsl('+hue+' 100% 50%)');
  }
  function colorPointer(e,b){
    if(b.getAttribute('aria-disabled')==='true')return;
    const r=b.getBoundingClientRect(),x=clamp((e.clientX-r.left)/r.width,0,1),y=clamp((e.clientY-r.top)/r.height,0,1);
    if(b.matches('.ps-native-hue'))setHue((1-y)*360,b)
    else {colors.fg=hsv(hue,x,1-y);const marker=$('.color-plane-marker',b);if(marker){marker.style.left=(x*100)+'%';marker.style.top=(y*100)+'%';marker.style.background=colors.fg};paintColors()}
  }
  // Captured navigator baselines differ: desktop 70.2%/450, compact 31.71%/321.
  // Reading defaultValue preserves the source-backed Fit setting after live edits.
  const fitZoom=()=>Number($('[aria-label="Zoom percent"]')?.defaultValue)||70.2;
  const fitSlider=()=>Number($('[aria-label="Navigator zoom"]')?.defaultValue)||450;
  function zoom(value){
    const n=$('[aria-label="Zoom percent"]'),r=$('[aria-label="Navigator zoom"]');if(!n||n.disabled)return;
    const base=fitZoom(),v=clamp(Number(value)||base,3,12800);n.value=String(Math.round(v*100)/100);
    if(r){r.value=String(clamp(Math.round(fitSlider()+Math.log(v/base)*115),0,1000));r.setAttribute('aria-valuetext',n.value+'%')}
  }
  function opacity(v){
    const n=$('[data-panel="layers"] [data-key="opacity"]'),r=$('[aria-label="Layer opacity"]');if(!n||!r)return;
    const s=String(clamp(Number(v)||0,0,100));n.value=r.value=s;const out=r.closest('.range-row')?.querySelector('output');if(out)out.textContent=s;
  }
  function range(b){const output=b.closest('.range-row')?.querySelector('output');if(output)output.textContent=b.value;
    if(b.getAttribute('aria-label')==='Brush size'){const o=$('[data-brush-size-display]');if(o)o.textContent=b.value+' px'}
    if(b.getAttribute('aria-label')==='Brush preview size')b.closest('.panel-host')?.style.setProperty('--brush-preview-scale',String(Number(b.value)/60));
  }
  function localDialog(title,markup,submit){
    dismiss();hideMenu();const d=document.createElement('dialog');d.id='inkDesignLocalDialog';d.className='ink-dialog';d.setAttribute('aria-label',title);
    d.innerHTML='<form method="dialog"><header class="dialog-header"><h2></h2><button type="submit" value="cancel" class="dialog-close" formnovalidate aria-label="關閉">×</button></header><div class="dialog-body"><p>設計預覽（不執行 Native）</p>'+markup+'</div><footer class="dialog-footer"><button value="cancel" formnovalidate>取消</button><button value="confirm" class="primary">確認</button></footer></form>';
    $('h2',d).textContent=title;$('#shell').append(d);d.addEventListener('close',()=>{if(d.returnValue==='confirm')submit?.(d);d.remove();$('#logoButton')?.focus()});d.showModal();
  }
  function filePreview(command,label){
    const opening=['open','open-location'].includes(command),importing=command==='import-image',exporting=command.startsWith('export:');
    localDialog(label, (importing?'':'<label>位置 <select name="location"><option>這台裝置</option><option>Google Drive（示意）</option></select></label>')+
      (opening||importing?'<label data-local>選擇檔案 <input type="file" name="file" required'+(importing?' accept="image/*"':'')+'></label><label data-drive hidden>選擇作品 <select name="work"><option>示意作品 A4</option></select></label>':'<label>名稱 <input name="name" required value="示意文件 A4'+(exporting?'.'+command.split(':')[1]:'')+'"></label>'),()=>{if(opening)setDocument(true);note(label+'完成（設計示意）')});
    const d=$('#inkDesignLocalDialog'),loc=$('[name="location"]',d),file=$('[name="file"]',d);
    if(loc&&file){const refresh=()=>{const local=loc.selectedIndex===0,l=$('[data-local]',d),r=$('[data-drive]',d);l.hidden=!local;r.hidden=local;file.required=local};loc.addEventListener('change',refresh);refresh()}
  }
  function recipe(command){
    const importing=command==='recipe-workflow';localDialog(importing?'匯入 Recipe':'選擇既有 Recipe',
      (importing?'<label>選擇來源檔 <input type="file" data-recipe-file></label><label data-recipe-fallback hidden>來源格式 <select data-recipe-format><option value="">請選擇</option><option>Photoshop Action</option><option>Illustrator JSX</option><option>Figma Skill</option><option>Canva 資料集</option></select></label>':'<label>既有 Recipe <select data-recipe-existing><option value="">請選擇</option><option>A4 版面（示意）</option></select></label>')+'<p data-recipe-preview aria-live="polite"></p><label><input type="checkbox" data-recipe-approve disabled> 核准執行（示意）</label>',()=>note('Recipe 執行完成（設計示意）'));
    const d=$('#inkDesignLocalDialog'),confirm=$('[value="confirm"]',d),source=$('[data-recipe-file],[data-recipe-existing]',d),approve=$('[data-recipe-approve]',d),format=$('[data-recipe-format]',d),fallback=$('[data-recipe-fallback]',d);confirm.disabled=true;
    const update=()=>{
      const name=importing?source.files[0]?.name:source.value;
      const detected=importing&&name&&{'.atn':'Photoshop Action','.jsx':'Illustrator JSX'}[name.match(/\.[^.]+$/)?.[0].toLowerCase()];
      if(fallback)fallback.hidden=!importing||!name||!!detected;
      const resolved=importing?(detected||(!fallback.hidden&&format.selectedIndex>0?format.value:'')):'INK Recipe';
      const ok=!!name&&!!resolved&&doc();
      $('[data-recipe-preview]',d).textContent=name?(resolved?'預覽（示意）：'+name+' · '+resolved:'請選擇來源格式'):'';
      approve.disabled=!ok;approve.checked=false;confirm.disabled=true;
    };
    source.addEventListener('change',()=>{if(format)format.selectedIndex=0;update()});format?.addEventListener('change',update);approve.addEventListener('change',()=>confirm.disabled=!approve.checked||!doc())
  }
  function branding(){
    hideMenu();dismiss();const v=window.INK_DESIGN_BRANDING_VIEW?.({ownerUpload:'#',accept:'image/png,image/jpeg,image/webp,image/gif,image/svg+xml'});if(!v)return;
    v.backdrop.id='inkDesignBranding';v.backdrop.hidden=false;document.body.append(v.backdrop);
    // A local review candidate only; editing this dialog never changes the live shell or GitHub.
    const baseline={name:$('#logoButton')?.textContent?.trim()||'INK',title:document.title};
    v.nameInput.value=baseline.name;v.titleInput.value=baseline.title;
    const supported=new Set(['image/png','image/jpeg','image/webp','image/gif','image/svg+xml']);
    const limit=768*1024;
    let pending=0,closed=false,logoUrl=null,loadedLogo=null;
    // Old MASTER design helper: mouse-only header drag, with an unchanged centered default.
    let drag=null,offsetX=0,offsetY=0;
    const endBrandDrag=e=>{
      if(!drag || (e && e.pointerId!==drag.id))return;
      const id=drag.id;drag=null;v.header.removeAttribute('data-dragging');
      if(v.header.hasPointerCapture(id))v.header.releasePointerCapture(id);
    };
    const resetBrandPosition=()=>{endBrandDrag();offsetX=offsetY=0;v.panel.style.transform='';};
    const cleanupBrandDrag=()=>{endBrandDrag();window.removeEventListener('resize',resetBrandPosition);};
    v.backdrop.__designCleanup=cleanupBrandDrag;
    v.header.addEventListener('pointerdown',e=>{
      if(e.button!==0 || e.pointerType!=='mouse' || innerWidth<=600 ||
         e.target.closest('button,input,a'))return;
      const r=v.panel.getBoundingClientRect();e.preventDefault();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height,
        offsetX,offsetY};
      v.header.setPointerCapture(e.pointerId);v.header.dataset.dragging='true';
    });
    v.header.addEventListener('pointermove',e=>{
      if(!drag || e.pointerId!==drag.id)return;
      const x=clamp(e.clientX-drag.x,8-drag.left,innerWidth-drag.width-8-drag.left);
      const y=clamp(e.clientY-drag.y,8-drag.top,innerHeight-drag.height-8-drag.top);
      offsetX=drag.offsetX+x;offsetY=drag.offsetY+y;
      v.panel.style.transform='translate('+offsetX+'px,'+offsetY+'px)';
    });
    v.header.addEventListener('pointerup',endBrandDrag);
    v.header.addEventListener('pointercancel',endBrandDrag);
    window.addEventListener('resize',resetBrandPosition);
    const show=(message,state='')=>{v.status.textContent=message;v.status.dataset.state=state;v.status.hidden=!message};
    const changed=()=>!!loadedLogo||v.nameInput.value.trim()!==baseline.name||v.titleInput.value.trim()!==baseline.title;
    const refresh=()=>{v.exportButton.disabled=closed||pending>0||!changed();v.clearButton.disabled=pending>0};
    const release=()=>{if(logoUrl){URL.revokeObjectURL(logoUrl);logoUrl=null}};
    const close=()=>{closed=true;release();cleanupBrandDrag();v.backdrop.remove();$('#logoButton')?.focus()};
    function svgSafe(raw){
      if(!/^\s*(?:<\?xml[^>]*\?>\s*)?<svg\b/i.test(raw)||!/\bviewBox\s*=\s*["'][^"']+["']/i.test(raw)||!/<\/svg\s*>\s*$/.test(raw))return false;
      if(/<!|<\?(?!xml\b)|\bon[a-z][\w-]*\s*=|\b(?:href|src|style)\s*=|url\s*\(|@import|javascript:|data:/i.test(raw))return false;
      const allowed=new Set(['svg','g','path','rect','circle','ellipse','line','polyline','polygon','title','desc']);
      for(const m of raw.matchAll(/<\s*\/?\s*([a-z][\w:.-]*)\b/gi))if(!allowed.has(m[1].toLowerCase()))return false;
      return true;
    }
    function decodeAsset(readerData,type){
      const match=/^data:(image\/(?:png|jpeg|webp|gif|svg\+xml));base64,([a-z0-9+/=]+)$/i.exec(readerData);
      if(!match||match[1].toLowerCase()!==type)throw Error('圖檔編碼與格式不一致');
      const binary=atob(match[2]);if(!binary.length)throw Error('圖檔內容為空');
      if(type==='image/svg+xml'){
        if(!svgSafe(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0)))))throw Error('SVG 含有未允許的內容');
      }else if(type==='image/png'){
        if(binary.slice(0,8)!=='\x89PNG\r\n\x1a\n')throw Error('PNG 格式不正確');
      }else if(type==='image/jpeg'){
        if(binary.charCodeAt(0)!==255||binary.charCodeAt(1)!==216||binary.charCodeAt(binary.length-2)!==255||binary.charCodeAt(binary.length-1)!==217)throw Error('JPEG 格式不正確');
      }else if(type==='image/gif'){
        if(!['GIF87a','GIF89a'].includes(binary.slice(0,6)))throw Error('GIF 格式不正確');
      }else if(type==='image/webp'){
        if(binary.slice(0,4)!=='RIFF'||binary.slice(8,12)!=='WEBP')throw Error('WebP 格式不正確');
      }
      return {media_type:type,base64:match[2]};
    }
    v.closeX.onclick=v.dismiss.onclick=close;
    v.nameInput.oninput=v.titleInput.oninput=()=>{show('');refresh()};
    v.logoFile.choose.onclick=()=>v.logoFile.input.click();
    v.logoFile.input.onchange=()=>{
      const file=v.logoFile.input.files[0];v.logoFile.input.value='';if(!file)return;
      if(!supported.has(file.type)||!file.size||file.size>limit){show('Logo 圖檔格式或大小不符（限 768 KB）。','error');return}
      pending++;refresh();const reader=new FileReader();
      reader.onload=()=>{
        try{
          const asset=decodeAsset(String(reader.result),file.type);
          if(Math.ceil(asset.base64.length*3/4)>limit)throw Error('Logo 圖檔超過 768 KB');
          if(closed)return;
          loadedLogo=asset;release();logoUrl=URL.createObjectURL(file);
          v.logoImage.src=logoUrl;v.logoFile.filename.textContent=file.name;
          show('Logo 已加入本機網站預設候選；尚未發布。','ready');
        }catch(error){if(!closed)show('圖檔無法使用：'+error.message,'error')}
        finally{pending--;refresh()}
      };
      reader.onerror=()=>{pending--;refresh();if(!closed)show('無法讀取圖檔；候選沒有變更。','error')};
      reader.readAsDataURL(file);
    };
    v.clearButton.onclick=()=>{
      if(pending)return;
      loadedLogo=null;release();v.logoImage.removeAttribute('src');v.logoFile.filename.textContent='未選擇檔案';
      v.nameInput.value=baseline.name;v.titleInput.value=baseline.title;show('未提交變更已清除；網站品牌沒有改變。');refresh();
    };
    v.exportButton.onclick=()=>{
      try{
        if(!changed()||pending)throw Error('沒有可提交的變更');
        const name=v.nameInput.value.trim(),title=v.titleInput.value.trim();
        if(!name||!title||name.length>32||title.length>100||/[\u0000-\u001f\u007f<>]/u.test(name+title))throw Error('網站名稱或標題不符合規格');
        const candidate={
          schema:'INK_SITE_BRANDING_CANDIDATE_V2',status:'AWAITING_REVIEW',
          intent:'SET_WEBSITE_DEFAULT_AFTER_RELEASE',site:'https://thedoorw.github.io/INK/',
          destination:'thedoorw/INK-Browser-QA (Private source) -> Static Sync009 -> thedoorw/INK (Public)',
          metadata:{name,title},assets:loadedLogo?{logo:loadedLogo}:{},
          publication_note:'本檔為網站預設候選；須經 INK PUBLISH、Private QA、Public exact-HEAD 核准與 Pages 部署後才會跨裝置生效。'
        };
        const url=URL.createObjectURL(new Blob([JSON.stringify(candidate,null,2)+'\n'],{type:'application/json'}));
        const a=document.createElement('a');a.href=url;a.download='INK_SITE_BRANDING_CANDIDATE.json';document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
        show('本機候選已下載；需經 INK PUBLISH 審查及正式核准才會發布。','ready');
      }catch(error){show(error.message,'error')}
    };
    $('[data-ink-brand-owner-favicon]',v.backdrop)?.addEventListener('click',e=>{e.preventDefault();show('Favicon 正式發布不在此設計候選範圍。')});
    v.backdrop.addEventListener('click',e=>{if(e.target===v.backdrop)close()});
    v.backdrop.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();close()}
      if(e.key==='Tab'){const a=$$('button:not(:disabled),input:not([hidden]),a[href]',v.panel).filter(x=>x.getClientRects().length),i=a.indexOf(document.activeElement);if(e.shiftKey&&i===0){e.preventDefault();a.at(-1).focus()}if(!e.shiftKey&&i===a.length-1){e.preventDefault();a[0].focus()}}
    });
    refresh();v.nameInput.focus();
  }
  function command(b){
    if(b.disabled)return;const k=b.dataset.command,label=$('.menu-label',b)?.textContent||b.textContent.trim();
    if(k==='new')return dialog('new');
    if(k==='branding')return branding();
    if(['open','open-location','save','save-location','import-image'].includes(k)||k?.startsWith('export:'))return filePreview(k,label);
    if(['recipe-engine','recipe-workflow'].includes(k))return recipe(k);
    if(k==='close')return localDialog(label,'<p>關閉目前示意文件？</p>',()=>setDocument(false));
    if(k==='fullscreen'){hideMenu();document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>note('瀏覽器未允許全螢幕'));return}
    if(['zoom-in','zoom-out','fit','fit-artboard','100','200'].includes(k)){hideMenu();activateDock('navigator');const v=Number($('[aria-label="Zoom percent"]')?.value)||fitZoom();zoom(k==='zoom-in'?v*1.2:k==='zoom-out'?v/1.2:k==='100'?100:k==='200'?200:fitZoom());return}
    if(k==='adjustments'){hideMenu();activateDock('adjustments');return}
    if(k?.startsWith('panel:')){hideMenu();activateDock(k.slice(6));return}
    if(k?.startsWith('translate-'))return recipe('recipe-workflow');
    // Do not turn Native-only commands into false functional claims.
    hideMenu();note(label+'：Native 命令未接入；本稿僅檢視設計。');
  }
  function sizeInfo(){
    const w=$('[data-size-field="width"]'),h=$('[data-size-field="height"]'),units=$('[data-size-field="units"]'),info=$('[data-size-preview]');
    if(w&&h&&info)info.textContent=w.value+' × '+h.value+' '+(units?.value||'mm')+' · '+(Number(w.value)>Number(h.value)?'landscape':'portrait');
  }
  function more(b){const p=$('#toolOptionsMore');if(!p)return;const on=!p.matches(':popover-open');if(on){const r=b.getBoundingClientRect();p.style.left=clamp(r.left,8,innerWidth-220)+'px';p.style.top='8px';p.showPopover();p.style.top=Math.max(8,r.top-p.offsetHeight-6)+'px'}else p.hidePopover();b.setAttribute('aria-expanded',String(on))}
  // Toolbar customization is a cancellable design transaction. The rail can
  // preview edits live; Cancel/close/Escape restore the exact saved order and
  // visibility. Apply is the only operation that updates committed settings.
  function readToolbarLayout(){
    const cells=$$('.tool-area > .tool-cell'),key=c=>$('.tool-button[data-group]',c)?.dataset.group;
    return {visible:cells.filter(c=>!c.hidden).map(key).filter(Boolean),extra:cells.filter(c=>c.hidden).map(key).filter(Boolean)};
  }
  function cloneLayout(v){return {visible:[...v.visible],extra:[...v.extra]}}
  function applyToolbarLayout(layout){
    const area=$('.tool-area');if(!area)return;
    const cells=new Map($$('.tool-cell',area).map(c=>[$('.tool-button[data-group]',c)?.dataset.group,c]));
    for(const [ids,hidden] of [[layout.visible,false],[layout.extra,true]])for(const id of ids){
      const c=cells.get(id);if(c){area.append(c);c.hidden=hidden}
    }
  }
  function defaultToolbarLayout(){
    const source=parse(template('dialog','customize'));
    const visible=$$('[data-tb-list="visible"] .ink-toolbar-customize-row',source).map(r=>$('[data-tb-id]',r)?.dataset.tbId).filter(Boolean);
    const extra=$$('[data-tb-list="extra"] .ink-toolbar-customize-row',source).map(r=>$('[data-tb-id]',r)?.dataset.tbId).filter(Boolean);
    return {visible,extra};
  }
  function renderToolbarDialog(d,layout,focusId=null,focusAction=null){
    if(!d)return;
    const source=parse(template('dialog','customize'));
    const originals=new Map($$('.ink-toolbar-customize-row',source).map(r=>[$('[data-tb-id]',r)?.dataset.tbId,r]));
    for(const [kind,ids] of [['visible',layout.visible],['extra',layout.extra]]){
      const list=$('[data-tb-list="'+kind+'"]',d);
      const scrolled=list.scrollTop;list.replaceChildren();
      if(!ids.length){list.textContent=kind==='extra'?'沒有輔助工具':'沒有顯示工具';continue}
      ids.forEach((id,i)=>{
        const row=originals.get(id)?.cloneNode(true);if(!row)return;
        const label=$('.ink-toolbar-customize-label',row)?.textContent||id;
        for(const b of $$('[data-tb-action]',row))b.remove();
        const button=(action,caption,disabled=false)=>{
          const b=document.createElement('button');b.type='button';b.dataset.tbAction=action;b.dataset.tbId=id;b.textContent=caption;b.disabled=disabled;b.setAttribute('aria-label',label+'：'+caption);row.append(b);
        };
        if(kind==='visible'){button('up','↑',i===0);button('down','↓',i===ids.length-1);button('hide','移出',ids.length===1)}
        else button('show','加入');
        list.append(row);
      });
      list.scrollTop=scrolled;
    }
    const status=$('.ink-toolbar-customize-status',d);
    if(status)status.textContent='顯示 '+layout.visible.length+' 組工具，輔助 '+layout.extra.length+' 組。設定只影響此草稿。';
    if(focusId){
      const row=$('[data-tb-id="'+esc(focusId)+'"]',d)?.closest('.ink-toolbar-customize-row');
      ($('[data-tb-action="'+esc(focusAction||'')+'"]:not(:disabled)',row||d)||$('button:not(:disabled)',row||d))?.focus({preventScroll:true});
    }
  }
  function beginToolbar(d){
    const before=readToolbarLayout();
    toolbarDraft={dialog:d,before:cloneLayout(before),layout:cloneLayout(before)};
    // Initial default capture is unchanged; rebuild rows only if the current
    // rail differs from the captured dialog's default ordering/visibility.
    const orig=defaultToolbarLayout();
    if(JSON.stringify(orig)!==JSON.stringify(before))renderToolbarDialog(d,before);
  }
  function toolbar(b){
    const a=b.dataset.tbAction,d=b.closest('dialog.ink-toolbar-customize');
    if(!d)return;
    if(!toolbarDraft)beginToolbar(d);
    if(a==='apply'){toolbarPreferences=cloneLayout(toolbarDraft.layout);toolbarDraft=null;applyToolbarLayout(toolbarPreferences);dismiss();$('#railCustomize')?.focus({preventScroll:true});return}
    if(a==='reset'){toolbarDraft.layout=defaultToolbarLayout();applyToolbarLayout(toolbarDraft.layout);renderToolbarDialog(d,toolbarDraft.layout);return}
    if(['save','load'].includes(a)){note('工具列預設：僅設計示意，不讀寫正式設定');return}
    const id=b.dataset.tbId,layout=toolbarDraft.layout,index=layout.visible.indexOf(id);
    if((a==='up'||a==='down')&&index!==-1){const next=index+(a==='up'?-1:1);if(next>=0&&next<layout.visible.length)[layout.visible[index],layout.visible[next]]=[layout.visible[next],layout.visible[index]]}
    else if(a==='hide'&&index!==-1&&layout.visible.length>1){layout.visible.splice(index,1);layout.extra.push(id)}
    else if(a==='show'){const ex=layout.extra.indexOf(id);if(ex!==-1){layout.extra.splice(ex,1);layout.visible.push(id)}}
    else return;
    applyToolbarLayout(layout);renderToolbarDialog(d,layout,id,a==='hide'?'show':a==='show'?'hide':a);
  }
  document.addEventListener('cancel',e=>{
    if(e.target.matches('dialog.ink-toolbar-customize')){e.preventDefault();dismiss();$('#railCustomize')?.focus({preventScroll:true})}
  },true);
  // Also cover externally closed dialogs (close(), escape fallback, etc.).
  // Associate the transaction with the actual dialog so a delayed close
  // event from a previous modal cannot rollback a newly opened transaction.
  document.addEventListener('close',e=>{
    const d=e.target;if(!d.matches('dialog.ink-toolbar-customize'))return;
    if(toolbarDraft?.dialog===d){applyToolbarLayout(toolbarDraft.before);toolbarDraft=null}
    if(!d.open&&d.isConnected){d.remove();$('#railCustomize')?.focus({preventScroll:true})}
  },true);
  // Pointer drag and keyboard for layout presentation (old MASTER and source-backed dock semantics).
  let drag=null;
  document.addEventListener('pointerdown',e=>{
    const b=e.target.closest('button.tool-button[data-group]');if(b&&!b.disabled&&e.button===0&&b.hasAttribute('aria-haspopup')){clearTimeout(holdTimer);suppressClick=false;holdTimer=setTimeout(()=>{suppressClick=tools(b.dataset.group,b)},430)}
    const color=e.target.closest('.color-plane,.ps-native-hue');if(color){drag={kind:'color',b:color};colorPointer(e,color);color.setPointerCapture(e.pointerId)}
    const sep=e.target.closest('#dockResizer,[data-split]');if(sep){drag={kind:'separator',b:sep,x:e.clientX,y:e.clientY,width:$('#rightDock').getBoundingClientRect().width,heights:$$('.dock-zone').map(z=>z.getBoundingClientRect().height)};sep.setPointerCapture(e.pointerId)}
    const tab=e.target.closest('.tab[data-tab]');if(tab&&e.button===0){drag={kind:'tab',b:tab,x:e.clientX};tab.setPointerCapture(e.pointerId)}
    if(!e.target.closest('#mainMenu,#logoButton'))hideMenu();
    if(!e.target.closest('#toolGroupMenu,.tool-button')&&$('#toolGroupMenu')?.matches(':popover-open'))closeTools();
    if(!e.target.closest('.panel-menu,.panel-menu-trigger'))closePanelMenus();
    if(!e.target.closest('[data-opacity-popup],[data-opacity-toggle]')){const p=$('[data-opacity-popup]');if(p)p.hidden=true;$('[data-opacity-toggle]')?.setAttribute('aria-expanded','false')}
  });
  function resizeDock(v){const w=clamp(v,240,400);$('#shell').style.setProperty('--dock-width',w+'px');$('#dockResizer')?.setAttribute('aria-valuenow',String(Math.round(w)))}
  function resizeSplit(b,heights,delta){const n=Number(b.dataset.split),dock=$('#rightDock');if(dock.dataset.expanded)return;const min=[168,96,104],pair=heights[n]+heights[n+1];if(pair<min[n]+min[n+1])return;const next=clamp(heights[n]+delta,min[n],pair-min[n+1]);if(n===0){dock.style.setProperty('--zone-top',next+'px');dock.style.setProperty('--zone-middle',(pair-next)+'px')}else dock.style.setProperty('--zone-middle',next+'px');b.setAttribute('aria-valuenow',String(Math.round(next/pair*100)))}
  document.addEventListener('pointermove',e=>{if(!drag)return;const {kind,b}=drag;if(kind==='color')colorPointer(e,b);else if(kind==='separator'){if(b.id==='dockResizer')resizeDock(drag.width+drag.x-e.clientX);else resizeSplit(b,drag.heights,e.clientY-drag.y)}else if(kind==='tab'&&Math.abs(e.clientX-drag.x)>5){drag.moved=true;b.style.transform='translateX('+(e.clientX-drag.x)+'px)'}});
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{clearTimeout(holdTimer);if(!drag)return;const {kind,b,moved}=drag;if(kind==='tab'){b.style.transform='';if(moved&&type==='pointerup'){const row=b.closest('.tab-row'),peer=$$('.tab',row).filter(x=>x!==b).sort((a,c)=>Math.abs(a.getBoundingClientRect().left-e.clientX)-Math.abs(c.getBoundingClientRect().left-e.clientX))[0];if(peer){const r=peer.getBoundingClientRect();e.clientX<r.left+r.width/2?peer.before(b):peer.after(b)}suppressClick=true}}drag=null});
  document.addEventListener('contextmenu',e=>{const b=e.target.closest('.tool-button[data-group]');if(b&&!b.disabled&&tools(b.dataset.group,b))e.preventDefault()});
  // Old MASTER opens categories and submenus as the mouse traverses the menu.
  // Do not steal focus from click/keyboard navigation, or use touch/pen hover.
  document.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&hoverBlockedSubmenu&&
      Math.hypot(e.clientX-hoverBlockedSubmenu.x,e.clientY-hoverBlockedSubmenu.y)>8)hoverBlockedSubmenu=null;
  });
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse')return;
    const m=$('#mainMenu');if(!m||m.hidden)return;
    const b=e.target.closest('.menu-category,[data-submenu]');if(!b||!m.contains(b))return;
    if(b.matches('.menu-category')&&b.dataset.category!==currentCategory){hoverOpenedSubmenu=null;hoverBlockedSubmenu=null;menu(b.dataset.category,null,false)}
    else if(b.matches('[data-submenu]')&&!b.disabled&&b.getAttribute('aria-expanded')!=='true'){
      // Closing a submenu replaces its DOM node under the stationary pointer.
      // That replacement is not a fresh hover intent; wait for real movement.
      if(hoverBlockedSubmenu?.category===currentCategory&&hoverBlockedSubmenu.label===b.dataset.submenu)return;
      hoverOpenedSubmenu={category:currentCategory,label:b.dataset.submenu};
      menu(currentCategory,b.dataset.submenu,false);
    }
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.matches(':disabled'))return;
    if(b.id==='logoButton'){if($('#mainMenu')?.hidden)menu(currentCategory);else hideMenu();return}
    if(b.matches('.menu-category')){hoverOpenedSubmenu=null;hoverBlockedSubmenu=null;menu(b.dataset.category);return}
    if(b.matches('[data-submenu]')){
      const expanded=b.getAttribute('aria-expanded')==='true',recentMouseHover=(e.pointerType==='mouse'||(!e.pointerType&&e.detail>0))&&expanded&&
        hoverOpenedSubmenu?.category===currentCategory&&hoverOpenedSubmenu.label===b.dataset.submenu;
      hoverOpenedSubmenu=null;
      if(!recentMouseHover){
        hoverBlockedSubmenu=expanded?{category:currentCategory,label:b.dataset.submenu,x:e.clientX,y:e.clientY}:null;
        menu(currentCategory,expanded?null:b.dataset.submenu);
      }
      return;
    }
    if(b.matches('[data-command]')){command(b);return}
    if(b.matches('.tool-button[data-group]')){if(suppressClick){suppressClick=false;return}chooseTool(b);closeTools();return}
    if(b.matches('.drawing-tool-option')){selectVariant(b);return}
    if(b.matches('.tab[data-tab]')){if(suppressClick){suppressClick=false;return}activateDock(b.dataset.tab);return}
    if(b.matches('.panel-menu-trigger')){panelMenu(b);return}
    if(b.matches('[data-expand]')){expandPanel(b);return}
    if(b.id==='railToggle'){$('#shell').classList.toggle('rail-double');syncRailColorHitTargets();paintColors();return}
    if(b.id==='swapColors'){[colors.fg,colors.bg]=[colors.bg,colors.fg];paintColors();return}
    if(b.id==='resetColors'){colors.fg='#000000';colors.bg='#ffffff';paintColors();return}
    if(b.id==='colorState'){activateDock('color');return}
    if(b.matches('[data-size-cancel],dialog .dialog-close,[data-tb-action="cancel"]')){const custom=b.closest('dialog.ink-toolbar-customize');dismiss();(custom?$('#railCustomize'):$('#logoButton'))?.focus({preventScroll:true});return}
    if(b.matches('[data-size-apply]')){setDocument(true);return}
    if(b.matches('[data-size-swap]')){const w=$('[data-size-field="width"]'),h=$('[data-size-field="height"]');if(w&&h){[w.value,h.value]=[h.value,w.value];sizeInfo()}return}
    if(b.matches('[data-size-save-preset]')){const s=$('[data-size-preset]'),w=$('[data-size-field="width"]'),h=$('[data-size-field="height"]');if(s&&w&&h){const label=w.value+' × '+h.value;const o=new Option(label,label,true,true);o.dataset.width=w.value;o.dataset.height=h.value;s.add(o);s.value=label}return}
    if(b.matches('[data-tb-action]')){toolbar(b);return}
    if(b.id==='contextToggle'){const p=b.closest('.context-float'),show=p.classList.toggle('expanded');if(!show&&$('#toolOptionsMore')?.matches(':popover-open'))$('#toolOptionsMore').hidePopover();b.setAttribute('aria-expanded',String(show));b.setAttribute('aria-label',show?'收合工具選項':'展開工具選項');const content=$('#contextControls');if(content)content.hidden=!show;return}
    if(b.id==='railCustomize'){dialog('customize');return}
    if(b.matches('.context-drawing-more')){more(b);return}
    if(b.matches('[data-zoom]')){const n=Number($('[aria-label="Zoom percent"]')?.value)||fitZoom();zoom(b.dataset.zoom==='plus'?n*1.2:b.dataset.zoom==='minus'?n/1.2:b.dataset.zoom==='actual'?100:fitZoom());return}
    if(b.matches('[data-color]')){colors.fg=b.dataset.color;paintColors();return}
    if(b.matches('[data-swatch-disclosure]')){const grid=$('.swatch-grid',b.closest('.swatch-group'));if(grid){grid.hidden=!grid.hidden;b.setAttribute('aria-expanded',String(!grid.hidden))}return}
    if(b.matches('[data-opacity-toggle]')){const p=$('[data-opacity-popup]');if(p){p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden))}return}
    if(b.matches('[data-layer-lock-selected]')){const locked=b.getAttribute('aria-pressed')!=='true';setPressed(b,locked);$('span',b).textContent=locked?'Locked':'Unlocked';b.setAttribute('aria-label',locked?'Unlock selected layer':'Lock selected layer');const f=$('[data-panel="layers"] fieldset');if(f)f.disabled=locked;return}
    if(b.matches('[data-activate-native-tool]')){const key=b.dataset.activateNativeTool;activateTool(key==='brush'?'drawing':'text',key==='brush'?'brush':'horizontal-tb');setPressed(b,true);if(key==='brush'){const p=b.closest('.panel-host');$$('fieldset',p).forEach(f=>f.disabled=false);const r=$('[data-brush-reset]',p);if(r)r.disabled=false}return}
    if(b.matches('[data-brush-reset]')){const r=$('[aria-label="Brush size"]');if(r){r.value='24';range(r)}return}
    if(b.matches('[data-align]')){for(const x of $$('[data-align]',b.closest('.panel-host')))x.setAttribute('aria-checked',String(x===b));return}
    if(b.matches('[data-adjustment]')){for(const x of $$('[data-adjustment]',b.closest('.panel-host'))){setPressed(x,x===b);x.style.outline=x===b?'1px solid currentColor':'';}note(b.getAttribute('aria-label')+'（設計預覽；未修改影像）');return}
    if(b.matches('[data-action]')&&b.closest('[data-panel="layers"]')){note(b.title+'：圖層資料為保留區，未修改文件。');return}
    if(b.matches('[data-legacy-preview]')){note('舊稿情境控制（設計示意）');return}
  });
  document.addEventListener('input',e=>{
    const b=e.target,name=b.getAttribute('aria-label');
    if(b.matches('[data-size-field]'))sizeInfo();
    if(name==='Zoom percent')zoom(b.value);
    if(name==='Navigator zoom')zoom(fitZoom()*Math.exp((Number(b.value)-fitSlider())/115));
    if(name==='Layer opacity'||b.matches('[data-panel="layers"] [data-key="opacity"]'))opacity(b.value);
    if(b.matches('input[type="range"]'))range(b);
    if(b.matches('input[type="color"]')&&['Foreground','Background'].includes(name)){colors[name==='Foreground'?'fg':'bg']=b.value;paintColors()}
  });
  document.addEventListener('change',e=>{
    const b=e.target;if(b.matches('[data-size-preset]')){const o=b.selectedOptions[0];if(o?.dataset.width){$('[data-size-field="width"]').value=o.dataset.width;$('[data-size-field="height"]').value=o.dataset.height;sizeInfo()}}
    if(b.matches('#contextControls select[aria-label="形狀"]')&&currentGroup==='shape'){
      const variants={'直線':'line','箭頭':'arrow','矩形':'rect','橢圓':'ellipse','三角形':'triangle'};
      if(variants[b.value]){activateTool('shape',variants[b.value]);$('#contextControls select[aria-label="形狀"]')?.focus({preventScroll:true});return}
    }
    if(b.closest('#contextControls'))note('數值只保留於設計預覽，未修改正式文件。')
  });
  function moveFocus(list,from,key){if(!list.length)return;const i=list.indexOf(from),next=key==='Home'?0:key==='End'?list.length-1:(i+(['ArrowRight','ArrowDown'].includes(key)?1:list.length-1))%list.length;list[next].focus({preventScroll:true})}
  document.addEventListener('keydown',e=>{
    const b=e.target,key=e.key,m=$('#mainMenu'),t=$('#toolGroupMenu');
    if(b.matches('.ps-native-hue')&&['ArrowUp','ArrowDown','Home','End'].includes(key)){
      e.preventDefault();
      setHue(key==='Home'?0:key==='End'?360:clamp(hue+(key==='ArrowUp'?5:-5),0,360),b);
      return;
    }
    if(key==='Escape'){if(t?.matches(':popover-open')){e.preventDefault();closeTools(true)}else if(m&&!m.hidden){e.preventDefault();hideMenu(true)}else if($('.panel-menu:not([hidden])')){const prev=$('.panel-menu-trigger[aria-expanded="true"]');closePanelMenus();prev?.focus()}return}
    if(b.matches('.tool-button[data-group]')&&['ArrowDown','ArrowUp'].includes(key)&&b.hasAttribute('aria-haspopup')){if(tools(b.dataset.group,b))e.preventDefault();return}
    if(t?.matches(':popover-open')&&t.contains(b)&&['ArrowDown','ArrowUp','Home','End'].includes(key)){e.preventDefault();moveFocus($$('.drawing-tool-option:not(:disabled)',t),b,key);return}
    if(m&&!m.hidden&&m.contains(b)){
      // Match the pinned Native menu-ui keyboard route: category Right enters
      // the first row; a main-row Right selects the next category; submenu
      // rows have a separate focus list and Left returns to their parent.
      const tabs=$$('.menu-category',m),child=b.closest('.menu-submenu'),isTab=b.matches('.menu-category');
      const rows=$$('.menu-pane .menu-row:not(:disabled)',m),mainRows=rows.filter(x=>!x.closest('.menu-submenu'));
      const list=child?$$('.menu-row:not(:disabled)',child):isTab?tabs:mainRows;
      if(['ArrowDown','ArrowUp','Home','End'].includes(key)){e.preventDefault();moveFocus(list,b,key);return}
      if(key==='ArrowRight'){
        e.preventDefault();
        if(isTab){mainRows[0]?.focus({preventScroll:true});return}
        if(b.matches('[data-submenu]')&&!b.disabled){menu(currentCategory,b.dataset.submenu);$('.menu-submenu .menu-row:not(:disabled)')?.focus({preventScroll:true});return}
        if(child)return;
        const i=tabs.findIndex(x=>x.dataset.category===currentCategory),next=tabs[(i+1)%tabs.length];
        if(next){menu(next.dataset.category);$$('#mainMenu .menu-pane .menu-row:not(:disabled)').find(x=>!x.closest('.menu-submenu'))?.focus({preventScroll:true})}
        return;
      }
      if(key==='ArrowLeft'){
        e.preventDefault();
        if(child){const parent=$('[data-submenu][aria-expanded="true"]',m)?.dataset.submenu;menu(currentCategory);if(parent)$('[data-submenu="'+esc(parent)+'"]',$('#mainMenu'))?.focus({preventScroll:true});return}
        if(isTab){const i=tabs.indexOf(b);menu(tabs[(i+tabs.length-1)%tabs.length].dataset.category);return}
        $('.menu-category.active',m)?.focus({preventScroll:true});return
      }
      if((key==='Enter'||key===' ')&&b.matches('button:not(:disabled)')){e.preventDefault();b.click()}
      return;
    }
    if(b.matches('.tab[data-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(key)){e.preventDefault();const row=b.closest('.tab-row'),a=$$('.tab',row);if(e.altKey){const i=a.indexOf(b),j=i+(key==='ArrowLeft'?-1:1);if(a[j])key==='ArrowLeft'?a[j].before(b):a[j].after(b);b.focus()}else{moveFocus(a,b,key);activateDock(document.activeElement.dataset.tab)}return}
    if(b.id==='dockResizer'&&['ArrowLeft','ArrowRight','Home','End'].includes(key)){e.preventDefault();const w=$('#rightDock').getBoundingClientRect().width;resizeDock(key==='Home'?240:key==='End'?400:w+(key==='ArrowLeft'?8:-8));return}
    if(b.matches('[data-split]')&&['ArrowUp','ArrowDown'].includes(key)){e.preventDefault();resizeSplit(b,$$('.dock-zone').map(z=>z.getBoundingClientRect().height),key==='ArrowUp'?-8:8)}
  });
  // Project the user-visible blank document plane on directly opened document snapshots.
  // The original captured shell DOM is untouched until the design adapter loads.
  syncDesignBlankPage();
  // Directly opened captured double-rail state also has safe color hits.
  // Default accepted snapshots are otherwise never changed at initialization.
  if($('#shell')?.classList.contains('rail-double'))syncRailColorHitTargets();
  window.INK_DESIGN_PREVIEW={version:'824-interaction-v3',menu,dialog};
})();
