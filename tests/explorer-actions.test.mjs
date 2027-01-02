// A small synchronous hook adapter exercises the real Explorer event handlers without a DSH instance.
// Only folder listing, search, and saved-state effects are dispatched. File mutations use local fakes.
import assert from 'node:assert/strict';
import test from 'node:test';
const noop=()=>{};
globalThis.requestAnimationFrame=noop;
let slots=[],index,effects,layout,nodes,saved,actions,props,requests;
globalThis.react={
  Fragment:'fragment',useId:()=>String(index++),createElement:(t,props,...kids)=>({t,p:props||{},kids:kids.flat(Infinity)}),
  useState:init=>{
    const k=index++;
    if(!(k in slots)) slots[k]=typeof init==='function'?init():init;
    return [slots[k],v=>slots[k]=typeof v==='function'?v(slots[k]):v];
  },
  useRef:x=>slots[index++]??={current:x},
  useEffect:f=>effects.push(f),useLayoutEffect:f=>layout.push(f),
  useMemo:f=>f(),useCallback:f=>f,useSyncExternalStore:(_,read)=>read(),
};
globalThis.reactDom={ createPortal:x=>x };
const {Explorer}=await import('../src/ui/explorer.js');
const {disks}=await import('../src/ui/workspace.js');
const {createPreferences,fileOpenPresets}=await import('../src/client/preferences.js');
const root='D:\\Project', folder=root+'\\draft', name='report.txt';
const file={name,type:'file',size:88};
const hit={name,relative:'draft\\'+name,path:folder+'\\'+name};
const wait=(ms=5)=>new Promise(resolve=>setTimeout(resolve,ms));
const primaryModifier=globalThis.navigator?.platform?.startsWith('Mac')?{metaKey:true}:{ctrlKey:true};
const ev={target:{closest:selector=>selector==='.dwe-folder'?{}:null},preventDefault:noop,stopPropagation:noop};
function render(){
  index=0;effects=[];layout=[];nodes=[];
  function walk(o){
    if(!o?.p)return;
    nodes.push(o);
    if(o.p.ref&&typeof o.p.ref!=='function') o.p.ref.current={focus:noop,scrollTop:0,isConnected:true,contains:()=>true};
    o.kids.forEach(walk);
  }
  walk(Explorer(props));
  // The selection follower is a layout effect. Flush its state before
  // inspecting the committed file and pane, as React does before paint.
  layout.find(fn=>fn.name==='syncRowEvents')?.();
  const before = slots.slice();
  layout.find(fn=>fn.name==='followHighlightedFile')?.();
  if (slots.some((value,i)=>value!==before[i])) return render();
  for(const fn of layout) if(/saved.state =|folderLocation.current =|bindFileActions\(|pruneSelection\(|if \(lostSelection\)/.test(String(fn)))fn();
}
const elem=cb=>nodes.find(cb);
const by=cls=>elem(n=>n.p.className?.split(' ').includes(cls));
const row=(title=name)=>elem(n=>n.p.title===title);
const control=id=>elem(n=>n.p.toolId===id)?.p;
const menu=()=>elem(n=>n.t.name==='FileMenu').p;
const search=()=>elem(n=>n.p.type==='search')?.p;
const press=(key,mods={})=>by('dwe').p.onKeyDown({...ev,key,...mods});
const rightClick=item=>{elem(n=>n.t==='li'&&n.kids.includes(item)).p.onContextMenu(ev);render()};
const list=async()=>{render();effects.find(f=>String(f).includes('disks.list('))();await wait();render()};
const trigger={focus:noop,getBoundingClientRect:()=>({right:650,bottom:120})};
const toggleMore=()=>{control('more').onClick({currentTarget:trigger});render()};
const moreAction=id=>{toggleMore();menu().invoke(id);render()};
const option=id=>menu().groups.flatMap(g=>g.items).find(item=>item.id===id);
const find=async()=>{
  moreAction('search');
  search().onChange({target:{value:'report'}});render();
  effects.find(f=>String(f).includes('disks.search('))();await wait(240);render();
};
const where=()=>saved.state.scoped.history.paths[saved.state.scoped.history.index];
async function setup(mode){
  slots=[];saved={};requests=[];
  Object.assign(disks,{
    list:async path=>({entries:path===root?[{type:'directory',name:'draft'},file,{...file,name:'z.txt'}]:[file]}),
    search:async()=>({matches:[hit,{...hit,relative:name,path:root+'\\'+name}]}),
    locate:async path=>({...file,nativePath:path,path}),
    paste:async path=>{requests.push(['paste',path]);return {changed:[],completed:1}},
    stage:async paths=>requests.push(['stage',paths]),
    createFolder:async(path,scope,name)=>{requests.push(['create',path,name]);return {path:path+'\\'+name,name,changed:[path]}},
  });
  props={cwd:root,initialPath:root,initialWorkspaceRoot:root,sessionId:'demo',saved,
    bindFileActions:a=>{actions=a},getTarget:()=>({}),onPath:noop,openLocal:p=>requests.push(['OS',p]),
    refreshDirectories:(changed,moved=[])=>actions.invalidate(changed,moved),updateRenamedPath:noop,getInput:noop,
    preferences:createPreferences(),previewPane:{},
    floatPreview:f=>requests.push(['float',f.absolute]),fullscreenPreview:f=>requests.push(['max',f.absolute]),
    saveLayout:noop,surfaceFor:item=>item.surface??={host:{}},parkSurface:noop,bindInlinePreview:noop,
    openInlinePreviewAs:noop,subscribePreviewShortcuts:noop,previewShortcutStatus:noop,hasWindowReader:noop,claimInlineMedia:noop};
  if(mode) props.preferences.update({bottomPreviewMode:mode});
  await list();
}
test('file gutter tracks slider updates without re-rendering rows and unsubscribes on unmount',async()=>{
  await setup();
  const writes=[];
  by('dwe-list').p.ref.current.style={setProperty:(name,value)=>writes.push([name,value])};
  const unsubscribe=layout.find(fn=>fn.name==='syncFileGutter')();
  props.preferences.update({fileGutter:0});
  props.preferences.update({fileGutter:48});
  unsubscribe();
  props.preferences.update({fileGutter:12});
  assert.deepEqual(writes,['24px','0px','48px'].map(value=>['--dwe-file-gutter',value]));
});

test('click mode follows file highlights and closes on deselection, including search',async()=>{
  await setup(null);
  assert.equal(props.preferences.get().bottomPreviewMode,undefined);
  assert.equal(saved.state.previewOpen,false);
  assert.equal(control('preview').disabled,true);
  row('draft').p.onClick(ev);render();assert.equal(saved.state.previewOpen,false);
  row().p.onClick(ev);render();assert.equal(saved.state.previewOpen,true);
  by('dwe-list').p.onClick(ev);render();assert.equal(saved.state.previewOpen,false);
  rightClick(row());assert.equal(saved.state.previewOpen,false);
  assert.equal(menu().menu.entries.length,1);
  menu().close();render();
  row().p.onClick(ev);render();
  const original=saved.state.previewStack.tabs[0];
  rightClick(row('z.txt'));assert.equal(menu().menu.entries[0].name,'z.txt');
  assert.equal(saved.state.previewStack.tabs[0],original);
  menu().close();render();
  row('z.txt').p.onClick(ev);render();
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
  row('z.txt').p.onClick({...ev,...primaryModifier});render();assert.equal(saved.state.previewOpen,false);
  row().p.onClick(ev);render();press('Escape');render();assert.equal(saved.state.previewOpen,false);
  row().p.onClick(ev);render();row('draft').p.onClick(ev);render();assert.equal(saved.state.previewOpen,false);
  await find();row(hit.path).p.onClick(ev);render();assert.equal(saved.state.previewOpen,true);
  search().onKeyDown({...ev,key:'Escape'});render();assert.equal(saved.state.previewOpen,false);
});
test('manual pane stays closed on file selection and follows files while open',async()=>{
  await setup();
  props.preferences.update({autoPreview:false});render();
  const click={...ev,type:'click'};
  assert.equal(control('preview').disabled,false);
  row().p.onClick(click);render();
  assert.equal(saved.visiblePreview,false);
  assert.equal(saved.state.previewStack.tabs.length,0);
  control('preview').onClick();render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,name);
  row('z.txt').p.onClick(click);render();
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
  press('Escape');render();
  assert.equal(saved.visiblePreview,true);
  assert.deepEqual(by('dwe-preview-empty').kids,['点击预览文件']);
  assert.equal(by('dwe-preview-bar'),undefined);
  row('draft').p.onDoubleClick(ev);await list();
  assert.equal(saved.visiblePreview,true);
  assert.ok(by('dwe-preview-empty'));
  control('preview').onClick();render();
  assert.equal(saved.visiblePreview,false);
  control('preview').onClick();render();
  assert.equal(saved.visiblePreview,true);
  assert.ok(by('dwe-preview-empty'));
  props.preferences.update({autoPreview:true});render();
  assert.equal(saved.visiblePreview,false);
  assert.equal(control('preview').disabled,true);
});
test('manual pane distinguishes locating a file from explicitly opening its preview',async()=>{
  await setup();
  props.preferences.update({autoPreview:false});render();
  actions.locate(root+'\\'+name,name);render();
  assert.equal(saved.visiblePreview,false);
  actions.reveal(root+'\\'+name,name,88);render();
  assert.equal(saved.visiblePreview,true);
  assert.ok(by('dwe-preview-bar'));
  control('preview').onClick();render();
  row('z.txt').p.onClick(ev);render();
  assert.equal(saved.visiblePreview,false);
  props.preferences.update({autoPreview:true});render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
});
test('manual preview can resume from an empty pane and waits for the toggle in fullscreen',async()=>{
  await setup();
  props.preferences.update({autoPreview:false});
  let visit=null;
  props.panelStack={subscribe:()=>noop,fullscreen:()=>visit};
  render();
  control('preview').onClick();render();
  row().p.onClick(ev);render();
  const reader=saved.state.previewStack.tabs[0].surface;
  press('Escape');render();
  assert.ok(by('dwe-preview-empty'));
  render(); // Flush the pane update queued by the lost-selection layout effect.
  assert.equal(saved.state.pane.key,undefined);
  actions.resume(root+'\\'+name,name,88,undefined,reader);render();
  assert.ok(by('dwe-preview-bar'));
  assert.equal(saved.state.previewStack.tabs[0].surface,reader);
  visit={visible:new WeakMap([[props.previewPane,{selection:saved.state.directorySelection}]])};
  render();
  row('z.txt').p.onClick({...ev,type:'click'});render();
  assert.equal(saved.visiblePreview,false);
  control('preview').onClick();render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
});
test('manual pane remains open without duplicating a pinned player',async()=>{
  await setup();
  props.preferences.update({autoPreview:false});
  disks.list=async()=>({entries:[{...file,name:'song.flac'}]});
  props.claimInlineMedia=()=>false;
  props.previewShortcutStatus=()=> 'pinned';
  props.surfaceFor=()=>assert.fail('duplicate player');
  await list();
  control('preview').onClick();render();
  row('song.flac').p.onClick({...ev,type:'click'});render();
  assert.equal(saved.visiblePreview,true);
  assert.ok(by('dwe-preview-empty'));
  assert.equal(control('preview').disabled,false);
});
test('fullscreen dismisses the entry selection once and follows a new click or reveal',async()=>{
  await setup();
  let visit=null;
  props.panelStack={subscribe:()=>noop,fullscreen:()=>visit};
  function enter(mode='click'){
    visit={visible:new WeakMap([[props.previewPane,{selection:saved.state.directorySelection,mode}]])};
    render();
    assert.equal(saved.visiblePreview,false);
    assert.equal(saved.state.previewOpen,true);
  }
  row().p.onClick(ev);render();
  enter();render();assert.equal(saved.visiblePreview,false);
  row().p.onClick(ev);render();assert.equal(saved.visiblePreview,true);
  enter();row('z.txt').p.onClick(ev);render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
  enter();actions.reveal(root+'\\'+name,name,88);render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,name);
  enter();control('preview').onClick();render();assert.equal(saved.visiblePreview,true);
  enter();visit=null;render();assert.equal(saved.visiblePreview,true);
});
test('an explicit drop reveals the file despite a legacy closed preference',async()=>{
  await setup('closed');
  actions.reveal(hit.path,name,88);await list();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,name);
  assert.equal(props.preferences.get().bottomPreviewMode,undefined);
});
test('an inline close collapses the click pane without losing the selected file',async()=>{
  await setup();
  row().p.onClick(ev);render();
  elem(n=>n.p.closeLabel==='关闭当前预览').p.close();render();
  assert.equal(saved.visiblePreview,false);
  assert.equal(control('preview').disabled,false);
  control('preview').onClick();render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,name);
});
test('fullscreen restores selection preview after a one-time dismissal even for legacy settings',async()=>{
  await setup('closed');
  row().p.onClick(ev);render();
  const visit={visible:new WeakMap([[props.previewPane,{selection:saved.state.directorySelection,mode:'closed'}]])};
  props.panelStack={subscribe:()=>noop,fullscreen:()=>visit};render();
  assert.equal(saved.visiblePreview,false);
  row('z.txt').p.onClick(ev);render();assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
});
test('returning from a window restores the corresponding highlight and reader',async()=>{
  await setup();
  row('z.txt').p.onClick(ev);render();
  const surface={host:{}};
  actions.resume(root+'\\'+name,name,88,undefined,surface);render();
  assert.equal(row().p['aria-pressed'],true);
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].surface,surface);
});
test('switching highlighted files never renders an intermediate full-height list',async()=>{
  await setup();
  row().p.onClick(ev);render();
  row('z.txt').p.onClick(ev);
  index=0;layout=[];effects=[];
  const intermediate=Explorer(props);
  assert.equal(intermediate.p['data-preview-open'],true);
  render();
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
  row('draft').p.onClick(ev);render();
  assert.equal(saved.state.previewOpen,false);
});

