window.CabinBotAccessories = (() => {
  const {T,mat,mesh,batch}=HouseKit;
  const diy=CabinBotDIY;
  const {options,categories,normalize} = CabinOutfit;
  const templates=new Map(),portraits=new Map(),turn=Math.PI*2;

  const wholeSlots=['clothes','hat','scarf'];
  const integratedLook=(shape,style)=>style!=='pipedCap'&&window.CabinWholeLooks?.[shape]?.[style];
  function wholeSlot(shape,outfit){
    return wholeSlots.find(slot=>!(slot==='hat'&&outfit[slot]==='roseBow')&&integratedLook(shape,outfit[slot]));
  }

  function mountOutfitControls(panel,prefix,initial,shape,{includeClothes=true}={}){
    const fields=Object.entries(options).filter(([key])=>includeClothes||key!=='clothes').map(([key,{name}])=>{
      const field=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select');
      select.id=prefix+'-'+key;select.name='outfit-'+key;
      label.htmlFor=select.id;label.textContent=name;
      field.append(label,select);panel.append(field);
      return [key,select];
    });
    let bodyShape=shape;
    for(const [slot,select] of fields){
      if(!wholeSlots.includes(slot))continue;
      select.addEventListener('change',()=>{
        // A second integrated scan would draw two bodies at once.
        if(!integratedLook(bodyShape,select.value))return;
        for(const [other,field] of fields){
          if(other!==slot&&wholeSlots.includes(other)&&integratedLook(bodyShape,field.value))field.value='none';
        }
      });
    }
    const populate=(currentShape,raw)=>{
      bodyShape=currentShape;
      const outfit=normalize(raw,currentShape);
      for(const [key,select] of fields){
        select.replaceChildren();
        select.add(new Option(key==='eyes'?'默认':'无','none'));
        for(const [id,title] of Object.entries(options[key].styles)){
          // Keep an existing saved choice accessible without silently changing it.
          if(CabinOutfit.available(currentShape,key,id)||(outfit[key]===id&&!CabinOutfit.exclusiveToBloom(key,id))){
            const note=outfit[key]===id&&!CabinOutfit.available(currentShape,key,id)?'（原有选择）':
              wholeSlots.includes(key)&&integratedLook(currentShape,id)?'（整身模型）':
              key==='clothes'&&currentShape==='bloom'?'（待模型适配）':'';
            select.add(new Option(title+note,id));
          }
        }
        select.value=outfit[key];
        if(!select.value)select.value='none';
      }
    };
    const set=raw=>{
      const outfit=normalize(raw,bodyShape);
      for(const [key,select] of fields)select.value=outfit[key];
    };
    populate(shape,initial);
    return {set,populate,read:()=>Object.fromEntries(fields.map(([key,select])=>[key,select.value]))};
  }

  const cloth=mat(0xffffff,{roughness:.91,vertexColors:true,side:T.DoubleSide});
  const clamp=T.MathUtils.clamp, lerp=T.MathUtils.lerp;
  const profileCache=new Map();

  function faceProfile(body){
    const strokes=body.eyes.map(eye=>eye.geometry.attributes.position);
    const centres=strokes.map(points=>new T.Box3().setFromBufferAttribute(points).getCenter(new T.Vector3()));
    const slope=clamp(Math.atan2(centres[1].y-centres[0].y,centres[1].x-centres[0].x),-.30,.30);
    const axis=new T.Vector2(Math.cos(slope),Math.sin(slope)),up=new T.Vector2(-axis.y,axis.x);
    const outlines=strokes.map(points=>{
      const bound=new T.Box2();
      const uv=new T.Vector2();
      for(let i=0;i<points.count;i++){
        const x=points.getX(i),y=points.getY(i);
        bound.expandByPoint(uv.set(axis.x*x+axis.y*y,up.x*x+up.y*y));
      }
      return {center:bound.getCenter(new T.Vector2()),size:bound.getSize(new T.Vector2())};
    });
    return {axis,up,outlines};
  }
  function dressedFaceProfile(profile,whole){
    const [a,b]=profile.eyes;
    const slope=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const axis=new T.Vector2(Math.cos(slope),Math.sin(slope)),up=new T.Vector2(-axis.y,axis.x);
    const outlines=profile.eyes.map(([x,y],i)=>{
      const capsule=profile.capsules?.[i];
      const width=capsule?.[0]??profile.size*.50,height=capsule?.[1]??profile.size*1.10;
      return {center:new T.Vector2(axis.x*x+axis.y*y,up.x*x+up.y*y),size:new T.Vector2(width,height)};
    });
    // Measure the white eye artwork in the registered front projection. The
    // expression size describes a decal, not the width of the default capsule.
    const source=whole.children.find(p=>p.isMesh),image=source?.material?.map?.image;
    if(whole.userData.seamAtlas&&image&&source.geometry.attributes.uv){
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
      const pixels=ctx.getImageData(0,0,image.width,image.height).data;
      const pos=source.geometry.attributes.position,uv=source.geometry.attributes.uv;
      let vertex=0;while(vertex<pos.count&&pos.getZ(vertex)<=0)vertex++;
      if(vertex<pos.count){
        const cx=uv.getX(vertex)*image.width-pos.getX(vertex)*319-.5;
        const cy=uv.getY(vertex)*image.height+pos.getY(vertex)*319-.5;
        profile.eyes.forEach(([ex,ey],i)=>{
          const r=profile.size*.95,box=new T.Box2(),q=new T.Vector2();let count=0;
          const left=Math.max(0,Math.floor(cx+(ex-r)*319)),right=Math.min(image.width/2,Math.ceil(cx+(ex+r)*319));
          const top=Math.max(0,Math.floor(cy-(ey+r)*319)),bottom=Math.min(image.height,Math.ceil(cy-(ey-r)*319));
          for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
            const k=(y*image.width+x)*4,R=pixels[k],G=pixels[k+1],B=pixels[k+2];
            if(Math.min(R,G,B)<218||Math.max(R,G,B)-Math.min(R,G,B)>30)continue;
            const px=(x-cx)/319,py=(cy-y)/319,d=(px-ex)**2+(py-ey)**2,other=profile.eyes[1-i];
            if(d>r*r||d>(px-other[0])**2+(py-other[1])**2)continue;
            box.expandByPoint(q.set(axis.x*px+axis.y*py,up.x*px+up.y*py));count++;
          }
          if(count>40)outlines[i]={center:box.getCenter(new T.Vector2()),size:box.getSize(new T.Vector2())};
        });
      }
    }
    return {axis,up,outlines};
  }
  function expressionFaceProfile(body,style,profile,base){
    if(style==='none'&&!profile?.capsules||style==='wink'&&!profile)return base;
    let strokes;
    if(!profile&&['happy','curious'].includes(style)){
      const root=new T.Group();diy.expression(root,body,style);root.updateMatrixWorld(true);
      strokes=root.children.map(eye=>{const points=[];eye.traverse(part=>{
        if(!part.isMesh)return;
        const pos=part.geometry.attributes.position;
        for(let i=0;i<pos.count;i++)points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld));
        part.geometry.dispose();part.material.dispose();
      });return points;});
    }else strokes=CabinExpressions.visiblePoints(body,style,profile);
    const {axis,up}=base;
    const outlines=strokes.map(points=>{
      const box=new T.Box2();for(const p of points)box.expandByPoint(new T.Vector2(axis.x*p.x+axis.y*p.y,up.x*p.x+up.y*p.y));
      return {center:box.getCenter(new T.Vector2()),size:box.getSize(new T.Vector2())};
    });
    return {axis,up,outlines};
  }
  const glassesDepthCache=new WeakMap();
  function spectaclesSurface(wearer,profile,whole){
    if(!profile)return wearer;
    // The scanned head and bare body need not share the same face depth.
    // Blend back to the garment surface beyond the calibrated eye patches.
    const ray=new T.Raycaster();if(whole)whole.updateMatrixWorld(true);
    if(whole&&!glassesDepthCache.has(whole))glassesDepthCache.set(whole,new Map());
    const depths=whole&&glassesDepthCache.get(whole);
    return {...wearer,surface:(angle,elevation,point)=>{
      wearer.surface(angle,elevation,point);
      if(whole){
        const direction=point.clone().normalize();ray.set(direction.clone().multiplyScalar(3),direction.clone().negate());
        const hit=ray.intersectObject(whole,true)[0];if(hit)point.copy(hit.point);
      }
      return point;
    },front:(x,y)=>{
      if(whole){
        const key=Math.round(x*2048)+','+Math.round(y*2048);
        if(depths.has(key))return depths.get(key);
        ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
        const hit=ray.intersectObject(whole,true)[0];
        if(hit){if(depths.size>8192)depths.clear();depths.set(key,hit.point.z);return hit.point.z;}
      }
      const eye=profile.eyes.reduce((a,b)=>(x-a[0])**2+(y-a[1])**2<(x-b[0])**2+(y-b[1])**2?a:b);
      const distance=Math.max(Math.abs(x-eye[0]),Math.abs(y-eye[1]))/profile.size;
      const mix=1-T.MathUtils.smoothstep(distance,.52,.85);
      return lerp(wearer.front(x,y),CabinExpressions.scannedDepth(eye,profile.size,x,y),mix);
    }};
  }
  function fitSurface(body,point,angle,elevation,relief){
    body.surface(angle,elevation,point);
    point.multiplyScalar(1+relief/point.length());
    return point;
  }

  function fabricPatch(g,material,steps,rows,wrap,sample){
    const points=[],colors=[],indices=[],point=new T.Vector3(),color=new T.Color();
    const columns=steps+(wrap?0:1);
    for(let row=0;row<=rows;row++){
      for(let col=0;col<columns;col++){
        sample(col/steps,row/rows,point,color);
        points.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b);
        if(row===rows||col===steps)continue;
        const a=row*columns+col,b=row*columns+(col+1)%columns;
        indices.push(a,b,a+columns,b,b+columns,a+columns);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const part=new T.Mesh(geometry,material);part.receiveShadow=true;g.add(part);
  }

  function softDetail(g,material,center,scale,tint,yaw=0,texture=0){
    const geometry=new T.SphereGeometry(1,20,14),positions=geometry.attributes.position,colors=[];
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      const angle=Math.atan2(x,z),groove=Math.cos(angle*7+y*4.9)*Math.cos(y*8.2);
      const radius=1+texture*groove*(1-y*y);
      positions.setXYZ(i,x*radius,y*radius,z*radius);
      const shade=.90+.10*y+.055*groove;
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
    const detail=mesh(g,geometry,material,center.x,center.y,center.z,...scale);
    detail.rotation.y=yaw;
    return detail;
  }

  function scarf(g,body,style){
    if(style==='plaidBow'){
      const p=new T.Vector3(0,-.28,body.front(0,-.28)+.045),red=new T.Color(0x8c5144);
      for(const s of [-1,1]){const wing=softDetail(g,cloth,p.clone().add(new T.Vector3(s*.064,0,0)),[.08,.045,.026],red);wing.rotation.z=s*.25;}
      softDetail(g,cloth,p,[.027,.029,.029],new T.Color(0xd9b47a));return;
    }
    const palette={
      knit:[0xa95240,0xdeaa85,0x713e32],
      stripe:[0x537b63,0xe0be88,0x304f43],
      kerchief:[0xc08a4f,0xf0c68c,0x895a38],laceScarf:[0xe6ddbd,0xfff4db,0xb7a887]
    };
    const [base,trim,seam]=palette[style].map(value=>new T.Color(value));
    const bandTop=a=>-.235+.043*Math.cos(a+.32)+.078*Math.sin(a-.60);
    const knotAngle={knit:-.98,stripe:-2.26,kerchief:.98,laceScarf:.98}[style];
    const bandDepth=style==='kerchief'?.22:.31;
    fabricPatch(g,cloth,72,16,true,(u,t,point,color)=>{
      const a=u*turn,top=bandTop(a);
      const drop=style==='kerchief'?.38*Math.max(0,Math.cos(a-.14))**8:.065*(1+Math.cos(a+.26))*.5;
      const fold=Math.sin(Math.PI*t),rib=Math.cos(a*36)*.003*fold;
      const turnOfCloth=.007*Math.sin(t*turn+a*.56)*fold;
      const relief=-.007+(.039+Math.sin(a+.56)*.008)*fold**.68+rib+turnOfCloth;
      fitSurface(body,point,a,top-(1-t)*(bandDepth+drop),relief);
      color.copy(base);
      if(style==='stripe'){
        const stripe=Math.max(1-T.MathUtils.smoothstep(Math.abs(t-.27),.025,.087),1-T.MathUtils.smoothstep(Math.abs(t-.72),.022,.069));
        color.lerp(trim,stripe*.81);
      }else if(style==='kerchief'){
        color.lerp(trim,(1-T.MathUtils.smoothstep(Math.abs(t-.15),.006,.078))*.63);
      }
      const edge=1-T.MathUtils.smoothstep(Math.min(t,1-t),.018,.19);
      color.lerp(seam,edge*.46).multiplyScalar(1+.042*Math.cos(a*36)+.024*Math.cos(t*turn*4+a));
    });
    const neckline=bandTop(knotAngle)-bandDepth*.43;
    const knot=fitSurface(body,new T.Vector3(),knotAngle,neckline,.030);
    softDetail(g,cloth,knot,[.093,.055,.033],base,knotAngle,.12).rotation.z=.19;
    if(style==='kerchief'){
      softDetail(g,cloth,fitSurface(body,new T.Vector3(),knotAngle-.11,neckline-.078,.019),
        [.061,.037,.026],base,knotAngle,.08);
      return;
    }
    const proportion=clamp((body.bounds.max.y-body.bounds.min.y)/.96,.80,1.08);
    for(const [angle,length,span] of [[knotAngle-.075,.41,.24],[knotAngle+.14,.30,.18]]){
      fabricPatch(g,cloth,12,18,false,(u,t,point,color)=>{
        const fold=Math.cos((u-.52)*Math.PI),edge=Math.max(0,1-2*Math.abs(u-.5));
        const a=angle+(u-.5)*span*lerp(.68,1.12,t)-.13*t;
        const hem=t**5*Math.abs(u-.5)**2*.16;
        const latitude=neckline-t*length*proportion+hem;
        fitSurface(body,point,a,latitude,.016+.023*fold+.014*Math.sin(Math.PI*t)+.014*t*t);
        const line=1-T.MathUtils.smoothstep(Math.abs(t-.85),.022,.072);
        color.copy(base).lerp(trim,line*(style==='stripe'?.82:.29)).lerp(seam,(1-edge)*.16+t**12*.16);
      });
    }
  }

  const glassesStyles={
    orbReaders:{color:0x64412f,radius:.008,profile:.82},
    tileReaders:{color:0x354d68,radius:.008,profile:.46},
    cloudReaders:{color:0x9a86b6,radius:.008,profile:.75,contour:'cloud'},
    pebbleReaders:{color:0xad682f,radius:.0075,profile:.92,metalness:.38},
    dropReaders:{color:0xc8a772,radius:.007,profile:.72,metalness:.55,contour:'cat'},
    badgeReaders:{color:0x98713b,radius:.007,profile:.7,metalness:.55,contour:'hex'},
    bloomReaders:{color:0xf5d69c,radius:.008,profile:.75,contour:'petal'},
    starReaders:{color:0x455477,radius:.008,profile:.72,contour:'star'},
    brassRounds:{color:0x89592e,radius:.009,profile:.85,metalness:.7},
    studioGlasses:{color:0xb59258,radius:.007,profile:.85,metalness:.65},
    berryCat:{color:0x853758,radius:.012,profile:.85},
    honeyHex:{color:0xbb8230,radius:.008,profile:1,metalness:.52},
    daisyFrames:{color:0xffe6aa,radius:.011,profile:1},
    round:{color:0x604339,radius:.0105,profile:.79},
    square:{color:0x46576b,radius:.011,profile:.49},
    amber:{color:0x9b6244,radius:.0078,profile:.67,metalness:.34},
    blackSun:{color:0x25252a,radius:.014,profile:.47,width:.140,height:.094,spacing:.165,lens:[0x151822,0x46515e]},
    teaSun:{color:0xa76738,radius:.0125,profile:1,width:.116,height:.116,spacing:.150,lens:[0x33201c,0x86563c]}
  };
  const tintedGlass=new T.MeshPhysicalMaterial({
    color:0xffffff,vertexColors:true,roughness:.20,metalness:.24,clearcoat:1,clearcoatRoughness:.12,
    envMapIntensity:.45,side:T.DoubleSide
  });

  function tintedLens(g,pointAt,tones){
    const segments=40,bands=6;
    const positions=[],colors=[],indices=[];
    const dark=new T.Color(tones[0]),light=new T.Color(tones[1]),color=new T.Color();
    const addPoint=(angle,scale)=>{
      const depth=.008*(1-scale*scale);
      const point=pointAt(angle,scale,depth);
      positions.push(point.x,point.y,point.z);
      const across=Math.cos(angle)*scale,height=Math.sin(angle)*scale;
      const reflection=Math.exp(-((across+.38-height*.90)**2)*23);
      color.copy(dark).lerp(light,.14+.30*(height+1)*.5+.20*reflection);
      colors.push(color.r,color.g,color.b);
    };
    addPoint(0,0);
    for(let band=1;band<=bands;band++){
      const start=1+(band-1)*segments;
      for(let i=0;i<segments;i++){
        addPoint(i/segments*turn,band/bands);
        const a=start+i,b=start+(i+1)%segments;
        if(band===1)indices.push(0,a,b);
        else indices.push(a-segments,a,b,a-segments,b,b-segments);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const lens=new T.Mesh(geometry,tintedGlass);
    lens.name='tinted-lens';
    g.add(lens);
  }

  function frameLine(g,finish,points,radius,closed=false,steps=20,sides=8){
    const path=new T.CatmullRomCurve3(points,closed);
    g.add(new T.Mesh(new T.TubeGeometry(path,steps,radius,sides,closed),finish));
  }

  function sunglasses(g,body,face,spec){
    const {color,radius,profile,lens,width,height,spacing}=spec;
    const scale=clamp((body.bounds.max.x-body.bounds.min.x)/1.02,.79,1.06);
    const rx=width*scale,ry=height*scale,offset=spacing*scale;
    const y=face.outlines.reduce((sum,{center})=>sum+face.axis.y*center.x+face.up.y*center.y,0)*.5-.024;
    const finish=mat(color,{roughness:.31,metalness:.21});
    const pointOnFrame=(centre,angle,factor,z)=>{
      const c=Math.cos(angle),s=Math.sin(angle);
      return new T.Vector3(centre+rx*factor*Math.sign(c)*Math.abs(c)**profile,
        y+ry*factor*Math.sign(s)*Math.abs(s)**profile,z);
    };

    // A common front plane preserves both lens outlines. Fit its depth to the shell.
    let z=body.front(0,y+.036);
    for(const centre of [-offset,offset]){
      for(const factor of [0,.45,.75,1]){
        for(let i=0;i<24;i++){
          const point=pointOnFrame(centre,i/24*turn,factor,0);
          z=Math.max(z,body.front(point.x,point.y));
        }
      }
    }
    z+=.021;
    for(const side of [-1,1]){
      const centre=side*offset;
      const outline=(angle,factor=1,depth=0)=>pointOnFrame(centre,angle,factor,z+depth);
      const frame=Array.from({length:48},(_,i)=>outline(i/48*turn));
      frameLine(g,finish,frame,radius,true,52);
      tintedLens(g,outline,lens);

      const corner=outline(side>0?.22:Math.PI-.22);
      const elbow=new T.Vector3(corner.x+side*.022,corner.y,z-.047);
      const elevation=Math.atan2(corner.y,Math.hypot(corner.x,corner.z));
      const arm=[corner,elbow];
      for(const [angle,drop,clearance] of [[1.04,.015,.029],[1.42,.070,.017],[1.81,.129,.008]]){
        arm.push(fitSurface(body,new T.Vector3(),side*angle,elevation-drop,clearance));
      }
      frameLine(g,finish,arm,radius*.72,false,32);
    }

    const bridgeX=offset-rx*.965;
    frameLine(g,finish,[
      new T.Vector3(-bridgeX,y+.027*scale,z),
      new T.Vector3(0,y+.046*scale,z+.005),
      new T.Vector3(bridgeX,y+.027*scale,z)
    ],radius*.81,false,14);
  }

  function glasses(g,body,style,face){
    const spec=glassesStyles[style];
    const {color,radius,profile,metalness=.16}=spec;
    const finish=mat(color,{roughness:.46,metalness});
    const {axis,up,outlines}=face;
    const keyPoint=(u,v,depth=.022)=>{
      const x=axis.x*u+up.x*v,y=axis.y*u+up.y*v;
      return new T.Vector3(x,y,body.front(x,y)+depth);
    };
    const tube=(path,r,loop=false,steps=24)=>frameLine(g,finish,path,r,loop,steps,10);
    const centres=outlines.map(o=>o.center);
    const frames=outlines.map(({center,size},index)=>{
      const rx=Math.max(.040,size.x*.54)+.018,ry=Math.max(.032,size.y*.54)+.020;
      const cx=axis.x*center.x+up.x*center.y,cy=axis.y*center.x+up.y*center.y;
      const cz=body.front(cx,cy),d=.004;
      const dx=(body.front(cx+d,cy)-body.front(cx-d,cy))/(2*d);
      const dy=(body.front(cx,cy+d)-body.front(cx,cy-d))/(2*d);
      return (angle,scale=1,depth=.022)=>{
        const c=Math.cos(angle),s=Math.sin(angle);
        let u=Math.sign(c)*Math.abs(c)**profile,v=Math.sign(s)*Math.abs(s)**profile;
        if(style==='honeyHex'||spec.contour==='hex'){
          const edge=Math.cos(Math.PI/6)/Math.cos((angle% (Math.PI/3))-Math.PI/6);
          u*=edge/Math.cos(Math.PI/6);v*=edge/Math.cos(Math.PI/6);
        }else if(style==='daisyFrames'||spec.contour==='petal'||spec.contour==='cloud'){
          const petal=1+.07*(1+Math.cos((spec.contour==='cloud'?5:7)*angle));u*=petal;v*=petal;
        }else if(style==='berryCat'||spec.contour==='cat'){
          const tip=Math.max(0,(index?c:-c)*.82+s*.57)**7;
          u+=(index?1:-1)*.35*tip;v+=.38*tip;
        }
        if(spec.contour==='star'){
          const flare=1+.15*Math.max(0,Math.cos(5*angle));u*=flare;v*=flare;
        }
        // Wide expressions must not make the two rims cross over the nose.
        const middle=(outlines[0].center.x+outlines[1].center.x)*.5,gap=radius+.005;
        const rawU=center.x+rx*scale*u;
        const fittedU=index===0?Math.min(rawU,middle-gap):Math.max(rawU,middle+gap);
        const p=keyPoint(fittedU,center.y+ry*scale*v,depth);
        // A shallow lens surface follows the tangent at its eye. A projection
        // onto every face pixel folds sharply where the cheek turns away.
        p.z=Math.max(p.z-.006,Math.min(p.z+.018,cz+dx*(p.x-cx)+dy*(p.y-cy)+depth-.014*scale*scale));
        return p;
      };
    });
    for(const outline of frames){
      tube(Array.from({length:64},(_,i)=>outline(i/64*turn)),radius,true,96);
      if(spec.lens)tintedLens(g,outline,spec.lens);
    }
    const innerLeft=frames[0](.30),innerRight=frames[1](Math.PI-.30);
    const bridge=innerLeft.clone().lerp(innerRight,.5);bridge.y+=.009;
    bridge.z=Math.max(bridge.z,body.front(bridge.x,bridge.y)+.025);
    tube([innerLeft,bridge,innerRight],radius*.84,false,10);
    for(const [i,sign] of [[0,-1],[1,1]]){
      const start=frames[i](sign<0?Math.PI-.37:.37);
      const startAngle=Math.atan2(start.x,start.z),startY=Math.atan2(start.y,Math.hypot(start.x,start.z));
      const side=[start];
      for(let j=1;j<=10;j++){
        const t=j/10,angle=lerp(startAngle,sign*1.71,t),rise=.085*Math.sin(Math.PI*t)-.145*t*t;
        side.push(fitSurface(body,new T.Vector3(),angle,startY+rise,.012-.023*t**3));
      }
      tube(side,radius*.63,false,18);
    }
  }

  // Garments follow the existing shell instead of changing its proportions.
  const clothingStyles={
    pinkGingham:[0xd98591,'gingham','bow'],lilacSatin:[0xab8bc3,'satin','bow'],
    sailorBlue:[0x536e96,'sailor','bow'],peachFloral:[0xd7a08c,'floral','bow'],
    yellowKnit:[0xe0b45f,'knit','flower'],burgundyVelvet:[0x843e52,'velvet','bow'],
    pinkCross:[0xe0919d,'gingham','bow'],lilacWrap:[0xb099c9,'satin','flower'],
    sailorDress:[0x58799f,'sailor','bow'],navyBlazer:[0x273953,'tailored','lapel'],
    tweedVest:[0x816148,'tweed','lapel'],denimJacket:[0x446780,'denim','pockets'],
    varsity:[0x42664e,'varsity','buttons'],rustCardigan:[0xa95f3e,'knit','buttons'],
    orbQipao:[0x86a7bd,'floral','frog'],orbVelvet:[0x812d43,'velvet','bow'],orbLeaf:[0x83977a,'floral','bow'],orbCrochet:[0xdca379,'crochet','flower'],orbTulle:[0x368e96,'pleats','bow'],
    orbCord:[0xad7745,'corduroy','buttons'],orbVarsity:[0x3a5a42,'varsity','buttons'],orbMandarin:[0x792d3d,'brocade','frog'],orbFisher:[0xe8d5ad,'knit','buttons'],orbHerring:[0x52535a,'tweed','lapel'],
    tealJacket:[0x305f61,'brocade','frog'],starUtility:[0x777442,'canvas','pockets'],
    starSailorStripe:[0x37597d,'rugby','bow'],starArgyle:[0xbeb199,'knit','buttons'],
    canvasUtility:[0xb99a69,'canvas','pockets'],rugbyStripe:[0x315c9a,'rugby','buttons'],
    quiltedGilet:[0xc28a30,'quilt','pockets'],plumCorduroy:[0x70435d,'corduroy','buttons'],
    olivePoncho:[0x69754c,'canvas','frog'],campShirt:[0xbb7158,'print','buttons'],
    linenPinafore:[0x5ca5a2,'floral','flower'],coralPleats:[0xd87870,'pleats','bow'],
    indigoDots:[0x40569b,'dots','bow'],sagePetal:[0x9baa72,'pleats','flower'],
    apricotCrochet:[0xd5a46d,'crochet','flower'],blueKimono:[0x3c588a,'quilt','bow']
  };
  function clothes(g,body,style){
    const fitted=body.referenceShape==='star' && window.CabinOutfitModels?.[style+'Fitted'];
    if(fitted){
      g.add(fitted.clone(true));return;
    }
    const original = body.referenceShape==='star' && window.CabinOutfitModels?.[style];
    if(original && window.CabinFittedClothes){
      g.add(window.CabinFittedClothes.make(body,style,original));return;
    }
    const [tone,pattern,detail]=clothingStyles[style], base=new T.Color(tone);
    const pale=new T.Color(pattern==='gingham'?0xffdce2:pattern==='sailor'?0xf5e5c8:0xf0dab6);
    const top=-.23, bottom=-1.54;
    const neckline=a=>body.referenceShape==='star'?-.45+.35*Math.abs(Math.sin(a)):top;
    fabricPatch(g,cloth,96,28,true,(u,t,point,color)=>{
      const a=u*turn, elevation=lerp(bottom,neckline(a),t);
      const fold=Math.sin(Math.PI*t),relief=body.referenceShape==='star'?.008+.012*fold+.002*Math.sin(a*9+t*13)*fold:.018+.024*fold+.005*Math.sin(a*9+t*13)*fold;
      fitSurface(body,point,a,elevation,relief);
      color.copy(base);
      if(pattern==='gingham'){
        const cross=(Math.sin(a*18)>0?1:0)+(Math.sin(t*16)>0?1:0);
        color.lerp(pale,cross*.19);
      }else if(pattern==='sailor'||pattern==='varsity'){
        const stripe=Math.abs(t-.91)<.025||Math.abs(t-.80)<.018;
        if(stripe)color.lerp(pale,.86);
      }else if(pattern==='floral'){
        if(Math.sin(a*24)*Math.sin(t*34)>.83)color.lerp(pale,.65);
      }else if(pattern==='rugby'){
        if(Math.sin(t*19)>0)color.lerp(pale,.85);
      }else if(pattern==='dots'){
        if(Math.cos(a*18)*Math.cos(t*27)>.84)color.lerp(pale,.88);
      }else if(pattern==='print'){
        if(Math.cos(a*18)*Math.cos(t*27)>.70)color.lerp(pale,.45);
      }else if(pattern==='quilt'){
        color.multiplyScalar(Math.abs(Math.sin(a*18+t*12)*Math.sin(a*18-t*12))<.15?.78:1);
      }else if(pattern==='corduroy'||pattern==='pleats'){
        color.multiplyScalar(.84+.16*Math.cos(a*(pattern==='corduroy'?60:18))**2);
      }else if(pattern==='crochet'){
        color.multiplyScalar(.82+.18*Math.cos(a*32)*Math.cos(t*38));
      }else if(pattern==='knit'||pattern==='tweed'||pattern==='denim'||pattern==='brocade'){
        color.multiplyScalar(.92+.08*Math.cos(a*(pattern==='knit'?52:80))*Math.cos(t*55));
      }else color.multiplyScalar(.96+.04*Math.sin(a*10+t*8));
      if(t>.97)color.lerp(pale,pattern==='floral'||pattern==='velvet'?.38:.12);
    });
    // Follow the rounded shell for trim, so the neckline reads as a sewn edge
    // even when the bot changes shape or turns in the room.
    const trimColor=pattern==='gingham'||pattern==='floral'||pattern==='velvet'||pattern==='satin'?0xf4dfc6:
      pattern==='sailor'||pattern==='varsity'?0xf2e0bd:tone;
    const trim=mat(trimColor,{roughness:.82});
    const edgePoints=[];
    for(let i=0;i<=72;i++){
      const a=(i/72)*turn;
      edgePoints.push(fitSurface(body,new T.Vector3(),a,neckline(a),body.referenceShape==='star'?.012:.026));
    }
    const edgeCurve=new T.CatmullRomCurve3(edgePoints,true);
    g.add(new T.Mesh(new T.TubeGeometry(edgeCurve,144,body.referenceShape==='star'?.005:.009,7,true),trim));
    if(['gingham','floral','velvet','satin'].includes(pattern)){
      const laceTint=new T.Color(0xf4dfc6);
      for(let i=0;i<36;i++){
        const a=i/36*turn,point=fitSurface(body,new T.Vector3(),a,neckline(a)-.022,body.referenceShape==='star'?.014:.030);
        softDetail(g,cloth,point,[.015,.014,.012],laceTint,a);
      }
    }
    const front=(x,y,z=.025)=>new T.Vector3(x,y,body.front(x,y)+z);
    const button=mat(0xd4b479,{metalness:.35,roughness:.48});
    const accent=mat(tone,{roughness:.79});
    const cream=mat(0xf0dfc5,{roughness:.8});
    const dot=(x,y,r,material=button)=>softDetail(g,material,front(x,y,.035),[r,r,.012],new T.Color(material.color),0);
    if(['buttons','lapel','pockets','frog'].includes(detail)){
      for(let i=0;i<3;i++)dot(.035,-.19-i*.075,.017);
      if(detail==='pockets')for(const x of [-.14,.15]){
        const p=front(x,-.25,.025);
        const pocket=mesh(g,new T.BoxGeometry(.11,.073,.014),accent,p.x,p.y,p.z);
        pocket.rotation.z=x<0?-.10:.10;
      }
      if(detail==='frog')for(let i=0;i<3;i++){
        const y=-.19-i*.075,p=front(.035,y,.049);
        mesh(g,new T.BoxGeometry(.12,.012,.012),cream,p.x,p.y,p.z);
      }
    }else{
      const x=-.17,y=-.19,p=front(x,y,.075);
      if(detail==='bow'){
        const left=softDetail(g,accent,p.clone().add(new T.Vector3(-.052,.008,0)),[.073,.046,.028],base,0);
        left.rotation.z=-.30;
        const right=softDetail(g,accent,p.clone().add(new T.Vector3(.052,.008,0)),[.073,.046,.028],base,0);
        right.rotation.z=.30;
        const tailLeft=softDetail(g,accent,p.clone().add(new T.Vector3(-.026,-.044,-.004)),[.024,.062,.016],base,0);
        tailLeft.rotation.z=-.27;
        const tailRight=softDetail(g,accent,p.clone().add(new T.Vector3(.027,-.045,-.004)),[.024,.062,.016],base,0);
        tailRight.rotation.z=.27;
        softDetail(g,cream,p.clone().add(new T.Vector3(0,0,.022)),[.022,.022,.017],new T.Color(0xf0dfc5));
      }else{
        for(let i=0;i<5;i++){
          const a=i*turn/5;
          softDetail(g,cream,p.clone().add(new T.Vector3(.028*Math.cos(a),.028*Math.sin(a),0)),[.021,.021,.012],new T.Color(0xf0dfc5));
        }
        dot(x,y,.015);
      }
    }
  }
  function referenceHat(g,body,style){
    if(style==='newsboy'){diy.headwear.baseball(g,body);return;}
    if(style==='flowerBeret'||style==='beanie'){
      const y=body.bounds.max.y-.035,color=style==='beanie'?0x476845:0xc97871;
      const cap=mesh(g,new T.SphereGeometry(1,32,16),mat(color,{roughness:.9}),-.045,y,0,.29,.095,.24);
      cap.rotation.z=.13;
      if(style==='beanie')softDetail(g,cloth,new T.Vector3(.10,y+.095,0),[.055,.055,.055],new T.Color(color));
      else referenceHat(g,body,'flowerPin');
      return;
    }
    const y=body.bounds.max.y-.05,z=body.front(-.12,y*.85)+.04;
    if(style==='pearls'){
      for(let i=0;i<12;i++){
        const a=(i/11)*Math.PI,x=-.32*Math.cos(a),height=y-.12+.14*Math.sin(a);
        // The right end recedes behind the shell.
        const depth=i>8?-.04:body.front(x,height)+.018;
        softDetail(g,cloth,new T.Vector3(x,height,depth),[.028,.028,.028],new T.Color(0xf3e4c9));
      }
    }else if(style==='crown'){
      const gold=mat(0xd8ad56,{metalness:.55,roughness:.32});
      const mount=new T.Group();mount.position.set(-.14,y+.025,z);g.add(mount);
      mesh(mount,new T.CylinderGeometry(.12,.10,.07,24),gold,0,0,0);
      for(let i=0;i<5;i++){
        const a=i*turn/5;softDetail(mount,gold,new T.Vector3(.10*Math.sin(a),.07,.10*Math.cos(a)),[.025,.035,.025],new T.Color(0xd8ad56));
      }
    }else if(style==='roseBow'){
      const pink=new T.Color(0xc77c8a),p=new T.Vector3(-.19,y,z);
      for(const side of [-1,1]){
        const b=softDetail(g,cloth,p.clone().add(new T.Vector3(side*.056,0,0)),[.07,.045,.023],pink);b.rotation.z=side*.3;
      }
      softDetail(g,cloth,p,[.025,.025,.03],pink);
    }else if(style==='flowerPin'){
      const p=new T.Vector3(.15,y,z),purple=new T.Color(0xb99bd0);
      for(let i=0;i<5;i++){
        const a=i*turn/5;
        softDetail(g,cloth,p.clone().add(new T.Vector3(.044*Math.cos(a),.044*Math.sin(a),0)),[.037,.037,.017],purple);
      }
      softDetail(g,cloth,p,[.021,.021,.021],new T.Color(0xe9c887));
    }
  }

  function sphereCollectionAccessory(g,body,style){
    if(!['orbButterfly','orbDaisyWreath','orbSunhat','orbFedora','orbMonocle','orbNecklace','orbSuspenders','orbCanvasBag'].includes(style))return false;
    const gold=mat(0xc6a266,{metalness:.55,roughness:.38}),ivory=mat(0xf5e8cf,{roughness:.64});
    const flower=(p,r)=>{
      for(let i=0;i<6;i++){const a=i*turn/6;const petal=mesh(g,new T.SphereGeometry(1,12,8),ivory,p.x+Math.cos(a)*r*.7,p.y+Math.sin(a)*r*.7,p.z,r*.38,r*.53,r*.20);petal.rotation.z=a;}
      mesh(g,new T.SphereGeometry(r*.30,12,8),gold,p.x,p.y,p.z+r*.15);
    };
    if(style==='orbDaisyWreath'){
      for(let i=0;i<7;i++)flower(fitSurface(body,new T.Vector3(),-1.05+i*.35,1.02,.038),.034);
    }else if(style==='orbButterfly'){
      const p=fitSurface(body,new T.Vector3(),-.65,.95,.06);
      for(const s of [-1,1])for(const y of [-1,1]){const wing=mesh(g,new T.SphereGeometry(1,16,10),ivory,p.x+s*.034,p.y+y*.026,p.z,.032,.025,.012);wing.rotation.z=s*y*.4;}
      mesh(g,new T.SphereGeometry(.013,12,8),gold,p.x,p.y,p.z+.018);
    }else if(style==='orbSunhat'||style==='orbFedora'){
      const p=fitSurface(body,new T.Vector3(),-.2,1.42,.055),fabric=mat(style==='orbSunhat'?0xa88cb9:0x3c5c43,{roughness:.88});
      const brim=mesh(g,new T.CylinderGeometry(.21,.21,.018,32),fabric,p.x,p.y,p.z);brim.rotation.z=.17;
      const crown=mesh(g,new T.CylinderGeometry(.115,.145,.12,32),fabric,p.x,p.y+.065,p.z);crown.rotation.z=.17;
      if(style==='orbSunhat')flower(p.clone().add(new T.Vector3(.09,.08,.12)),.033);
    }else if(style==='orbMonocle'){
      const p=fitSurface(body,new T.Vector3(),-.48,.92,.07),ring=mesh(g,new T.TorusGeometry(.068,.007,8,36),gold,p.x,p.y,p.z);ring.rotation.y=-.25;
      frameLine(g,gold,[p.clone().add(new T.Vector3(-.06,-.02,0)),p.clone().add(new T.Vector3(-.13,-.12,-.03)),p.clone().add(new T.Vector3(-.20,-.09,-.09))],.004,false,20);
    }else if(style==='orbNecklace'){
      for(let i=0;i<24;i++){const a=i*turn/24,p=fitSurface(body,new T.Vector3(),a,-.48,.038);mesh(g,new T.SphereGeometry(.013,10,8),i%3?ivory:gold,p.x,p.y,p.z);}
      flower(fitSurface(body,new T.Vector3(),0,-.48,.06),.035);
    }else if(style==='orbSuspenders'){
      const leather=mat(0xb5824d,{roughness:.85});
      for(const s of [-1,1]){const pts=[];for(let i=0;i<=24;i++)pts.push(fitSurface(body,new T.Vector3(),s*.50,1.0-i/24*2.1,.035));frameLine(g,leather,pts,.026,false,32);}
    }else{
      const canvas=mat(0x8c9365,{roughness:.96}),strap=mat(0x686e49,{roughness:.9}),pts=[];
      for(let i=0;i<48;i++){const a=i/48*turn;pts.push(fitSurface(body,new T.Vector3(),a,-.12+.24*Math.sin(a),.035));}
      frameLine(g,strap,pts,.014,true,64);
      const p=fitSurface(body,new T.Vector3(),-.70,-.46,.07),bag=mesh(g,new T.BoxGeometry(.17,.20,.07),canvas,p.x,p.y,p.z);bag.rotation.y=-.4;
      mesh(g,new T.SphereGeometry(.012,12,8),gold,p.x,p.y,p.z+.05);
    }
    return true;
  }
  function commonBrooch(g,body,style,clothing){
    const x=-.17,y=-.20;
    // Find the foremost garment surface under the whole pin, not just the bare shell.
    clothing.updateMatrixWorld(true);
    const ray=new T.Raycaster(),direction=new T.Vector3(0,0,-1);
    let surface=body.front(x,y);
    for(const [dx,dy] of [[0,0],[-.06,0],[.06,0],[0,-.06],[0,.06]]){
      ray.set(new T.Vector3(x+dx,y+dy,3),direction);
      const hit=ray.intersectObject(clothing,true)[0];
      if(hit)surface=Math.max(surface,hit.point.z);
    }
    const z=surface+.025;
    const root=new T.Group();root.position.set(x,y,z);g.add(root);
    const metal=mat(0xc79849,{metalness:.65,roughness:.35});
    const enamel=mat(({pinDaisy:0xf4e9d1,pinStar:0xe4b95c,pinHeart:0xc86b77,pinMoon:0xe2b768,pinNote:0x668aa8,pinLeaf:0x69855f})[style],{metalness:.18,roughness:.4});
    const ball=(px,py,sx,sy,material=enamel,angle=0)=>{
      const part=mesh(root,new T.SphereGeometry(1,20,12),material,px,py,.012);
      part.scale.set(sx,sy,.014);part.rotation.z=angle;return part;
    };
    const shape=new T.Shape();
    if(style==='pinDaisy'){
      for(let i=0;i<8;i++){const a=i*turn/8;ball(Math.sin(a)*.043,Math.cos(a)*.043,.018,.039,enamel,-a);}
      ball(0,0,.024,.024,metal);return;
    }
    if(style==='pinNote'){
      ball(-.027,-.035,.029,.021,enamel,.3);ball(.041,-.019,.029,.021,enamel,.3);
      mesh(root,new T.BoxGeometry(.013,.102,.018),enamel,-.006,.011,.012);
      mesh(root,new T.BoxGeometry(.013,.102,.018),enamel,.062,.027,.012);
      const bar=mesh(root,new T.BoxGeometry(.078,.018,.018),metal,.028,.070,.016);bar.rotation.z=.22;return;
    }
    if(style==='pinStar'){
      for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.036:.079;const px=Math.cos(a)*r,py=Math.sin(a)*r;i?shape.lineTo(px,py):shape.moveTo(px,py);}shape.closePath();
    }else if(style==='pinHeart'){
      shape.moveTo(0,-.070);shape.bezierCurveTo(-.13,.006,-.065,.100,0,.047);shape.bezierCurveTo(.065,.100,.13,.006,0,-.070);
    }else if(style==='pinMoon'){
      shape.moveTo(.045,.070);shape.bezierCurveTo(-.080,.09,-.09,-.09,.045,-.070);shape.bezierCurveTo(-.012,-.042,-.012,.042,.045,.070);
    }else{
      shape.moveTo(-.058,-.057);shape.bezierCurveTo(-.075,.025,-.015,.084,.067,.068);shape.bezierCurveTo(.075,-.008,.018,-.072,-.058,-.057);
    }
    const plate=mesh(root,new T.ExtrudeGeometry(shape,{depth:.015,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2}),enamel,0,0,0);
    if(style==='pinLeaf'){
      const vein=mesh(root,new T.BoxGeometry(.13,.005,.006),metal,0,0,.023);vein.rotation.z=.80;
    }else if(style==='pinStar')ball(0,0,.013,.013,metal);
  }

  function charmNecklace(g,body,style){
    const bell=style==='brassBell',star=style==='nightStar';
    const gold=mat(0xd0a04b,{metalness:.48,roughness:.32});
    const thread=bell?mat(0xaf3341):star?mat(0x33476d):gold;
    const clearance=.008;
    const seat=a=>fitSurface(body,new T.Vector3(),a,-.12-.20*Math.cos(a),clearance);
    const ring=Array.from({length:72},(_,i)=>seat(turn*i/72));
    frameLine(g,thread,ring,bell?.010:.006,true,80);
    const front=seat(0);
    const charm=new T.Group();charm.position.copy(front);charm.position.z+=.012;g.add(charm);
    const bead=(x,y,z,w,h,d,m)=>HouseKit.ell(charm,x,y,z,w,h,d,m);
    const ivory=mat(0xffe6bb);
    if(star){
      for(const angle of [-.72,-.43,-.21,.21,.43,.72]){
        const p=seat(angle);HouseKit.ell(g,p.x,p.y,p.z,.014,.014,.014,ivory);
      }
      const outline=new T.Shape();
      for(let i=0;i<10;i++){
        const a=Math.PI/2+i*Math.PI/5,r=i%2?.029:.063;
        if(i)outline.lineTo(r*Math.cos(a),r*Math.sin(a));else outline.moveTo(0,r);
      }
      outline.closePath();mesh(charm,new T.ExtrudeGeometry(outline,{depth:.013,bevelThickness:.003,bevelSize:.003,bevelSegments:2}),gold,0,-.060,.008);
      bead(0,-.063,.027,.016,.016,.009,ivory);
    }else if(bell){
      bead(0,-.055,.014,.055,.055,.046,gold);
      const lip=new T.Mesh(new T.TorusGeometry(.046,.006,8,36),gold);
      lip.position.set(0,-.069,.014);lip.rotation.x=Math.PI/2;charm.add(lip);
      frameLine(charm,mat(0x754828),[new T.Vector3(-.021,-.065,.055),new T.Vector3(0,-.080,.054),new T.Vector3(.021,-.064,.055)],.003);
      bead(0,-.108,.014,.012,.016,.012,gold);
    }else{
      const red=mat(0xae2740,{roughness:.25}),green=mat(0x506834);
      for(const side of [-1,1]){
        const y=side===1?-.070:-.093;
        frameLine(charm,green,[new T.Vector3(0,0,0),new T.Vector3(side*.014,-.026,.008),new T.Vector3(side*.034,y+.012,.023)],.0045);
        bead(side*.034,y,.026,.034,.035,.03,red);
      }
      bead(.021,-.008,.009,.032,.013,.009,green).rotation.z=.38;
    }
  }

  function shapedCarry(model,body,style){
    if(!/^carry(?:Orb|Tile|Cloud|Pebble|Drop|Badge|Bloom|Star)(?:Bag|Cup|Book|Umbrella|Camera|Bottle|Compass|Bouquet|Music)$/.test(style))return false;
    const bag=style.endsWith('Bag'),colors={orb:0xa47a57,tile:0x715747,cloud:0xa4b5be,pebble:0x86645b,drop:0x678e91,badge:0x785b44,bloom:0xb47d89,star:0xa47c39};
    const base=mat(colors[body.referenceShape]||0x987657,{roughness:.83}),dark=mat(0x5a493b,{roughness:.82}),gold=mat(0xd1b276,{metalness:.42,roughness:.43}),cream=mat(0xe6d9bb,{roughness:.92});
    const points=[];for(let i=0;i<72;i++){const a=i/72*turn;points.push(fitSurface(body,new T.Vector3(),a,-.12+.28*Math.sin(a),.045));}
    frameLine(model,dark,points,.012,true,100);
    const anchor=fitSurface(body,new T.Vector3(),.62,-.49,.08),mount=new T.Group();mount.position.copy(anchor);mount.rotation.y=.62;model.add(mount);
    const put=(geo,material,x,y,z,sx=1,sy=1,sz=1)=>mesh(mount,geo,material,x,y,z,sx,sy,sz);
    if(bag){
      if(['orb','cloud','pebble','drop','bloom','star'].includes(body.referenceShape))put(new T.SphereGeometry(1,24,16),base,0,0,0,.115,.093,.045);
      else put(new T.BoxGeometry(.21,.16,.075),base,0,0,0);
      if(body.referenceShape==='cloud'||body.referenceShape==='bloom')for(let i=0;i<5;i++){const a=i*turn/5;put(new T.SphereGeometry(.034,12,8),base,Math.cos(a)*.075,Math.sin(a)*.058,.012);}
      if(body.referenceShape==='star'){
        const s=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.041:.083;(i?s.lineTo.bind(s):s.moveTo.bind(s))(Math.cos(a)*r,Math.sin(a)*r);}s.closePath();put(new T.ShapeGeometry(s),gold,0,0,.047);
      }else{put(new T.BoxGeometry(.17,.035,.012),dark,0,.025,.045);put(new T.SphereGeometry(.012,12,8),gold,0,.02,.055);}
    }else if(style.endsWith('Book')){put(new T.BoxGeometry(.15,.19,.045),base,0,0,0);put(new T.BoxGeometry(.12,.16,.005),cream,.008,0,.026);
    }else if(style.endsWith('Camera')||style.endsWith('Music')){put(new T.BoxGeometry(.19,.13,.075),base,0,0,0);const lens=put(new T.CylinderGeometry(.038,.038,.018,20),gold,0,0,.046);lens.rotation.x=Math.PI/2;
    }else if(style.endsWith('Compass')){const face=put(new T.CylinderGeometry(.078,.078,.025,24),gold,0,0,0);face.rotation.x=Math.PI/2;const inset=put(new T.CylinderGeometry(.061,.061,.027,24),cream,0,0,.009);inset.rotation.x=Math.PI/2;const needle=put(new T.BoxGeometry(.01,.09,.004),dark,0,0,.027);needle.rotation.z=.65;
    }else if(style.endsWith('Bouquet')){for(let i=0;i<3;i++){const stem=put(new T.CylinderGeometry(.004,.004,.19,8),mat(0x728354),-.035+i*.035,-.025,0);stem.rotation.z=(i-1)*.17;put(new T.SphereGeometry(.027,12,8),i===1?cream:base,-.042+i*.042,.075,.004);}
    }else if(style.endsWith('Umbrella')){const shaft=put(new T.CylinderGeometry(.008,.008,.22,10),dark,0,0,0);shaft.rotation.z=.22;const wrap=put(new T.ConeGeometry(.043,.16,12),base,0,.025,.006);wrap.rotation.z=.22;
    }else{put(new T.CylinderGeometry(.055,.048,.16,20),base,0,0,0);put(new T.CylinderGeometry(.032,.032,.025,16),gold,0,.09,0);if(style.endsWith('Cup'))put(new T.TorusGeometry(.035,.008,8,24),dark,.061,.015,0);}
    return true;
  }
  const makers={
    scarf,glasses,
    clothes,
    hat(model,body,style){
      if(style==='pipedCap'){diy.headwear.baseball(model,body);return;}
      if(style==='pearls' && body.referenceShape==='star'){
        const pearl=mat(0xf3dec1,{roughness:.25,metalness:.05});
        // Follow the actual surface continuously from the front left, around
        // the right side and onto the back of the head.
        for(let i=0;i<16;i++){
          const t=i/15,angle=-1.13+3.10*t,elevation=.88+.13*Math.sin(Math.PI*t);
          const p=body.surface(angle,elevation,new T.Vector3());
          p.addScaledVector(p.clone().normalize(),.024);
          const bead=mesh(model,new T.SphereGeometry(.029,16,12),pearl,p.x,p.y,p.z);
          bead.castShadow=false;
        }
        return;
      }
      const original=body.referenceShape==='star' && window.CabinOutfitModels?.['hat_'+style];
      if(original){
        const specs={roseBow:[.48,-.18,.40,.20],newsboy:[.62,-.10,.45,.18],flowerPin:[.30,.27,.43,.18],
          aviator:[.68,0,.43,.15],pearls:[.60,0,.34,.18],beanie:[.65,0,.46,.12],
          crown:[.39,-.18,.40,.15],baseball:[.65,-.10,.45,.15],flowerBeret:[.58,0,.40,.15]};
        const piece=original.clone(true), [width,x,y,z]=specs[style];
        if(style==='roseBow')piece.rotation.x=Math.PI/2;
        if(style==='pearls')piece.rotation.y=.65;
        piece.updateMatrixWorld(true);
        const bounds=new T.Box3().setFromObject(piece),center=bounds.getCenter(new T.Vector3());
        const size=bounds.getSize(new T.Vector3()),scale=width/size.x;
        piece.scale.setScalar(scale);piece.position.set(x-center.x*scale,y-center.y*scale,z-center.z*scale);
        model.add(piece);return;
      }
      if(diy.headwear[style])diy.headwear[style](model,body);else referenceHat(model,body,style);
    },
    eyes:diy.expression,
    sign(model,body,style,face,name){
      diy.plaque(model,body,style==='name'?name||'Bot':style==='note'?'♫':'小屋',style);
    },
    back(model,body,style){if(style==='littleBackpack')diy.littleBackpack(model,body);else diy.guitarCase(model,body);},
    wings:diy.littleWings,
    carry(model,body,style){
      if(style==='lantern'){diy.lantern(model,body);return;}
      const leather=mat(0x9a6038,{roughness:.75}),strap=mat(0x754327,{roughness:.84});
      const points=[];for(let i=0;i<=36;i++){const a=i/36*turn;points.push(fitSurface(body,new T.Vector3(),a,.12*Math.sin(a)-.18,.035));}
      frameLine(model,strap,points,.018,true,72);
      const p=fitSurface(body,new T.Vector3(),.64,-.46,.065);
      const bag=mesh(model,new T.BoxGeometry(.20,.15,.07),leather,p.x,p.y,p.z);bag.rotation.y=.35;
      softDetail(model,cloth,p.clone().add(new T.Vector3(0,0,.045)),[.016,.016,.01],new T.Color(0xd8b66f));
    },
    effect(model,body,style){
      if(style==='fireflies'){diy.fireflies(model);return;}
      const colors={starlight:0xffdf87,hearts:0xf28da4,notes:0xf4ca7c,petals:0xf3aaba,bubbles:0x9bd8df,leaves:0x94bf79};
      const material=new T.MeshBasicMaterial({color:colors[style],transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false,toneMapped:false});
      let geometry;
      if(style==='starlight'){
        const shape=new T.Shape();for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/2,r=i%2?.32:1;(i?shape.lineTo.bind(shape):shape.moveTo.bind(shape))(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();geometry=new T.ShapeGeometry(shape);
      }else if(style==='hearts'){
        const shape=new T.Shape();shape.moveTo(0,-.8);shape.bezierCurveTo(-1.5,.1,-.95,1.0,0,.42);shape.bezierCurveTo(.95,1,1.5,.1,0,-.8);geometry=new T.ShapeGeometry(shape);
      }else if(style==='notes'){
        const shape=new T.Shape();shape.absellipse(-.25,-.55,.30,.21,0,Math.PI*2,false,0);shape.moveTo(-.02,-.55);shape.lineTo(.12,.72);shape.lineTo(.62,.84);shape.lineTo(.62,.58);shape.lineTo(.15,.45);shape.lineTo(.15,-.55);shape.closePath();geometry=new T.ShapeGeometry(shape);
      }else if(style==='bubbles')geometry=new T.SphereGeometry(1,16,10);
      else geometry=new T.SphereGeometry(1,14,10);
      for(let i=0;i<8;i++){
        const a=i*turn/8+.21,r=.66+(i%3)*.055,particle=new T.Mesh(geometry,material);
        particle.position.set(Math.sin(a)*r,-.18+(i%4)*.19,Math.cos(a)*r);
        const size=.025+(i%3)*.008;
        if(style==='petals'||style==='leaves')particle.scale.set(size*.65,size*1.35,size*.20);
        else particle.scale.setScalar(size);
        particle.userData.effectBaseY=particle.position.y;particle.userData.effectPhase=i*1.37;
        model.add(particle);
      }
    }
  };
  // Whole-character textures contain both fabric and the green shell. Recolour
  // only green pixels so an existing Bot's selected colour is still respected.
  function tintWholeLook(root, tint, animateEyes=false, shellMaterial=null){
    const projected=root.userData.referenceProjection;
    const seamAtlas=root.userData.seamAtlas;
    const sideSwatch=root.userData.sideSwatch;
    const scan=root.userData.smoothScanFace;
    if(tint.getHexString()==='27d875'&&!animateEyes&&!projected&&!scan)return;
    // The texture stores lighting in its original green channel. Scale against
    // that fixed reference, never the target's peak (which turns black into white).
    const referenceGreen=new T.Color(CabinBotArt.palette.green).g;
    const target=tint.clone().multiplyScalar(1/referenceGreen);
    root.traverse(part=>{
      if(!part.isMesh)return;
      const materials=Array.isArray(part.material)?part.material:[part.material];
      const tinted=materials.map(source=>{
        const material=source.clone();
        if(animateEyes){
          // Cloth and the soft shell are non-metallic even in low room light.
          material.metalness=0; material.roughness=.84;
        }
        material.onBeforeCompile=shader=>{
          shader.uniforms.cabinBodyTint={value:target};
          shader.uniforms.cabinBodyColor={value:tint.clone()};
          shader.uniforms.cabinShellFinish={value:new T.Vector3(shellMaterial?.roughness??.39,shellMaterial?.emissiveIntensity??.22,(shellMaterial?.envMapIntensity??.46)/(material.envMapIntensity||1))};
          shader.uniforms.cabinNativeGreen={value:tint.getHexString()==='27d875'?1:0};
          shader.uniforms.cabinBlink={value:0};
          if(sideSwatch){
            shader.uniforms.cabinSideSwatch={value:new T.Vector4(...sideSwatch)};
            shader.uniforms.cabinSideNeck={value:root.userData.sideNeck};
          }
          material.userData.cabinBlink=shader.uniforms.cabinBlink;
          shader.vertexShader=shader.vertexShader.replace('#include <common>',
            '#include <common>\nvarying vec3 cabinWholePos;');
          shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\ncabinWholePos = position;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
            '#include <common>\nuniform vec3 cabinBodyTint;\nuniform vec3 cabinBodyColor;\nuniform vec3 cabinShellFinish;\nuniform float cabinNativeGreen;\nuniform float cabinBlink;\nvarying vec3 cabinWholePos;'+(sideSwatch?'\nuniform vec4 cabinSideSwatch;\nuniform float cabinSideNeck;':''));
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
            (seamAtlas?`#ifdef USE_MAP
              float cabinU = clamp(vMapUv.x - step(0.5,vMapUv.x)*0.5,0.00064,0.49936);
              vec4 cabinFront = texture2D(map,vec2(cabinU,vMapUv.y));
              vec4 cabinRear = texture2D(map,vec2(cabinU+0.5,vMapUv.y));
              diffuseColor *= mix(cabinRear,cabinFront,smoothstep(-0.18,0.18,cabinWholePos.z));
              ${sideSwatch?`vec2 cabinRepeat = vec2(atan(cabinWholePos.z,abs(cabinWholePos.x))*0.46,-cabinWholePos.y)*6.0;
              cabinRepeat = 1.0-abs(mod(cabinRepeat,2.0)-1.0);
              vec3 cabinSide = texture2D(map,cabinSideSwatch.xy+cabinRepeat*cabinSideSwatch.zw).rgb;
              float cabinNeck = smoothstep(cabinSideNeck-0.006,cabinSideNeck+0.006,cabinWholePos.y);
              vec3 cabinSkin = texture2D(map,vec2(0.139,0.278)).rgb;
              cabinSide = mix(cabinSide,cabinSkin,cabinNeck);
              ${root.userData.sideGoldTrim?'cabinSide = mix(cabinSide,vec3(0.78,0.46,0.12),1.0-smoothstep(0.002,0.006,abs(cabinWholePos.y-cabinSideNeck+0.004)));':''}
              diffuseColor.rgb = mix(diffuseColor.rgb,cabinSide,1.0-smoothstep(0.045,0.28,abs(cabinWholePos.z)));`:''}
            #endif\n`:'#include <map_fragment>\n')+'float cabinGreen = smoothstep(0.02, 0.12, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));\nvec3 cabinTinted = cabinBodyTint * diffuseColor.g;\ndiffuseColor.rgb = mix(diffuseColor.rgb, cabinTinted, cabinGreen * (1.0-cabinNativeGreen));'+
            (animateEyes?'\nvec2 eyePos = cabinWholePos.xy - (cabinWholePos.x < 0.11 ? vec2(-0.025,0.12) : vec2(0.25,0.21));\nfloat eyeShape = length(vec2((eyePos.x+eyePos.y*0.40)/0.15,eyePos.y/0.20));\nfloat eyelid = (1.0-smoothstep(0.85,1.05,eyeShape))*step(0.0,cabinWholePos.z)*cabinBlink;\nfloat line = (1.0-smoothstep(0.012,0.026,abs(eyePos.y)))*(1.0-smoothstep(0.07,0.11,abs(eyePos.x)));\nvec3 closedEye = mix(cabinBodyTint*0.38,vec3(0.95),line);\ndiffuseColor.rgb = mix(diffuseColor.rgb,closedEye,eyelid);':'') );
          // Clothing needs its baked-light boost; exposed skin should use the
          // same finish and environment response as the undressed Bot.
          shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,cabinShellFinish.x,cabinGreen);');
          shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',
            '#include <lights_fragment_maps>\niblIrradiance *= mix(1.0,cabinShellFinish.z,cabinGreen);\nradiance *= mix(1.0,cabinShellFinish.z,cabinGreen);');
          if(scan && source.normalMap)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\nnormal = normalize(mix(normal,nonPerturbedNormal,cabinGreen));');
          if(projected||animateEyes)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance += mix(diffuseColor.rgb * '+(projected?'0.48':'0.24')+', cabinBodyColor * cabinShellFinish.y, cabinGreen);');
        };
        material.customProgramCacheKey=()=>[animateEyes,projected,!!(scan&&source.normalMap),seamAtlas?'seam-v2':'',!!sideSwatch,!!root.userData.sideGoldTrim].join('/');
        return material;
      });
      part.material=Array.isArray(part.material)?tinted:tinted[0];
    });
  }
  // Intersect a viewing ray with the same radial mesh used in the single-view GLB.
  function clothedSurface(body,profile){
    const radii=profile.fitRadii,depth=profile.fitDepth;
    const radius=(x,y,table=radii)=>{
      const t=((Math.atan2(-y,x)/(2*Math.PI)+1)%1)*radii.length,i=Math.floor(t);
      return lerp(table[i],table[(i+1)%table.length],t-i);
    };
    if(profile.fitCoreRadii){
      // Match the smoothed rings in the GLB when placing pins and straps.
      const section=(x,y)=>{
        const edge=radius(x,y),core=radius(x,y,profile.fitCoreRadii);
        const power=Math.min(8,.82*edge/Math.max(core-edge,1e-6));
        return t=>t*(core+(edge-core)*t**power);
      };
      const solve=test=>{
        let lo=0,hi=1;
        for(let i=0;i<17;i++){const t=(lo+hi)/2;if(test(t))hi=t;else lo=t;}
        return (lo+hi)/2;
      };
      const height=t=>depth*Math.sqrt(1-t*t);
      return {...body,fitRadii:radii,front:(x,y)=>{
        const distance=Math.hypot(x,y),cross=section(x,y);
        return distance>=cross(1)?0:height(solve(t=>cross(t)>=distance));
      },surface:(a,e,p)=>{
        p.set(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a));
        const xy=Math.hypot(p.x,p.y),z=Math.abs(p.z),cross=section(p.x,p.y);
        const t=solve(r=>cross(r)*z>=height(r)*xy);
        return p.multiplyScalar(xy>.001?cross(t)/xy:height(t)/z);
      }};
    }
    return {...body,fitRadii:radii,
      front:(x,y)=>depth*Math.sqrt(Math.max(0,1-(x*x+y*y)/radius(x,y)**2)),
      surface:(a,e,p)=>{
        p.set(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a));
        return p.multiplyScalar(1/Math.hypot(Math.hypot(p.x,p.y)/radius(p.x,p.y),p.z/depth));
      }
    };
  }
  // Interpolate horizontal sections of the actual dressed mesh, including its back.
  // The same radius table serves chains, ribbons and the cords of hanging signs.
  const neckSections=new WeakMap(), neckCollars=new WeakMap();
  let neckMannequin;
  function neckSection(root){
    const key=root.isMesh?root.geometry:root;
    if(neckSections.has(key))return neckSections.get(key);
    const cols=96,rows=65,low=-.52,step=.0125,table=new Float32Array(cols*rows);
    root.updateWorldMatrix(true,true);
    const inv=root.matrixWorld.clone().invert();
    root.traverse(m=>{
      if(!m.isMesh)return;
      const matrix=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld);
      const p=m.geometry.attributes.position,index=m.geometry.index,v=new T.Vector3(),coords=[];
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(matrix);
        coords.push([Math.atan2(v.x,v.z)*cols/turn,(v.y-low)/step,Math.hypot(v.x,v.z)]);
      }
      const n=index?index.count:p.count;
      for(let i=0;i<n;i+=3){
        const a=coords[index?index.getX(i):i],b=coords[index?index.getX(i+1):i+1],c=coords[index?index.getX(i+2):i+2];
        const ay=a[1],by=b[1],cy=c[1],top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(rows-1,Math.floor(Math.max(ay,by,cy)));
        if(top>bottom)continue;
        const ax=a[0],bx=b[0]+cols*Math.round((ax-b[0])/cols),cx=c[0]+cols*Math.round((ax-c[0])/cols);
        const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
        if(Math.abs(det)<1e-8)continue;
        for(let y=top;y<=bottom;y++)for(let x=Math.ceil(Math.min(ax,bx,cx));x<=Math.floor(Math.max(ax,bx,cx));x++){
          const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det,w=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det;
          if(Math.min(u,w,1-u-w)<-.00001)continue;
          const k=y*cols+(x+cols)%cols;
          table[k]=Math.max(table[k],u*a[2]+w*b[2]+(1-u-w)*c[2]);
        }
      }
    });
    function radius(angle,height){
      const x=(angle/turn+1)%1*cols,y=clamp((height-low)/step,0,rows-1.001);
      const i=Math.floor(x),j=Math.floor(y),k=(i+1)%cols;
      return lerp(lerp(table[j*cols+i],table[j*cols+k],x-i),lerp(table[(j+1)*cols+i],table[(j+1)*cols+k],x-i),y-j);
    }
    neckSections.set(key,radius);return radius;
  }
  function neckLevels(body,whole,garment){
    if(whole&&neckCollars.has(whole))return neckCollars.get(whole);
    const face=whole&&window.CabinFaceProfiles?.[whole.userData.faceAsset];
    const bottom=face?Math.min(...face.eyes.map(eye=>eye[1]-face.size*.55)):
      Math.min(...body.eyes.map(eye=>new T.Box3().setFromBufferAttribute(eye.geometry.attributes.position).min.y));
    const limit=bottom-.035;
    let center=Math.min(limit,-.08);
    if(garment)center=Math.min(limit,new T.Box3().setFromObject(garment).max.y-.055);
    const levels=[center,center,center];
    // Registered wardrobe atlases use 319 pixels per model unit on the front.
    // Read the green-to-fabric transition in three columns before body recoloring.
    if(whole?.userData.seamAtlas){
      const mesh=whole.children.find(o=>o.isMesh),map=mesh?.material?.map,image=map?.image;
      if(image){
        const p=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
        let i=0;while(i<p.count&&p.getZ(i)<=0)i++;
        if(i<p.count){
          const ox=uv.getX(i)*image.width-p.getX(i)*319-.5,oy=uv.getY(i)*image.height+p.getY(i)*319-.5;
          const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
          const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
          const pixels=ctx.getImageData(0,0,c.width,c.height).data;
          for(const [j,x] of [-.31,0,.31].entries()){
            const streak=8;let green=0;
            for(let y=Math.round(oy+.29*319);y>=oy-.15*319;y--){
              const k=(y*c.width+Math.round(ox+x*319))*4;
              green=pixels[k+1]>pixels[k]+32&&pixels[k+1]>pixels[k+2]+22?green+1:0;
              if(green===streak){levels[j]=clamp((oy-y-streak+1)/319+.014,-.26,j===1?limit:.11);break;}
            }
          }
        }
      }
    }
    if(whole)neckCollars.set(whole,levels);
    return levels;
  }
  function fitNeckItem(model,body,whole,garment,style,slot){
    const mannequin=neckMannequin,source=neckSection(mannequin.shell);
    const shell=neckSection(whole||body.shell),clothes=garment&&neckSection(garment);
    const levels=neckLevels(body,whole,garment);
    const seats={gardenLace:0,orbNecklace:0,gardenBowtie:0,plaidBow:-.28,sharedBeanTie:-.21,ovalTie:-.21,
      sharedChiffon:-.155,moonChoker:-.21,pineFringe:-.21,studioScarf:-.18,ovalTartan:-.18,knit:-.19,stripe:-.19,kerchief:-.16,laceScarf:-.19};
    const charm=Object.hasOwn(CabinOutfit.commonAccessories.scarf,style);
    const p=new T.Vector3();model.updateMatrixWorld(true);
    model.traverse(m=>{
      if(!m.isMesh)return;
      const geometry=m.geometry.clone(),pos=geometry.attributes.position,inv=m.matrixWorld.clone().invert();
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
        const a=Math.atan2(p.x,p.z),side=Math.sin(a),front=Math.cos(a);
        const seat=charm?-.49*Math.sin(.12+.20*front):slot==='sign'?-.065:style==='studioPearls'?-.49*Math.sin(.26+.10*front):seats[style]??-.17;
        const collar=lerp(levels[1],levels[side<0?0:2],Math.abs(side))+.018*Math.max(0,-front);
        const y=collar+(p.y-seat)*(slot==='sign'?.90:.85);
        const relief=Math.hypot(p.x,p.z)-source(a,p.y);
        const r=Math.max(shell(a,y),clothes?clothes(a,y):0)+.004+Math.max(-.002,relief*.86);
        p.set(Math.sin(a)*r,y,Math.cos(a)*r).applyMatrix4(inv);pos.setXYZ(i,p.x,p.y,p.z);
      }
      geometry.computeVertexNormals();geometry.computeBoundingSphere();geometry.computeBoundingBox();m.geometry=geometry;
    });
  }
  function build(shape,body,outfit,name='') {
    outfit=normalize(outfit,shape);
    const group=new T.Group();
    body.referenceShape=shape;
    body.wardrobeStyle=outfit.clothes;
    const slot=wholeSlot(shape,outfit);
    const whole=slot&&window.CabinWholeLooks[shape][outfit[slot]];
    const wearer=whole?.userData.fitRadii?clothedSurface(body,whole.userData):body;
    const eyeAnchors=whole&&window.CabinFaceProfiles?.[whole.userData.faceAsset];
    let profile=null;
    if (whole) {
      group.userData.wholeLook=true;
      const model=whole.clone(true);
      const candidate=window.CabinFaceProfiles?.[whole.userData.faceAsset];
      if(outfit.eyes!=='none'||candidate?.capsules){
        if(window.CabinExpressions?.clearBakedEyes(model,candidate))profile=candidate;
      }
      group.userData.bakedBlink=!profile&&shape==='star'&&outfit.clothes==='pinkGingham';
      tintWholeLook(model,body.shell.material.color,group.userData.bakedBlink,body.shell.material);
      group.add(model);
    }
    for(const key of categories){
      const style=outfit[key];
      if(whole && (style===whole.userData.includedAccessory||key===slot||(key==='eyes'&&!profile)||integratedLook(shape,style)))continue;
      if((style==='tartanScarf'||style==='navyBow')&&!window.CabinWholeLooks?.[shape]?.[style])continue;
      if(shape!=='bloom'&&CabinOutfit.exclusiveToBloom(key,style))continue;
      if(key==='clothes'&&style!=='none'&&!CabinOutfit.available(shape,key,style))continue;
      if((style==='none'&&!(key==='eyes'&&profile?.capsules))||(key==='eyes'&&style==='wink'&&!profile))continue;
      let variant='';
      if(key==='eyes'&&profile)variant=whole.userData.faceAsset;
      if(key==='glasses')variant=(whole?.userData.faceAsset||shape)+'/'+outfit.eyes;
      if(key==='hat'||key==='wings')variant=whole?.userData.faceAsset||outfit.clothes;
      const neck=(key==='scarf'&&style!=='orbSuspenders')||key==='sign';
      if(neck&&!neckMannequin){
        neckMannequin=CabinBotArt.make(new T.Group(),'orb');
        neckMannequin.referenceShape='orb';neckMannequin.wardrobeStyle='none';
      }
      const makerBody=neck?neckMannequin:body, fittedBody=neck?neckMannequin:wearer;
      if(key==='sign'&&style==='name')variant=name;
      if(key==='carry')variant=body.shell.material.color.getHexString();
      // Neck jewellery and brooches sit on top of the chosen garment, so their
      // fitted template must not be reused from the undressed thumbnail.
      const commonPin=key==='pin'&&style.startsWith('pin');
      const commonTrinket=commonPin||Object.hasOwn(CabinOutfit.commonAccessories.scarf,style)||Object.hasOwn(CabinOutfit.commonAccessories.sign,style);
      const garmentFit=neck?(whole?.userData.faceAsset||outfit.clothes):(key==='carry'&&style.startsWith('carry'))?(whole?.userData.faceAsset||outfit.clothes):commonTrinket?(whole?.userData.faceAsset||outfit.clothes):
        (wearer!==body&&CabinSharedWear.styles.has(style))||(style?.startsWith('studio')&&['scarf','pin'].includes(key))?outfit.clothes:'';
      const id=JSON.stringify([shape,key,style,variant,garmentFit]);
      if(!templates.has(id)){
        if(!profileCache.has(shape))profileCache.set(shape,faceProfile(body));
        const model=new T.Group();
        if(key==='eyes'&&window.CabinExpressions&&(profile||!['curious','happy'].includes(style)))CabinExpressions.make(model,body,style,profile);
        else if(commonTrinket){
          if(commonPin)commonBrooch(model,wearer,style,group);
          else if(key==='scarf')charmNecklace(model,fittedBody,style);
          else diy.plaque(model,fittedBody,'',style);
        }
        else if(key==='glasses'){
          const fitKey='glasses/'+(whole?.userData.faceAsset||shape)+'/'+outfit.eyes;
          if(!profileCache.has(fitKey)){
            const baseKey='glasses-base/'+(whole?.userData.faceAsset||shape);
            if(!profileCache.has(baseKey))profileCache.set(baseKey,eyeAnchors?dressedFaceProfile(eyeAnchors,whole):profileCache.get(shape));
            const base=profileCache.get(baseKey);
            profileCache.set(fitKey,expressionFaceProfile(body,profile?outfit.eyes:whole?'none':outfit.eyes,profile,base));
          }
          const face=profileCache.get(fitKey);
          makers.glasses(model,spectaclesSurface(wearer,eyeAnchors,whole),style,face);
          model.userData.expression=outfit.eyes;
          model.userData.eyeFit=face.outlines.map(o=>({center:[face.axis.x*o.center.x+face.up.x*o.center.y,face.axis.y*o.center.x+face.up.y*o.center.y],size:o.size.toArray()}));
        }
        else if(key==='wings'&&window.CabinWings?.make(model,body,whole,style)){}
        else if(key==='hat'){
          if(window.CabinHatFit?.make(model,body,whole,style)){}
          else if(window.CabinSharedWear?.styles.has(style))CabinSharedWear.make(model,body,style);
          else if(!window.CabinDropCollection?.build(model,body,key,style))makers.hat(model,body,style);
        }
        else if(window.CabinOutfitModels?.['wear_'+style]&&CabinSharedWear.styles.has(style))CabinSharedWear.make(model,fittedBody,style);
        else if(key==='carry'&&shapedCarry(model,wearer,style)){}
        else if(sphereCollectionAccessory(model,fittedBody,style)){}
        else if(window.CabinDropCollection?.build(model,makerBody,key,style)){} // Separately modelled waterdrop collection.
        else if(window.CabinSharedWear?.styles.has(style))CabinSharedWear.make(model,fittedBody,style);

        else makers[key]?.(model,makerBody,style,profileCache.get(shape),name);
        if(neck)fitNeckItem(model,body,whole,group.getObjectByName('clothes'),style,key);
        if(key==='hat'){window.CabinHatFit?.fit(model,body,whole,style);window.CabinHatFit?.clearance(model,body,whole);}
        model.traverse(o=>{if(o.isMesh)o.castShadow=false;});
        if(key!=='eyes'&&key!=='effect'&&!(shape==='star'&&((key==='clothes'&&(window.CabinOutfitModels?.[style]||window.CabinOutfitModels?.[style+'Fitted']))||(key==='hat'&&window.CabinOutfitModels?.['hat_'+style]))))batch(model);
        templates.set(id,model);
        if(templates.size>256)templates.delete(templates.keys().next().value);
      }
      const item=templates.get(id).clone(true);
      item.name=key;group.add(item);
    }
    return group;
  }

  const obscuresEyes=style=>Boolean(glassesStyles[style]?.lens);

  function poseEyes(eyes,expression,style,blink,wink=blink,covered=false,wholeLook=null){
    if(wholeLook?.userData.bakedBlink)wholeLook.traverse(part=>{
      if(!part.isMesh)return;
      for(const material of Array.isArray(part.material)?part.material:[part.material]){
        if(material.userData.cabinBlink)material.userData.cabinBlink.value=blink;
      }
    });
    const standard=style==='none'||style==='wink'||!style;
    eyes.forEach((eye,index)=>{
      eye.visible=standard&&!covered&&!wholeLook?.userData.wholeLook;
      eye.morphTargetInfluences[0]=blink;
      if(style==='wink')eye.morphTargetInfluences[0]=index===0?wink:blink*(1-wink);
    });
    if(expression){
      expression.visible=!covered;
      expression.children.forEach(eye=>{
        if(eye.morphTargetInfluences)eye.morphTargetInfluences[0]=blink;
        else eye.scale.y=1-.82*blink;
      });
    }
  }

  let preview, detailedPreview;
  function previewResources(size=176) {
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    const target=new T.WebGLRenderTarget(size,size,{samples:4});
    const pixels=new Uint8Array(size*size*4),container=new T.Group();
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d'),output=ctx.createImageData(size,size);
    const sun=new T.DirectionalLight(0xffefd6,1.45);sun.position.set(-3,4,5);
    const rim=new T.DirectionalLight(0xbddeff,.6);rim.position.set(2,2,-4);
    scene.add(container,sun,rim,new T.HemisphereLight(0xf8ffee,0xa49a82,1.20));
    const gamma=Uint8Array.from({length:256},(_,i)=>{
      const linear=i/255;
      return Math.round(255*(linear<=.0031308?12.92*linear:1.055*linear**(1/2.4)-.055));
    });
    return {size,scene,camera,target,pixels,container,ctx,output,gamma};
  }

  function portrait(shape,tint,raw,name='',rear=false,renderer=window.Cabin?.renderer,yaw=null) {
    const outfit=normalize(raw,shape),styles=Object.values(outfit);
    if(!renderer||styles.every(style=>style==='none'))return CabinBotArt.portrait(shape,tint);
    const key=JSON.stringify([shape,tint,styles,outfit.sign==='name'?name:'',rear,yaw]);
    if(portraits.has(key))return portraits.get(key);
    const resources=outfit.eyes!=='none'||wholeSlot(shape,outfit)||(shape==='drop'&&window.CabinDropTailoring?.ids.includes(outfit.clothes))
      ? (detailedPreview??=previewResources(384)) : (preview??=previewResources());
    const {size,scene,camera,target,pixels,container,ctx,output,gamma}=resources;
    container.clear();
    const body=CabinBotArt.make(container,shape,tint);
    const model=build(shape,body,outfit,name);
    container.add(model);
    body.shell.visible=!model.userData.wholeLook;
    poseEyes(body.eyes,model.getObjectByName('eyes'),outfit.eyes,0,1,obscuresEyes(outfit.glasses),model);
    const bounds=new T.Box3().setFromObject(container),center=bounds.getCenter(new T.Vector3());
    const extent=bounds.getSize(new T.Vector3()),half=Math.max(extent.y,extent.x)*.608;
    camera.left=camera.bottom=-half;camera.right=camera.top=half;
    // The star reference and its outfits are designed for a straight-on view.
    // A tilted preview stretches the outline and hides clothing details.
    camera.position.copy(center).add(yaw!==null ? new T.Vector3(3*Math.sin(yaw),0,3*Math.cos(yaw)) : (shape==='star'||model.userData.wholeLook) ? new T.Vector3(0,0,rear?-3:3) : new T.Vector3(.74,.36,rear?-3:3));camera.lookAt(center);camera.updateProjectionMatrix();

    const oldTarget=renderer.getRenderTarget(),oldColor=renderer.getClearColor(new T.Color()),oldAlpha=renderer.getClearAlpha();
    const shadowPending=renderer.shadowMap.needsUpdate;
    try{
      renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.shadowMap.needsUpdate=false;
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
    }finally{
      renderer.setRenderTarget(oldTarget);renderer.setClearColor(oldColor,oldAlpha);renderer.shadowMap.needsUpdate=shadowPending;
      container.clear();
    }
    for(let row=0;row<size;row++)for(let col=0;col<size;col++){
      const src=((size-row-1)*size+col)*4,dst=(row*size+col)*4,alpha=pixels[src+3];
      output.data[dst+3]=alpha;
      if(!alpha)continue;
      for(let channel=0;channel<3;channel++){
        output.data[dst+channel]=gamma[Math.min(255,Math.round(pixels[src+channel]*255/alpha))];
      }
    }
    ctx.putImageData(output,0,0);
    const url=ctx.canvas.toDataURL();
    if(portraits.size>=48)portraits.delete(portraits.keys().next().value);
    portraits.set(key,url);
    return url;
  }
  return {options,normalize,build,portrait,poseEyes,obscuresEyes,mountOutfitControls,invalidateModels(){templates.clear();portraits.clear();profileCache.clear();}};
})();
