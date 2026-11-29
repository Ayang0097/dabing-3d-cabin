/* Waterdrop tailoring v2. Full 3D seams, draped collars and real folded hems.
   Isolated from the other body collections so their saved looks remain intact. */
window.CabinDropTailoring=(()=>{
 const T=THREE,TAU=Math.PI*2,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp;
 const fabrics=new Map(),maps=new Map();
 function textile(kind){
  if(maps.has(kind))return maps.get(kind);
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),a=ctx.createImageData(256,256),height=new Float32Array(65536),rng=HouseKit.seeded(629);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   let h=.5+(.5-rng())*.15,shade=.93;
   if(kind==='tweed'){const warp=(x%32<10),weft=(y%28<9);h=.32+(warp?.25:0)+(weft?.25:0)+rng()*.12;shade=warp||weft?.98:.84;}
   else if(kind==='knit'){const u=x%32/32,v=y%32/32,dist=Math.abs(v-(.2+Math.abs(u-.5)*1.15));h=.18+.75*Math.exp(-dist*dist*220);shade=.78+.22*h;}
   else if(kind==='denim'){h=(x+y)%12<5?.70:.25;shade=.78+.19*h;}
   else if(kind==='rib'){h=.5+.4*Math.cos(x/256*TAU*12);shade=.75+.23*h;}
   else if(kind==='velvet'){h=.4+rng()*.2;shade=.94+rng()*.06;}
   else {h=.4+.15*Math.sin(x*Math.PI)+.1*Math.cos(y*Math.PI)+rng()*.12;shade=.91+rng()*.08;}
   height[y*256+x]=h;const i=(y*256+x)*4;a.data[i]=a.data[i+1]=a.data[i+2]=shade*255;a.data[i+3]=255;
  }
  ctx.putImageData(a,0,0);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(kind==='tweed'?14:5,kind==='tweed'?6:kind==='knit'?2:1.5);map.anisotropy=8;
  const nc=document.createElement('canvas');nc.width=nc.height=256;const nctx=nc.getContext('2d'),n=nctx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){const at=(u,v)=>height[((v+256)%256)*256+(u+256)%256];const v=V((at(x-1,y)-at(x+1,y))*1.6,(at(x,y-1)-at(x,y+1))*1.6,1).normalize(),i=(y*256+x)*4;n.data[i]=(v.x*.5+.5)*255;n.data[i+1]=(v.y*.5+.5)*255;n.data[i+2]=(v.z*.5+.5)*255;n.data[i+3]=255;}
  nctx.putImageData(n,0,0);const normal=new T.CanvasTexture(nc);normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.repeat.copy(map.repeat);normal.anisotropy=8;const result={map,normal};maps.set(kind,result);return result;
 }
 function fabric(color,kind='cotton'){
  const key=color+kind;if(fabrics.has(key))return fabrics.get(key);
  const tex=textile(kind),m=new T.MeshPhysicalMaterial({color,map:tex.map,normalMap:tex.normal,roughness:kind==='velvet'?.72:kind==='satin'?.39:.82,
   metalness:0,sheen:kind==='velvet'?1:.45,sheenColor:new T.Color(kind==='velvet'?0xf0b0c2:color),sheenRoughness:kind==='velvet'?.32:.60,side:T.DoubleSide});
  m.normalScale.setScalar(kind==='velvet'?.18:kind==='tweed'?.20:.48);fabrics.set(key,m);return m;
 }
 const cream=()=>fabric(0xffefda),gold=()=>HouseKit.mat(0xe6c16d,{roughness:.29,metalness:.36,emissive:0x8e611c,emissiveIntensity:.08});
 function mesh(g,geo,mat,name){const o=new T.Mesh(geo,mat);o.name=name;o.castShadow=o.receiveShadow=true;g.add(o);return o;}
 function ell(g,p,scale,mat,name){const o=mesh(g,new T.SphereGeometry(1,20,14),mat,name);o.position.copy(p);o.scale.set(...scale);return o;}
 function line(g,points,mat,r=.006,closed=false,name='立体缝边'){
  points=points.filter((p,i)=>!i||p.distanceToSquared(points[i-1])>1e-12);if(closed&&points.length>2&&points[0].distanceToSquared(points.at(-1))<1e-12)points=points.slice(0,-1);const path=new T.CatmullRomCurve3(points,closed);return mesh(g,new T.TubeGeometry(path,Math.max(24,points.length*2),r,8,closed),mat,name);
 }
 function sheet(g,mat,n,k,fn,name,shade){
  const p=[],uv=[],idx=[],colors=[];
  for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){const u=i/n,v=j/k,q=fn(u,v);p.push(q.x,q.y,q.z);uv.push(u,v);const c=shade?shade(u,v):1;colors.push(c,c,c);if(j<k&&i<n){const a=j*(n+1)+i;idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  if(shade){geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));mat=mat.clone();mat.vertexColors=true;}
  return mesh(g,geo,mat,name);
 }
 const config={
  dropRose:{color:0xd68c9c,kind:'cotton',skirt:1,folds:18,amp:.036,hem:-.48},
  dropSailor:{color:0x91b4d7,kind:'cotton',skirt:1,folds:28,amp:.026,hem:-.48},
  dropLilac:{color:0xb59bc9,kind:'knit'},dropVelvet:{color:0x72162f,kind:'velvet',skirt:1,folds:16,amp:.052,hem:-.47},
  dropTweed:{color:0xd5ae7d,kind:'tweed',skirt:1,folds:20,amp:.028,hem:-.48},
  dropSuit:{color:0x294461,kind:'twill'},dropDenim:{color:0x426b90,kind:'denim'},
  dropDuffle:{color:0xbc704c,kind:'wool'},dropBomber:{color:0x7892ad,kind:'twill'},dropVest:{color:0xe4cfaf,kind:'knit'}
 };
 function geometry(body,id){
  const s=config[id],top=-.045,bottom=s.hem||-.49;
  function point(a,t,offset=0){
   t=clamp(t,0,1);const phi=a*(s.folds||24)+.15*Math.sin(a*3),fold=Math.cos(phi);
   let rx,rz,y=top+(bottom-top)*t;
   if(s.skirt){const flare=.100*t+.025*Math.sin(t*Math.PI),amp=s.amp*(.04+.96*Math.sin(t*Math.PI/2));rx=.502+flare+amp*fold;rz=.447+flare*.85+amp*fold;y+=.012*Math.cos(phi)*t**4;}
   else{const rounded=Math.sqrt(Math.max(.16,1-.72*t**3));rx=.487*rounded+.025*Math.sin(t*Math.PI);rz=.439*rounded+.020*Math.sin(t*Math.PI);const wrinkle=.002*Math.sin(a*18+t*7)*Math.sin(t*Math.PI);rx+=wrinkle;rz+=wrinkle;}
   return V((rx+offset)*Math.sin(a),y,(rz+offset)*Math.cos(a));
  }
  function front(x,y,offset=.014){const t=clamp((top-y)/(top-bottom),0,1),rx=Math.abs(point(Math.PI/2,t).x),a=Math.asin(clamp(x/rx,-.995,.995));const p=point(a,t,offset);p.x=x;p.y=y;return p;}
  return {point,front,s,top,bottom};
 }
 function outline(g,points,mat,r=.005,name='边线'){line(g,points,mat,r,true,name);}
 function panel(g,fit,points,mat,offset=.024,name='裁片'){
  const shape=new T.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const src=new T.ShapeGeometry(shape,12),pos=src.attributes.position,idx=src.index.array,p=[],uv=[];
  function triangle(a,b,c,n){if(n){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);triangle(a,ab,ca,n-1);triangle(ab,b,bc,n-1);triangle(ca,bc,c,n-1);triangle(ab,bc,ca,n-1);return;}for(const q of [a,b,c]){p.push(...fit.front(q.x,q.y,offset).toArray());uv.push(q.x*2+.5,q.y*2+1);}}
  for(let i=0;i<idx.length;i+=3)triangle(V().fromBufferAttribute(pos,idx[i]),V().fromBufferAttribute(pos,idx[i+1]),V().fromBufferAttribute(pos,idx[i+2]),3);
  src.dispose();const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();mesh(g,geo,mat,name);
  return points.map(([x,y])=>fit.front(x,y,offset+.002));
 }
 function stitch(g,path,mat,step=.018){const c=new T.CatmullRomCurve3(path),len=c.getLength(),count=Math.ceil(len/step);for(let i=0;i<count;i++){const a=c.getPoint(i/count),b=c.getPoint(Math.min(1,(i+.48)/count));line(g,[a,b],mat,.0018,false,'缝线针脚');}}
 function button(g,p,mat=gold(),r=.021){ell(g,p,[r,r,.011],mat,'立体纽扣');const seam=HouseKit.mat(0x8b7455);for(const dx of [-1,1])ell(g,p.clone().add(V(dx*r*.30,0,.010)),[.0025,.003,.002],seam,'扣眼');}
 function ribbon(g,p,mat,size=.12){const root=new T.Group();root.position.copy(p);g.add(root);for(const side of [-1,1]){
   sheet(root,mat,24,14,(u,v)=>{const w=.018+size*.55*Math.sin(u*Math.PI*.88);return V(side*size*u,(v-.5)*w*2,.010+Math.sin(v*Math.PI)*Math.sin(u*Math.PI)*.05);},'蝴蝶结环');
   sheet(root,mat,10,18,(u,v)=>V(side*(.02+v*.055)+(u-.5)*.055,-.015-v*.13,.013+.02*Math.sin(v*4)),'蝴蝶结垂带');}
  ell(root,V(0,0,.022),[.027,.032,.025],mat,'蝴蝶结中心');}
 function cable(g,fit,a,from=.27,to=.91,mat,width=.027){
  for(const side of [-1,1]){const points=Array.from({length:61},(_,i)=>{const t=from+(to-from)*i/60,phase=i/60*TAU*3.5,p=fit.point(a+side*width*Math.sin(phase),t,.018+side*.005*Math.cos(phase));return p;});line(g,points,mat,.006,false,'双股绞花');}
 }
 function build(g,body,id){
  if(!config[id]||body.referenceShape!=='drop')return false;
  const fit=geometry(body,id),{point,front,s}=fit,m=fabric(s.color,s.kind),trim=cream(),ring=(t,off=0)=>Array.from({length:161},(_,i)=>point(i/160*TAU,t,off));
  // A real skirt with deep alternating folds; darker troughs are gentle AO only.
  sheet(g,m,192,44,(u,t)=>point(u*TAU,t),'立体衣身',(u,t)=>s.skirt?1-.17*Math.max(0,-Math.cos(u*TAU*s.folds+.15*Math.sin(u*TAU*3)))*Math.sin(t*Math.PI/2):1);
  line(g,ring(.008,.003),m,.009,true,'圆润领口');
  const hemMat=id==='dropVelvet'?gold():m;line(g,ring(.994,.004),hemMat,id==='dropVelvet'?.009:.007,true,'完整裙摆包边');
  sheet(g,m,192,2,(u,t)=>point(u*TAU,1,-.012*t),'衣摆厚度');
  if(!s.skirt){sheet(g,m,96,8,(u,t)=>{const p=point(u*TAU,1);p.x*=1-t;p.z*=1-t;return p;},'底部缝合');}
  const offsetFront=(x,y,z=.030)=>front(x,y,z);
  const collarPatch=(side,start,end,depth,mat,name)=>{
    const fn=(u,t)=>{const a=side*(start+(end-start)*u),drop=.035+depth*Math.sin(u*Math.PI*.85);const q=point(a,.025+t*drop/.445,.024+.012*Math.sin(t*Math.PI));return q;};
    sheet(g,mat,48,16,fn,name);return fn;
  };
  const pocket=(x,y,w,h,mat,piping=mat)=>{
    const pts=[[x-w/2,y],[x+w/2,y],[x+w/2,y-h*.8],[x+w*.34,y-h],[x-w*.34,y-h],[x-w/2,y-h*.8]];
    const path=panel(g,fit,pts,mat,.035,'凸起口袋');outline(g,path,piping,.004,'口袋滚边');return path;
  };
  if(id==='dropVelvet'){
    // Two rounded overlapping shawl-collar leaves; both outlines are continuous gold.
    for(const side of [-1,1]){
      const fn=(u,v)=>{const a=side*(Math.PI-3.30*u),taper=Math.sin(Math.min(1,(1-u)/.08)*Math.PI/2),y=-.026-.035*Math.sin(u*Math.PI*.65)-v*(.055+.030*Math.sin(u*Math.PI*.8))*taper,t=clamp((-.045-y)/.425,0,.4),off=.023+.013*Math.sin(v*Math.PI)+(side===1?.008:0);const flare=.025*Math.sin(t*Math.PI),clearance=.052*(.04+.96*Math.sin(t*Math.PI/2));return V((.502+.10*t+flare+clearance+off)*Math.sin(a),y,(.447+.085*t+flare*.85+clearance+off)*Math.cos(a));};
      sheet(g,fabric(0x7f1d38,'velvet'),72,16,fn,'交叠披肩翻领');
      const edge=[...Array.from({length:73},(_,i)=>fn(i/72,0)),...Array.from({length:73},(_,i)=>fn(1-i/72,1))];outline(g,edge,gold(),.008,'翻领完整金边');
    }
  }else if(id==='dropRose'){
    for(const side of [-1,1]){const fn=collarPatch(side,.025,1.64,.075,trim,'圆弧娃娃领');line(g,Array.from({length:65},(_,i)=>fn(i/64,1)),fabric(0xe9d8c2),.004,false,'娃娃领缝边');}
    // Rounded scalloped hem with an inner facing, not a straight cylinder.
    line(g,ring(.96,.005),fabric(0xe9b3be),.005,true,'裙摆双针线');
  }else if(id==='dropSailor'){
    const navy=fabric(0x304a70),fn=(u,v)=>{const a=(u-.5)*TAU,p=point(a,.015+v*(.20+.035*Math.cos(a)),.021);return p;};
    sheet(g,navy,128,16,fn,'环绕水手翻领');
    for(const t of [.37,.75])line(g,Array.from({length:161},(_,i)=>fn(i/160,t)),trim,.005,true,'水手领双白线');
    ribbon(g,offsetFront(0,-.145,.065),trim,.12);
    for(let i=0;i<28;i++){const a=i/28*TAU;line(g,Array.from({length:22},(_,j)=>point(a,.35+j/21*.64,.003)),fabric(0xa6c4df),.002,false,'百褶明线');}
  }else if(id==='dropLilac'){
    const roll=fabric(0xc0a7d0,'knit');
    const fn=(u,t)=>point((u-.5)*TAU,.015+t*(.28+.035*Math.cos(u*TAU)),.022+.022*Math.sin(t*Math.PI));sheet(g,roll,144,18,fn,'厚针织披肩领');
    line(g,Array.from({length:145},(_,i)=>fn(i/144,1)),roll,.010,true,'披肩领罗纹边');
    for(let i=0;i<24;i++)cable(g,fit,i/24*TAU,.34,.93,roll,.029);
    for(let i=0;i<34;i++){const a=i/34*TAU;line(g,Array.from({length:12},(_,j)=>fn(i/34,j/11)),roll,.004,false,'领口针织罗纹');}
    toggles(g,fit,m,2);
  }else if(id==='dropTweed'){
    // Two soft ruffles remain visible below the separate cropped tweed jacket.
    for(const start of [.62,.80])sheet(g,trim,160,18,(u,t)=>{const a=u*TAU,p=point(a,start+t*(1-start),.008+.025*Math.sin(t*Math.PI));p.y-=.008*Math.sin(a*20)*t;return p;},'奶油层叠荷叶边');
    const tweed=fabric(0xe1bd8c,'tweed');sheet(g,tweed,160,28,(u,t)=>point(u*TAU,t*.70,.026),'短款粗花呢外套');
    line(g,ring(.70,.033),fabric(0xb88c58),.012,true,'外套编织滚边');
    for(const x of [-.23,.23])pocket(x,-.135,.19,.10,tweed,fabric(0xb88c58));
    for(const y of [-.10,-.19,-.28])button(g,offsetFront(0,y,.057),HouseKit.mat(0xfff1d7,{roughness:.2,metalness:.06}),.023);
    for(const side of [-1,1])line(g,Array.from({length:31},(_,i)=>offsetFront(side*.056,-.055-i/30*.28,.055)),fabric(0xb88c58),.007,false,'前襟滚边');
  }else if(id==='dropSuit'){
    panel(g,fit,[[-.21,-.045],[.21,-.045],[.045,-.35],[-.10,-.26]],trim,.022,'完整衬衣胸片');
    const teal=fabric(0x4c7c80,'satin');panel(g,fit,[[-.036,-.09],[.032,-.09],[.059,-.235],[.01,-.29],[-.043,-.24]],teal,.050,'立体领带');
    ell(g,offsetFront(0,-.084,.056),[.038,.032,.018],teal,'领带结');
    for(const side of [-1,1]){
      panel(g,fit,[[side*.21,-.047],[side*.025,-.075],[side*.085,-.14]],trim,.056,'衬衣尖领');
      const path=panel(g,fit,[[side*.27,-.06],[side*.12,-.135],[side*.17,-.175],[side*.025,-.335],[side*.34,-.19]],m,.065,'加厚西装驳领');
      line(g,path,fabric(0x405d7b),.005,false,'驳领明线');
    }
    button(g,offsetFront(.02,-.345,.060),gold(),.027);
    panel(g,fit,[[.19,-.238],[.31,-.217],[.31,-.243],[.19,-.262]],trim,.065,'米白口袋巾');
    line(g,[offsetFront(.18,-.267,.060),offsetFront(.32,-.247,.060)],fabric(0x1e314c),.006,false,'胸袋开口');
  }else if(id==='dropDenim'){
    // The bib is a single coherent upper panel; wide shoulder straps continue to the back.
    const denim=fabric(0x4f789d,'denim'),thread=fabric(0xe1b978);
    for(const side of [-1,1]){
      const fn=(u,t)=>{const e=.25-t*.95,a=side*(.57+(u-.5)*.20),p=body.surface(a,e,V());p.multiplyScalar(1.08);return p;};
      sheet(g,denim,10,36,fn,'宽牛仔背带');
      for(const u of [.10,.90])stitch(g,Array.from({length:36},(_,i)=>fn(u,i/35).add(V(0,0,.004))),thread,.018);
      sheet(g,denim,10,36,(u,t)=>{const p=body.surface(Math.PI+side*(.57+(u-.5)*.20),.25-t*.95,V());return p.multiplyScalar(1.08);},'连续后背带');
      button(g,offsetFront(side*.235,-.13,.065),gold(),.031);
    }
    const edge=pocket(0,-.205,.245,.15,denim,thread);stitch(g,edge,thread,.016);
    stitch(g,ring(.88,.008),thread,.018);
    for(const x of [-.105,.105])button(g,offsetFront(x,-.222,.061),gold(),.007);
  }else if(id==='dropDuffle'){
    const wool=fabric(0xc78258,'wool');
    sheet(g,wool,128,20,(u,t)=>point(u*TAU,.015+t*.24,.025+.03*Math.sin(t*Math.PI)),'立体连帽翻领');
    line(g,ring(.025,.040),trim,.018,true,'奶油绒内衬');
    for(const side of [-1,1])pocket(side*.265,-.22,.17,.13,wool,fabric(0xaa5e3b));
    line(g,[offsetFront(.005,-.08,.035),offsetFront(.005,-.45,.035)],fabric(0xa95d3d),.007,false,'大衣门襟');toggles(g,fit,wool,3);
  }else if(id==='dropBomber'){
    const dark=fabric(0x344355,'rib');
    for(const [t,h] of [[.015,.14],[.82,.17]])sheet(g,dark,144,12,(u,v)=>point(u*TAU,t+v*h,.022),'罗纹收口');
    for(let i=0;i<90;i++){const a=i/90*TAU;for(const [t,h] of [[.02,.12],[.83,.15]])line(g,[point(a,t,.026),point(a,t+h,.026)],fabric(0x526071),.003,false,'收口竖罗纹');}
    for(const side of [-1,1]){
      panel(g,fit,[[side*.18,-.19],[side*.39,-.17],[side*.35,-.34],[side*.13,-.38]],fabric(0x8fa7bf),.030,'拼接侧袋');
      line(g,[offsetFront(side*.20,-.30,.053),offsetFront(side*.31,-.21,.053)],fabric(0xd2dce2),.010,false,'斜袋拉链');
    }
    line(g,[offsetFront(0,-.06,.058),offsetFront(0,-.45,.058)],HouseKit.mat(0x5c636d,{metalness:.45,roughness:.35}),.013,false,'拉链带');
    for(let i=0;i<23;i++)for(const side of [-1,1])ell(g,offsetFront(side*.008,-.075-i*.015,.071),[.006,.003,.003],HouseKit.mat(0xd2d7dc,{metalness:.5,roughness:.3}),'金属拉链齿');
    const pull=ell(g,offsetFront(.014,-.19,.083),[.015,.034,.009],fabric(0xe99b48),'橘色拉链拉片');pull.rotation.z=-.10;
  }else if(id==='dropVest'){
    const sage=fabric(0xa5b89a),oat=fabric(0xead6b8,'knit');
    panel(g,fit,[[-.28,-.045],[.28,-.045],[.05,-.31],[-.08,-.29]],sage,.026,'鼠尾草衬衣');
    for(const side of [-1,1]){
      panel(g,fit,[[side*.25,-.052],[side*.012,-.08],[side*.12,-.19]],sage,.055,'翻折衬衣领');
      const path=[offsetFront(side*.40,-.07,.033),offsetFront(side*.23,-.20,.038),offsetFront(side*.04,-.31,.041)];line(g,path,oat,.025,false,'V领针织包边');
    }
    for(let i=0;i<26;i++){const a=i/26*TAU;if(Math.abs(Math.sin(a))<.28&&Math.cos(a)>0)continue;cable(g,fit,a,.22,.91,oat,.028);}
    for(const y of [-.29,-.37,-.435])button(g,offsetFront(0,y,.052),trim,.019);
  }
  g.userData.tailoringVersion=2;g.userData.style=id;return true;
 }
 function toggles(g,fit,mat,count){
  for(let i=0;i<count;i++){const y=-.14-i*.105,p=(x,z=0)=>fit.front(x,y,.052+z),loop=Array.from({length:25},(_,j)=>{const a=j/24*TAU;return fit.front(-.015+.09*Math.cos(a),y+.014*Math.sin(a),.054);});
   line(g,loop,cream(),.006,true,'牛角扣绳环');for(const x of [-.10,.10])ell(g,p(x,-.016),[.025,.023,.010],mat,'皮革扣袢');
   const toggle=ell(g,p(.04,.015),[.041,.013,.014],HouseKit.mat(0xead0a0,{roughness:.48}),'木质牛角扣');toggle.rotation.z=.32;
  }
 }
 function mount(body,id,a,e,offset){
  if(!config[id])return null;const p=body.surface(a,e,V()),fit=geometry(body,id),t=clamp((fit.top-p.y)/(fit.top-fit.bottom),0,1),q=fit.point(a,t,offset+.026);
  return p.y<fit.top?q:null;
 }
 return {build,mount,ids:Object.keys(config),version:2};
})();