test('only file selections open a reader across history navigation and fresh tabs', async()=>{
  await setup('open');
  assert.equal(saved.visiblePreview,false);
  row().p.onClick(ev);render();assert.equal(saved.visiblePreview,true);
  row('draft').p.onDoubleClick(ev);await list();assert.equal(where(),folder);assert.equal(saved.visiblePreview,false);
  row().p.onClick(ev);render();assert.equal(saved.visiblePreview,true);
  actions.historyStep(-1);await list();assert.equal(where(),root);assert.equal(saved.visiblePreview,false);
  actions.historyStep(1);await list();assert.equal(where(),folder);assert.equal(saved.visiblePreview,false);
  slots=[];props.saved=saved={};await list();assert.equal(saved.visiblePreview,false);
});
test('a shared document disappears while owned by a separate window and returns on minimize',async()=>{
  await setup();row().p.onClick(ev);render();
  const reader=saved.state.previewStack.tabs[0].surface;
  reader.standaloneAnchor={};render();
  assert.equal(saved.visiblePreview,false);
  assert.equal(control('preview').disabled,true);
  assert.equal(by('dwe-reader-elsewhere'),undefined);
  assert.equal(by('dwe-preview-mount').p.hidden,true);
  delete reader.standaloneAnchor;render();
  assert.equal(saved.visiblePreview,true);
  assert.equal(saved.state.previewStack.tabs[0].surface,reader);
});
test('exiting search after right-click cannot select a same-named sibling, nor paste into background',async()=>{
  await setup();await find();
  rightClick(row(hit.path));
  assert.equal(menu().menu.absolute,hit.path);
  assert.ok(!menu().groups.flatMap(g=>g.items).some(i=>i.id==='paste'));
  assert.equal(control('paste'),undefined);
  menu().close();render();press('v',primaryModifier);render();
  assert.deepEqual(requests,[]);
  search().onKeyDown({...ev,key:'Escape'});render();
  assert.equal(control('delete').disabled,true);
  assert.equal(row().p['aria-pressed'],false);
});
test('search supports comparing results, scoped deletion, returning and restoring previous selection',async()=>{
  await setup();row('z.txt').p.onClick(ev);render();await find();
  row(hit.path).p.onClick(ev);render();
  assert.equal(search().value,'report');assert.equal(where(),root);
  assert.equal(saved.state.previewStack.tabs[0].file.absolute,hit.path);
  control('delete').onClick();render();
  const dialog=elem(n=>n.t.name==='DeleteDialog');
  assert.equal(dialog.p.entries[0].absolute,hit.path);dialog.p.close();render();
  rightClick(row(hit.path));menu().invoke('locate');await list();
  assert.equal(where(),folder);assert.equal(row().p['aria-pressed'],true);
  control('back').onClick();await list();
  effects.find(f=>String(f).includes('disks.search('))();await wait(240);render();
  assert.equal(where(),root);assert.equal(search().value,'report');assert.equal(row(hit.path).p['aria-pressed'],true);
  search().onKeyDown({...ev,key:'Escape'});render();
  assert.equal(row('z.txt').p['aria-pressed'],true);assert.equal(row().p['aria-pressed'],false);
});
test('all three presets use identical targets for Enter and double-click', async()=>{
  await setup();
  for (const [i,preset] of fileOpenPresets.entries()) {
    requests=[];props.preferences.update(preset.settings);render();
    row().p.onDoubleClick(ev);row().p.onKeyDown({...ev,key:'Enter'});await wait();
    const expected=[['float','OS','max'][i],root+'\\'+name];
    assert.deepEqual(requests,[expected,expected]);
  }
});
test('address submission makes a hidden preview visible and selects the file', async()=>{
  await setup();control('preview').onClick();render();press('l',primaryModifier);render();
  elem(n=>n.p.type==='text').p.onChange({target:{value:hit.path}});render();
  await by('dwe-address').p.onSubmit(ev);await list();
  assert.equal(where(),folder);assert.equal(row().p['aria-pressed'],true);assert.ok(saved.state.previewOpen);
});
test('multi-selection keeps batch commands and suppresses single-file commands',async()=>{
  await setup();row().p.onClick(ev);render();row('z.txt').p.onClick({...ev,...primaryModifier});render();
  rightClick(row('z.txt'));assert.equal(menu().menu.entries.length,2);
  assert.equal(menu().groups[1].items.length,0);
  menu().invoke('copy');await wait();render();
  assert.deepEqual(requests,[['stage',[root+'\\'+name,root+'\\z.txt']]]);
});
test('cancel folder creation sends no writes, accepting supplies the requested name',async()=>{
  await setup();moreAction('create-folder');
  const draft=()=>elem(n=>n.t.name==='NewFolderRow').p;
  draft().cancel();render();assert.deepEqual(requests,[]);
  press('N',{...primaryModifier,shiftKey:true});render();await draft().create('测试资料');render();
  assert.deepEqual(requests,[['create',root,'测试资料']]);
});
test('keyboard commands respect editors and workspace search refreshes for nested mutations',async()=>{
  await setup();row().p.onClick(ev);render();
  press('Delete',{target:{closest:()=>({})}});render();
  assert.ok(!elem(n=>n.t.name==='DeleteDialog'));
  await find();actions.invalidate([folder],[]);render();
  assert.ok(!row(hit.path));assert.equal(search().value,'report');
});

