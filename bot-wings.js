// Volumetric wing pairs. Their mounting points are sampled on the actual back,
// including the chosen garment, and baked in Bot space for stable rotation.
window.CabinWings=(()=>{
  const T=THREE, V=(x,y,z=0)=>new T.Vector3(x,y,z), rearCache=new WeakMap();
  const styles=new Set('littleWings angelWings butterflyWings fairyWings leafWings dragonWings batWings clockworkWings crystalWings'.split(' '));
  const mat=(color,metalness=0,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness});
  function mesh(g,geo,m){const o=new T.Mesh(geo,m);g.add(o);return o;}
  function ell(g,x,y,z,rx,ry,rz,m){const o=mesh(g,new T.SphereGeometry(1,20,12),m);o.position.set(x,y,z);o.scale.set(rx,ry,rz);return o;}
  function line(g,points,r,m){return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),Math.max(12,points.length*8),r,6,false),m);}
  function plate(g,points,m,depth=.025){const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.007,bevelThickness:.006,bevelSegments:2,steps:1});geo.translate(0,0,-depth/2);return mesh(g,geo,m);}
  function rearSampler(body,whole){
    const source=whole||body.shell.geometry;if(rearCache.has(source))return rearCache.get(source);
    const root=new T.Group(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
    if(whole){whole.updateMatrixWorld(true);const inv=whole.matrixWorld.clone().invert();whole.traverse(o=>{if(o.isMesh){const p=new T.Mesh(o.geometry,material);p.matrixAutoUpdate=false;p.matrix.multiplyMatrices(inv,o.matrixWorld);root.add(p);}});}
    else root.add(new T.Mesh(body.shell.geometry,material));
    root.updateMatrixWorld(true);const ray=new T.Raycaster(),box=new T.Box3().setFromObject(root),memo=new Map();
    const at=(x,y)=>{const key=x.toFixed(4)+','+y.toFixed(4);if(memo.has(key))return memo.get(key);ray.set(V(x,y,box.min.z-1),V(0,0,1));const hit=ray.intersectObject(root,true)[0];const z=hit?hit.point.z:box.min.z;memo.set(key,z);return z;};
    const result={at,box};rearCache.set(source,result);return result;
  }
  function feather(g,a,b,w,m){const mid=V(...a).add(V(...b)).multiplyScalar(.5),dir=V(...b).sub(V(...a));const o=ell(g,mid.x,mid.y,mid.z,w,dir.length()/2,.022,m);o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());line(g,[a,b],.004,mat(0xd7cdb8));}
  function angel(g,small){const white=mat(0xf6ecd9),cream=mat(0xdad4c3);for(let i=0;i<7;i++){const t=i/6;feather(g,[.08+.15*t,.02-.12*t,-.01],[.72-.19*t,.52-.69*t,-.045],.065, i%2?white:cream);}for(let i=0;i<5;i++)feather(g,[.03,.0,-.06],[.30+i*.053,.20-i*.07,-.075],.055,white);if(small)g.scale.multiplyScalar(.62);}
  function butterfly(g){const edge=mat(0x6c627f,.2),pink=mat(0xc59bb8,.12,.38),blue=mat(0x97b9ca,.12,.38);const shapes=[[[0,0],[.20,.40],[.63,.67],[.81,.56],[.78,.25],[.49,.07],[.16,-.05]],[[0,0],[.48,.01],[.66,-.23],[.51,-.46],[.29,-.43],[.11,-.16]]];for(let k=0;k<2;k++){plate(g,shapes[k],k?blue:pink);line(g,[...shapes[k],shapes[k][0]].map(([x,y])=>[x,y,-.025]),.012,edge);for(const p of shapes[k].slice(2,-1))line(g,[[.06,0,-.027],[p[0]*.55,p[1]*.4,-.035],[p[0],p[1],-.027]],.007,edge);}for(const [x,y] of [[.62,.47],[.68,.32],[.47,-.28]])ell(g,x,y,-.037,.048,.064,.009,mat(0xf1e3bc));}
  function fairy(g){const edge=mat(0xa6bba8,.3),mint=mat(0xc5e1d8,.2,.24),lilac=mat(0xcac4dd,.15,.26);for(const [end,w,m] of [[[.79,.55],.17,mint],[[.70,-.29],.14,lilac]]){const [x,y]=end;const pts=[[0,0],[x*.30-w*.45,y*.45+w],[x*.72-w*.3,y*.84+w*.5],[x,y],[x*.70+w*.2,y*.60-w*.7],[x*.28+w*.4,y*.2-w*.7]];plate(g,pts,m,.012);line(g,[...pts,pts[0]].map(([a,b])=>[a,b,-.018]),.007,edge);line(g,[[0,0,-.025],[x*.5,y*.48,-.035],[x,y,-.02]],.006,edge);for(let i=1;i<4;i++)ell(g,x*i/4,y*i/4,-.045,.012,.012,.009,mat(0xfff0bf,.35));}}
  function leaf(g){const green=mat(0x719b70),vein=mat(0xc0ce89);for(let i=0;i<3;i++){const p=new T.Group();g.add(p);p.rotation.z=.40-i*.55;const pts=[[0,0],[.15,.16],[.42,.20],[.79,.08],[.55,-.14],[.24,-.15]];plate(p,pts,green,.026);line(p,[[0,0,-.025],[.36,.02,-.04],[.79,.08,-.025]],.009,vein);for(let j=1;j<5;j++){const x=j*.125;for(const side of [-1,1])line(p,[[x,.02,-.04],[x+.07,side*.10,-.035]],.004,vein);}}}
  function membrane(g,dragon){const rib=mat(dragon?0x738b70:0x655168,.1),skin=mat(dragon?0xa8b996:0xa98baf,.03,.72);const pts=[[0,0],[.23,.35],[.49,.57],[.82,.38],[.67,.24],[.66,.07],[.48,.08],[.37,-.15],[.23,-.08],[.14,-.22]];plate(g,pts,skin,.025);line(g,[[0,0,-.025],[.23,.35,-.04],[.49,.57,-.04],[.82,.38,-.025]],.019,rib);for(const p of [[.66,.07],[.37,-.15],[.14,-.22]])line(g,[[.23,.35,-.04],[p[0]*.8,p[1]+.10,-.045],[...p,-.035]],.012,rib);if(dragon){for(const [x,y] of [[.23,.35],[.49,.57],[.82,.38]]){const horn=mesh(g,new T.ConeGeometry(.035,.13,12),mat(0xf0deac));horn.position.set(x,y+.04,0);horn.rotation.z=-.6;}}}
  function machine(g){const brass=mat(0xbca16b,.72,.32),steel=mat(0x6e8990,.64,.36),dark=mat(0x59636a,.55);line(g,[[0,0,0],[.28,.24,0],[.63,.44,0]],.035,brass);for(let i=0;i<5;i++){const x=.22+i*.11,y=.20+i*.045;plate(g,[[x,y],[x+.15,y+.03],[x+.20,y-.42+i*.025],[x+.10,y-.46+i*.025]],i%2?brass:steel,.04);line(g,[[x+.075,y-.02,-.035],[x+.13,y-.33+i*.02,-.035]],.007,dark);}for(const [x,y,r] of [[.06,.04,.09],[.28,.24,.065]]){const wheel=mesh(g,new T.TorusGeometry(r,.014,8,24),brass);wheel.position.set(x,y,-.055);ell(g,x,y,-.06,.025,.025,.025,dark);for(let i=0;i<8;i++){const a=i*Math.PI/4;line(g,[[x,y,-.06],[x+Math.cos(a)*r,y+Math.sin(a)*r,-.06]],.009,brass);}}}
  function crystal(g){const blue=mat(0xa5cfdf,.35,.19),lilac=mat(0xb8afd4,.3,.2);for(let i=0;i<5;i++){const x=.30+i*.10,y=.48-i*.20;const pts=[[0,0],[x*.55-.035,y*.6+.08],[x,y],[x*.7+.045,y*.4-.07],[.11,-.07]];plate(g,pts,i%2?lilac:blue,.045);line(g,[[.03,0,-.032],[x,y,-.032]],.006,mat(0xe3f4f5,.5,.2));}}
  function make(parent,body,whole,style){
    if(!styles.has(style))return false;const rear=rearSampler(body,whole),w=body.bounds.max.x-body.bounds.min.x,h=body.bounds.max.y-body.bounds.min.y,s=Math.max(.78,Math.min(1.15,w/1.12));
    const y=body.bounds.min.y+h*.58,x=Math.min(.21,w*.17),anchors=[];
    for(const side of [-1,1]){
      const ax=side*x,az=rear.at(ax,y),g=new T.Group();parent.add(g);
      // Both the hinge and the complete wing stay behind the true rear surface.
      const z=Math.min(az,rear.at(ax,y+.10),rear.at(ax+side*.12,y))-.055;
      const leather=mat(0x99866b,.15);line(parent,[[ax,y,az-.005],[ax,y,z]],.026,leather);ell(parent,ax,y,az-.018,.046,.055,.026,leather);
      g.position.set(ax,y,z);g.scale.set(side*s,s,s);g.rotation.y=side*.16;
      if(style==='littleWings'||style==='angelWings')angel(g,style==='littleWings');
      else if(style==='butterflyWings')butterfly(g);else if(style==='fairyWings')fairy(g);else if(style==='leafWings')leaf(g);else if(style==='dragonWings'||style==='batWings')membrane(g,style==='dragonWings');else if(style==='clockworkWings')machine(g);else crystal(g);
      anchors.push({x:ax,y,surfaceZ:az,wingZ:z});
    }
    // Bake reflection with reversed triangle winding before the shared batcher.
    // Otherwise mirrored feathers are culled when their transforms are merged.
    parent.updateMatrixWorld(true);const flat=[];
    parent.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);
      if(o.matrixWorld.determinant()<0){
        if(geo.index){const a=geo.index.array;for(let i=0;i<a.length;i+=3){const v=a[i+1];a[i+1]=a[i+2];a[i+2]=v;}}
        else for(const attr of Object.values(geo.attributes)){const a=attr.array,n=attr.itemSize;for(let i=0;i<attr.count;i+=3)for(let j=0;j<n;j++){const k=(i+1)*n+j,l=(i+2)*n+j,v=a[k];a[k]=a[l];a[l]=v;}}
      }
      flat.push(new T.Mesh(geo,o.material));
    });parent.clear();flat.forEach(o=>parent.add(o));
    parent.userData.wingFit={style,shape:body.referenceShape,anchors,scale:s};return true;
  }
  return {make,styles};
})();
