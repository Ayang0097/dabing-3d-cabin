/* The approved 2D designs reconstructed as separate, surface-fitted 3D objects.
   This is local procedural modelling, not output from Meshy's private model.
   Coordinates are in the existing CabinBotArt body space; +Z is the face. */
window.CabinDropCollection=(()=>{
  const T=THREE, TAU=Math.PI*2, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const clothIds=[...CabinOutfit.dropClothes];
  const names=CabinOutfit.options;
  const specs=[
    ['dropRose','F01','女装',0xc77e8e,'cotton'],['pebblePink','P01','女装',0xe7a2a5,'cotton'],['cloudCoral','C01','女装',0xc85e4b,'cotton'],['dropSailor','F02','女装',0x7e9bbf,'cotton'],
    ['dropLilac','F03','女装',0xa38ab4,'knit'],['dropVelvet','F04','女装',0x792e45,'velvet'],
    ['dropTweed','F05','女装',0xc6a478,'tweed'],['dropSuit','M01','男装',0x233b59,'twill'],
    ['dropDenim','M02','男装',0x3a6486,'denim'],['dropDuffle','M03','男装',0xb66845,'wool'],
    ['dropBomber','M04','男装',0x71889e,'twill'],['dropVest','M05','男装',0xd9c5a4,'knit'],
    ['pebbleDaisy','P02','女装',0xe4bf72,'cotton'],['pebbleLilac','P03','女装',0xae91c3,'knit'],['pebbleApron','P04','女装',0x6eaeb5,'cotton'],['pebbleBowDress','P05','女装',0xba7278,'cotton'],
    ['pebbleSuit','P06','男装',0x243950,'twill'],['pebbleTweed','P07','男装',0x987855,'tweed'],['pebbleDenim','P08','男装',0x537b99,'denim'],['pebbleVarsity','P09','男装',0x355c3d,'wool'],['pebbleCardigan','P10','男装',0xb67328,'knit']
  ];
  const accessories=[
    ['studioBow','F01','女款','hat',0xa58db8],['studioBeret','F02','女款','hat',0xb77b87],
    ['studioPearls','F03','女款','scarf',0xf4e9ce],['studioCamellia','F04','女款','pin',0xf3e4c8],
    ['studioCap','M01','男款','hat',0x294563],['studioHeadphones','M02','男款','hat',0xb78a59],
    ['studioGlasses','M03','男款','glasses',0xb59258],['studioScarf','M04','男款','scarf',0x7792ae],
    ['ovalBow','O01','女款','hat',0xec9fae],['ovalPearls','O02','女款','hat',0xf5e6cd],['ovalFlower','O03','女款','hat',0xb9a0cf],['ovalLace','O04','女款','hat',0xf2e5cc],
    ['ovalTweedCap','O05','男款','hat',0x967952],['ovalBaseball','O06','男款','hat',0x294563],['ovalTartan','O07','男款','scarf',0xa34e43],['ovalTie','O08','男款','scarf',0x243449]
  ];
  const items=[...specs.map(([id,code,gender,color,texture])=>({id,code,gender,color,texture,slot:'clothes',scope:id.startsWith('cloud')?'cloud':id.startsWith('pebble')?'pebble':'drop',name:names.clothes.styles[id]})),
    ...accessories.map(([id,code,gender,slot,color])=>({id,code,gender,slot,color,scope:CabinOutfit.accessoryOwner(slot,id),name:names[slot].styles[id]}))];
  const lookup=new Map(items.map(i=>[i.id,i])), textures=new Map(), materials=new Map();
  function weave(kind){
    if(textures.has(kind))return textures.get(kind);
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
    x.fillStyle='#bcbcbc';x.fillRect(0,0,256,256);
    const random=HouseKit.seeded(1423);
    for(let y=0;y<256;y+=2)for(let a=0;a<256;a+=2){
      let n=175+random()*65;
      if(kind==='knit')n=160+60*Math.cos(a*.34+Math.sin(y*.20)*1.7)**2;
      else if(kind==='tweed')n=((a%24<10)+(y%24<10))*25+135+random()*45;
      else if(kind==='denim'||kind==='twill')n=(a+y)%12<5?150+random()*30:208+random()*20;
      x.fillStyle=`rgb(${n},${n},${n})`;x.fillRect(a,y,2,2);
    }
    const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5,2);t.anisotropy=4;
    textures.set(kind,t);return t;
  }
  function material(color,kind='cotton',metal=0){
    const id=color+'/'+kind+'/'+metal;if(materials.has(id))return materials.get(id);
    const m=new T.MeshPhysicalMaterial({color,roughness:kind==='satin'?.36:metal?.3:kind==='velvet'?.91:.78,
      metalness:metal,side:T.DoubleSide,clearcoat:kind==='satin'?.23:0,
      sheen:metal?0:.45,sheenColor:new T.Color(color),sheenRoughness:.65});
    if(!metal&&kind!=='pearl'){
      const source=weave(kind),key='normal-'+kind;
      if(!textures.has(key)){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
        const ctx=canvas.getContext('2d'),data=source.image.getContext('2d').getImageData(0,0,256,256).data,out=ctx.createImageData(256,256);
        for(let y=0;y<256;y++)for(let x=0;x<256;x++){
          const h=(a,b)=>data[((b+256)%256*256+(a+256)%256)*4]/255;
          const n=V((h(x-1,y)-h(x+1,y))*.65,(h(x,y-1)-h(x,y+1))*.65,1).normalize(),i=(y*256+x)*4;
          out.data[i]=(n.x*.5+.5)*255;out.data[i+1]=(n.y*.5+.5)*255;out.data[i+2]=(n.z*.5+.5)*255;out.data[i+3]=255;
        }
        ctx.putImageData(out,0,0);const normal=new T.CanvasTexture(canvas);normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.repeat.copy(source.repeat);normal.anisotropy=4;textures.set(key,normal);
      }
      m.normalMap=textures.get(key);m.normalScale.setScalar(kind==='knit'?1:.45);
    }
    if(kind==='pearl'){m.roughness=.22;m.clearcoat=.8;}
    materials.set(id,m);return m;
  }
  const ivory=()=>material(0xf2e6d0),gold=()=>material(0xb99151,'metal',.65);
  function add(g,geo,m,name){const mesh=new T.Mesh(geo,m);mesh.name=name||'细节';mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;}
  function ell(g,m,p,s,name){const o=add(g,new T.SphereGeometry(1,20,14),m,name);o.position.copy(p);o.scale.set(...s);return o;}
  function tube(g,points,m,r=.005,closed=false,name='缝边'){
    const c=new T.CatmullRomCurve3(points,closed);return add(g,new T.TubeGeometry(c,Math.max(20,points.length*2),r,7,closed),m,name);
  }
  function grid(g,m,n,k,sample,name){
    const pos=[],uv=[],idx=[];
    for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
      const p=sample(i/n,j/k);pos.push(p.x,p.y,p.z);uv.push(i/n,j/k);
      if(j<k&&i<n){const a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    return add(g,geo,m,name);
  }
  function surface(body,a,e,offset=.02){const p=body.surface(a,e,V());return p.addScaledVector(p.clone().normalize(),offset);}
  function mountSurface(body,a,e,offset=.035){
    const detailed=body.referenceShape==='drop'&&window.CabinDropTailoring?.mount(body,body.wardrobeStyle,a,e,offset);
    if(detailed)return detailed;
    const p=surface(body,a,e,offset),s=lookup.get(body.wardrobeStyle);
    if(body.referenceShape==='drop'&&s?.gender==='女装'&&s.id!=='dropLilac'&&e<-.12){
      const t=T.MathUtils.clamp((-.12-e)/1.41,0,1),edge=surface(body,a,-.12,.025);
      const r=Math.max(Math.hypot(p.x,p.z),Math.hypot(edge.x,edge.z)*(1+.17*t+.035*Math.sin(t*Math.PI))+.014+offset);
      p.x=Math.sin(a)*r;p.z=Math.cos(a)*r;
    }
    return p;
  }
  function front(body,x,y,extra=.035){return V(x,y,body.front(x,y)+extra);}
  function patch(g,body,xy,m,extra=.04,name='裁片'){
    const shape=new T.Shape();xy.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
    const geo=new T.ShapeGeometry(shape,10),p=geo.attributes.position;
    // Subdivision avoids flat triangles cutting through the curved shell.
    const triangles=geo.index?geo.index.array:Array.from({length:p.count},(_,i)=>i),pos=[],uv=[];
    function tri(a,b,c,depth){if(depth){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);tri(a,ab,ca,depth-1);tri(ab,b,bc,depth-1);tri(ca,bc,c,depth-1);tri(ab,bc,ca,depth-1);return;}
      for(const v of [a,b,c]){pos.push(v.x,v.y,body.front(v.x,v.y)+extra);uv.push(v.x*2,v.y*2);}}
    for(let i=0;i<triangles.length;i+=3)tri(V().fromBufferAttribute(p,triangles[i]),V().fromBufferAttribute(p,triangles[i+1]),V().fromBufferAttribute(p,triangles[i+2]),3);
    geo.dispose();const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));out.computeVertexNormals();return add(g,out,m,name);
  }
  function button(g,body,x,y,m=gold(),r=.016,extra=.065){return ell(g,m,front(body,x,y,extra),[r,r,.009],'纽扣');}
  function bow(g,p,color,size=.12){
    const root=new T.Group();root.position.copy(p);g.add(root);const m=material(color,'satin');
    for(const side of [-1,1]){
      grid(root,m,24,16,(u,t)=>{
        const x=side*size*(.07+u),width=Math.sin(u*Math.PI*.85)*size*.60+.015;
        return V(x,(t-.5)*width*2,.012+Math.sin(t*Math.PI)*Math.sin(u*Math.PI)*size*.38);
      },'缎带蝴蝶结');
      grid(root,m,8,18,(u,t)=>V(side*(.025+t*size*.4)+(u-.5)*size*.42,-.025-t*size*.92,.01+Math.sin(t*5)*.015),'缎带尾');
    }
    ell(root,m,V(0,0,.025),[size*.20,size*.24,size*.22],'结心');return root;
  }
  function flower(g,p,size=.08){
    const root=new T.Group();root.position.copy(p);g.add(root);const m=material(0xf4e6cd,'satin');
    for(let ring=0;ring<2;ring++)for(let i=0;i<6;i++){
      const a=i/6*TAU+ring*.4,r=size*(ring?.32:.65);
      const petal=ell(root,m,V(Math.cos(a)*r,Math.sin(a)*r,ring*.018),[size*.53,size*.36,.018],'山茶花瓣');petal.rotation.z=a;
    }
    for(let i=0;i<6;i++){const a=i/6*TAU;ell(root,gold(),V(Math.cos(a)*size*.15,Math.sin(a)*size*.15,.04),[.008,.008,.008],'花蕊');}
    return root;
  }
  function clothes(g,body,id){
    const spec=lookup.get(id), actual=id, m=material(spec.color,spec.texture), female=spec.gender==='女装';
    id=({cloudCoral:'dropDuffle',pebbleDaisy:'dropRose',pebbleLilac:'dropLilac',pebbleApron:'dropDenim',pebbleBowDress:'dropRose',pebbleSuit:'dropSuit',pebbleTweed:'dropTweed',pebbleDenim:'dropBomber',pebbleVarsity:'dropBomber',pebbleCardigan:'dropVest'})[id]||id;
    const ovalDress=['pebblePink','pebbleDaisy','pebbleBowDress'].includes(actual);
    const skirt=female&&id!=='dropLilac', folds=id==='dropSailor'?28:(id==='dropRose'||id==='pebblePink')?22:16;
    const top=(a)=>id==='dropDenim'?-.51: -.12+(id==='dropSuit'?-.14*Math.max(0,Math.cos(a))**12:0);
    function pt(a,t,extra=0){
      const e=T.MathUtils.lerp(top(a),-1.53,t),p=surface(body,a,e,.018);
      if(skirt){
        const edge=surface(body,a,top(a),.025),radius=Math.hypot(p.x,p.z),target=Math.hypot(edge.x,edge.z)*(1+.17*t+.035*Math.sin(t*Math.PI));
        const lower=ovalDress?T.MathUtils.smoothstep(t,.35,.95):1;
        const r=Math.max(radius+.006,target)+(ovalDress?.032*lower:.014*Math.sin(t*Math.PI*.8))*Math.cos(a*folds);
        p.x=Math.sin(a)*(r+extra);p.z=Math.cos(a)*(r+extra);p.y-=.018*t;
      }else {p.x+=Math.sin(a)*extra;p.z+=Math.cos(a)*extra;}
      return p;
    }
    grid(g,m,128,36,(u,t)=>pt(u*TAU,t),'衣身');
    if(ovalDress){
      // The gathered skirt begins below a separate, close-fitting bodice.
      grid(g,m,160,22,(u,v)=>{
        const a=u*TAU,t=.43+.55*v,p=pt(a,t,.009+.020*v);
        p.y+=.008*Math.cos(a*folds)*v;
        return p;
      },'腰部收褶裙摆');
      tube(g,Array.from({length:129},(_,i)=>pt(i/128*TAU,.43,.017)),m,.011,true,'腰部缝线');
      if(actual==='pebblePink'||actual==='pebbleDaisy'){
        const lace=ivory();
        grid(g,lace,160,8,(u,v)=>{
          const a=u*TAU,t=.92+.07*v,p=pt(a,t,.025);
          p.y-=.012*v*(.5+.5*Math.cos(a*folds));return p;
        },'下摆奶油蕾丝');
      }
    }
    tube(g,Array.from({length:97},(_,i)=>pt(i/96*TAU,.01,.003)),id==='dropVelvet'?gold():m,.008,true,'领口包边');
    if(skirt)tube(g,Array.from({length:129},(_,i)=>pt(i/128*TAU,.99,.004)),id==='dropVelvet'?gold():ivory(),id==='dropRose'?.007:.005,true,'裙摆包边');
    if(skirt){
      const original=body;body={...original,front:(x,y)=>{
        let lo=0,hi=1;for(let i=0;i<12;i++){const t=(lo+hi)/2;if(pt(0,t).y>y)lo=t;else hi=t;}
        const t=(lo+hi)/2,rx=Math.abs(pt(Math.PI/2,t).x),rz=pt(0,t).z;
        return Math.max(original.front(x,y),rz*Math.sqrt(Math.max(0,1-(x/rx)**2)));
      }};
    }
    const collar=(color,width=.12)=>grid(g,material(color),64,10,(u,t)=>{
      const a=(u-.5)*2.8,p=skirt?pt(a,.015+t*width*1.5,.020):surface(body,a,top(a)-t*width-.01,.03+.013*Math.sin(t*Math.PI));
      return p;
    },'翻领');
    const toggles=()=>{
      for(const y of [-.12,-.23]){
        const a=front(body,-.075,y,.052),b=front(body,.065,y,.052);tube(g,[a,a.clone().lerp(b,.5).add(V(0,.009,.006)),b],material(0x8b6546),.009);
        ell(g,ivory(),front(body,.035,y,.073),[.043,.012,.012],'牛角扣').rotation.z=.15;
        ell(g,m,front(body,-.075,y,.055),[.021,.025,.011],'扣袢');
      }
    };
    if(id==='dropRose'||id==='pebblePink'){
      for(const side of [-1,1])grid(g,ivory(),32,12,(u,t)=>{
        const a=side*(.03+u*1.2);return pt(a,.015+t*((ovalDress?.085:.20)*Math.sin(u*Math.PI)+.025),.021);
      },'圆角娃娃领');
      if(actual==='pebblePink'||actual==='pebbleDaisy'){
        for(const side of [-1,1]){
          const sleeve=surface(body,side*1.10,-.22,.06);
          ell(g,m,sleeve,[.092,.105,.085],'泡泡袖');
        }
        for(const y of [-.12,-.18,-.24])button(g,body,0,y,material(0xf3e6cd,'pearl'),.014,.073);
        if(actual==='pebblePink')bow(g,front(body,.07,-.30,.09),0xdf929a,.135);
      }
    }else if(id==='dropSailor'){
      collar(0x293e60,.21);
      for(const t of [.10,.22])tube(g,Array.from({length:75},(_,i)=>pt((i/74-.5)*2.8,t,.030)),ivory(),.004,false,'水手领白线');
      bow(g,front(body,0,-.13,.067),0xf6ead7,.075);
    }else if(id==='dropLilac'){
      collar(spec.color,.23);toggles();
      for(let j=0;j<20;j++){
        const a=j/20*TAU;const points=Array.from({length:20},(_,i)=>pt(a+.012*Math.sin(i*.9),.12+i/19*.80,.007));
        tube(g,points,m,.005,false,'针织绞花');
      }
    }else if(id==='dropVelvet'){
      collar(0x652339,.20);
      tube(g,Array.from({length:70},(_,i)=>pt((i/69-.5)*2.8,.22,.030)),gold(),.005);
    }else if(id==='dropTweed'){
      grid(g,ivory(),120,10,(u,t)=>pt(u*TAU,.78+t*.21,.006),'层叠奶油裙摆');
      collar(spec.color,.20);
      for(const y of [-.12,-.21,-.30])button(g,body,0,y,material(0xf3e6cd,'pearl'),.018);
      for(const side of [-1,1])patch(g,body,[[side*.13,-.17],[side*.30,-.17],[side*.29,-.25],[side*.14,-.26]],m,.055,'粗花呢口袋');
    }else if(id==='dropSuit'){
      patch(g,body,[[-.19,-.06],[.18,-.06],[0,-.30]],ivory(),.036,'衬衣');
      patch(g,body,[[-.035,-.09],[.025,-.09],[.055,-.24],[.012,-.29],[-.03,-.24]],material(0x507f80),.055,'领带');
      for(const side of [-1,1])patch(g,body,[[side*.23,-.05],[side*.09,-.13],[side*.14,-.19],[0,-.34],[side*.30,-.17]],m,.057,'西装驳领');
      button(g,body,.012,-.34,gold(),.020);
      tube(g,[front(body,.19,-.24,.059),front(body,.31,-.21,.059)],ivory(),.012,false,'口袋巾');
    }else if(id==='dropDenim'){
      patch(g,body,[[-.20,-.11],[.20,-.11],[.25,-.35],[-.24,-.35]],m,.032,'背带胸片');
      for(const side of [-1,1]){
        grid(g,m,8,40,(u,t)=>surface(body,side*(.48+(u-.5)*.17),T.MathUtils.lerp(-.5,.22,t),.031),'前背带');
        // Continue each strap behind the body, independent of face artwork.
        grid(g,m,8,32,(u,t)=>surface(body,Math.PI+side*(.48+(u-.5)*.17),T.MathUtils.lerp(-.5,.22,t),.031),'后背带');
        button(g,body,side*.19,-.14,gold(),.025);
      }
      patch(g,body,[[-.105,-.19],[.105,-.19],[.10,-.31],[0,-.34],[-.10,-.31]],m,.054,'胸前贴袋');
      tube(g,[[-.10,-.20],[-.10,-.30],[0,-.33],[.10,-.30],[.10,-.20]].map(([x,y])=>front(body,x,y,.058)),material(0xc5a371),.003);
    }else if(id==='dropDuffle'){
      collar(0xf0dbc0,.15);toggles();
      for(const side of [-1,1])patch(g,body,[[side*.15,-.23],[side*.32,-.23],[side*.29,-.34],[side*.16,-.34]],m,.046,'大衣口袋');
    }else if(id==='dropBomber'){
      collar(0x303c4b,.12);
      tube(g,[front(body,0,-.07,.048),front(body,0,-.2,.048),front(body,0,-.4,.048)],material(0xc6cbd1,'metal',.55),.008,false,'拉链');
      ell(g,material(0xd78c44),front(body,.015,-.18,.065),[.016,.033,.010],'拉链拉片');
      for(const side of [-1,1])tube(g,[front(body,side*.17,-.30,.046),front(body,side*.28,-.21,.046)],material(0xbdc8d1),.009,false,'斜插口袋');
    }else if(id==='dropVest'){
      patch(g,body,[[-.23,-.06],[.20,-.06],[0,-.26]],material(0x9eaf91),.037,'衬衣领口');
      for(const side of [-1,1])patch(g,body,[[side*.22,-.06],[side*.02,-.11],[side*.11,-.19]],material(0x9eaf91),.054,'衬衣翻领');
      for(const y of [-.23,-.31,-.38])button(g,body,0,y,ivory(),.015);
      for(const a of [-.75,-.50,.48,.73])tube(g,Array.from({length:17},(_,i)=>surface(body,a+.012*Math.sin(i*.8),-.22-i*.065,.027)),m,.005,false,'针织绞花');
    }
    if(actual==='pebbleDaisy')for(const [x,y] of [[-.22,-.21],[0,-.19],[.22,-.22],[-.12,-.32],[.12,-.32]])flower(g,front(body,x,y,.07),.028);
    if(actual==='cloudCoral'){
      for(const [x,y] of [[-.23,-.18],[.23,-.18],[-.20,-.31],[.20,-.31]])flower(g,front(body,x,y,.065),.032);
      tube(g,[front(body,0,-.08,.06),front(body,0,-.22,.06),front(body,0,-.36,.06)],ivory(),.005,false,'对襟滚边');
    }
    if(actual==='pebbleBowDress'){
      bow(g,front(body,0,-.14,.10),0xae646c,.17);
      button(g,body,0,-.25,material(0xe8d5b8,'pearl'),.018,.09);
    }
    if(actual==='pebbleApron')for(const x of [-.14,0,.14])flower(g,front(body,x,-.23,.09),.026);
    if(actual==='pebbleVarsity')for(const a of [-1.0,1.0])tube(g,Array.from({length:18},(_,i)=>surface(body,a,-.15-i*.014,.036)),ivory(),.012,false,'棒球夹克袖线');
  }
  function cap(g,body,beret){
    const m=material(beret?0xb77b87:0x294563,beret?'wool':'denim');
    const eyeTop=Math.max(...body.eyes.map(e=>new T.Box3().setFromBufferAttribute(e.geometry.attributes.position).max.y));
    const baseY=Math.max(eyeTop+.035,body.bounds.max.y-.15),p=body.shell.geometry.attributes.position;
    let left=Infinity,right=-Infinity,depth=0,peakX=0,peakY=-Infinity;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>peakY){peakY=p.getY(i);peakX=p.getX(i);}
      if(Math.abs(p.getY(i)-baseY)<.025){left=Math.min(left,p.getX(i));right=Math.max(right,p.getX(i));depth=Math.max(depth,Math.abs(p.getZ(i)));}
    }
    if(!Number.isFinite(left)){left=-.23;right=.23;depth=body.depth*.65;}
    const cx=(left+right)*.5,rx=(right-left)*.5+.045,rz=Math.max(.16,depth+.035),height=body.bounds.max.y-baseY+(beret?.13:.11);
    const cp=(a,t)=>{
      const q=t*Math.PI/2,s=Math.cos(q),bulge=beret?1+.17*Math.sin(q*2):1;
      return V(cx+rx*Math.sin(a)*s*bulge+(peakX-cx)*t*.45,baseY+height*Math.sin(q)+(beret?-.026*Math.sin(a)*s:0),rz*Math.cos(a)*s*bulge);
    };
    grid(g,m,96,28,(u,t)=>cp(u*TAU,t),beret?'贝雷帽冠':'棒球帽冠');
    tube(g,Array.from({length:97},(_,i)=>cp(i/96*TAU,0)),m,.010,true,'帽口');
    if(beret){const top=cp(0,1);tube(g,[top,top.clone().add(V(-.016,.038,0))],m,.010,false,'贝雷帽顶梗');}
    else{
      grid(g,m,48,14,(u,t)=>{const a=(u-.5)*2.7,p=cp(a,0);p.x+=Math.sin(a)*.10*t;p.z+=Math.cos(a)*.18*t;p.y-=.025*t;return p;},'帽檐');
      for(let j=0;j<6;j++)tube(g,Array.from({length:18},(_,i)=>cp(j/6*TAU,i/17).add(V(0,.003,0))),material(0x9b927f),.002,false,'帽冠车线');
      ell(g,m,cp(0,1),[.022,.012,.022],'帽顶扣');
    }
  }
  function glasses(g,body){
    const boxes=body.eyes.map(e=>new T.Box3().setFromBufferAttribute(e.geometry.attributes.position));
    const centers=boxes.map(b=>b.getCenter(V())),m=gold(),rings=[];
    for(let j=0;j<2;j++){
      const c=centers[j],size=boxes[j].getSize(V()),r=Math.max(size.x,size.y)*.55+.02;
      const ring=Array.from({length:49},(_,i)=>{const a=i/48*TAU;return front(body,c.x+Math.cos(a)*r,c.y+Math.sin(a)*r,.026);});
      tube(g,ring,m,.007,true,'圆形眼镜框');rings.push({r,c});
      const side=j?1:-1,p=front(body,c.x+side*r,c.y,.026);
      tube(g,[p,surface(body,side*1.1,.30,.028),surface(body,side*1.65,.16,.016)],m,.004,false,'镜腿');
    }
    const [a,b]=rings;tube(g,[front(body,a.c.x+a.r,a.c.y,.027),front(body,(a.c.x+b.c.x)/2,(a.c.y+b.c.y)/2+.02,.038),front(body,b.c.x-b.r,b.c.y,.027)],m,.006,false,'鼻梁');
  }
  function accessory(g,body,id){
    if(id==='ovalBow'){bow(g,surface(body,-.65,1.05,.045),0xe99cae,.15).rotation.z=.25;return;}
    if(id==='ovalFlower'){
      const p=surface(body,-.72,.95,.055),m=material(0xb9a0cf,'satin');
      for(let i=0;i<5;i++){const a=i/5*TAU;ell(g,m,p.clone().add(V(.038*Math.cos(a),.038*Math.sin(a),0)),[.035,.035,.016],'紫花花瓣');}
      ell(g,gold(),p.clone().add(V(0,0,.018)),[.018,.018,.012],'花心');return;
    }
    if(id==='ovalLace'){
      const lace=ivory();grid(g,lace,90,12,(u,v)=>{const a=(u-.5)*3.25,e=.96+.14*v+.025*Math.sin(u*TAU*12)*v;return surface(body,a,e,.036);},'奶油蕾丝发带');
      bow(g,surface(body,-1.15,.89,.06),0xf0dfc9,.075);return;
    }
    if(id==='ovalPearls'||id==='ovalTweedCap'||id==='ovalTie'){
      const shared={ovalPearls:'sharedPearl',ovalTweedCap:'sharedTweed',ovalTie:'sharedBeanTie'};
      if(window.CabinSharedWear){window.CabinSharedWear.make(g,body,shared[id]);return;}
    }
    if(id==='ovalBaseball'){cap(g,body,false);return;}
    if(id==='studioBow'){
      const p=surface(body,-.65,1.05,.035);bow(g,p,0xa58db8,.15).rotation.z=.15;
    }else if(id==='studioBeret'||id==='studioCap')cap(g,body,id==='studioBeret');
    else if(id==='studioPearls'){
      const path=Array.from({length:96},(_,i)=>{const a=i/96*TAU;return mountSurface(body,a,-.26-.10*Math.cos(a),.031);});
      const length=path.reduce((sum,p,i)=>sum+p.distanceTo(path[(i+1)%path.length]),0),count=Math.round(length/.054);
      tube(g,path,ivory(),.0025,true,'珍珠项链丝线');
      for(let i=0;i<count;i++){const a=i/count*TAU,p=mountSurface(body,a,-.26-.10*Math.cos(a),.031);ell(g,material(0xf4e9ce,'pearl'),p,[.027,.027,.027],'珍珠');}
    }else if(id==='studioCamellia'){
      const p=mountSurface(body,.64,-.35,.055);flower(g,p,.077).rotation.y=.35;
    }else if(id==='studioGlasses')glasses(g,body);
    else if(id==='studioHeadphones'){
      const leather=material(0xb18456,'wool'),cream=material(0xf0e1c7);
      const points=Array.from({length:45},(_,i)=>{
        const a=i/44*Math.PI,p=surface(body,a<Math.PI/2?Math.PI/2:-Math.PI/2,Math.min(a,Math.PI-a),.06);p.z=.005;return p;
      });
      tube(g,points,leather,.027,false,'头梁');
      for(const side of [-1,1]){
        const p=surface(body,side*Math.PI/2,.05,.015);
        ell(g,cream,p.clone().add(V(side*.025,0,0)),[.060,.135,.12],'耳罩软垫');
        ell(g,leather,p.clone().add(V(side*.075,0,0)),[.042,.122,.108],'耳罩外壳');
        ell(g,material(0xd2b18b),p.clone().add(V(side*.107,0,0)),[.012,.092,.080],'耳罩盖');
      }
    }else if(id==='studioScarf'||id==='ovalTartan'){
      const blue=material(id==='ovalTartan'?0xa55043:0x7690ac,'wool'),cream=material(0xe8decb,'wool');
      grid(g,blue,120,16,(u,t)=>mountSurface(body,u*TAU,-.25-t*.22,.037),'围巾环');
      for(let i=0;i<32;i++)grid(g,cream,3,12,(u,t)=>mountSurface(body,(i+(u*.48))/32*TAU,-.25-t*.22,.041),'围巾竖格');
      grid(g,cream,120,3,(u,t)=>mountSurface(body,u*TAU,-.32-t*.045,.044),'围巾横格');
      for(const side of [0,1]){
        const a=.50+side*.21;
        grid(g,blue,9,24,(u,t)=>mountSurface(body,a+(u-.5)*.24,-.35-t*(.54-side*.08),.054),'围巾垂尾');
        for(let i=0;i<5;i++)grid(g,cream,9,3,(u,t)=>mountSurface(body,a+(u-.5)*.24,-.40-i*.09-t*.025,.058),'垂尾横格');
        for(let i=0;i<6;i++){const aa=a+(i/5-.5)*.21;const p=mountSurface(body,aa,-.89+side*.08,.056);tube(g,[p,p.clone().add(V(0,-.037,.007))],blue,.003,false,'围巾流苏');}
      }
    }
  }
  function build(g,body,slot,id){
    if(!lookup.has(id))return false;
    if(slot==='clothes'){if(window.CabinDropTailoring?.build(g,body,id)){}else if(body.referenceShape==='drop'||(body.referenceShape==='pebble'&&id.startsWith('pebble'))||(body.referenceShape==='cloud'&&id.startsWith('cloud')))clothes(g,body,id);}
    else accessory(g,body,id);
    g.userData.collection='waterdrop-20261128';return true;
  }
  return {items,lookup,build,clothIds};
})();