test('mouse side buttons navigate docked folders, restore search and ignore floating or closed panels',async()=>{
  await setup();
  function side(button, open=true) {
    let handled=false;
    by('dwe-folder').p.onAuxClickCapture({...ev,button,preventDefault:()=>handled=true,
      currentTarget:{contains:()=>true,closest:()=>open}});
    render();
    return handled;
  }
  row('draft').p.onDoubleClick(ev);await list();assert.equal(where(),folder);
  assert.equal(side(3,false),false);assert.equal(side(1),false);
  props.getTarget=()=>({isFloating:true});render();assert.equal(side(3),false);
  props.getTarget=()=>({});render();assert.equal(side(3),true);await list();assert.equal(where(),root);
  assert.equal(side(4),true);await list();assert.equal(where(),folder);
  await find();rightClick(row(hit.path));menu().invoke('locate');await list();
  assert.ok(!search());side(3);
  assert.equal(search().value,'report');assert.equal(where(),folder);
  side(3);assert.ok(!search());assert.equal(where(),folder);
});
test('folder menu pastes inside the folder, other entry points paste in the current directory',async()=>{
  await setup();
  for(const item of ['draft',name,null]){
    if(item) rightClick(row(item));
    else {by('dwe-list').p.onContextMenu(ev);render();}
    menu().invoke('paste');await wait();render();
  }
  control('paste').onClick();await wait();render();
  assert.deepEqual(requests,[['paste',folder],['paste',root],['paste',root],['paste',root]]);
});
test('quick reopen preserves the reader and closing releases it after five seconds',async t=>{
  await setup();row().p.onClick(ev);render();
  const original=saved.state.previewStack.tabs[0];
  control('preview').onClick();render();
  assert.equal(by('dwe-preview-mount').p.hidden,true);
  control('preview').onClick();render();
  assert.equal(saved.state.previewStack.tabs[0],original);
  assert.equal(by('dwe-preview-mount').p.hidden,false);
  elem(n=>n.t.name==='PreviewWindowButtons').p.close();render();
  assert.equal(saved.state.previewStack.tabs[0],original);
  assert.equal(saved.visiblePreview,false);
  let expire;
  const timer=t.mock.method(globalThis,'setTimeout',(fn,ms)=>{assert.equal(ms,5000);expire=fn;});
  layout.find(fn=>String(fn).includes('releaseClosedPreview'))();
  timer.mock.restore();
  expire();render();
  assert.equal(saved.state.previewStack.tabs.length,0);assert.equal(by('dwe-preview-mount'),undefined);
});
test('local filtering includes folders, suppresses paste, and clears back to prior selection',async()=>{
  await setup();row().p.onClick(ev);render();
  moreAction('search');
  by('dwe-search-scope').p.onClick({currentTarget:trigger});render();
  menu().invoke('local');render();
  search().onChange({target:{value:'dra'}});render();
  assert.ok(row(folder));assert.ok(!control('paste'));assert.ok(!row());
  row(folder).p.onClick(ev);render();search().onChange({target:{value:''}});render();
  assert.equal(row().p['aria-pressed'],true);assert.equal(row('draft').p['aria-pressed'],false);
});
test('partial paste retries only with original destination and retry token',async()=>{
  await setup();
  disks.paste=async(path,scope,retry)=>{
    requests.push([path,scope,retry]);
    return retry ? {completed:1,changed:[]} : {completed:1,changed:[],failed:1,failures:[hit.path],retry:'only-failed'};
  };
  rightClick(row('draft'));menu().invoke('paste');await wait();render();
  elem(n=>n.kids.includes('重试失败项')).p.onClick();await wait();render();
  assert.deepEqual(requests,[[folder,root,undefined],[folder,root,'only-failed']]);
  assert.ok(!elem(n=>n.kids.includes('重试失败项')));
});
test('batch limit stops file writes before a dialog or clipboard request',async()=>{
  await setup();
  disks.list=async()=>({entries:Array.from({length:129},(_,i)=>({...file,name:i+'.txt'}))});
  await list();press('a',primaryModifier);render();press('Delete');render();
  assert.ok(!elem(n=>n.t.name==='DeleteDialog'));assert.match(JSON.stringify(by('dwe-feedback').kids),/128/);
  press('c',primaryModifier);render();assert.deepEqual(requests,[]);
});

test('scope stays beside favorites while search and folder creation move into More',async()=>{
  await setup();
  const addressTools=()=>by('dwe-address-bar').kids.map(o=>o?.p?.['data-dwe-tool']).filter(Boolean);
  const fileTools=()=>by('dwe-commands').kids.map(o=>o?.p?.toolId).filter(Boolean);
  assert.deepEqual(addressTools(),['favorites','scope']);
  assert.deepEqual(fileTools(),['copy','cut','paste','delete','more']);
  const scope=()=>by('dwe-scope-tool').p;
  assert.equal(scope()['aria-pressed'],true);
  scope().onClick();await list();assert.equal(scope()['aria-pressed'],false);
  await find();assert.deepEqual(addressTools(),['favorites','scope']);
  assert.deepEqual(fileTools(),['copy','cut','delete','more']);
  toggleMore();
  assert.ok(option('create-folder').disabled);
  assert.ok(option('view').submenu.items.find(item=>item.id==='grid').disabled);
  assert.ok(!option('paste'));
  toggleMore();
  props.cwd=null;render();
  assert.ok(scope().disabled);assert.deepEqual(addressTools(),['favorites','scope']);
});
test('pin follows the filename in the same hover group with an independent click target',async()=>{
  await setup();
  const pin=()=>elem(n=>n.p['data-dwe-float-action']==='preview-add-shortcut');
  assert.equal(pin(),undefined);
  props.openInlinePreviewAs=(file,scope,mode)=>requests.push([file.absolute,mode]);
  row().p.onClick(ev);render();
  const left=by('dwe-inline-file');
  assert.equal(left.kids[0].t.name,'PreviewFileLabel');
  assert.equal(left.kids[1].kids[0],pin());
  assert.equal(pin().p['aria-pressed'],false);
  pin().p.onClick();
  props.previewShortcutStatus=()=> 'pinned';render();
  assert.equal(pin().p['aria-label'],'取消固定');assert.equal(pin().p['aria-pressed'],true);
  pin().p.onClick();
  assert.deepEqual(requests,Array(2).fill([root+'\\'+name,'minimized']));
  assert.equal(where(),root);
});
test('floating windows share More and swap maximize for exit fullscreen without changing inline previews',async t=>{
  const {PreviewWindowButtons,PreviewFloatControls}=await import('../src/ui/preview-float-dock.js');
  globalThis.document={getElementById:()=>null};
  t.after(()=>{ delete globalThis.document; });
  await setup(); row().p.onClick(ev);render();
  const inline=elem(n=>n.t.name==='PreviewWindowButtons').p;
  const calls=[];
  function controls(options) {
    const first=index;
    function draw(){index=first;return PreviewWindowButtons(options).kids.filter(Boolean);}
    const buttons=draw();
    buttons.find(item=>item.p['data-dwe-float-action']==='more').p.onClick({
      currentTarget:{getBoundingClientRect:()=>({bottom:30,left:10}),focus:noop}
    });
    const openButtons=draw();
    const popup=openButtons.find(item=>item.t.name==='FileMenu').p;
    openButtons.find(item=>item.p['data-dwe-float-action']==='more').p.onClick({currentTarget:trigger});
    assert.ok(!draw().find(item=>item.t.name==='FileMenu'));
    if(options.fileActions) {
      assert.deepEqual(popup.groups.slice(1).flatMap(g=>g.items.map(i=>i.id)),
        ['system','reveal']);
      assert.equal(popup.groups[1].items[1].divider,false);
      assert.equal(popup.groups.flatMap(g=>g.items).filter(i=>i.label==='用默认应用打开').length,1);
    }
    const menu=popup.groups[0].items.map(i=>i.label);
    popup.close();
    return {buttons:buttons.map(b=>b.p['aria-label']),menu,invoke:popup.invoke,mode:buttons[2]?.p};
  }
  for(const preset of fileOpenPresets){
    props.preferences.update({...preset.settings,inlinePreviewAction:'window'});
    assert.equal('inlinePreviewAction' in props.preferences.get(),false);
    const view=controls({...inline,dockFile:()=>calls.push(1),openFloat:()=>calls.push(2),maximize:()=>calls.push(3)});
    assert.deepEqual(view.buttons,['更多预览操作']);
    assert.deepEqual(view.menu,['小窗打开','最大化预览','在新标签中定位','关闭当前预览']);
    for(const action of ['preview-open-window','float-maximize'])view.invoke(action);
    assert.deepEqual(calls.splice(0),[2,3]);
  }
  const standard={minimize:noop,returnInline:noop};
  const sidebar=controls({...standard,openFloat:noop,maximize:noop,close:noop});
  assert.deepEqual(sidebar.buttons,['最小化','返回底部预览','更多预览操作','关闭预览']);
  assert.deepEqual(sidebar.menu,['小窗打开','最大化预览','在新标签中定位']);
  const dock={subscribe:noop,getWindowSnapshot:noop,maximize:(_,value)=>calls.push(value)};
  const floating=maximized=>controls(PreviewFloatControls({
    dock,entry:{floatControls:{},window:{maximized},stack:{tabs:[{}]}},
    openFloat:()=>calls.push('exit'),returnInline:newTab=>calls.push(newTab),
  }).p);
  const small=floating(false);
  const max=floating(true);
  assert.deepEqual(small.buttons,['更多预览操作','最小化','最大化预览']);
  assert.deepEqual(max.buttons,['更多预览操作','最小化','退出全屏']);
  assert.equal(max.mode.title,'退出全屏');
  assert.equal(max.mode['data-dwe-float-action'],'preview-open-window');
  small.mode.onClick();
  max.mode.onClick();
  assert.deepEqual(calls.splice(0),[true,'exit']);
  assert.deepEqual(small.menu,['返回底部预览','在新标签中定位']);
  assert.deepEqual(max.menu,small.menu);
  for(const view of [small,max]){
    view.invoke('preview-return-inline');
    view.invoke('file-folder');
    assert.deepEqual(calls.splice(0),[false,true]);
  }
});

