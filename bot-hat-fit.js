// Seat every independent hat on the current, dressed head in object space.
// Fitting is baked into a private geometry, so rotating the Bot cannot change it.
window.CabinHatFit=(()=>{
  const T=THREE,cache=new WeakMap(),N=192;
  const hats=new Set('orbFedora orbSunhat traveler cookHat windowpaneCap featherPillbox gardenBeret gardenCap sailor ovalTweedCap ovalBaseball studioBeret studioCap sharedTweed sharedPilot sharedMoss strawHat pipedCap newsboy aviator beanie crown baseball flowerBeret'.split(' '));
  function parts(root){
    root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),result=[];
    root.traverse(p=>{if(p.isMesh&&p.geometry?.attributes.position)result.push({mesh:p,matrix:new T.Matrix4().multiplyMatrices(inverse,p.matrixWorld)});});return result;
  }
  // Rasterize triangles from above, retaining the real front AND rear surface.
  function heightField(meshes,box,upper=true){
    const xmin=box.min.x-.015,zmin=box.min.z-.015,dx=(box.max.x-box.min.x+.030)/(N-1),dz=(box.max.z-box.min.z+.030)/(N-1);
    const values=new Float32Array(N*N);values.fill(upper?-Infinity:Infinity);
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(const {mesh,matrix} of meshes){
      const pos=mesh.geometry.attributes.position,index=mesh.geometry.index,count=index?index.count:pos.count;
      const read=(p,i)=>p.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(matrix);
      for(let k=0;k<count;k+=3){
        read(a,k);read(b,k+1);read(c,k+2);
        if(upper&&Math.max(a.y,b.y,c.y)<.06)continue;
        const ax=(a.x-xmin)/dx,az=(a.z-zmin)/dz,bx=(b.x-xmin)/dx,bz=(b.z-zmin)/dz,cx=(c.x-xmin)/dx,cz=(c.z-zmin)/dz;
        const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(det)<1e-8)continue;
        const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(N-1,Math.floor(Math.max(ax,bx,cx)));
        const top=Math.max(0,Math.ceil(Math.min(az,bz,cz))),bottom=Math.min(N-1,Math.floor(Math.max(az,bz,cz)));
        for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
          const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det,w=1-u-v;
          if(u<-.00001||v<-.00001||w<-.00001)continue;
          const h=u*a.y+v*b.y+w*c.y,at=z*N+x;
          values[at]=upper?Math.max(values[at],h):Math.min(values[at],h);
        }
      }
    }
    function at(x,z){
      const gx=(x-xmin)/dx,gz=(z-zmin)/dz,ix=Math.floor(gx),iz=Math.floor(gz);
      if(ix<0||ix>=N-1||iz<0||iz>=N-1)return NaN;
      let total=0,weight=0;
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const y=values[(iz+j)*N+ix+i],w=(i?gx-ix:1-gx+ix)*(j?gz-iz:1-gz+iz);
        if(Number.isFinite(y)){total+=w*y;weight+=w;}
      }
      return weight>.15?total/weight:NaN;
    }
    return {at,values,xmin,zmin,dx,dz};
  }
  function headField(body,whole){
    const source=whole||body.shell.geometry;if(cache.has(source))return cache.get(source);
    const meshes=whole?parts(whole):[{mesh:body.shell,matrix:new T.Matrix4()}],box=new T.Box3();
    for(const {mesh,matrix} of meshes){mesh.geometry.computeBoundingBox();box.union(mesh.geometry.boundingBox.clone().applyMatrix4(matrix));}
    const field=heightField(meshes,box);cache.set(source,field);return field;
  }
  function fit(model,body,whole,style){
    if(!hats.has(style)||model.userData.hatFit)return;
    const original=parts(model);if(!original.length)return;
    const flat=original.map(({mesh,matrix})=>{
      const part=new T.Mesh(mesh.geometry.clone().applyMatrix4(matrix),mesh.material);part.name=mesh.name;part.userData={...mesh.userData};return part;
    });
    model.clear();flat.forEach(p=>model.add(p));
    const head=headField(body,whole);
    if(whole&&!new Set(['orbFedora','orbSunhat','traveler','strawHat','featherPillbox','crown','sailor','cookHat']).has(style)){
      // Map the original bare-head fitting cage onto the dressed head first.
      // This adjusts side/back circumference as well as the front projection.
      const direction=new T.Vector3(),originalSurface=new T.Vector3();
      for(const part of flat){const pos=part.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          direction.fromBufferAttribute(pos,i);const length=direction.length();if(length<.001)continue;direction.divideScalar(length);
          if(direction.y<.12)continue;
          const angle=Math.atan2(direction.x,direction.z),elevation=Math.asin(direction.y);
          body.surface(angle,elevation,originalSurface);
          let low=0,high=1.4;
          for(let step=0;step<15;step++){
            const mid=(low+high)*.5,top=head.at(direction.x*mid,direction.z*mid);
            if(Number.isFinite(top)&&direction.y*mid<top)low=mid;else high=mid;
          }
          const scale=T.MathUtils.clamp((low+high)*.5/originalSurface.length(),.65,1.35);
          pos.setXYZ(i,pos.getX(i)*scale,pos.getY(i)*scale,pos.getZ(i)*scale);
        }part.geometry.computeBoundingBox();
      }
    }
    const structural=parts(model).filter(p=>!p.mesh.userData.hatDecoration),box=new T.Box3();
    for(const {mesh,matrix} of structural){mesh.geometry.computeBoundingBox();box.union(mesh.geometry.boundingBox.clone().applyMatrix4(matrix));}
    const under=heightField(structural,box,false);
    // Only lower, load-bearing parts set the seating height; the crown is hollow.
    const gaps=[],height=box.max.y-box.min.y,cut=box.min.y+height*.32;
    for(let z=0;z<N;z++)for(let x=0;x<N;x++){
      const low=under.values[z*N+x];if(!Number.isFinite(low)||low>cut)continue;
      const top=head.at(under.xmin+x*under.dx,under.zmin+z*under.dz);
      if(Number.isFinite(top)&&top>.10)gaps.push(low-top);
    }
    gaps.sort((a,b)=>a-b);
    // Seat slightly into the head, then reshape the underside to the contact surface.
    const shift=gaps.length?T.MathUtils.clamp(.004-gaps[Math.floor(gaps.length*.10)],-.20,.10):0;
    const closeCap=!new Set(['orbFedora','orbSunhat','traveler','strawHat','featherPillbox','crown']).has(style);
    const profile=whole&&window.CabinFaceProfiles?.[whole.userData.faceAsset];
    const eyeTop=profile?Math.max(...profile.eyes.map((p,i)=>p[1]+(profile.capsules?.[i]?.[1]||profile.size*1.1)/2)):
      Math.max(...body.eyes.map(e=>{e.geometry.computeBoundingBox();return e.geometry.boundingBox.max.y;}));
    const changes=[];
    for(const part of flat){
      const pos=part.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i)+shift,h=head.at(x,z),low=under.at(x,z)+shift;
        // Translate each vertical column together: preserve fabric thickness,
        // trim, embroidery and the volume between the underside and crown.
        const lift=Number.isFinite(h)&&Number.isFinite(low)?Math.max(0,h+.005-low):0;
        const seat=closeCap&&Number.isFinite(h)&&Number.isFinite(low)?
          Math.max(-.16,Math.min(0,h+.005-low))*Math.pow(T.MathUtils.clamp((box.min.y+height*.48-(y-shift))/(height*.48),0,1),.65):0;
        const eyeClearance=closeCap&&z>.12?T.MathUtils.smoothstep(z,.12,.28)*Math.max(0,eyeTop+.018-(y+lift+seat)):0;
        pos.setY(i,y+lift+seat+eyeClearance);changes.push(lift);
      }
      pos.needsUpdate=true;part.geometry.computeVertexNormals();part.geometry.computeBoundingBox();part.geometry.computeBoundingSphere();
    }
    model.userData.hatFit={style,shape:body.referenceShape,face:whole?.userData.faceAsset||'bare',shift,maxLift:Math.max(0,...changes.filter((_,i)=>i%8===0))};
  }
  const capKinds={baseball:'cap',pipedCap:'cap',studioCap:'cap',ovalBaseball:'cap',newsboy:'cap',windowpaneCap:'check',sharedTweed:'tweed',ovalTweedCap:'tweed',gardenCap:'tweed',gardenBeret:'rose',studioBeret:'beret',flowerBeret:'flower',beanie:'knit',sharedMoss:'knit',aviator:'pilot',sharedPilot:'pilot'};
  const fabrics=new Map();
  function fabric(kind){
    if(fabrics.has(kind))return fabrics.get(kind);
    const palette={cap:['#294259','#6e8090'],tweed:['#796047','#b5a082'],check:['#49483e','#ab9b77'],rose:['#b67880','#cf9b9d'],beret:['#ad7887','#c599a5'],flower:['#a43f4e','#c17378'],knit:['#4e6040','#8a9065'],pilot:['#885b3d','#b98b65']};
    const [base,thread]=palette[kind],canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');c.fillStyle=base;c.fillRect(0,0,128,128);
    let seed=43;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    c.fillStyle=thread;for(let i=0;i<1800;i++){c.globalAlpha=.1+random()*.22;c.fillRect(random()*128,random()*128,kind==='pilot'?1:3,1);}
    c.globalAlpha=.3;c.strokeStyle=thread;c.lineWidth=kind==='knit'?2:1;
    for(let x=0;x<128;x+=kind==='knit'?8:5){c.beginPath();for(let y=0;y<=128;y+=4){const xx=x+(kind==='knit'?Math.sin(y*.4)*2:(y%10<5?1:-1));y?c.lineTo(xx,y):c.moveTo(xx,y);}c.stroke();}
    if(kind==='check'){c.globalAlpha=.65;for(let i=4;i<128;i+=32){c.fillRect(i,0,2,128);c.fillRect(0,i,128,2);}}
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(6,3);
    const mat=new T.MeshStandardMaterial({map,roughness:kind==='pilot'?.68:.92,side:T.DoubleSide});fabrics.set(kind,mat);return mat;
  }
  function make(model,body,whole,style){
    if(style==='gardenPearls'||style==='gardenRibbon'||style==='gardenGoggles'||style==='orbDaisyWreath'||style==='orbButterfly'){
      // Build the band and flowers as solid geometry on the actual dressed head.
      const field=headField(body,whole),V=(...v)=>new T.Vector3(...v);
      const surface=(a,e)=>{
        if(!whole)return body.surface(a,e,V());
        const d=V(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a));let low=0,high=1.3;
        for(let i=0;i<17;i++){const r=(low+high)/2,h=field.at(d.x*r,d.z*r);if(Number.isFinite(h)&&d.y*r<h)low=r;else high=r;}
        return d.multiplyScalar((low+high)/2);
      };
      const at=a=>{const p=surface(a,.91);return p.addScaledVector(p.clone().normalize(),.015);};
      if(style==='gardenGoggles'){
        const leather=new T.MeshStandardMaterial({color:0x80502f,roughness:.72}),gold=new T.MeshStandardMaterial({color:0xc79550,metalness:.65,roughness:.35}),lens=new T.MeshStandardMaterial({color:0x6c8a87,metalness:.3,roughness:.18});
        const band=Array.from({length:96},(_,i)=>at(i*Math.PI*2/96));model.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(band,true),192,.014,10,true),leather));
        for(const a of [-.28,.28]){
          const point=at(a),normal=point.clone().normalize(),lensRoot=new T.Group();lensRoot.position.copy(point).addScaledVector(normal,.018);lensRoot.quaternion.setFromUnitVectors(V(0,0,1),normal);model.add(lensRoot);
          const ring=new T.Mesh(new T.TorusGeometry(.061,.010,12,48),gold);lensRoot.add(ring);
          const glass=new T.Mesh(new T.SphereGeometry(1,32,20),lens);glass.scale.set(.052,.052,.014);lensRoot.add(glass);
        }
        return true;
      }
      if(style==='gardenRibbon'||style==='orbButterfly'){
        const p=at(-.65),normal=p.clone().normalize(),root=new T.Group();root.position.copy(p).addScaledVector(normal,.025);root.quaternion.setFromUnitVectors(V(0,0,1),normal);root.rotateZ(.22);model.add(root);
        const butterfly=style==='orbButterfly',silk=new T.MeshStandardMaterial({color:butterfly?0xf4e5c8:0xe8aab7,roughness:.48,side:T.DoubleSide}),knot=new T.MeshStandardMaterial({color:butterfly?0xcaa768:0xd994a5,roughness:.5});
        for(const sign of [-1,1]){
          const loop=new T.Mesh(new T.SphereGeometry(1,32,20),silk);loop.position.set(sign*.085,.012,0);loop.scale.set(.090,.057,.025);loop.rotation.z=sign*.25;root.add(loop);
          if(!butterfly){const tail=new T.Mesh(new T.BoxGeometry(.046,.115,.012),silk);tail.position.set(sign*.042,-.069,-.008);tail.rotation.z=-sign*.23;root.add(tail);}
        }
        const middle=new T.Mesh(new T.SphereGeometry(1,24,16),knot);middle.scale.set(.031,.040,.027);middle.position.z=.018;root.add(middle);return true;
      }
      const ivory=new T.MeshStandardMaterial({color:0xffedce,roughness:.38,metalness:.04});
      const gold=new T.MeshStandardMaterial({color:0xc8a064,roughness:.4,metalness:.45});
      const points=Array.from({length:96},(_,i)=>at(i*Math.PI*2/96));
      model.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,true),192,.009,8,true),gold));
      for(let i=0;i<24;i++){
        const p=at(i*Math.PI*2/24),pearl=new T.Mesh(new T.SphereGeometry(.018,16,12),ivory);pearl.position.copy(p);model.add(pearl);
      }
      for(const a of [-1.05,-.52,0,.52,1.05]){
        const p=at(a),normal=p.clone().normalize(),flower=new T.Group();flower.position.copy(p).addScaledVector(normal,.014);flower.quaternion.setFromUnitVectors(V(0,0,1),normal);model.add(flower);
        for(let i=0;i<5;i++){const t=i*Math.PI*2/5,petal=new T.Mesh(new T.SphereGeometry(1,20,12),ivory);petal.position.set(Math.sin(t)*.030,Math.cos(t)*.030,0);petal.scale.set(.019,.036,.011);petal.rotation.z=-t;flower.add(petal);}
        const center=new T.Mesh(new T.SphereGeometry(.014,16,10),gold);center.position.z=.011;flower.add(center);
      }
      return true;
    }
    const kind=capKinds[style];if(!kind)return false;
    const field=headField(body,whole),profile=whole&&window.CabinFaceProfiles?.[whole.userData.faceAsset];
    const eyeTop=profile?Math.max(...profile.eyes.map((p,i)=>p[1]+(profile.capsules?.[i]?.[1]||profile.size*1.1)/2)):
      Math.max(...body.eyes.map(e=>{e.geometry.computeBoundingBox();return e.geometry.boundingBox.max.y;}));
    const tau=Math.PI*2,V=(...v)=>new T.Vector3(...v),mat=fabric(kind),trim=new T.MeshStandardMaterial({color:kind==='cap'?0xc5bda2:kind==='knit'?0x3f4c31:0x59412d,roughness:.8,side:T.DoubleSide});
    const gold=new T.MeshStandardMaterial({color:0xc3a06a,roughness:.4,metalness:.4}),dark=new T.MeshStandardMaterial({color:0x40352c,roughness:.4});
    const surface=(a,e)=>{
      if(!whole)return body.surface(a,e,V());
      const d=V(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a));let low=0,high=1.3;
      for(let j=0;j<17;j++){const t=(low+high)/2,h=field.at(d.x*t,d.z*t);if(Number.isFinite(h)&&d.y*t<h)low=t;else high=t;}
      return d.multiplyScalar((low+high)/2);
    };
    let frontHem=.70;
    while(frontHem<1.30&&surface(0,frontHem).y<eyeTop+.032)frontHem+=.025;
    const hem=a=>Math.max(.60,frontHem-.15*(1-Math.cos(a))*.5);
    const beret=['rose','beret','flower'].includes(kind);
    const at=(a,v,extra=0)=>{
      const e=hem(a)+(Math.PI/2-hem(a))*v,p=surface(a,e),n=p.clone().normalize();
      p.addScaledVector(n,.006+extra+(beret?.065:.035)*Math.sin(Math.PI*v*.8));
      p.y+=(beret?.040:.030)*Math.sin(v*Math.PI/2);
      return p;
    };
    const mesh=(geometry,material)=>{const p=new T.Mesh(geometry,material);model.add(p);return p;};
    const tube=(points,r,material=trim,closed=false)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),Math.max(48,points.length*2),r,8,closed),material);
    const patch=(cols,rows,fn,material=mat)=>{
      const P=[],UV=[],F=[];for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){P.push(...fn(i/cols,j/rows).toArray());UV.push(i/cols,j/rows);if(i<cols&&j<rows){const k=j*(cols+1)+i;F.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);}}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setIndex(F);g.computeVertexNormals();return mesh(g,material);
    };
    patch(128,36,(u,v)=>at(u*tau,v));
    // A sewn, round lower edge stays in contact all the way around the head.
    tube(Array.from({length:128},(_,i)=>at(i/128*tau,0,.002)),.006,beret?mat:trim,true);
    if(['cap','tweed','check'].includes(kind)){
      const visor=(u,v)=>{const a=(u-.5)*2.6,p=at(a,0,.006),r=Math.sin(Math.PI*u)*v;
        p.x+=Math.sin(a)*.065*r;p.z+=Math.cos(a)*.135*r;p.y-=.016*r;return p;};
      patch(64,12,visor);tube(Array.from({length:65},(_,i)=>visor(i/64,1)),.004,trim);
      for(let k=0;k<8;k++)tube(Array.from({length:30},(_,i)=>at(k*tau/8,i/29,.0025)),.0015,trim);
      const button=mesh(new T.SphereGeometry(.017,20,12),trim);button.position.copy(at(0,1,.006));button.scale.y=.5;
    }
    if(kind==='knit'){
      patch(160,12,(u,v)=>at(u*tau,v*.22,.010+.009*Math.sin(Math.PI*v)),trim);
      for(let i=0;i<72;i++)tube(Array.from({length:9},(_,j)=>at(i*tau/72,j/8*.22,.015)),.0017,mat);
      const pom=mesh(new T.SphereGeometry(.034,24,16),mat);pom.position.copy(at(0,1,.022));
    }
    if(beret){
      const tip=at(0,1,.004);tube([tip,tip.clone().add(V(-.009,.029,0))],.006,mat);
      if(kind!=='beret'){
        const center=at(.72,.18,.012),normal=center.clone().normalize(),q=new T.Quaternion().setFromUnitVectors(V(0,0,1),normal),flower=new T.Group();flower.position.copy(center);flower.quaternion.copy(q);model.add(flower);
        const petalMaterial=kind==='flower'?new T.MeshStandardMaterial({color:0xf1dfb7,roughness:.8}):mat;
        for(let ring=0;ring<(kind==='rose'?3:1);ring++)for(let i=0;i<6;i++){
          const a=i*tau/6+ring*.5,r=.014+ring*.009,p=new T.Mesh(new T.SphereGeometry(1,20,12),petalMaterial);
          p.position.set(Math.cos(a)*r,Math.sin(a)*r,.005+ring*.003);p.scale.set(.017,.024,.009);p.rotation.z=a;flower.add(p);
        }
        const core=new T.Mesh(new T.SphereGeometry(.009,16,10),gold);core.position.z=.018;flower.add(core);
      }
    }
    if(kind==='pilot'){
      for(const sign of [-1,1]){
        const center=at(sign*.38,.16,.020),normal=center.clone().normalize(),q=new T.Quaternion().setFromUnitVectors(V(0,0,1),normal);
        const frame=mesh(new T.TorusGeometry(.046,.008,10,48),gold);frame.position.copy(center);frame.quaternion.copy(q);frame.scale.y=.82;
        const lens=mesh(new T.CircleGeometry(.038,40),dark);lens.position.copy(center).addScaledVector(normal,.002);lens.quaternion.copy(q);lens.scale.y=.82;
        patch(24,20,(u,v)=>{const a=sign*1.42+(u-.5)*.32,e=hem(a)-.28*v,p=surface(a,e);return p.addScaledVector(p.clone().normalize(),.009);});
      }
      tube([at(-.17,.16,.024),at(0,.19,.028),at(.17,.16,.024)],.005,gold);
    }
    model.userData.hatFit={style,shape:body.referenceShape,face:whole?.userData.faceAsset||'bare',mode:'continuous-surface',frontHem};return true;
  }
  // Subdivide long hidden underside faces too: checking only their corner
  // vertices misses a head passing through the middle of a brim or lining.
  function clearance(model,body,whole){
    if(!model.userData.hatFit)return;
    const field=headField(body,whole),flat=parts(model),origin=new T.Vector3(),direction=new T.Vector3();
    let corrected=0;
    for(const {mesh,matrix} of flat){
      const old=mesh.geometry,index=old.index,pos=old.attributes.position;
      const names=['position','uv','color'].filter(n=>old.attributes[n]);
      const out=Object.fromEntries(names.map(n=>[n,[]])),groups=[];let material=-1;
      const vertex=i=>Object.fromEntries(names.map(n=>{const a=old.attributes[n];return [n,Array.from({length:a.itemSize},(_,k)=>a.array[i*a.itemSize+k])];}));
      const middle=(a,b)=>Object.fromEntries(names.map(n=>[n,a[n].map((v,k)=>(v+b[n][k])/2)]));
      const emit=(a,b,c,mi,depth=0)=>{
        const points=[a,b,c],lengths=points.map((p,i)=>p.position.reduce((sum,v,j)=>sum+(v-points[(i+1)%3].position[j])**2,0));
        const longest=Math.max(...lengths),edge=lengths.indexOf(longest);
        if(longest>.035**2&&depth<9){const x=points[edge],y=points[(edge+1)%3],z=points[(edge+2)%3],m=middle(x,y);emit(x,m,z,mi,depth+1);emit(m,y,z,mi,depth+1);return;}
        if(mi!==material){groups.push({start:out.position.length/3,count:0,materialIndex:mi});material=mi;}
        for(const v of points){for(const n of names)out[n].push(...v[n]);groups.at(-1).count++;}
      };
      const count=index?index.count:pos.count;
      for(let i=0;i<count;i+=3){const g=old.groups.find(g=>i>=g.start&&i<g.start+g.count);emit(vertex(index?index.getX(i):i),vertex(index?index.getX(i+1):i+1),vertex(index?index.getX(i+2):i+2),g?.materialIndex||0);}
      const geo=new T.BufferGeometry();for(const n of names)geo.setAttribute(n,new T.Float32BufferAttribute(out[n],old.attributes[n].itemSize));geo.groups=groups;
      const p=geo.attributes.position,inverse=matrix.clone().invert();
      for(let i=0;i<p.count;i++){
        origin.fromBufferAttribute(p,i).applyMatrix4(matrix);const radius=origin.length();if(origin.y<.08||radius<.01)continue;
        direction.copy(origin).divideScalar(radius);let low=0,high=1.4;
        for(let j=0;j<16;j++){const r=(low+high)/2,h=field.at(direction.x*r,direction.z*r);if(Number.isFinite(h)&&direction.y*r<h)low=r;else high=r;}
        if(radius<low+.007){origin.copy(direction).multiplyScalar(low+.007).applyMatrix4(inverse);p.setXYZ(i,origin.x,origin.y,origin.z);corrected++;}
      }
      geo.computeVertexNormals();const normal=geo.attributes.normal,sums=new Map();
      const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(',');
      for(let i=0;i<p.count;i++){const k=key(i);if(!sums.has(k))sums.set(k,new T.Vector3());sums.get(k).add(new T.Vector3().fromBufferAttribute(normal,i));}
      for(let i=0;i<p.count;i++){const n=sums.get(key(i)).normalize();normal.setXYZ(i,n.x,n.y,n.z);}
      geo.computeBoundingBox();geo.computeBoundingSphere();mesh.geometry=geo;
    }
    model.userData.hatFit.clearanceVertices=corrected;
  }
  return {fit,hats,make,clearance};
})();
