// Independent head and neck pieces. Sample the wearer's actual surface rather
// than baking the badge, green shell, or eyes into a reusable accessory.
window.CabinSharedWear = (() => {
  const {T,mat,mesh}=HouseKit, tau=2*Math.PI,V=(...p)=>new T.Vector3(...p);
  const tileStyles=new Set(CabinOutfit.tileAccessories.map(([,id])=>id));
  // The cut-out reliefs carry only accessory pixels. Fit their polar coordinates
  // to the current wearer, preserving the silhouette and adding back straps.
  const gardenStyles=new Set(CabinOutfit.gardenAccessories.map(([,id])=>id));
  const orbStyles=new Set(CabinOutfit.orbAccessories.map(([,id])=>id));
  const references=new Map();
  // One material wraps around each real hat part; no front/back cut-out boundary.
  function makeBrimmedHat(g,body,fit,source,style){
    const sun=style==='orbSunhat';
    const profile=sun?[[.003,.203],[.074,.202],[.147,.179],[.197,.149],[.235,.095],[.251,.043],[.256,.030],[.261,.018],[.29,.013],[.35,.014],[.418,.029],[.423,.021],[.359,.003],[.258,-.004],[.003,-.008]]:
      [[.003,.163],[.07,.169],[.127,.195],[.173,.181],[.182,.154],[.193,.072],[.206,.063],[.211,.029],[.211,.017],[.256,.011],[.312,.028],[.320,.039],[.323,.028],[.310,.018],[.253,-.002],[.003,-.006]];
    const felt=grain(sun?'orb-lilac-hat':'orb-green-hat',sun?'#b895c4':'#405330',.94);
    const band=grain(sun?'orb-ivory-band':'orb-leather-band',sun?'#dcccac':'#905a32',.68);
    const mats=[felt,band],gold=finish(0xc9a256,.48,.36),stitch=finish(sun?0xf3e5c6:0xb78650,0,.76);
    const x0=sun?-.14:-.13,y0=sun?.39:.41,slope=sun?.36:.30;
    const c=Math.cos(slope),s=Math.sin(slope),tilt=.40;
    let lift=0;
    const point=(x,h,z)=>{const y=h-tilt*z,[wx,wy]=fit(x0+x*c-y*s,y0+x*s+y*c);return V(wx,wy+lift,z+.18);};
    // Lift along the head until the brim clears the actual dressed shell.
    // Otherwise the head clips a crescent out of the brim when viewed sideways.
    for(let step=0;step<75;step++){
      let intersects=false;
      const outer=profile.reduce((a,b)=>a[0]>b[0]?a:b);
      for(const [r,h] of [outer,...profile.slice(0,5)])for(let i=0;i<48;i++){
        const a=i*tau/48,q=point(r*Math.sin(a),h,r*.83*Math.cos(a));
        const surface=body.front(q.x,q.y);
        if(surface>.005&&Math.abs(q.z)<surface+.002)intersects=true;
      }
      if(!intersects)break;lift+=.003;
    }
    const line=(points,r,m)=>g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(24,points.length*3),r,8,false),m));
    const pos=[],uv=[],buckets=[[],[]],n=128;
    for(let j=0;j<profile.length;j++)for(let i=0;i<=n;i++){
      const angle=i/n*tau,[rad,h]=profile[j],z=rad*.83*Math.cos(angle);
      const pinch=!sun&&j<5?.024*Math.cos(2*angle)*(1-j/5):0;
      pos.push(...point(rad*Math.sin(angle),h+pinch,z).toArray());uv.push(i/n,j/(profile.length-1));
      if(i<n&&j<profile.length-1){const k=j*(n+1)+i,b=buckets[j>=5&&j<=7?1:0];b.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const indices=[];buckets.forEach((bucket,i)=>{geo.addGroup(indices.length,bucket.length,i);indices.push(...bucket);});
    geo.setIndex(indices);geo.computeVertexNormals();
    const normal=geo.attributes.normal;
    for(let j=0;j<profile.length;j++){const a=j*(n+1),b=a+n,v=V().fromBufferAttribute(normal,a).add(V().fromBufferAttribute(normal,b)).normalize();normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z);}
    geo.computeBoundingSphere();g.add(new T.Mesh(geo,mats));
    for(const j of [5,8]){const [r,h]=profile[j];line(Array.from({length:97},(_,i)=>{const a=i*tau/96;return point((r+.002)*Math.sin(a),h,(r+.002)*.83*Math.cos(a));}),.0028,stitch);}
    if(sun){
      // A real ribbon knot and two loops remain visible from the side and back.
      const silk=finish(0xe4d1ae,0,.52);
      for(const sign of [-1,1]){const q=point(sign*.045,.057,.217);const loop=mesh(g,new T.TorusGeometry(.033,.010,10,32),silk,q.x,q.y,q.z);loop.scale.set(1.25,.7,.7);loop.rotation.z=slope+sign*.3;}
      const q=point(0,.057,.222);mesh(g,new T.SphereGeometry(.016,16,12),silk,q.x,q.y,q.z);
    }else{
      line([[-.036,.030,.177],[.032,.030,.177],[.032,.074,.177],[-.036,.074,.177],[-.036,.030,.177]].map(q=>point(...q)),.004,gold);
      line([point(0,.032,.182),point(.005,.066,.182)],.0026,gold);
      // Sculpted fern sprigs replace the flat painted front ornament.
      for(const side of [-1,1]){
        const stem=[];
        for(let i=0;i<=8;i++){const t=i/8;stem.push(point(-.060+side*.040*t,.069+.115*t,.171-.025*t));}
        line(stem,.0026,gold);
        for(let i=2;i<8;i++)for(const sign of [-1,1]){
          const t=i/8,x=-.060+side*.040*t,y=.069+.115*t,z=.171-.025*t;
          const a=point(x,y,z),b=point(x+sign*.018*(1-.35*t),y+.022,z+.002),q=a.clone().lerp(b,.5);
          const leaf=mesh(g,new T.SphereGeometry(1,12,8),gold,q.x,q.y,q.z);leaf.scale.set(.004,a.distanceTo(b)/2,.002);leaf.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize());
        }
      }
    }
  }

  function makeOrbSuspenders(g,body){
    const leather=grain('orb-suspender-leather','#ae773b',.66),edge=finish(0x6e4527,0,.8),thread=finish(0xe4c08b,0,.9),metal=finish(0xc39849,.65,.29);
    const rows=112,cols=6;
    const tube=(points,r,m)=>g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(4,points.length*2),r,6,false),m));
    for(const side of [-1,1]){
      const at=(u,v,offset=.018)=>{
        const a=side*(.64+2.11*u)+(v-.5)*.17,e=-.65+1.03*Math.sin(Math.PI*u);
        const p=body.surface(a,e,V());return p.addScaledVector(p.clone().normalize(),offset);
      };
      const P=[],UV=[],F=[],count=(rows+1)*(cols+1);
      for(let layer=0;layer<2;layer++)for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
        P.push(...at(i/rows,j/cols,layer?.012:.020).toArray());UV.push(j/cols,i/rows*3);
        if(i<rows&&j<cols){const k=layer*count+i*(cols+1)+j,a=[k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2];F.push(...(layer?a.reverse():a));}
      }
      for(let i=0;i<rows;i++)for(const j of [0,cols]){const a=i*(cols+1)+j,b=a+cols+1;F.push(a,a+count,b,b,a+count,b+count);}
      for(const i of [0,rows])for(let j=0;j<cols;j++){const a=i*(cols+1)+j;F.push(a,a+1,a+count,a+1,a+count+1,a+count);}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('uv',new T.Float32BufferAttribute(UV,2));geo.setIndex(F);geo.computeVertexNormals();g.add(new T.Mesh(geo,leather));
      for(const v of [.025,.975])tube(Array.from({length:113},(_,i)=>at(i/112,v,.022)),.0019,edge);
      for(const v of [.13,.87])for(let i=0;i<65;i++)tube([at((i+.15)/65,v,.023),at((i+.55)/65,v,.023)],.0011,thread);
      for(const u of [.105,.895]){
        tube([[u-.026,-.05],[u-.026,1.05],[u+.026,1.05],[u+.026,-.05],[u-.026,-.05]].map(([t,v])=>at(t,v,.030)),.005,metal);
        tube([at(u,.0,.031),at(u,1,.031)],.0035,metal);
        tube([at(u-.020,.5,.036),at(u+.012,.5,.036)],.0029,metal);
      }
      for(const u of [.023,.048,.073,.927,.952,.977]){const q=at(u,.5,.023);mesh(g,new T.SphereGeometry(.0032,8,6),edge,q.x,q.y,q.z);}
    }
  }

  function makeOrbMonocle(g,body,fit){
    const metal=finish(0xe7b34c,.5,.29),darkGold=finish(0xae752b,.38,.38);
    const [x,y]=fit(-.064,.462),r=.118;
    const z=Math.max(.22,body.front(x,y-r)-.049);
    const rim=mesh(g,new T.TorusGeometry(r,.011,12,64),metal,x,y,z);
    rim.rotation.x=-.47;rim.scale.y=1.09;
    const lens=mesh(g,new T.CircleGeometry(r-.009,64),new T.MeshPhysicalMaterial({
      color:0xcddcc8,transparent:true,opacity:.17,roughness:.12,side:T.DoubleSide,depthWrite:false
    }),x,y,z);
    lens.rotation.copy(rim.rotation);lens.scale.copy(rim.scale);
    const pin=V(x-r-.022,y,z);
    mesh(g,new T.SphereGeometry(.014,16,12),darkGold,pin.x,pin.y,pin.z);
    const anchors=[[-.218,.405],[-.239,.302],[-.307,.196],[-.397,.144],[-.427,.224]];
    const path=[pin,...anchors.map(([px,py])=>{const [xx,yy]=fit(px,py);return V(xx,yy,body.front(xx,yy)+.029);})];
    const curve=new T.CatmullRomCurve3(path),links=26;
    for(let k=0;k<links;k++){
      const u=k/(links-1),q=curve.getPointAt(u),t=curve.getTangentAt(u);
      const link=mesh(g,new T.TorusGeometry(.010,.0029,6,14),metal,q.x,q.y,q.z);
      link.rotation.z=Math.atan2(t.y,t.x);link.rotateX(k%2?.66:.08);link.scale.set(1.28,.82,1);
    }
    const end=path[path.length-1];mesh(g,new T.SphereGeometry(.016,12,10),metal,end.x,end.y,end.z);
  }
  function makeReferenceAccessory(g,body,style){
    const asset=window.CabinOutfitModels?.['wear_'+style];
    if(!asset)return;
    const source=asset.children[0],shape=orbStyles.has(style)?'orb':'cloud';
    if(!references.has(shape))references.set(shape,CabinBotArt.make(new T.Group(),shape));
    const reference=references.get(shape);
    const rim=(wearer,t)=>wearer.surface(Math.cos(t)<0?-Math.PI/2:Math.PI/2,Math.asin(Math.sin(t)),V()).length();
    const count=160,ratios=Array.from({length:count},(_,i)=>{const t=i*tau/count;return rim(body,t)/rim(reference,t);});
    function fit(x,y){
      const t=(Math.atan2(y,x)/tau+1)%1*count,k=Math.floor(t);
      const scale=T.MathUtils.lerp(ratios[k],ratios[(k+1)%count],t-k);
      return [x*scale,y*scale];
    }
    if(style==='orbSunhat'||style==='orbFedora'){makeBrimmedHat(g,body,fit,source,style);return;}
    if(style==='orbMonocle'){makeOrbMonocle(g,body,fit);return;}
    if(style==='orbSuspenders'){makeOrbSuspenders(g,body);return;}
    const geometry=source.geometry.clone(),p=geometry.attributes.position;
    if(['gardenLace','gardenBowtie','orbNecklace'].includes(style)){
      // Unroll the photographed band onto the round fitting mannequin. Its depth
      // channel is relief only; the original reference includes the whole Bot.
      const bow=style==='gardenBowtie',lace=style==='gardenLace';
      const at=(a,y,lift)=>{
        const radius=Math.sqrt(Math.max(0,1-(y/.51)**2))/Math.hypot(Math.sin(a)/.51,Math.cos(a)/.49)+lift;
        return V(radius*Math.sin(a),y,radius*Math.cos(a));
      };
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),a=bow?x*1.80:x*(lace?3.55:3.25);
        const baseline=bow?-.286:lace?-.33+.15*(x/.42)**2:-.326+.225*(x/.46)**2;
        const q=at(a,(p.getY(i)-baseline)*(bow?.82:.67),.012+p.getZ(i)*.70);
        p.setXYZ(i,q.x,q.y,q.z);
      }
      geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
      const front=source.material.clone();front.emissive.set(0xffffff);front.emissiveMap=front.map;front.emissiveIntensity=.32;
      const back=finish(bow?0x784a41:lace?0xdac8a5:0xc4a674,0,.8);
      geometry.clearGroups();geometry.addGroup(0,source.userData.frontIndexCount,0);
      geometry.addGroup(source.userData.frontIndexCount,geometry.index.count-source.userData.frontIndexCount,1);
      g.add(new T.Mesh(geometry,[front,back]));
      const start=bow?0:1.31,points=[],faces=[],width=bow?.022:lace?.065:.010;
      for(let i=0;i<=80;i++){
        const a=start+(tau-2*start)*i/80;
        for(const sign of [-1,1])points.push(...at(a,sign*width/2,.006).toArray());
        if(i<80){const k=i*2;faces.push(k,k+1,k+2,k+1,k+3,k+2);}
      }
      const band=new T.BufferGeometry();band.setAttribute('position',new T.Float32BufferAttribute(points,3));band.setIndex(faces);
      band.computeVertexNormals();g.add(new T.Mesh(band,back));return;
    }
    const crown=style==='gardenBeret'||style==='gardenCap';
    const rearColors={orbButterfly:0xcc9e43,orbDaisyWreath:0x597244,orbNecklace:0xbda177,orbSuspenders:0xb47e40,orbMonocle:0xb79043,orbCanvasBag:0x858052,gardenRibbon:0xd9909d,gardenPearls:0xc6aa75,gardenBeret:0xcc8894,gardenLace:0xdfcdb2,gardenCap:0x83664c,gardenBowtie:0x784a41,gardenGoggles:0x875638,gardenPouch:0x925535};
    // A tilted, fabric-covered crown supplies the side and rear volume. The
    // reference relief follows its front surface, including the rose or visor.
    const beret=style==='gardenBeret';
    const metrics=beret?[.19,.435,.294,.124,.30,-.55]:[-.035,.37,.445,.171,.395,.24];
    const [ox,oy,rx,ry,rz,slope]=metrics;
    const crownFront=(x,y)=>{
      const dx=x-ox,dy=y-oy-slope*dx;
      return rz*Math.sqrt(Math.max(0,1-(dx/rx)**2-(dy/ry)**2));
    };
    const cushion={gardenPouch:.055,gardenGoggles:.065};
    for(let i=0;i<p.count;i++){
      const [x,y]=fit(p.getX(i),p.getY(i)),relief=p.getZ(i);
      const surface=Math.max(body.front(x,y),crown?crownFront(p.getX(i),p.getY(i)):0,cushion[style]||.028);
      const z=surface+.012+relief*(crown?.38:1);
      p.setXYZ(i,x,y,z);
    }
    p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const front=source.material.clone();front.emissive.set(0xffffff);front.emissiveMap=front.map;front.emissiveIntensity=.36;
    const reverse=finish(rearColors[style],0,.78);
    if(crown){
      const crownGeometry=new T.SphereGeometry(1,80,40),positions=crownGeometry.attributes.position;
      for(let i=0;i<positions.count;i++){
        const dx=positions.getX(i)*rx,dy=positions.getY(i)*ry;
        const [x,y]=fit(ox+dx,oy+slope*dx+dy);
        positions.setXYZ(i,x,y,positions.getZ(i)*rz);
      }
      crownGeometry.computeVertexNormals();crownGeometry.computeBoundingSphere();
      const swatch=HouseKit.canvas(64,64,ctx=>{
        const image=source.material.map.image;
        ctx.drawImage(image,beret?225:177,beret?50:48,26,20,0,0,64,64);
      },true);
      swatch.repeat.set(18,8);
      g.add(new T.Mesh(crownGeometry,new T.MeshStandardMaterial({map:swatch,roughness:.91})));
    }
    const faceCount=source.userData.frontIndexCount;
    geometry.clearGroups();geometry.addGroup(0,faceCount,0);
    geometry.addGroup(faceCount,geometry.index.count-faceCount,1);
    g.add(new T.Mesh(geometry,[front,reverse]));
    // Hidden side of the headband, scarf and diagonal shoulder strap.
    const bands={orbDaisyWreath:[[25,98],[184,64],.018],orbNecklace:[[30,127],[190,127],.012],orbCanvasBag:[[35,172],[188,87],.073],gardenPearls:[[41,108],[178,86],.016],gardenLace:[[38,145],[190,141],.105],gardenGoggles:[[27,99],[174,77],.056],gardenPouch:[[34,118],[183,153],.052]};
    const band=bands[style];
    if(!band)return;
    const [left,right,width]=band;
    const endpoint=([u,v])=>{const [x,y]=fit((u*2-222)/342,(230-v*2)/342);return V(x,y,Math.max(.026,body.front(x,y))+.021);};
    const l=endpoint(left),r=endpoint(right),angle=q=>Math.atan2(q.x,q.z),elevation=q=>Math.asin(q.y/q.length());
    const start=angle(r),end=angle(l)+tau,e0=elevation(r),e1=elevation(l);
    const coords=[],indices=[];
    for(let i=0;i<=80;i++)for(let j=0;j<2;j++){
      const u=i/80,e=T.MathUtils.lerp(e0,e1,u)+(j-.5)*width/.47;
      const q=body.surface(T.MathUtils.lerp(start,end,u),e,V());
      q.addScaledVector(q.clone().normalize(),.014);coords.push(...q.toArray());
      if(i<80&&j===0){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));geo.setIndex(indices);geo.computeVertexNormals();g.add(new T.Mesh(geo,reverse));
  }
  const styles=new Set([...orbStyles,...gardenStyles,...tileStyles,'sharedBerry','sharedPearl','sharedCamellia','sharedChiffon','sharedTweed','sharedPilot','sharedBeanTie','sharedMoss']);
  const finish=(color,metalness=0,roughness=.72)=>mat(color,{metalness,roughness,side:T.DoubleSide});
  const clothCache=new Map();
  function grain(kind,color,roughness){
    if(clothCache.has(kind))return clothCache.get(kind);
    const map=HouseKit.canvas(128,128,ctx=>{
      ctx.fillStyle=color;ctx.fillRect(0,0,128,128);const rng=HouseKit.seeded(519);
      for(let i=0;i<15000;i++){ctx.fillStyle=rng()>.5?'rgba(255,242,214,.055)':'rgba(25,18,9,.055)';ctx.fillRect(rng()*128,rng()*128,1,1);}
    },true);map.repeat.set(8,4);
    const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00035,roughness,side:T.DoubleSide});
    clothCache.set(kind,material);return material;
  }
  function weave(kind,color){
    if(clothCache.has(kind))return clothCache.get(kind);
    const map=HouseKit.canvas(256,128,ctx=>{
      ctx.fillStyle=color;ctx.fillRect(0,0,256,128);
      const rng=HouseKit.seeded(921);
      for(let y=0;y<128;y+=2)for(let x=0;x<256;x+=3){
        const light=rng()>.5;ctx.strokeStyle=light?'rgba(255,232,190,.43)':'rgba(34,19,12,.4)';
        ctx.beginPath();ctx.moveTo(x,y);
        const sign=(Math.floor(x/(kind==='tweed'?12:6))%2===0?1:-1);
        ctx.lineTo(x+(kind==='tweed'?3:1),y+sign*(kind==='tweed'?3:5));ctx.stroke();
      }
      if(kind==='windowpane'){
        ctx.lineWidth=3;ctx.strokeStyle='#ccaf81';ctx.beginPath();
        for(let x=0;x<256;x+=56){ctx.moveTo(x,0);ctx.lineTo(x,128);}
        for(let y=0;y<128;y+=48){ctx.moveTo(0,y);ctx.lineTo(256,y);}
        ctx.stroke();
      }
    },true);map.repeat.set(4,2);
    const m=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0028,roughness:.9,side:T.DoubleSide});
    clothCache.set(kind,m);return m;
  }
  function make(g,body,style){
    if((gardenStyles.has(style)||orbStyles.has(style))&&!['gardenLace','orbNecklace'].includes(style)){makeReferenceAccessory(g,body,style);return;}
    const s=(a,e,offset=0)=>{const p=body.surface(a,e,V());return p.addScaledVector(p.clone().normalize(),offset)};
    const ball=(parent,xyz,scale,m)=>mesh(parent,new T.SphereGeometry(1,24,16),m,...xyz,...scale);
    const tube=(parent,points,r,m)=>{const line=new T.CatmullRomCurve3(points);return mesh(parent,new T.TubeGeometry(line,Math.max(12,points.length*2),r,8,false),m,0,0,0)};
    const patch=(parent,m,cols,rows,at)=>{
      const P=[],F=[],UV=[];for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        P.push(...at(i/cols,j/rows).toArray());UV.push(i/cols,j/rows);const k=j*(cols+1)+i;
        if(i<cols&&j<rows)F.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('uv',new T.Float32BufferAttribute(UV,2));geo.setIndex(F);geo.computeVertexNormals();parent.add(new T.Mesh(geo,m));
    };
    const mount=(a,e,o=.016)=>{const p=s(a,e,o),r=new T.Group();g.add(r);r.position.copy(p);r.rotation.order='YXZ';r.rotation.y=a*.68;r.rotation.x=-e*.48;return r};
    const bow=(parent,size,color)=>{
      const root=new T.Group();parent.add(root);root.scale.setScalar(size);
      const material=finish(color,0,.42);
      for(const sign of [-1,1]){
        // Pinched, folded silk loops. Their visible openings have real depth.
        patch(root,material,32,15,(u,v)=>{const a=u*tau,w=.12+.8*Math.sin(v*1.55);
          return V(sign*(.08+.90*v+.055*Math.cos(a)*v),Math.cos(a)*w*.55+.12*v,Math.sin(a)*(.10+.19*v)+.15*Math.sin(v*Math.PI))});
      }
      ball(root,[0,0,.025],[.195,.23,.20],material);
    };
    if(style==='orbNecklace'){
      const gold=finish(0xc4a372,.5,.35),ivory=finish(0xf7e6cd,.1,.3),gem=finish(0x8caeaa,.2,.25);
      const points=Array.from({length:145},(_,i)=>s(i*tau/144,-.32-.07*Math.cos(i*tau/144),.025));tube(g,points,.006,gold);
      for(let i=0;i<20;i++){const a=i*tau/20,p=s(a,-.32-.07*Math.cos(a),.03);ball(g,p.toArray(),[.014,.014,.014],ivory);}
      const root=mount(0,-.40,.045);ball(root,[0,-.035,0],[.021,.035,.014],gem);ball(root,[0,0,.008],[.012,.012,.009],gold);return;
    }
    if(style==='gardenLace'){
      const lace=finish(0xf2e4cb,0,.8),edge=finish(0xd8c6a8,0,.78),pearl=finish(0xf8efd9,.08,.25),gold=finish(0xc6a36b,.45,.4);
      // Continuous cloth and scalloped trim avoid torn projected-image edges.
      patch(g,lace,144,16,(u,v)=>s(u*tau,-.33+(v-.5)*.16,.018+.006*Math.sin(v*Math.PI)));
      for(const e of [-.41,-.25])tube(g,Array.from({length:145},(_,i)=>s(i*tau/144,e,.023)),.004,edge);
      for(let i=0;i<56;i++){
        const a=i*tau/56,p=s(a,-.41,.026);ball(g,p.toArray(),[.012,.012,.012],lace);
      }
      const root=mount(.62,-.33,.04);ball(root,[0,0,.012],[.044,.038,.014],gold);ball(root,[0,0,.028],[.031,.028,.013],pearl);
      for(const sign of [-1,1])patch(root,lace,12,18,(u,v)=>V(sign*(.015+.025*v)+(u-.5)*.055,-.02-v*.13,.009+.01*Math.sin(v*Math.PI)));
      return;
    }
    const tilePiece=tileStyles.has(style);
    if(tilePiece&&style!=='windowpaneCap'){
      const gold=finish(0xe6b35b,.34,.32);
      function solid(parent,shape,depth,material){
        return mesh(parent,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.003,bevelThickness:.003,curveSegments:20}),material,0,0,0);
      }
      const loop=(parent,at,r,m)=>tube(parent,Array.from({length:49},(_,i)=>at(tau*i/48)),r,m);
      if(style==='amberStar'){
        const root=mount(-.83,.80,.041);root.rotation.z=.30;root.scale.setScalar(1.36);
        const amber=finish(0xb77125,.22,.25),dark=finish(0x653519,0,.26);
        const at=a=>V(.145*Math.cos(a),.043*Math.sin(a)*(1-.30*Math.cos(a)),.013*Math.sin(a));
        loop(root,at,.023,amber);
        for(let i=0;i<12;i++){const q=at(i*tau/12+.1);ball(root,q.toArray(),[.013,.011,.014],dark);}
        for(const a of [2.0,3.1,4.0,6.0]){
          const shape=new T.Shape(),q=at(a);
          for(let i=0;i<10;i++){const t=i*Math.PI/5+Math.PI/2,r=i%2?.008:.018;shape[i?'lineTo':'moveTo'](r*Math.cos(t),r*Math.sin(t));}
          shape.closePath();solid(root,shape,.005,gold).position.copy(q).z+=.016;
        }return;
      }
      if(style==='silkKnot'){
        const silk=finish(0x779fbd,.05,.40);
        patch(g,silk,112,16,(u,v)=>{const a=u*tau,e=.56+.33*Math.cos(a+.28)+.37*(v-.5);return s(a,e,.039+.022*Math.sin(v*3*Math.PI)**2);});
        const r=mount(-.27,.98,.081);r.rotation.z=.20;bow(r,.17,0x809db5);return;
      }
      if(style==='moonChoker'||style==='pineFringe'){
        const lunar=style==='moonChoker',cloth=lunar?finish(0x702339,0,.56):weave('pine','#455d38');
        const level=a=>-.43+.16*Math.sin(a);
        patch(g,cloth,104,24,(u,v)=>{const a=u*tau;return s(a,level(a)+(v-.5)*(lunar?.18:.39),.034+.012*Math.sin(v*(lunar?Math.PI:3*Math.PI))+.009*v);});
        const r=mount(lunar?.14:.55,level(lunar?.14:.55),.064);
        if(lunar){
          bow(r,.148,0x77263c);
          for(const sign of [-1,1])patch(r,cloth,6,10,(u,v)=>V(sign*(.028+.086*v)+(u-.5)*.05,-.018-.106*v+.015*(u-.5),.009+.017*v));
          loop(r,a=>V(.012*Math.cos(a),-.055+.017*Math.sin(a),.030),.004,gold);
          const moon=new T.Shape();moon.moveTo(.013,.018);moon.bezierCurveTo(-.052,.032,-.052,-.057,.014,-.039);moon.quadraticCurveTo(.032,-.036,.036,-.022);moon.bezierCurveTo(-.002,-.045,-.023,-.001,.013,.018);
          solid(r,moon,.009,gold).position.set(.004,-.090,.034);
        }else{
          patch(r,cloth,18,24,(u,v)=>V((u-.5)*.116+.025*v,-.022-v*.191,.010+.018*Math.sin(v*Math.PI)+.004*Math.cos(9*Math.PI*u)));
          const fringe=finish(0xbf9853);
          for(let i=0;i<9;i++){const x=(i/8-.5)*.116+.025;tube(r,[V(x,-.211,.012),V(x+.003,-.23,.014),V(x+.009,-.255+.005*Math.sin(i),.018)],.0037,fringe);}
        }return;
      }
      if(style==='featherPillbox'){
        const r=mount(.42,1.18,.033),felt=finish(0xf0d5af),band=finish(0xd8b990),plume=finish(0xb8644d);
        r.scale.setScalar(1.48);r.rotation.z=-.26;ball(r,[0,.012,0],[.154,.025,.105],band);
        const crown=mesh(r,new T.CylinderGeometry(.106,.139,.065,48),felt,0,.051,0);crown.scale.z=.72;
        ball(r,[0,.082,0],[.106,.013,.078],felt);
        patch(r,plume,14,34,(u,v)=>{const w=.040*Math.sin(Math.PI*v)**.74;return V(.06+.18*v+(u-.5)*w,.054+.24*v-.15*v*v+(u-.5)*2*w,.062+.010*Math.cos(u*Math.PI));});
        tube(r,[V(.059,.052,.070),V(.123,.115,.073),V(.235,.146,.065)],.0028,band);
        for(let i=1;i<13;i++){const v=i/15,x=.06+.18*v,y=.054+.24*v-.15*v*v,w=.032*Math.sin(v*Math.PI);for(const d of [-1,1])tube(r,[V(x,y,.069),V(x+.012,y+d*w*.55,.072),V(x+.018,y+d*w,.065)],.0016,plume);}
        ball(r,[.059,.049,.075],[.014,.014,.009],gold);return;
      }
      if(style==='brassRounds'){
        const bronze=finish(0x89592e,.70,.32);
        const centers=body.eyes.map((eye,i)=>{
          if(body.fitRadii)return i?V(.155,.145,0):V(.006,.100,0);
          eye.geometry.computeBoundingBox();return eye.geometry.boundingBox.getCenter(V());
        });
        for(const center of centers){
          loop(g,a=>{const x=center.x+.100*Math.cos(a),y=center.y+.104*Math.sin(a);return V(x,y,body.front(x,y)+.031);},.009,bronze);
        }
        function face(x,y){return V(x,y,body.front(x,y)+.036);}
        const [l,r]=centers;tube(g,[face(l.x+.090,l.y+.038),face((l.x+r.x)/2,(l.y+r.y)/2+.057),face(r.x-.090,r.y+.038)],.007,bronze);
        for(const [c,d] of [[l,-1],[r,1]])tube(g,[face(c.x+d*.101,c.y+.017),s(d*.84,.17,.024),s(d*1.54,.12,.023),s(d*2.20,-.01,.015)],.009,bronze);
        return;
      }
      if(style==='saddleBag'){
        const leather=finish(0xa36436,0,.50),edge=finish(0x653d26),thread=finish(0xe6bb7d);
        patch(g,edge,120,8,(u,v)=>{const a=u*tau;return s(a,-.18-.49*Math.sin(a)+(v-.5)*.115,.033);});
        const r=mount(.64,-.49,.062);r.scale.setScalar(1.30);r.rotation.z=.10;
        const rounded=(w,h)=>{const q=new T.Shape(),k=.020;q.moveTo(-w+k,-h);q.lineTo(w-k,-h);q.quadraticCurveTo(w,-h,w,-h+k);q.lineTo(w,h-k);q.quadraticCurveTo(w,h,w-k,h);q.lineTo(-w+k,h);q.quadraticCurveTo(-w,h,-w,h-k);q.lineTo(-w,-h+k);q.quadraticCurveTo(-w,-h,-w+k,-h);return q;};
        solid(r,rounded(.110,.094),.045,edge);solid(r,rounded(.108,.054),.018,leather).position.set(0,.040,.045);
        for(let i=0;i<12;i++){const x=-.092+i*.016;tube(r,[V(x,-.006,.067),V(x+.008,-.006,.067)],.0017,thread);}
        solid(r,rounded(.016,.036),.008,leather).position.set(0,-.008,.069);
        loop(r,a=>V(.022*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.45,-.014+.017*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.45,.079),.0035,gold);return;
      }
    }
    if(style==='sharedBerry'){const root=mount(-.73,.75,.024);root.rotation.z=.48;bow(root,.143,0xb42754);
      const tiny=new T.Group();root.add(tiny);tiny.position.set(-.09,-.067,.014);bow(tiny,.073,0xab234a);return}
    if(style==='sharedBeanTie'){const root=mount(.08,-.43,.035);bow(root,.165,0x243449);return}
    if(style==='sharedCamellia'){
      const root=mount(.66,.75,.035),gold=finish(0xc28c3c,.65,.34),pink=finish(0xf0aa96,.18,.32);
      const bar=ball(root,[.015,-.014,0],[.12,.02,.012],gold);bar.rotation.z=-.5;
      for(const [n,r,z,scale] of [[7,.048,.014,.048],[5,.03,.04,.035]]){
        for(let i=0;i<n;i++){const a=i*tau/n+z*8,x=r*Math.sin(a),y=r*Math.cos(a);
          for(const [m,sc,zz] of [[gold,1.08,z],[pink,1,z+.006]]){const petal=ball(root,[x,y,zz],[scale*.78*sc,scale*sc,.016],m);petal.rotation.z=-a;}
        }
      }ball(root,[0,0,.067],[.022,.022,.012],gold);return
    }
    if(style==='sharedPearl'){
      const path=Array.from({length:23},(_,i)=>{const a=-1.70+i/22*3.4;return s(a,1.30-.57*(Math.abs(a)/1.7)**1.8,.025)});
      tube(g,path,.012,finish(0xc6a367,.45));const pearl=finish(0xffebce,.10,.20),curve=new T.CatmullRomCurve3(path);
      for(let i=0;i<18;i++){const q=curve.getPointAt(i/17),r=.028+.006*Math.sin(Math.PI*i/17);ball(g,q.toArray(),[r,r,r],pearl)}return
    }
    if(style==='sharedChiffon'){
      const silk=finish(0xc893a0,0,.58);
      patch(g,silk,100,16,(u,v)=>{const a=u*tau,e=-.39+.125*Math.sin(a)+.19*v;
        return s(a,e,.013+.021*Math.sin(v*Math.PI)+.006*Math.sin(v*13+a))});
      const root=mount(.73,-.23,.044);ball(root,[0,0,0],[.041,.05,.034],silk);
      for(const sign of [-1,1])patch(root,silk,12,28,(u,v)=>V(sign*(.02+v*.055)+(u-.5)*(.06+.035*Math.sin(v*Math.PI))*(1-v**5),-.008-v*(sign>0?.18:.15)+.025*(u-.5),.022+.035*v+.012*Math.sin(tau*u+v)));
      return
    }
    const moss=style==='sharedMoss',pilot=style==='sharedPilot';
    const base=style==='windowpaneCap'?weave('windowpane','#4b4b4a'):moss?weave('moss','#657047'):pilot?finish(0x98623b):weave('tweed','#967952'),trim=finish(moss?0x434c2d:pilot?0x5a372b:0x594533);
    function hem(a){return (pilot?.70-.67*Math.sin(a)**6:(moss?.63:.63)+.14*Math.sin(a));}
    function cap(a,v,lift=0){const e=hem(a)+(Math.PI/2-hem(a))*v;
      return s(a,e,lift+.022+(moss?.006*Math.cos(66*a)*Math.cos(e):pilot?.016:.039*(1-v)**.65)+.055*v);}
    patch(g,base,160,32,(u,v)=>cap(u*tau,v));
    if(moss){
      patch(g,trim,180,16,(u,v)=>{const a=u*tau;return s(a,hem(a)-.11+.25*v,.040+.011*Math.sin(Math.PI*v)+.006*Math.cos(58*a))});
      const root=mount(.92,.78,.069);ball(root,[0,0,0],[.025,.053,.009],finish(0xb57d48));return
    }
    if(!pilot){
      patch(g,trim,56,13,(u,v)=>{const a=(u-.5)*2.85,p=cap(a,0,.004);p.z+=.119*v*Math.sin(Math.PI*u);p.y-=.035*v*Math.sin(Math.PI*u);return p});
      for(let i=0;i<8;i++)tube(g,Array.from({length:14},(_,j)=>cap(tau*i/8,j/13,.0015)),.002,trim);
      ball(g,cap(0,1,.001).toArray(),[.021,.013,.021],trim);return
    }
    for(const sign of [-1,1]){
      const r=mount(sign*.42,.78,.077);r.rotation.z=sign*.09;
      ball(r,[0,0,0],[.086,.064,.035],finish(0xd6a95c,.30,.32));
      ball(r,[0,.001,.017],[.073,.052,.030],finish(0x4a392c,.35,.25));
      ball(r,[0,.004,.032],[.060,.042,.021],finish(0x737875,.50,.18));
      const fl=mount(sign*1.44,.28,.028);ball(fl,[0,0,0],[.065,.118,.028],base);ball(fl,[0,-.082,.028],[.014,.014,.007],finish(0xb08b54,.5));
    }tube(g,[-.23,0,.23].map(a=>s(a,.83,.083)),.013,trim);
  }
  return {styles,make};
})();