test('More keeps unique panel keys and a working workspace toggle across repeated Favorites clicks', async t=>{
  await setup();
  props.favoritesDisplay=props.workspaceButtonDisplay='more';
  render();
  toggleMore();
  const {FileMenu}=await import('../src/ui/file-menu.js');
  const popup=menu();
  assert.deepEqual(popup.groups.map(g=>g.items[0].id),['favorites','search','create-folder']);
  const start=slots.length;
  globalThis.document={body:{}};
  t.after(()=>{delete globalThis.document;});
  const draw=()=>{
    index=start;
    const panels=FileMenu(popup).kids.filter(Boolean);
    assert.equal(new Set(panels.map(panel=>panel.p.key)).size,panels.length);
    return panels;
  };
  const click=(panels,id)=>{
    const buttons=panels.flatMap(panel=>panel.kids).flatMap(fragment=>fragment?.kids??[]);
    buttons.find(button=>button?.p?.['data-dwe-action']===id).p.onClick({currentTarget:trigger});
  };
  let panels=draw();
  const keys=panels.map(panel=>panel.p.key);
  for(const id of ['favorites','favorites','view','favorites']){
    click(panels,id);
    panels=draw();
    assert.equal(panels.length,keys.length+1);
    assert.deepEqual(panels.slice(0,-1).map(panel=>panel.p.key),keys);
    click(panels,id);
    panels=draw();
    assert.deepEqual(panels.map(panel=>panel.p.key),keys);
  }
  click(panels,'workspace-scope');
  render();
  toggleMore();
  assert.equal(option('workspace-scope').checked,false);
});


test('address bar actions fold independently and reuse workspace and favorites behavior', async()=>{
  await setup();
  assert.equal(props.preferences.get().favoritesDisplay,'more');
  assert.equal(props.preferences.get().workspaceButtonDisplay,'more');
  const pref=props.preferences.get();
  assert.equal(pref.initialSidebarPixels,500);
  for (const px of [50,100,1500,51,1550]) {
    props.preferences.update({initialSidebarPixels:px});
    assert.equal(props.preferences.get().initialSidebarPixels,[51,1550].includes(px)?500:px);
  }
  props.favoritesDisplay=pref.favoritesDisplay;
  props.workspaceButtonDisplay=pref.workspaceButtonDisplay;
  render();
  assert.ok(!by('dwe-favorites-tool')&&!by('dwe-scope-tool'));
  toggleMore();
  assert.equal(menu().groups[1].items.at(-1).id,'view');
  assert.deepEqual(menu().groups[0].items.map(i=>i.id),['favorites','workspace-scope']);
  assert.ok(option('favorites').submenu.content.p.nested);
  assert.ok(option('view').submenu.items.length);
  assert.equal(option('workspace-scope').checked,true);
  menu().invoke('workspace-scope');render();
  toggleMore();assert.equal(option('workspace-scope').checked,false);
  props.favoritesDisplay='auto';render();
  assert.ok(by('dwe-favorites-tool')&&!option('favorites')&&option('workspace-scope'));
  assert.deepEqual(menu().groups[0].items.map(i=>i.id),['workspace-scope']);
  props.workspaceButtonDisplay='auto';render();
  assert.equal(menu().groups[1].label,'文件管理');
});
test('More toggles on a second click and keeps sort and layout choices in the view submenu',async()=>{
  await setup();
  const menuNode=()=>elem(n=>n.t.name==='FileMenu');
  assert.deepEqual(by('dwe-status-bar').kids.map(n=>n?.p?.toolId).filter(Boolean),['preview']);
  assert.equal(control('paste').label,'粘贴到当前文件夹');
  toggleMore();
  assert.equal(menu().menu.trigger,trigger);
  assert.equal(control('more').expanded,true);
  assert.equal(option('paste').label,'粘贴到当前文件夹');
  assert.ok(option('search')&&option('create-folder')&&!option('minimize'));
  assert.equal(option('view').label,'视图调整');
  assert.equal(option('grid'),undefined);
  const view=id=>option('view').submenu.items.find(item=>item.id===id);
  assert.deepEqual(option('view').submenu.items.map(i=>i.id),['name','time','asc','desc','list','grid']);
  toggleMore();
  assert.equal(control('more').expanded,false);
  assert.equal(menuNode().p.closing,true);
  assert.equal(by('dwe-folder-content').p['data-dwe-more-open'],undefined);
  menuNode().p.onExited(null);render();assert.ok(!menuNode());
  moreAction('time');moreAction('asc');moreAction('grid');
  toggleMore();assert.ok(view('time').checked&&view('asc').checked&&view('grid').checked);
  assert.ok(!view('list').checked);toggleMore();
  moreAction('name');moreAction('list');
  rightClick(row());assert.equal(option('paste').label,'粘贴到当前文件夹');
  menu().close();render();rightClick(row('draft'));assert.equal(option('paste').label,'粘贴到此文件夹');
});
test('View opens only on activation, Escape returns to the trigger and reopening More starts collapsed',async t=>{
  const {FileMenu}=await import('../src/ui/file-menu.js');
  globalThis.document={};
  t.after(()=>delete globalThis.document);
  await setup();toggleMore();
  const props=menu(),first=index;
  function draw(){
    index=first;
    const tree=FileMenu(props);
    const view=tree.kids.find(panel=>panel?.p?.role==='group').kids
      .flatMap(fragment=>fragment.kids).find(item=>item?.p?.['data-dwe-action']==='view');
    return {tree,view,child:tree.kids.find(panel=>panel?.p?.['data-dwe-view-column'])};
  }
  let focused=false;
  const event={currentTarget:{focus:()=>{focused=true;}}};
  assert.equal(draw().child,undefined);
  draw().view.p.onClick(event);
  const open=draw();
  assert.equal(open.view.p['aria-expanded'],true);
  assert.equal(open.child.p.role,'menu');
  assert.equal(open.child.kids.length,6);
  open.tree.p.onKeyDown({...ev,key:'Escape'});
  assert.ok(focused);
  assert.equal(draw().child,undefined);
  draw().view.p.onClick(event);
  props.menu={...props.menu};
  assert.equal(draw().child,undefined);
});
test('automatic preview follows locate, reveal, range selection, keyboard and deselection',async()=>{
  await setup();
  disks.list=async()=>({entries:[file,{...file,name:'z.txt'}]});
  actions.locate(hit.path,hit.name);await list();
  assert.equal(row().p['aria-pressed'],true);
  assert.ok(saved.state.previewOpen);
  assert.equal(saved.state.previewStack.tabs[0].file.absolute,hit.path);
  actions.reveal(hit.path,name,88,37);await list();
  assert.equal(saved.state.previewStack.tabs[0].file.line,37);
  row('z.txt').p.onClick({...ev,shiftKey:true});render();
  assert.equal(saved.state.previewStack.tabs[0].file.name,'z.txt');
  row('z.txt').p.onClick({...ev,...primaryModifier});render();
  assert.ok(saved.state.previewOpen);
  assert.equal(saved.state.previewStack.tabs[0].file.name,name);
  control('preview').onClick();render();render();
  assert.equal(saved.state.previewOpen,false);
  row().p.onClick({...ev,key:'ArrowDown'});render();
  assert.ok(saved.state.previewOpen);
  press('Escape');render();
  assert.equal(saved.state.previewOpen,false);
});
test('selecting a pinned audio or video file collapses the reader without creating another player',async()=>{
  for(const media of ['song.flac','movie.mp4']){
    await setup();
    const path=root+'\\'+media;
    disks.list=async()=>({entries:[{...file,name:media},file]});
    await list();
    let created=0, pinned=true;
    props.claimInlineMedia=f=>f.name===media&&pinned?false:undefined;
    props.previewShortcutStatus=f=>f.name===media&&pinned?'pinned':undefined;
    props.surfaceFor=item=>item.surface??={host:{},id:++created};
    row().p.onClick(ev);render();
    row(media).p.onClick(ev);render();
    assert.equal(saved.visiblePreview,false);
    assert.equal(saved.state.previewStack.tabs[0].file.absolute,path);
    assert.equal(by('dwe-reader-elsewhere'),undefined);
    assert.equal(control('preview').disabled,true);
    assert.equal(saved.visiblePreview,false);
    assert.equal(created,1);
    control('preview').onClick();render();control('preview').onClick();render();
    assert.equal(created,1);
    props.sessionId=undefined;props.reading=false;render();
    assert.equal(created,1);
    props.sessionId='demo';props.reading=true;render();
    assert.equal(created,1);
    pinned=false;render();assert.equal(saved.visiblePreview,true);
    assert.equal(created,2);
    pinned=true;actions.clearPreviewFile(path,true);render();
    assert.equal(by('dwe-reader-elsewhere'),undefined);
    assert.equal(control('preview').disabled,true);
    assert.equal(saved.visiblePreview,false);
    assert.equal(created,2);
    press('Escape');render();assert.equal(saved.state.previewOpen,false);
  }
});
test('a location request highlights the file and opens its reader without a separate window',async()=>{
  await setup('closed');
  actions.locate(hit.path,hit.name);await list();
  assert.equal(where(),folder);
  assert.equal(row().p['aria-pressed'],true);
  assert.equal(saved.state.previewOpen,true);
  assert.equal(saved.state.previewStack.tabs[0].file.absolute,hit.path);
  assert.deepEqual(requests,[]);
});
test('rail menu toggles, opens empty windows, minimizes and reuses the shortcut close-all action',async()=>{
  const {PreviewFloatDock}=await import('../src/ui/preview-float-dock.js');
  const shortcuts=['left','right'].map(address=>({entry:{address,key:address,stack:{tabs:[{file:{absolute:root+'\\\\'+address,name:address}}]}}}));
  const calls=[];
  const dock={getWindowSnapshot:noop,canMinimizeAll:()=>true,minimizeAll:()=>calls.push('minimize'),
    close:(entries,entry,mode)=>calls.push([mode,...entries.map(e=>e.address)])};
  slots=[];
  let fullscreen=false;
  const host={closest:()=>fullscreen && {querySelector:selector=>selector.includes('mode-proxy')?
    {getAttribute:()=>null,click:()=>calls.push('restore')}:null}};
  const draw=()=>{
    index=0;
    const group=PreviewFloatDock({dock,host,shortcuts,openEmpty:()=>calls.push('empty')});
    return {button:group.kids.find(k=>k?.p?.className==='dwe-float-dock-more').p,
      menu:group.kids.find(k=>k?.t?.name==='FileMenu')?.p,row:group.kids[0].p};
  };
  function toggle(){draw().button.onClick({currentTarget:trigger});return draw();}
  const open=toggle();
  assert.equal(open.button['aria-expanded'],true);
  assert.deepEqual(open.menu.groups[0].items.map(i=>i.label),['添加空白小窗','收起全部小窗','关闭全部']);
  assert.ok(open.menu.groups[0].items[2].destructive);
  assert.equal(toggle().menu,undefined);
  for(const id of ['empty','minimize','all'])toggle().menu.invoke(id);
  draw().row.openMenu(shortcuts[0].entry,{clientX:1,clientY:2});
  const context=draw().menu;
  assert.ok(context.groups[2].items.every(i=>i.destructive));
  assert.equal(context.groups[0].items[0].label,'最大化预览');
  context.invoke('all');
  fullscreen=true;
  const actions=toggle().menu;
  assert.equal(actions.groups[0].items[0].label,'退出全屏');
  actions.invoke('mode');
  assert.deepEqual(calls,['empty','minimize',['all','left','right'],['all','left','right'],'restore']);
});

