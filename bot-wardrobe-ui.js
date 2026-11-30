window.CabinWardrobe=(()=>{
  const T=THREE, storageKey='cabin-waterdrop-wardrobe-v1';
  const referenceItems=[
    ...Object.entries(CabinOutfit.badgeWear).map(([id,name],i)=>({id,name,slot:'clothes',scope:'badge',gender:i<5?'女装':'男装',code:'B'+String(i+1).padStart(2,'0')})),
    ...Object.entries(CabinOutfit.orbWear).map(([id,name],i)=>({id,name,slot:'clothes',scope:'orb',gender:i<5?'女装':'男装',code:'R'+String(i+1).padStart(2,'0')})),
    ...CabinOutfit.orbAccessories.map(([slot,id,name],i)=>({id,name,slot,scope:'all',gender:i<4?'女款':'男款',code:'RA'+String(i+1).padStart(2,'0')})),
    ...Object.entries(CabinOutfit.gardenWear).map(([id,name],i)=>({id,name,slot:'clothes',scope:'cloud',gender:i<5?'女装':'男装',code:'C'+String(i+1).padStart(2,'0')})),
    ...CabinOutfit.gardenAccessories.map(([slot,id,name],i)=>({id,name,slot,scope:'all',gender:i<4?'女款':'男款',code:'CA'+String(i+1).padStart(2,'0')})),
    ...Object.entries(CabinOutfit.tileWear).map(([id,name],i)=>({id,name,slot:'clothes',scope:'tile',gender:i<5?'女装':'男装',code:'T'+String(i+1).padStart(2,'0')})),
    ...CabinOutfit.tileAccessories.map(([slot,id,name],i)=>({id,name,slot,scope:'all',gender:i<4?'女款':'男款',code:'A'+String(i+1).padStart(2,'0')}))
  ];
  const expressions=Object.entries({...CabinOutfit.playfulEyes,...CabinOutfit.options.eyes.styles}).map(([id,name])=>({id,name,slot:'eyes',scope:'all'}));
  // These two outlines already have their own saved garments and models.
  // Register them in the 3D wardrobe as well as the compact outfit selector.
  const starMens=new Set(['starUtility','starSailorStripe','starArgyle','navyBlazer','tweedVest','denimJacket','varsity','rustCardigan','tealJacket']);
  const bloomMens=new Set(['canvasUtility','rugbyStripe','quiltedGilet','plumCorduroy','olivePoncho','campShirt']);
  const outlineClothes=[...['star','bloom'].flatMap(scope=>
    [...CabinOutfit[scope+'Clothes']].map((id,i)=>({id,name:CabinOutfit.options.clothes.styles[id],slot:'clothes',scope,
      gender:(scope==='star'?starMens:bloomMens).has(id)?'男装':'女装',code:(scope==='star'?'S':'F')+String(i+1).padStart(2,'0')})))];
  const knownItems=[...referenceItems,...CabinDropCollection.items,...outlineClothes];
  for(const item of knownItems){const owner=CabinOutfit.accessoryOwner(item.slot,item.id);if(owner)item.scope=owner;}
  const extraAccessories=CabinOutfit.accessoryItems.filter(item=>!knownItems.some(known=>known.id===item.id));
  const items=[...knownItems,...extraAccessories,...expressions];
  const availableAccessories=()=>items.filter(i=>CabinOutfit.accessorySlots.has(i.slot)&&CabinOutfit.available(shape,i.slot,i.id));
  const C={items,lookup:new Map(items.map(it=>[it.id,it]))};
  const hasCollection=shape=>items.some(it=>it.scope===shape&&it.slot==='clothes');
  const css=`
  .wd{--ink:#29453c;--muted:#7b847a;--line:#dddcd0;--paper:#f8f7f0;box-sizing:border-box;color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;background:var(--paper);border:0;padding:0;border-radius:22px;width:min(1190px,96vw);max-width:none;max-height:94dvh;box-shadow:0 30px 100px #14261d40;overflow:hidden}
  .wd *{box-sizing:border-box}.wd [hidden]{display:none!important}.wd::backdrop{background:#15271f99;backdrop-filter:blur(6px)}
  .wd button,.wd select{font:inherit;color:inherit;cursor:pointer}.wd button{border:1px solid var(--line);background:transparent;border-radius:10px;padding:8px 13px;transition:background .15s,transform .15s}.wd button:hover{background:#e5e9dc}.wd button:focus-visible,.wd select:focus-visible,.wd canvas:focus-visible{outline:3px solid #a1b88b;outline-offset:3px}.wd button:disabled{opacity:.45;cursor:not-allowed}
  .wd header{height:88px;padding:20px 28px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:18px}.wd h1{font-size:22px;letter-spacing:2px;margin:0;font-weight:600}.wd header small{font-size:10px;letter-spacing:3px;color:var(--muted)}.wd .wd-edition{font:11px/1.7 ui-monospace,monospace;color:var(--muted);text-align:right}.wd .wd-close{font-size:24px;line-height:1;border:0;padding:6px 10px}
  .wd-layout{display:grid;grid-template-columns:55% 45%;height:min(650px,76dvh)}.wd-stage{position:relative;overflow:hidden;background:radial-gradient(ellipse at 48% 33%,#f7f5df 0,#e4eadb 50%,#c9d8c7 100%)}.wd-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}.wd-stage canvas:active{cursor:grabbing}.wd-stage-top{position:absolute;top:20px;left:22px;right:22px;display:flex;justify-content:space-between;align-items:start;gap:12px;pointer-events:none;z-index:1}.wd-stage-top select,.wd-stage-top button{pointer-events:auto;background:#fafbf4cc;backdrop-filter:blur(6px)}.wd-stage-top select{padding:8px 10px;border:1px solid #ffffffaa;border-radius:9px;max-width:160px}.wd-badge{background:#fff9;border:1px solid #fff8;padding:5px 10px;border-radius:100px;color:#4c6653;font-size:11px;letter-spacing:1px}.wd-stage-foot{position:absolute;bottom:19px;left:22px;right:22px;display:flex;justify-content:space-between;align-items:end;gap:12px;pointer-events:none}.wd-stage-foot button{background:#fafbf1bb;backdrop-filter:blur(6px);pointer-events:auto}.wd-stage-foot small{display:block;font-size:11px;color:#65806b;margin-top:4px}.wd-name{font-size:20px;letter-spacing:1px;font-weight:500}.wd-stage-tools{position:absolute;left:22px;top:68px;display:flex;gap:6px;z-index:1}.wd-stage-tools button{font-size:12px;padding:6px 10px;background:#f7f8ee88}
  .wd-panel{padding:23px 26px 18px;display:flex;flex-direction:column;min-height:0}.wd-tabs{display:flex;gap:6px;border-bottom:1px solid var(--line);padding-bottom:16px}.wd-tabs button{border:0;padding:8px 14px;font-weight:500}.wd-tabs button[aria-pressed=true]{background:#294c3e;color:#fcfcf4}.wd-sub{display:flex;justify-content:space-between;align-items:center;padding:17px 0 13px;color:var(--muted);font-size:12px}.wd-sub b{color:var(--ink);font-weight:500}.wd-filter{display:flex;flex-wrap:wrap;gap:6px}.wd-filter button{font-size:11px;padding:3px 9px;border-radius:20px}.wd-filter button[aria-pressed=true]{background:#e3e8d9;border-color:#becab3}.wd-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;overflow:auto;align-content:start;min-height:160px;padding:2px 3px 12px 1px;flex:1}.wd-cards{grid-auto-rows:max-content;align-items:start}.wd-card{position:relative;text-align:left;border-radius:12px!important;padding:0!important;overflow:hidden;background:#eeeee3!important;min-height:0}.wd-card[aria-pressed=true]{border:2px solid #466b4e;box-shadow:0 0 0 2px #466b4e17}.wd-card img{width:100%;display:block;aspect-ratio:1.12;object-fit:contain}.wd-card .wd-card-title{padding:0 9px 9px;display:block;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wd-card .wd-code{position:absolute;left:9px;top:7px;font:10px ui-monospace,monospace;color:#899082}.wd-card .wd-check{position:absolute;right:7px;top:5px;color:#426947;font-size:13px}.wd-card:hover{transform:translateY(-2px)}.wd-lock-note{background:#edece1;border-radius:10px;padding:12px;margin:0 0 10px;font-size:12px;line-height:1.6}.wd-outfit{border-top:1px solid var(--line);padding:13px 0 10px;min-height:62px}.wd-outfit small{font-size:10px;letter-spacing:2px;color:var(--muted)}.wd-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.wd-chips button{font-size:10px;padding:3px 7px;border-radius:6px;background:#e9ecdf}.wd-chips span{font-size:12px;color:var(--muted)}.wd-actions{display:flex;gap:8px}.wd-actions button{flex:1;font-size:12px}.wd-actions .wd-save{background:#294c3e;border-color:#294c3e;color:#fff}.wd-status{height:20px;font-size:11px;color:#60815f;padding-top:5px}.wd-footer{display:flex;justify-content:space-between;gap:15px;padding:10px 28px;font-size:10px;letter-spacing:.5px;color:#8d9385;border-top:1px solid var(--line)}
  body[data-wardrobe-page]{min-height:100dvh;display:grid;place-items:center;padding:18px}body[data-wardrobe-page] .wd{position:relative;margin:auto;max-height:none;box-shadow:0 22px 80px #30412615}body[data-wardrobe-page] .wd-close{display:none}
  @media(max-width:760px){.wd{width:100vw;max-height:100dvh;border-radius:0}.wd header{height:70px;padding:14px 18px}.wd h1{font-size:19px}.wd-layout{display:flex;flex-direction:column;height:calc(100dvh - 100px);overflow:auto}.wd-stage{height:42dvh;min-height:300px;flex-shrink:0}.wd-panel{padding:18px;min-height:460px;flex-shrink:0}.wd-cards{max-height:350px;min-height:210px}.wd-footer{padding:8px 18px}.wd-edition{display:none}body[data-wardrobe-page]{padding:0}.wd-stage-foot{bottom:14px}.wd-name{font-size:17px}.wd-stage-top{top:14px}.wd-stage-tools{top:58px}.wd-card{min-height:130px}.wd-tabs{padding-bottom:8px}}
  @media(prefers-reduced-motion:reduce){.wd *{transition:none!important}}
  `;
  let dialog,renderer,scene,camera,figure,body,model,stage,frame=0,accessoriesOnly=false,shape='drop',color='#27d875',outfit={},callback,tab='女装',filter='全部',rotation=0,tilt=0,zoom=1,turning=false,wire=false,perShape={},opening,focusBefore;
  const $=selector=>dialog.querySelector(selector), thumbnails=new Map();
  function status(message){$('.wd-status').textContent=message;}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}
  function init(){
    if(dialog)return;
    const style=document.createElement('style');style.textContent=css;document.head.append(style);
    dialog=document.createElement('dialog');dialog.className='wd';dialog.setAttribute('aria-labelledby','wdTitle');
    dialog.innerHTML=`<header><div><small>BOT WARDROBE / COLLECTION 01</small><h1 id="wdTitle">水滴衣橱</h1></div><div class="wd-edition"></div><button class="wd-close" aria-label="关闭试衣间">×</button></header>
      <div class="wd-layout"><section class="wd-stage" aria-label="三维试穿预览"><div class="wd-stage-top"><select aria-label="试穿Bot外形"></select><span class="wd-badge">LIVE 3D</span></div><div class="wd-stage-tools"><button data-view="front">正面</button><button data-view="back">背面</button><button data-view="turn" aria-pressed="false">自动旋转</button></div><div class="wd-stage-foot"><div><div class="wd-name">水滴 Bot</div><small>拖动旋转 · 滚轮缩放</small></div><button data-view="reset">重置视角 ↺</button></div></section>
      <section class="wd-panel" aria-label="服装和配饰"><nav class="wd-tabs" aria-label="衣橱分类"><button data-tab="女装">女装 · 05</button><button data-tab="男装">男装 · 05</button><button data-tab="配饰">配饰 · 08</button><button data-tab="表情">表情</button></nav><div class="wd-sub"><b class="wd-scope"></b><div class="wd-filter"><button data-filter="全部">全部</button><button data-filter="glasses">眼镜</button><button data-filter="scarf">颈饰</button><button data-filter="pin">胸针</button><button data-filter="sign">木牌</button><button data-filter="wings">翅膀</button><button data-filter="女款">女款</button><button data-filter="男款">男款</button></div></div><p class="wd-lock-note" hidden>此试衣间暂无该体型的专属服装，可切到「配饰」试戴。</p><div class="wd-cards" role="group" aria-label="选择款式"></div><div class="wd-outfit"><small>CURRENT LOOK / 当前搭配</small><div class="wd-chips"></div></div><div class="wd-actions"><button class="wd-clear">清空搭配</button><button class="wd-export">导出 GLB ↓</button><button class="wd-save">保存搭配</button></div><div class="wd-status" role="status" aria-live="polite"></div></section></div><footer class="wd-footer"><span>服装随体型 · 配饰可试戴</span></footer>`;
    document.body.append(dialog);stage=$('.wd-stage');
    try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});}catch(e){$('.wd-cards').textContent='此浏览器无法开启3D，请使用开启图形加速的浏览器。';throw e;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Bot三维模型；拖动旋转，方向键旋转，正负号缩放');stage.prepend(renderer.domElement);
    scene=new T.Scene();camera=new T.PerspectiveCamera(35,1,.01,20);
    scene.add(new T.HemisphereLight(0xfffaf0,0xa4b29a,.85));
    const light=new T.DirectionalLight(0xfff1d8,2.2);light.position.set(-2,4,4);light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=light.shadow.camera.bottom=-1.6;light.shadow.camera.right=light.shadow.camera.top=1.6;light.shadow.normalBias=.015;light.shadow.bias=-.00015;light.shadow.radius=4;scene.add(light);
    const rim=new T.DirectionalLight(0xcce5ff,.8);rim.position.set(2,2,-3);scene.add(rim);
    // Neutral studio reflections, generated locally and retained by the viewer.
    const env=new T.Scene();env.background=new T.Color(0xb8c4b0);
    for(const [x,y,z,w,h] of [[-2,3,2,3,4],[3,2,0,2,3],[0,2,-3,3,3]]){const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}));p.position.set(x,y,z);p.lookAt(0,0,0);env.add(p);}
    const pm=new T.PMREMGenerator(renderer),map=pm.fromScene(env,.04);scene.environment=map.texture;pm.dispose();env.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    const pedestal=new T.Mesh(new T.CylinderGeometry(.69,.72,.055,96),new T.MeshStandardMaterial({color:0xe4e5d6,roughness:.82}));pedestal.position.y=-.555;pedestal.receiveShadow=true;scene.add(pedestal);
    const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.13}));floor.rotation.x=-Math.PI/2;floor.position.y=-.586;floor.receiveShadow=true;scene.add(floor);
    figure=new T.Group();scene.add(figure);
    for(const s of CabinBotArt.shapes)$('select').add(new Option(s.name+' Bot',s.value));
    $('select').onchange=()=>switchShape($('select').value);
    $('.wd-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);frame=0;focusBefore?.focus();});
    dialog.addEventListener('click',event=>{
      const b=event.target.closest('button');if(!b)return;
      if(b.dataset.tab&&!b.hidden){tab=b.dataset.tab;filter='全部';renderCards();}
      if(b.dataset.defaultEyes!==undefined){outfit.eyes='none';rebuild();renderSelection();status('已恢复默认表情');}
      if(b.dataset.filter){filter=b.dataset.filter;renderCards();}
      if(b.dataset.item){const it=C.lookup.get(b.dataset.item);if((accessoriesOnly&&it.slot==='clothes')||(it.scope!=='all'&&shape!==it.scope))return;outfit[it.slot]=outfit[it.slot]===it.id?'none':it.id;rebuild();renderSelection();status(outfit[it.slot]==='none'?'已移除 '+it.name:it.name);}
      if(b.dataset.remove){outfit[b.dataset.remove]='none';rebuild();renderSelection();}
      if(b.dataset.view){
        if(b.dataset.view==='front'){rotation=0;tilt=0;turning=false;}
        if(b.dataset.view==='back'){rotation=Math.PI;tilt=0;turning=false;}
        if(b.dataset.view==='turn')turning=!turning;
        if(b.dataset.view==='reset'){rotation=0;tilt=0;zoom=1;turning=false;resize();}
        $('[data-view=turn]').setAttribute('aria-pressed',turning);
      }
    });
    $('.wd-clear').onclick=()=>{
      outfit=CabinOutfit.normalize(accessoriesOnly?{clothes:outfit.clothes}:undefined,shape);
      rebuild();renderSelection();status(accessoriesOnly?'已清空配饰与表情':'已清空当前搭配');
    };
    $('.wd-save').onclick=()=>{
      try{if(callback){callback(CabinOutfit.normalize(outfit,shape));dialog.close();return;}
        perShape[shape]={...outfit};localStorage.setItem(storageKey,JSON.stringify({shape,color,perShape}));status('已保存到当前浏览器');
      }catch(e){status('未能保存，请检查浏览器存储权限');}
    };
    $('.wd-export').onclick=async()=>{
      const b=$('.wd-export');b.disabled=true;status('正在导出当前3D搭配…');
      try{if(!window.CabinGLTFExporter)throw new Error('导出组件未加载');const copy=figure.clone(true);copy.rotation.set(0,0,0);copy.position.set(0,0,0);
        // glTF has no bump-map channel. Convert the procedural weave to tangent normals.
        const result=await new CabinGLTFExporter().parseAsync(copy,{binary:true,onlyVisible:true});download(new Blob([result],{type:'model/gltf-binary'}),'Bot-'+shape+'-'+(outfit.clothes||'look')+'.glb');status('GLB已导出，可在Blender或其他3D工具中打开');
      }catch(e){status('导出失败：'+e.message);}finally{b.disabled=false;}
    };
    let pointer;const canvas=renderer.domElement;
    canvas.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId);turning=false;$('[data-view=turn]').setAttribute('aria-pressed','false');});
    canvas.addEventListener('pointermove',e=>{if(!pointer)return;rotation+=(e.clientX-pointer.x)*.009;tilt=T.MathUtils.clamp(tilt+(e.clientY-pointer.y)*.006,-.55,.45);pointer.x=e.clientX;pointer.y=e.clientY;});
    const release=()=>pointer=null;canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
    canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.0008,.72,1.5);resize();},{passive:false});
    canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')rotation-=.15;if(e.key==='ArrowRight')rotation+=.15;if(e.key==='ArrowUp')tilt=Math.max(-.55,tilt-.1);if(e.key==='ArrowDown')tilt=Math.min(.45,tilt+.1);if(e.key==='+')zoom=Math.max(.72,zoom-.1);if(e.key==='-')zoom=Math.min(1.5,zoom+.1);resize();}});
    new ResizeObserver(resize).observe(stage);
  }
  function resize(){if(!renderer)return;const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.position.set(0,.18,Math.max(2.65,2.1/camera.aspect)*zoom);camera.lookAt(0,.02,0);camera.updateProjectionMatrix();}
  let rebuildVersion=0;
  function rebuild(){
    const version=++rebuildVersion,loadedBefore=window.CabinModelLoader?.loaded().length||0;
    if(window.CabinModelLoader?.lazy)CabinModelLoader.outfits([{shape,outfit}]).then(()=>{if(version===rebuildVersion&&dialog.open&&CabinModelLoader.loaded().length>loadedBefore){thumbnails.clear();rebuild();renderCards();}});
    figure.clear();body=CabinBotArt.make(figure,shape,color);outfit=CabinOutfit.normalize(outfit,shape);model=CabinBotAccessories.build(shape,body,outfit);figure.add(model);
    body.shell.visible=!model.userData.wholeLook;CabinBotAccessories.poseEyes(body.eyes,model.getObjectByName('eyes'),outfit.eyes,0,outfit.eyes==='wink'?1:0,CabinBotAccessories.obscuresEyes(outfit.glasses),model);
    figure.position.y=-.52-body.bounds.min.y;model.traverse(o=>{if(o.isMesh)o.castShadow=true;});
    $('.wd-name').textContent=(!accessoriesOnly&&C.lookup.get(outfit.clothes)?.name)||CabinBotArt.shapes.find(s=>s.value===shape).name+' Bot';
  }
  let shapeRequest=0;
  async function switchShape(next){
    const request=++shapeRequest;
    perShape[shape]={...outfit};
    shape=next;outfit=CabinOutfit.normalize(perShape[next],shape);if(tab!=='表情'&&tab!=='配饰')tab=hasCollection(shape)?'女装':'配饰';$('select').value=shape;rebuild();renderCards();status('已切换外形，恢复此 Bot 的专属搭配');
  }
  function thumbnail(item){
    const key=shape+color+item.id;if(thumbnails.has(key))return thumbnails.get(key);
    const url=CabinBotAccessories.portrait(shape,color,{[item.slot]:item.id},'',item.slot==='wings',renderer);thumbnails.set(key,url);return url;
  }
  function renderCards(){
    $('.wd-filter').hidden=tab!=='配饰';$('.wd-scope').textContent=tab==='表情'?'所有 Bot 通用':tab==='配饰'?'配饰分类':CabinBotArt.shapes.find(s=>s.value===shape).name+' Bot 专属';
    $('.wd-lock-note').hidden=tab==='配饰'||tab==='表情'||hasCollection(shape);
    for(const gender of ['女装','男装']){
      const n=C.items.filter(i=>i.slot==='clothes'&&i.gender===gender&&i.scope===shape).length;
      const button=dialog.querySelector('[data-tab="'+gender+'"]');
      button.hidden=accessoriesOnly;
      button.textContent=gender+' · '+String(n).padStart(2,'0');
    }
    dialog.querySelector('[data-tab="配饰"]').textContent='配饰 · '+String(availableAccessories().length).padStart(2,'0');
    dialog.querySelector('#wdTitle').textContent=CabinBotArt.shapes.find(s=>s.value===shape).name+(accessoriesOnly?'装扮预览':'衣橱');
    dialog.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));dialog.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
    const list=tab==='表情'?expressions:C.items.filter(i=>tab==='配饰'?CabinOutfit.accessorySlots.has(i.slot)&&CabinOutfit.available(shape,i.slot,i.id)&&(filter==='全部'||i.slot===filter||i.gender===filter):i.gender===tab&&i.slot==='clothes'&&i.scope===shape);
    const cards=$('.wd-cards');cards.replaceChildren();
    for(const it of list){const b=document.createElement('button');b.className='wd-card';b.dataset.item=it.id;b.disabled=it.scope!=='all'&&it.scope!==shape;b.setAttribute('aria-label',it.name);b.innerHTML='<span class="wd-code"></span><span class="wd-check"></span><img alt=""><span class="wd-card-title"></span>';b.querySelector('.wd-code').textContent=it.code||(tab==='配饰'?CabinOutfit.options[it.slot].name:'');b.querySelector('.wd-card-title').textContent=it.name;if(!b.disabled){
        const file='wardrobe-'+it.id+'.webp';
        b.querySelector('img').src=referenceItems.includes(it)?(window.CabinSurfaceImages?.[file]||'textures/'+file):thumbnail(it);
        if(referenceItems.includes(it))b.querySelector('img').alt=it.name+'设计原图';
      }cards.append(b);}
    if(tab==='表情'){
      const reset=document.createElement('button');reset.dataset.defaultEyes='';reset.textContent='默认表情';cards.append(reset);
    }
    renderSelection();
  }
  function renderSelection(){
    dialog.querySelectorAll('[data-item]').forEach(b=>{const i=C.lookup.get(b.dataset.item),on=outfit[i.slot]===i.id;b.setAttribute('aria-pressed',on);b.querySelector('.wd-check').textContent=on?'✓':'';});
    const reset=$('[data-default-eyes]');if(reset)reset.setAttribute('aria-pressed',outfit.eyes==='none');
    const chips=$('.wd-chips');chips.replaceChildren();
    for(const [slot,id] of Object.entries(outfit)){if(id==='none'||(accessoriesOnly&&slot==='clothes'))continue;const b=document.createElement('button');b.dataset.remove=slot;b.textContent=CabinOutfit.options[slot]?.styles[id]+' ×';b.setAttribute('aria-label','移除'+CabinOutfit.options[slot]?.styles[id]);chips.append(b);}
    if(!chips.children.length){const s=document.createElement('span');s.textContent=accessoriesOnly?'尚未选择配饰或表情':'素色也很好看，挑一件试试。';chips.append(s);}
    $('.wd-name').textContent=(!accessoriesOnly&&C.lookup.get(outfit.clothes)?.name)||CabinBotArt.shapes.find(s=>s.value===shape).name+' Bot';
  }
  let last=0;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function animate(now){
    const dt=Math.min((now-last)/1000,.05);last=now;
    if(turning)rotation+=dt*.38;
    if(outfit.eyes!=='none'){
      const phase=(now%3850)/200;
      const blink=reducedMotion.matches||phase>=1?0:Math.sin(Math.PI*phase)**2;
      CabinBotAccessories.poseEyes(body.eyes,model.getObjectByName('eyes'),outfit.eyes,blink,1,
        CabinBotAccessories.obscuresEyes(outfit.glasses),model);
    }
    figure.rotation.set(tilt,rotation,0);renderer.render(scene,camera);frame=requestAnimationFrame(animate);
  }
  async function open(options={}){
    init();focusBefore=document.activeElement;callback=options.onApply;opening=options;accessoriesOnly=options.accessoriesOnly===true;
    if(options.shape){shape=options.shape;color=options.color||'#27d875';outfit=CabinOutfit.normalize(options.outfit,shape);}
    else {let saved;try{saved=JSON.parse(localStorage.getItem(storageKey));}catch{}shape=CabinBotArt.shapes.some(s=>s.value===saved?.shape)?saved.shape:'drop';color=/^#[0-9a-f]{6}$/i.test(saved?.color)?saved.color:'#27d875';perShape=saved?.perShape&&typeof saved.perShape==='object'?saved.perShape:{};outfit=CabinOutfit.normalize(perShape[shape]||{clothes:'dropRose'},shape);}
    $('.wd-panel').setAttribute('aria-label',accessoriesOnly?'配饰与表情':'服装和配饰');
    $('.wd-footer').hidden=accessoriesOnly;
    $('.wd-clear').textContent=accessoriesOnly?'清空配饰与表情':'清空搭配';
    tab=!accessoriesOnly&&hasCollection(shape)?'女装':'配饰';filter='全部';rotation=0;tilt=0;zoom=1;turning=false;$('select').value=shape;$('select').disabled=!!callback;$('.wd-save').textContent=callback?'应用搭配':'保存搭配';$('[data-view=turn]').setAttribute('aria-pressed','false');status('');
    if(document.body.hasAttribute('data-wardrobe-page')){dialog.setAttribute('open','');document.getElementById('boot')?.remove();}else if(!dialog.open)dialog.showModal();
    rebuild();resize();renderCards();cancelAnimationFrame(frame);frame=requestAnimationFrame(animate);
  }
  document.getElementById('wardrobeOpen')?.addEventListener('click',async()=>{await window.CabinOutfitModelsReady;open();});
  if(document.body.hasAttribute('data-wardrobe-page'))Promise.resolve(window.CabinOutfitModelsReady).then(()=>open());
  return {open,getState:()=>({shape,color,outfit:{...outfit},tab}),scene:()=>({renderer,scene,camera,figure,body,model}),setView:(yaw=0,pitch=0)=>{rotation=yaw;tilt=pitch;turning=false;}};
})();
