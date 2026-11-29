// Show only registered whole-character models alongside the approved sources.
// An accessory reference is a separate source image, never a second character.
(() => {
  const plan={
    orb:Object.keys(CabinOutfit.orbWear),
    bloom:['canvasUtility','rugbyStripe','coralPleats','plumCorduroy+tweedCap','quiltedGilet+tartanScarf','linenPinafore+hibiscus','indigoDots+pearlBand','sagePetal+flowerWreath','campShirt+pipedCap','olivePoncho'],
    star:['pinkGingham','lilacSatin','varsity','navyBlazer+newsboy','denimJacket+aviator','peachFloral+roseBow','burgundyVelvet+crown','yellowKnit+flowerBeret','sailorDress+baseball','tealJacket']
  };
  const dialog=document.querySelector('#lookbook'),rows=document.querySelector('#lookbookRows');
  const node=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
  const figure=(box,src,label)=>{const f=node('figure'),img=node('img');img.src=src;img.alt=label;f.append(img,node('figcaption',label));box.append(f)};
  function badgeStudio(){
    const studio=node('section');studio.className='badge-studio';
    studio.append(node('h3','徽章 BOT · 试衣间'),node('p','女装、男装各 5 件，限徽章体型。6 款头饰和 2 款颈饰可供所有体型搭配。'));
    const controls=node('div');controls.className='badge-fields';studio.append(controls);
    function select(title,id){
      const label=node('label',title),s=node('select');s.id='badge-'+id;label.append(s);controls.append(label);return s;
    }
    const shape=select('体型','shape'),clothes=select('专属服装','clothes'),hat=select('头饰','hat'),scarf=select('颈饰','scarf');
    for(const x of CabinBotArt.shapes)shape.add(new Option(x.name,x.value));shape.value='badge';
    clothes.add(new Option('不穿','none'));
    const entries=Object.entries(CabinOutfit.badgeWear);
    for(const [idx,[key,name]] of entries.entries())clothes.add(new Option((idx<5?'女装 · ':'男装 · ')+name,key));
    clothes.value=entries[0][0];
    for(const [slot,field] of [['hat',hat],['scarf',scarf]]){
      field.add(new Option('无','none'));for(const [id,title] of Object.entries(CabinOutfit.sharedWear[slot]))field.add(new Option(title,id));
    }
    const strip=node('div');strip.className='badge-strip';studio.append(strip);
    const angles=node('div');angles.className='badge-angles';studio.append(angles);
    let angle=0,showVersion=0;
    const show=()=>{
      const version=++showVersion;
      clothes.disabled=shape.value!=='badge';
      const outfit={clothes:clothes.disabled?'none':clothes.value,hat:hat.value,scarf:scarf.value};
      strip.replaceChildren();
      for(const [slot,id] of Object.entries(outfit)){
        if(id==='none')continue;
        const ref=CabinWardrobeReferences[shape.value][slot][id];figure(strip,window.CabinSurfaceImages?.[ref.file]||'textures/'+ref.file,ref.name+' · 原图');
      }
      const pending=node('p','模型读取中…');strip.append(pending);
      window.CabinModelLoader.outfits([{shape:shape.value,outfit}]).then(()=>{
        if(version!==showVersion||!studio.isConnected)return;
        pending.remove();
        if(!window.Cabin?.renderer||(outfit.clothes!=='none'&&!CabinWholeLooks.badge[outfit.clothes])){strip.append(node('p','服装模型读取失败'));return}
        figure(strip,CabinCharacters.portrait(shape.value,'#27d875',outfit,'',false,window.Cabin.renderer,angle),'模型试穿');
      });
    };
    for(const [label,value] of [['正面',0],['侧面',Math.PI/2],['背面',Math.PI]]){
      const b=node('button',label);b.type='button';angles.append(b);b.onclick=()=>{angle=value;show()};
    }
    for(const el of [shape,clothes,hat,scarf])el.onchange=show;
    studio.append(node('small','服装按正面图重建；侧面厚度与背面纹理为近似。'));rows.append(studio);
    show();
  }
  let observer;
  function draw(){
    observer?.disconnect();
    const loads=new WeakMap();
    observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);loads.get(entry.target)?.();}},{root:dialog,rootMargin:'200px'}):null;
    rows.replaceChildren();badgeStudio();
    for(const [shape,looks] of Object.entries(plan)){
      rows.append(node('h3',shape==='orb'?'圆球 BOT · 5 套女装、5 套男装':shape==='bloom'?'四边形 BOT':'六边形 BOT'));
      const grid=node('div');grid.className='look-grid';rows.append(grid);
      for(const [i,entry] of looks.entries()){
        const [style,accessory]=entry.split('+'),catalog=CabinWardrobeReferences[shape];
        const refs=[catalog.clothes[style]];
        if(accessory)refs.push(catalog.hat?.[accessory]||catalog.scarf?.[accessory]);
        const card=node('article'),box=node('div');grid.append(card);
        card.append(node('h4',String(i+1).padStart(2,'0')+'  '+refs.map(r=>r.name).join(' ＋ ')),box);
        for(const [j,ref] of refs.entries())figure(box,window.CabinSurfaceImages?.[ref.file]||'textures/'+ref.file,j?'配饰原图':'服装原图');
        if(!Object.values(cabinWholeAssets).some(([body,look])=>body===shape&&look===style)){box.append(node('small',i<8?(shape==='star'&&i===7?'待核对 Meshy 任务':'Meshy 已建模 · 待下载'):'整身模型待生成'));continue}
        const status=node('small','正在读取已有模型…');box.append(status);
        const load=()=>window.CabinModelLoader.outfits([{shape,outfit:{clothes:style}}]).then(()=>{
          if(!status.isConnected)return;
          if(!window.CabinWholeLooks?.[shape]?.[style]||!window.Cabin?.renderer){status.textContent='模型预览不可用';return}
          figure(box,CabinCharacters.portrait(shape,'#27d875',{clothes:style}),'整身模型 · 正面');status.remove();
          if(i>=3&&shape!=='orb'){const note=node('small','整身几何 · 正面按合成参考着色，背面为推定');card.append(note);}
        });
        if(observer){loads.set(card,load);observer.observe(card);}else load();
      }
    }
  }
  document.querySelector('#lookbookOpen').onclick=()=>{dialog.showModal();draw()};
  document.querySelector('#lookbookClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>observer?.disconnect());
})();