test('only portals from floating preview controls or titles belong to the float',async t=>{
  const {FileMenu}=await import('../src/ui/file-menu.js');
  const {usePreviewFileMenu}=await import('../src/ui/preview-file-menu.js');
  globalThis.document={body:{}};
  t.after(()=>{delete globalThis.document;});
  layout=[];effects=[];slots=[];index=0;
  const origin={closest:selector=>selector==='[data-dwe-file-preview-float]'?{}:null};
  const marker=menu=>FileMenu({menu,groups:[],close:noop,invoke:noop}).p['data-dwe-float-menu'];
  const draw=()=>{index=0;return usePreviewFileMenu('demo',{});};
  draw().show({...ev,currentTarget:origin},{file});
  const context=draw().render.kids.find(child=>child?.t===FileMenu);
  assert.equal(marker(context.p.menu),'');
  assert.equal(marker({trigger:origin,source:'preview'}),'');
  assert.equal(marker({trigger:{closest:()=>null},source:'preview'}),undefined);
  assert.equal(marker({source:'more'}),undefined);
});

test('menu capture ignores its own trigger, closes outside and restores focus on Escape',async t=>{
  const {FileMenu}=await import('../src/ui/file-menu.js');
  const events=new Map();
  const listen=(type,handler)=>events.set(type,handler);
  globalThis.document={addEventListener:()=>assert.fail('toolbar dismissal must run before document capture')};
  globalThis.window={addEventListener:listen,innerWidth:600,innerHeight:420};
  t.after(()=>{delete globalThis.document;delete globalThis.window;});
  layout=[];slots=[];index=0;
  const calls=[],button={},surface={};
  const tree=FileMenu({
    menu:{source:'more',trigger:{contains:x=>x===button,
      getBoundingClientRect:()=>({top:84,bottom:112,left:560,right:588})}},
    groups:[{label:'操作',items:[{label:'新建文件夹',id:'create-folder'}]}],
    close:restore=>calls.push(restore),invoke:noop
  });
  const style={};
  tree.p.ref.current={style,offsetHeight:340,querySelector:()=>null,focus:noop,contains:x=>x===surface||x===tree.p.ref.current,
    getBoundingClientRect:()=>({height:340,width:355})};
  const cleanup=layout.map(f=>f()).filter(Boolean);
  assert.ok(parseFloat(style.left)+355<=560);
  for(const target of [button,surface]){
    for(const key of ['pointerdown','focusin','click'])events.get(key)({target});
  }
  assert.deepEqual(calls,[]);
  tree.p.onKeyDown({...ev,key:'Escape'});
  const gap=tree.p.ref.current;
  events.get('focusin')({type:'focusin',target:gap});
  events.get('wheel')({type:'wheel',target:gap});
  assert.deepEqual(calls,[true]);
  events.get('pointerdown')({type:'pointerdown',target:gap});
  events.get('click')({type:'click',target:{className:'dwe-folder-content'}});
  events.get('pointerdown')({type:'pointerdown',target:{}});
  assert.deepEqual(calls,[true,undefined,undefined,undefined]);
  cleanup.forEach(fn=>fn());
});
test('new-tab location from an inline file preserves the original reader and selection',async()=>{
  await setup();
  props.openFileTab=file=>requests.push(['locate',file.absolute]);
  row().p.onClick(ev);render();
  const original=saved.state.previewStack.tabs[0];
  elem(n=>n.t.name==='PreviewWindowButtons').p.locateNew();render();
  assert.deepEqual(requests,[['locate',original.file.absolute]]);
  assert.equal(saved.state.previewStack.tabs[0],original);
  assert.equal(row().p['aria-pressed'],true);assert.ok(saved.state.previewOpen);
});

test('the footer cannot open an empty pane', async()=>{
  await setup();
  assert.equal(control('preview').disabled,true);
  control('preview').onClick();render();
  assert.equal(by('dwe-preview-placeholder'),undefined);
  assert.equal(by('dwe-preview-mount'),undefined);
  assert.equal(control('preview').label,'显示预览窗格');
  assert.equal(saved.visiblePreview,false);
});

test('divider waits 50ms, cancels brief hovers and accepts drag immediately',async t=>{
  await setup();row().p.onClick(ev);render();
  const divider=elem(n=>n.t.name==='PreviewDivider').t;
  globalThis.window=new EventTarget();
  t.after(()=>delete globalThis.window);
  slots=[];
  let ratio=.5;
  const draw=()=>{
    index=0;effects=[];
    return divider({root:{current:{getBoundingClientRect:()=>({top:0,height:400})}},
      ratio,setRatio:v=>{ratio=v}}).p;
  };
  const ready=()=>draw()['data-dwe-resize-ready'];
  const enter=()=>draw().onPointerEnter({pointerType:'mouse'});
  enter();assert.ok(!ready());draw().onPointerLeave();await wait(65);assert.ok(!ready());
  enter();await wait(65);assert.equal(ready(),true);
  draw().onPointerLeave();assert.ok(!ready());
  enter();
  draw().onPointerDown({...ev,button:0,pointerId:2,clientY:200,
    currentTarget:{getBoundingClientRect:()=>({top:196,height:8})}});
  window.dispatchEvent(Object.assign(new Event('pointermove'),{pointerId:2,buttons:1,clientY:260}));
  assert.equal(ratio,.65);
  window.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:2}));
  draw().onPointerLeave();
  enter();effects[0]()();await wait(65);assert.ok(!ready());
});

test('closing More is inert until opacity finishes and stale cleanup cannot close a reopened popup',async t=>{
  const {FileMenu}=await import('../src/ui/file-menu.js');
  globalThis.document={};
  t.after(()=>delete globalThis.document);
  let exits=0;
  function exit(animations){
    slots=[];layout=[];index=0;
    const tree=FileMenu({menu:{source:'more'},groups:[],closing:true,onExited:()=>exits++});
    assert.equal(tree.p.inert,true);
    assert.equal(tree.p['aria-hidden'],true);
    tree.p.ref.current={getAnimations:()=>animations};
    return layout.map(fn=>fn()).find(Boolean);
  }
  let finish;
  const fade={transitionProperty:'opacity',finished:new Promise(resolve=>{finish=resolve})};
  const cancel=exit([fade]);
  await wait();assert.equal(exits,0);
  cancel();finish();await wait();assert.equal(exits,0);
  exit([fade]);await wait();assert.equal(exits,1);
  exit([]);await wait();assert.equal(exits,2);
});

test('inline filename opens the actual preview path for all six file double-click choices',async()=>{
  await setup();
  props.openLocal=(path,mode)=>requests.push([mode??'OS',path]);
  props.openInlinePreviewAs=(file,scope,mode,source)=>{assert.equal(source,trigger);requests.push([mode,file.absolute]);return true};
  await find();
  row(hit.path).p.onClick(ev);render();
  const label=elem(n=>n.t.name==='PreviewFileLabel');
  const button=label.t(label.p).kids[0].kids[0].p;
  for(const [action,expected] of Object.entries({native:'OS',sidebar:'float',preview:'float',fullscreen:'max',shortcut:'minimized',reveal:'reveal'})){
    props.preferences.update({fileDoubleClick:action});
    requests=[];
    button.onClick({detail:1});button.onClick({detail:2});
    button.onDoubleClick({...ev,currentTarget:trigger});
    await wait();
    assert.deepEqual(requests,[[expected,hit.path]]);
  }
  await wait(320);render();
  assert.equal(search().value,'report');
  assert.equal(where(),root);
  const current=elem(n=>n.t.name==='PreviewFileLabel');
  current.t(current.p).kids[0].kids[0].p.onClick({detail:1});
  await wait(320);render();
  assert.equal(where(),folder);
});

test('filename drag and unmount cancel pending location without opening a file',async t=>{
  await setup();row().p.onClick(ev);render();
  const label=elem(n=>n.t.name==='PreviewFileLabel');
  const actions=[];
  const icon={cloneNode:()=>({querySelectorAll:()=>[]})};
  globalThis.window=new EventTarget();
  globalThis.document={documentElement:{setAttribute:noop,removeAttribute:noop},
    body:{append:noop},createElement:()=>({append:noop,remove:noop,setAttribute:noop,style:{setProperty:noop}})};
  t.after(()=>{delete globalThis.window;delete globalThis.document});
  const button=label.t({...label.p,onLocate:()=>actions.push('locate'),onOpen:()=>actions.push('open'),
    startPreviewDrag:()=>({move:noop,finish:()=>actions.push('drop'),cancel:noop})}).kids[0].kids[0].p;
  const cleanup=effects.at(-1)();
  button.onClick({detail:1});
  button.onPointerDown({button:0,isPrimary:true,pointerId:4,clientX:2,clientY:2,currentTarget:{querySelector:()=>icon}});
  for(const type of ['pointermove','pointerup'])window.dispatchEvent(Object.assign(new Event(type),
    {buttons:1,pointerId:4,clientX:80,clientY:80}));
  button.onClick({detail:1});button.onDoubleClick(ev);
  button.onClick({detail:0});cleanup();
  await wait(320);
  assert.deepEqual(actions,['drop','locate']);
});

test('legacy preview filename falls back to a window for the retired sidebar preference',async()=>{
  await setup();
  const {FilePreviewTab}=await import('../src/ui/preview-tab.js');
  const calls=[],absolute=root+'\\'+name;
  const item={id:1,file:{name,absolute},root};
  const tab=FilePreviewTab({sessionId:'demo',visible:true,stack:{active:1,tabs:[item]},preferences:props.preferences,
    surfaceFor:noop,openFloat:()=>calls.push('float'),maximizeSidebar:()=>calls.push('max'),pinSidebar:()=>calls.push('pin'),
    openLocal:(path,mode)=>{assert.equal(path,absolute);calls.push(mode??'OS')}});
  const label=tab.kids[0].kids.find(n=>n?.t?.name==='PreviewFileLabel');
  for(const action of ['native','reveal','preview','fullscreen','shortcut','sidebar']){
    props.preferences.update({fileDoubleClick:action});
    await label.p.onOpen();
  }
  assert.deepEqual(calls,['OS','reveal','float','max','pin','float']);
});


test('search scopes work outside restricted mode and the footer pages the visible folder only', async () => {
  await setup();
  by('dwe-scope-tool').p.onClick(); await list();
  assert.equal(saved.state.scoped, null);
  disks.list = async () => ({entries: Array.from({length:19}, (_, i) => ({
    type: i === 18 ? 'directory' : 'file', name:'report' + i,
  }))});
  await list();
  moreAction('search');
  by('dwe-search-scope').p.onClick({currentTarget:trigger}); render();
  assert.deepEqual(menu().groups[0].items.map(n => n.label),
    ['工作区 · Project', '仅当前页面内文件', '当前目录内全部文件']);
  menu().invoke('local'); render();
  assert.equal(by('dwe-search-scope').kids[0].kids[0], '仅当前页面内文件');
  search().onChange({target:{value:'report'}}); render();
  assert.equal(nodes.filter(n => n.p.className?.includes('dwe-search-hit')).length, 8);
  assert.ok(control('page-prev').disabled);
  assert.deepEqual(by('dwe-status-bar').kids.slice(0,2), [by('dwe-status'), by('dwe-search-pages')]);
  control('page-next').onClick(); render();
  assert.ok(row(root+'\\report8') && !row(root+'\\report0'));
  control('page-next').onClick(); render();
  assert.ok(control('page-next').disabled);
  assert.equal(nodes.filter(n => n.p.className?.includes('dwe-search-hit')).length, 3);
  control('clear-search').onClick(); render();
  assert.equal(search().value, '');
  assert.ok(!control('page-prev'));
  assert.ok(!by('dwe-search').kids.includes(by('dwe-exit-search')));
  by('dwe-exit-search').p.onClick(); render();
  assert.ok(!search());
});

test('recursive directory pages use the displayed directory and preserve directory hits on Back', async () => {
  await setup();
  row('draft').p.onDoubleClick(ev); await list();
  moreAction('search');
  by('dwe-search-scope').p.onClick({currentTarget:trigger}); render();
  menu().invoke('tree'); render();
  const calls = [];
  const nested = folder+'\\nested';
  disks.search = async (path, term, signal, scope, page) => {
    calls.push([path, term, scope, page.offset, page.limit, page.cursor]);
    return {cursor:'test', matches:[{name:'nested', path:nested, relative:'nested',type:'directory'}],
      hasMore:page.offset === 0, offset:page.offset};
  };
  search().onChange({target:{value:'nest'}}); render();
  const loadPage = async () => { effects.find(f=>String(f).includes('disks.search('))(); await wait(235); render(); };
  await loadPage();
  control('page-next').onClick(); render(); await loadPage();
  assert.deepEqual(calls, [[folder,'nest',root,0,8,null],[folder,'nest',root,8,8,'test']]);
  row(nested).p.onDoubleClick(ev); await list();
  assert.equal(where(),nested);
  control('back').onClick(); await list(); await loadPage();
  assert.equal(where(),folder);
  assert.equal(search().value,'nest');
  assert.equal(calls.at(-1)[3],8);
});

test('a cached reader skips the cover, a cold reader fades it over the document', async () => {
  await setup();
  const { FilePreviewTab } = await import('../src/ui/preview-tab.js');
  const item = {id:1, file:{name,absolute:root+name}, root};
  const preview = (reading, floating, sidebarMotion = false) => {
    index=0; slots=[]; layout=[];
    const tab=FilePreviewTab({visible:true,reading,floating,sidebarMotion,stack:{active:1,tabs:[item]},
      surfaceFor:noop,preferences:props.preferences});
    return tab.kids.find(n=>n?.t?.name==='PreviewLoadingCover');
  };
  for (const floating of [false,true]) {
    assert.equal(preview(false, floating), undefined);
    if (!floating) assert.ok(!preview(true,false,true).p.ready);
    const cover = preview(true, floating);
    assert.equal(cover.p.sidebar,!floating);
    slots=[];
    const paint = ready => {
      index=0; layout=[];
      const node=cover.t({...cover.p,ready});
      for (const fn of layout) fn();
      return node;
    };
    assert.equal(paint(true), null);
    assert.ok(paint(false).p.className.startsWith('dwe-preview-loading-cover'));
    const fading=paint(true);
    assert.equal(fading.p['data-ready'],true);
    assert.equal(fading.p['aria-hidden'],true);
    fading.p.onTransitionEnd({propertyName:'opacity'});
    assert.equal(paint(true),null);
  }
});

test('navigation buttons are independent, respect the workspace limit and preserve the More menu', async () => {
  await setup();
  assert.ok(!control('home') && !control('workspace'));
  props.preferences.update({showComputerButton:true});
  render();
  assert.ok(control('home').disabled && !control('workspace'));
  by('dwe-scope-tool').p.onClick(); await list();
  assert.ok(!control('home').disabled);
  const originalList = disks.list;
  disks.list = async path => path == null ? {entries:[{path:'D:\\',name:'D:',type:'drive'}]} : originalList(path);
  control('home').onClick(); await list();
  assert.equal(saved.state.localHistory.paths[saved.state.localHistory.index], null);
  props.preferences.update({showComputerButton:false,showWorkspaceButton:true});
  render();
  assert.ok(!control('home') && !control('workspace').disabled);
  control('workspace').onClick(); await list();
  assert.equal(saved.state.localHistory.paths[saved.state.localHistory.index], root);
  assert.ok(control('workspace').disabled);
  toggleMore();
  assert.ok(option('home') && option('workspace'));
});

test('empty search dismisses on folder actions while results retain the query and selection', async()=>{
  await setup();
  function capture(selector){
    by('dwe').p.onClickCapture({type:'click',target:{closest:query=>query.includes(selector)?{}:null}});
  }
  moreAction('search');
  capture('.dwe-search-bar');render();
  assert.equal(search().value,'');
  capture('.dwe-toolbar');render();
  assert.equal(search(),undefined);
  moreAction('search');
  press('l',primaryModifier);render();
  assert.equal(search(),undefined);
  assert.ok(by('dwe-address'));
  await setup();await find();
  row(hit.path).p.onClick(ev);render();
  for (const selector of ['.dwe-search-bar','.dwe-search-pages','.dwe-search-hit','.dwe-toolbar','.dwe-preview-bar']) {
    capture(selector);render();
    assert.equal(search().value,'report');
    assert.equal(row(hit.path).p['aria-pressed'],true);
  }
  toggleMore();assert.equal(option('copy').disabled,false);
  menu().invoke('copy');await wait();render();
  assert.deepEqual(requests,[['stage',[hit.path]]]);
  assert.equal(search().value,'report');
  by('dwe-list').p.onClick(ev);render();
  assert.equal(search().value,'report');
  assert.equal(row(hit.path).p['aria-pressed'],false);
});

test('sidebar placeholder respects readiness and interrupted openings for each path', async () => {
  await setup();
  const {FilePreviewTab} = await import('../src/ui/preview-tab.js');
  const checked = new Set();
  function preview(absolute, ready=false, retracting=false, reading=true) {
    index=0; slots=[]; layout=[];
    const item={id:1,file:{absolute,name},root};
    const page=FilePreviewTab({visible:true,reading,floating:false,sidebarMotion:retracting,
      stack:{active:1,tabs:[item]},surfaceFor:()=>({ready}),preferences:props.preferences});
    assert.ok(page.kids.some(n=>n?.t==='header'));
    const cover=page.kids.find(n=>n?.t?.name==='PreviewLoadingCover');
    if(!cover)return;
    checked.add(absolute);
    slots=[];
    return value=>{
      function paint(){
        index=0;layout=[];
        const el=cover.t({...cover.p,ready:value || cover.p.ready});
        for(const effect of layout)effect();
        return el;
      }
      paint();
      return paint();
    };
  }
  const a=folder+'/' + name, b=folder+'/b.txt', c=folder+'/c.txt';
  assert.equal(preview(a,false,false,false),undefined);
  assert.equal(checked.size,0);
  const first=preview(a);
  assert.match(first(false).p.className,/dwe-sidebar-loading-cover/);
  assert.ok(preview(a,false,true)(false));
  assert.ok(preview(a.toUpperCase().replaceAll('/',String.fromCharCode(92)))(false));
  assert.equal(preview(b,true)(true),null);
  assert.ok(preview(b)(false));
  const load=preview(c);
  assert.ok(load(false));
  const exiting=load(true);
  assert.equal(exiting.p['data-ready'],true);
  exiting.p.onTransitionEnd({propertyName:'opacity'});
  assert.equal(load(true),null);
  assert.ok(load(false));
  assert.ok([a,b,c].every(path=>checked.has(path)));
});

test('sidebar cover follows readiness during the flight and on retry',async()=>{
  await setup();
  const {FilePreviewTab}=await import('../src/ui/preview-tab.js');
  const item={id:1,file:{absolute:folder+'/'+name,name},root};
  function propsFor(ready,sidebarMotion){
    index=0;slots=[];layout=[];
    const tab=FilePreviewTab({visible:true,reading:true,floating:false,sidebarMotion,
      stack:{active:1,tabs:[item]},surfaceFor:()=>({ready}),preferences:props.preferences});
    return tab.kids.find(n=>n?.t?.name==='PreviewLoadingCover');
  }
  const opening=propsFor(false,true), waiting=propsFor(false,false), loaded=propsFor(true,false);
  slots=[];
  function renderCover(cover){
    index=0;layout=[];
    const node=cover.t(cover.p);
    for(const effect of layout)effect();
    return node;
  }
  assert.ok(renderCover(opening));
  assert.equal(renderCover(loaded).p['data-ready'],true);
  renderCover(waiting);
  assert.match(renderCover(waiting).p.className,/dwe-sidebar-loading-cover/);
  const fading=renderCover(loaded);
  assert.equal(fading.p['data-ready'],true);
  fading.p.onTransitionEnd({propertyName:'opacity'});
  assert.equal(renderCover(loaded),null);
  renderCover(waiting);
  assert.ok(renderCover(waiting));
  assert.ok(!renderCover(opening).p['data-ready']);
});

test('custom settings omit the obsolete preview selector and discard old saved values',async t=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let raw=JSON.stringify({newTabPreviewOpen:true,motionEnabled:false});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>raw,setItem:(_key,value)=>{raw=value;},
  }});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage;});
  const {ExplorerPreferences}=await import('../src/ui/preferences.js');
  const preferences=createPreferences();
  assert.equal(preferences.get().bottomPreviewMode,undefined);
  slots=[];index=0;
  const group=ExplorerPreferences({preferences}).kids[0];
  const custom=group.kids.find(node=>node?.t==='section');
  assert.equal(custom.kids[0].kids[0],'操作方式');
  assert.deepEqual(custom.kids[1].kids.map(n=>n.p.label),['点击文件时自动开关预览窗','工作区标签页未选中时自动折叠','点击会话文件','双击文件或按 Enter']);
  const toggle=custom.kids[1].kids[0].p;
  assert.equal(toggle.value,true);
  toggle.change(false);
  assert.equal(createPreferences().get().autoPreview,false);
  for(const value of ['closed','open','click']){
    preferences.update({bottomPreviewMode:value});
    assert.equal(createPreferences().get().bottomPreviewMode,undefined);
    assert.equal(createPreferences().get().motionEnabled,false);
    assert.equal('bottomPreviewMode' in JSON.parse(raw),false);
  }
});

test('collapse preserves a pinned reader and old settings cannot prevent a new selection',async()=>{
  await setup();
  const reader={host:{},ready:true};
  let claims=0;
  props.claimInlineMedia=()=>{claims++;return reader;};
  render();row().p.onClick(ev);render();
  assert.equal(saved.state.previewStack.tabs[0].surface,reader);
  by('dwe-list').p.onClick(ev);render();
  assert.equal(by('dwe-preview-mount').p.hidden,true);
  assert.equal(saved.state.previewStack.tabs[0].surface,reader);
  props.preferences.update({bottomPreviewMode:'closed'});render();render();
  row('z.txt').p.onClick(ev);render();
  assert.equal(claims,2);
  assert.equal(saved.state.previewOpen,true);
  assert.equal(saved.state.previewStack.tabs[0].surface,reader);
});

test('only successful double-clicks on files and their bottom labels request entrance motion',async()=>{
  await setup();
  const calls=[];
  props.onDoubleClickPreview=(file,floating)=>calls.push([file.absolute,floating]);
  row().p.onClick(ev);render();
  const label=elem(n=>n.t.name==='PreviewFileLabel');
  const button=label.t(label.p).kids[0].kids[0].p;
  for(const action of ['preview','fullscreen','sidebar']){
    props.preferences.update({fileDoubleClick:action});
    calls.length=0;
    row().p.onKeyDown({...ev,key:'Enter'});assert.deepEqual(calls,[]);
    row().p.onDoubleClick(ev);
    button.onDoubleClick({...ev,currentTarget:trigger});
    const request=[root+'\\'+name,true];
    assert.deepEqual(calls,[request,request]);
  }
  calls.length=0;
  props.floatPreview=()=>false;render();
  row().p.onDoubleClick(ev);
  row('draft').p.onDoubleClick(ev);
  assert.deepEqual(calls,[]);
});

test('only Excel workbooks use a solid header in inline and sidebar previews',async()=>{
  const {FilePreviewTab}=await import('../src/ui/preview-tab.js');
  for(const [name,sheet] of [['demo.xls',true],['demo.XLSX',true],['demo.XlsM',true],['demo.xlsx.docx',false],['demo.pptx',false],['demo.txt',false]]){
    await setup();
    disks.list=async()=>({entries:[{...file,name}]});
    await list();
    row(name).p.onClick(ev);render();
    assert.equal(Boolean(by('dwe-preview-bar').p['data-dwe-sheet-header']),sheet);
    const standalone=FilePreviewTab({...props,stack:saved.state.previewStack,visible:true,floating:false});
    const header=standalone.kids.find(node=>node?.p?.className==='dwe-preview-bar');
    assert.equal(Boolean(header.p['data-dwe-sheet-header']),sheet);
  }
});

test('inline loading cover follows the active surface, disappears on close and reuses warm readers',async()=>{
  await setup();
  const cover=()=>elem(n=>n.t.name==='InlinePreviewLoadingCover')?.p;
  assert.equal(cover(),undefined);
  row().p.onClick(ev);render();
  const first=cover();
  assert.equal(first.file.name,name);
  assert.ok(first.surface);
  first.surface.ready=true;
  control('preview').onClick();render();
  assert.equal(cover(),undefined);
  assert.equal(control('preview').disabled,false);
  control('preview').onClick();render();
  assert.equal(cover().surface,first.surface);
  row('z.txt').p.onClick(ev);render();
  assert.notEqual(cover().surface,first.surface);
  assert.ok(!cover().surface.ready);
});

test('single click previews immediately and double click retracts only a newly opened pane',async t=>{
  await setup();
  t.mock.timers.enable({apis:['setTimeout']});
  const click=detail=>{const item=row();item.p.onClick({...ev,type:'click',detail,currentTarget:item});render()};
  click(1);
  assert.ok(row().p['aria-pressed']);
  assert.equal(saved.state.previewOpen,true);
  t.mock.timers.tick(160);click(2);row().p.onDoubleClick(ev);render();
  t.mock.timers.tick(300);render();
  assert.equal(saved.state.previewOpen,false);
  assert.equal(requests.filter(r=>r[0]==='float').length,1);
  rightClick(row('draft'));t.mock.timers.tick(300);render();
  assert.ok(row('draft').p['aria-pressed']);
  assert.equal(saved.state.previewOpen,false);
  menu().close();render();click(1);
  assert.equal(saved.state.previewOpen,true);
  const previous=saved.state.previewStack.tabs[0];
  rightClick(row('draft'));
  assert.equal(saved.state.previewOpen,true);
  assert.equal(saved.state.previewStack.tabs[0],previous);
});

test('direct file clicks replace the preview label and cover together outside the scrolling body',async t=>{
  await setup();
  t.mock.timers.enable({apis:['setTimeout']});
  for(const file of [name,'z.txt',name]) {
    const item=row(file);
    item.p.onClick({...ev,type:'click',detail:1,currentTarget:item});
    render();
    const panel=by('dwe-preview');
    const cover=panel.kids.find(child=>child?.t?.name==='InlinePreviewLoadingCover');
    assert.ok(cover);
    assert.equal(cover.p.file.name,file);
    assert.equal(saved.state.previewStack.tabs[0].file.name,file);
    assert.ok(!by('dwe-preview-body').kids.includes(cover));
    assert.equal(control('preview').pressed,true);
  }
});

test('inline label waits two seconds, cancels on re-entry and resets for the next file', async t => {
  const { watchPreviewLabel } = await import('../src/ui/preview-tabs.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let folded = false, active = false;
  const label = Object.assign(new EventTarget(), {
    matches: () => active,
    setAttribute: key => { assert.equal(key, 'data-dwe-label-folded'); folded = true; },
    removeAttribute: key => { assert.equal(key, 'data-dwe-label-folded'); folded = false; },
  });
  const send = (name, state) => { active = state; label.dispatchEvent(new Event(name)); };
  const tick = ms => t.mock.timers.tick(ms);
  const stop = watchPreviewLabel(label);
  tick(1999); assert.equal(folded, false);
  tick(1); assert.equal(folded, true);
  send('pointerenter', true); assert.equal(folded, false);
  send('pointerleave', false); tick(1800);
  send('pointerenter', true); tick(2400); assert.equal(folded, false);
  send('pointerleave', false); tick(1500);
  stop();
  const dispose = watchPreviewLabel(label);
  tick(500); assert.equal(folded, false);
  tick(1500); assert.equal(folded, true);
  send('focusin', true); tick(3000); assert.equal(folded, false);
  send('focusout', false); tick(2000); assert.equal(folded, true);
  dispose();
  send('pointerleave', false); tick(3000); assert.equal(folded, false);
});

test('a vertical preview label follows the scroll edge and folds one second after hover', async t => {
  const { watchPreviewLabel } = await import('../src/ui/preview-tabs.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const previous = { window: globalThis.window, MutationObserver: globalThis.MutationObserver };
  globalThis.window = new EventTarget();
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  t.after(() => Object.assign(globalThis, previous));
  let folded = false;
  const label = Object.assign(new EventTarget(), {
    matches: () => false, setAttribute: () => folded = true, removeAttribute: () => folded = false,
  });
  const body = Object.assign(new EventTarget(), { scrollTop: 0 });
  const reader = { scrollTop: 0, matches: () => false };
  const anchor = Object.assign(new EventTarget(), {
    parentElement: body, querySelector: selector => selector.includes('.cm-scroller') ? reader : null,
  });
  const scroll = top => { reader.scrollTop = top; body.dispatchEvent(new Event('scroll')); };
  const stop = watchPreviewLabel(label, anchor);
  t.mock.timers.tick(3000);
  assert.equal(folded, false);
  scroll(20);
  assert.equal(folded, true);
  label.dispatchEvent(new Event('pointerenter'));
  label.dispatchEvent(new Event('pointerleave'));
  t.mock.timers.tick(999);
  assert.equal(folded, false);
  t.mock.timers.tick(1);
  assert.equal(folded, true);
  scroll(0);
  assert.equal(folded, false);
  label.dispatchEvent(new Event('pointerleave'));
  t.mock.timers.tick(3000);
  assert.equal(folded, false);
  stop();
  scroll(120);
  assert.equal(folded, false);
});

test('motion is an independent fourth card and gestures precede collapsed remote access',async()=>{
  const {ExplorerPreferences}=await import('../src/ui/preferences.js');
  const preferences=createPreferences();
  slots=[]; index=0; effects=[];
  const page=ExplorerPreferences({preferences});
  const cards=page.kids[0].kids[1].kids;
  assert.equal(cards.length,4);
  assert.deepEqual(cards.map(c=>c.t),['label','label','label','div']);
  assert.equal(cards[3].p.className,'dwe-preference-motion');
  const before=preferences.get();
  cards[3].kids[0].p.change(before.motionEnabled);
  assert.equal(preferences.get().motionEnabled,!before.motionEnabled);
  assert.equal(preferences.get().fileDoubleClick,before.fileDoubleClick);
  assert.equal(page.kids[1].kids[0].kids[0],'右键手势');
  const access=page.kids[2].t();
  assert.equal(access.t,'details');
  assert.ok(!access.p.open);
  assert.equal(access.kids[0].kids[0],'远程访问');
});

test('preview menus place one system action in the last group and dispatch it once',async t=>{
  const {PreviewWindowButtons}=await import('../src/ui/preview-float-dock.js');
  const {usePreviewFileMenu}=await import('../src/ui/preview-file-menu.js');
  const prior=globalThis.document;
  globalThis.document={getElementById:()=>null};
  t.after(()=>{globalThis.document=prior;});
  effects=[];index=0;slots=[];
  const menu=usePreviewFileMenu('session',{});
  for(const mode of ['bottom','float','maximized']){
    slots=[];
    const calls=[];
    function draw(){
      index=0;
      return PreviewWindowButtons({floating:mode!=='bottom',returnInline:noop,
        openFloat:mode==='float'?undefined:noop,maximize:mode==='maximized'?undefined:noop,
        ...(mode==='bottom'?{fileActions:()=>({...menu.actions({}),invoke:id=>calls.push(id)})}
          :{openSystem:()=>calls.push('system')})});
    }
    draw().kids.find(c=>c?.p?.['aria-haspopup']).p.onClick({currentTarget:{focus:noop}});
    const popup=draw().kids.at(-1).p;
    const ids=popup.groups.map(g=>g.items.map(i=>i.id));
    assert.equal(ids.flat().filter(id=>id==='system').length,1);
    assert.equal(ids.at(-1)[0],'system');
    if(mode!=='bottom')assert.deepEqual(ids.at(-1),['system']);
    popup.invoke('system');
    assert.deepEqual(calls,['system']);
  }
});

test('right clicking a shortcut selects only that row without toggling its window',async()=>{
  const {PreviewFloatDock}=await import('../src/ui/preview-float-dock.js');
  slots=[];effects=[];layout=[];
  const entries=['a','b','review'].map(key=>({key,review:key==='review',stack:{tabs:[{file:{name:key+'.txt',absolute:'/tmp/'+key}}]}}));
  const calls=[];
  function draw(){
    index=0;
    return PreviewFloatDock({dock:{getWindowSnapshot:noop,shortcutFlightState:noop},host:{},
      shortcuts:entries.map(entry=>({entry,displayed:false})),activate:()=>calls.push('toggle'),
      openFile:item=>calls.push(item.file.absolute),locateFile:file=>calls.push(file.absolute)});
  }
  const button=row=>row.t(row.p).kids[0].p;
  for(const id of ['system','locate']){
    button(draw().kids[1]).onContextMenu({...ev,currentTarget:{},clientX:10,clientY:20});
    const result=draw();
    assert.equal(button(result.kids[1])['data-dwe-context-selected'],true);
    assert.equal(button(result.kids[1])['aria-pressed'],false);
    assert.ok(!button(result.kids[0])['data-dwe-context-selected']);
    const popup=result.kids.at(-1).p;
    assert.deepEqual(popup.groups.map(g=>g.items.map(i=>i.id)),[['switch','one'],['system','locate'],['below','all']]);
    popup.invoke(id);
    assert.equal(button(draw().kids[1])['data-dwe-context-selected'],true);
    assert.equal(button(draw().kids[1])['aria-expanded'],false);
  }
  assert.deepEqual(calls,['/tmp/b','/tmp/b']);
  button(draw().kids[2]).onContextMenu(ev);
  assert.equal(draw().kids.at(-1).p.groups.length,2);
});

test('selection quote keeps the text action and uses a distinct, tintable glyph', async()=>{
  const {usePreviewQuote}=await import('../src/ui/preview-quote.js');
  const {interfaceIconAssets}=await import('../src/ui/interface-icon-assets.js');
  const selected={text:'sample',location:'1'};
  slots=[selected,false];index=0;effects=[];layout=[];
  let sent;
  const button=usePreviewQuote({current:null},value=>{sent=value;return true;},noop);
  assert.equal(button.p.className,'dwe-selection-quote');
  assert.equal(button.kids[0].p.name,'selection-quote');
  assert.match(interfaceIconAssets['selection-quote'].markup,/currentColor/);
  assert.notEqual(interfaceIconAssets.path.markup,interfaceIconAssets['selection-quote'].markup);
  assert.equal(button.kids[1].kids[0],'引用到对话');
  button.p.onClick();
  assert.equal(sent,selected);
  assert.equal(slots[0],null);
});

test('conversation menu uses the same icon box for default app and reveal', async()=>{
  const {conversationMenuIcon,icon,navigationIconScale}=await import('../src/ui/interface-icon.js');
  for(const name of ['external','reveal','float-maximize','preview-open-window','path']){
    const glyph=conversationMenuIcon(name);
    const svg=glyph.t(glyph.p);
    assert.equal(svg.p.width,icon(name).p.size*navigationIconScale);
    assert.equal(svg.p.height,svg.p.width);
    assert.ok(svg.p.className.includes('dwe-conversation-menu-icon'));
    assert.equal(svg.p['data-dwe-interface-icon'],name);
  }
});
