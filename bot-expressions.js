// Transparent eye artwork is drawn once per style, then fitted to the actual face.
window.CabinExpressions=(()=>{
  const T=THREE,textures=new Map(),cleanMaps=new WeakMap();

  const ink='#29443f',ivory='#fff8e6';
  function artwork(style,right){
    const key=style+Number(right);if(textures.has(key))return textures.get(key);
    const playful=Object.hasOwn(CabinOutfit.playfulEyes,style);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=playful?512:192;
    const c=canvas.getContext('2d');c.scale(canvas.width/128,canvas.height/128);c.lineJoin='round';c.lineCap='round';
    if(!playful){c.translate(64,64);c.scale(1.32,1.32);c.translate(-64,-64);}
    function draw(path,fill,line=ink,width=4){
      c.beginPath();path();
      if(fill){c.fillStyle=fill;c.fill();}
      if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
    }
    const oval=(x,y,rx,ry,fill,line=null,width=3)=>draw(()=>c.ellipse(x,y,rx,ry,0,0,2*Math.PI),fill,line,width);
    const line=(points,col,width)=>draw(()=>{c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);},null,col,width);
    const curve=(a,b,d,col,width)=>draw(()=>{c.moveTo(...a);c.quadraticCurveTo(...b,...d);},null,col,width);
    if(playful){
      // Clip the moving pupil at the ivory rim or lid, as in the six approved faces.
      const cocoa='#382322';
      c.save();c.translate(64,66);c.rotate(-.38);c.translate(-64,-66);
      c.beginPath();c.ellipse(64,66,44,53,0,0,2*Math.PI);c.clip();
      const lid=(!right&&(style==='smirkEyes'||style==='dozeEyes'));
      if(lid){
        c.beginPath();c.moveTo(0,58);c.lineTo(128,80);c.lineTo(128,128);c.lineTo(0,128);c.closePath();c.clip();
      }
      c.fillStyle=ivory;c.fillRect(0,0,128,128);
      const pupils={
        peekEyes:[35,64,20,28],crossEyes:[right?33:94,66,18,23],pleadEyes:[64,65,36,39],
        stunnedEyes:[right?62:69,70,4,4],smirkEyes:[right?83:77,right?45:71,17,24],
        dozeEyes:[right?78:64,right?22:71,right?17:24,22]
      };
      const [x,y,rx,ry]=pupils[style];oval(x,y,rx,ry,cocoa);
      if(style!=='stunnedEyes'&&(!lid||style==='smirkEyes'))oval(x-rx*.35,y-ry*.42,rx*.22,ry*.18,'#fff');
      if(style==='pleadEyes')oval(x+6,y+2,4,4,'#fff');
      if(lid)line([[0,58],[128,80]],cocoa,5);
      if(style==='peekEyes'&&right){
        // The lifted lower lid exposes the underlying shell.
        c.globalCompositeOperation='destination-out';oval(86,123,40,28,'#000');
      }
      c.restore();
      if(style==='pleadEyes'){
        const x=right?96:46;oval(x,109,8,10,'#8ce1fa','#3496bb',2.5);oval(x-2,105,2.8,3.5,'#fff');
      }
      if(style==='smirkEyes'&&right)curve([37,21],[53,1],[79,13],cocoa,6);
      if(style==='dozeEyes'&&right)line([[86,12],[101,10],[90,24],[105,22]],cocoa,4);
    }else switch(style){
      case 'heartEyes':
        draw(()=>{c.moveTo(64,97);c.bezierCurveTo(52,88,20,68,23,47);c.bezierCurveTo(25,26,53,23,64,44);c.bezierCurveTo(79,22,103,28,105,47);c.bezierCurveTo(107,64,85,85,64,97);},'#ff789d');curve([33,48],[35,38],[45,38],'#fff2e6',5);break;
      case 'starEyes':
        draw(()=>{for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2+(right?.10:-.10),r=i%2?19:41;const xy=[64+r*Math.cos(a),63+r*Math.sin(a)];i?c.lineTo(...xy):c.moveTo(...xy);}c.closePath();},'#ffd064');oval(55,53,5,7,ivory);break;
      case 'blushEyes':
        curve([34,69],[61,37],[88,63],ink,15);curve([34,67],[61,37],[88,61],ivory,7);
        for(let i=0;i<3;i++){const x=(right?70:25)+10*i;line([[x,89],[x+6,78]],'#ff8e9d',6);}break;
      case 'sleepyEyes':
        draw(()=>{c.moveTo(25,62);c.quadraticCurveTo(59,66,103,54);c.quadraticCurveTo(90,90,63,88);c.quadraticCurveTo(37,87,25,62);},'#e1d1fb');
        curve([25,61],[59,66],[103,53],ink,7);oval(67,72,7,5,'#514369');break;
      case 'boldEyes':{
        const a=right?[27,54]:[26,35],b=right?[97,32]:[97,54];
        line([a,b],ink,11);line([a,b],'#f9d479',4);
        draw(()=>{c.moveTo(28,63);c.lineTo(95,60);c.quadraticCurveTo(83,87,58,87);c.quadraticCurveTo(39,87,28,63);},ivory);oval(right?54:70,70,8,10,ink);break;}
      case 'surpriseEyes':
        oval(65,65,right?28:31,right?37:40,ivory,ink,5);oval(65,66,15,20,'#384d68');oval(60,58,5,6,'#fff');oval(71,72,2.5,3,'#d7edff');break;
      case 'spiralEyes':{
        const pts=[];for(let i=0;i<=90;i++){const t=i/90,a=t*3.85*Math.PI*(right?-1:1),r=2+32*t;pts.push([64+Math.cos(a)*r,64+Math.sin(a)*r]);}
        line(pts,ink,13);line(pts,'#d9bcff',7);break;}
      case 'pixelEyes':
        c.fillStyle=ink;c.fillRect(24,42,73,42);c.fillRect(97,53,8,20);c.fillStyle='#d4eadb';c.fillRect(30,48,61,30);c.fillStyle='#344a47';c.fillRect(35,53,51,20);c.fillStyle='#ff9b72';c.fillRect(38,55,10,16);break;
      case 'wink':
        if(right){draw(()=>c.roundRect(47,32,32,62,16),ivory,null);}
        else curve([29,69],[60,50],[94,65],ivory,10);break;
      case 'curious':oval(64,right?52:68,right?18:26,right?18:26,ivory);break;
      case 'happy':curve([31,72],[61,32],[98,66],ivory,12);break;
    }
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide});
    textures.set(key,material);return material;
  }

  // Remove the photographed eyes from a private texture before placing
  // the opaque capsules or expression artwork on the shell.
  let repairs;
  const ready=new Promise(resolve=>{
    const image=new Image();image.onload=()=>{repairs=image;resolve();};image.onerror=()=>resolve();
    image.src=window.CabinSurfaceImages?.['wardrobe-eye-repairs.webp']||'textures/wardrobe-eye-repairs.webp';
  });
  function clearBakedEyes(root,profile){
    if(!repairs||!profile)return false;
    root.traverse(part=>{
      if(!part.isMesh)return;
      const clean=source=>{
        const texture=source.map;if(!texture)return source;
        let map=cleanMaps.get(texture);
        if(!map){
          const surface=document.createElement('canvas');surface.width=texture.image.width;surface.height=texture.image.height;
          const ctx=surface.getContext('2d');ctx.drawImage(texture.image,0,0);
          for(const [sx,sy,w,h,x,y] of profile.patches)ctx.drawImage(repairs,sx,sy,w,h,x,y,w,h);
          map=texture.clone();map.source=new T.Source(surface);map.needsUpdate=true;cleanMaps.set(texture,map);
        }
        const m=source.clone();m.map=map;if(m.emissiveMap===texture)m.emissiveMap=map;return m;
      };
      part.material=Array.isArray(part.material)?part.material.map(clean):clean(part.material);
    });return true;
  }

  // On scanned characters the two eye anchors may sit at different heights
  // and depths from the undecorated body. Interpolate the calibrated surface.
  function scannedDepth(eye,size,x,y){
    const [cx,cy,grid]=eye,r=size*.77,n=Math.sqrt(grid.length);
    const sample=d=>T.MathUtils.clamp((d/r+1)*.5*(n-1),0,n-1.00001);
    const fx=sample(x-cx),fy=sample(y-cy),i=Math.floor(fx),j=Math.floor(fy);
    const row=k=>T.MathUtils.lerp(grid[k*n+i],grid[k*n+i+1],fx-i);
    return T.MathUtils.lerp(row(j),row(j+1),fy-j)/10000;
  }
  function make(parent,body,style,profile=null){
    const centers=profile?profile.eyes:body.eyes.map(eye=>{
      eye.geometry.computeBoundingBox();const c=eye.geometry.boundingBox.getCenter(new T.Vector3());return [c.x,c.y];
    });
    const size=profile?.size??T.MathUtils.clamp(Math.hypot(centers[1][0]-centers[0][0],centers[1][1]-centers[0][1])*.82,.125,.19);
    const playful=Object.hasOwn(CabinOutfit.playfulEyes,style);
    centers.forEach((eye,index)=>{
      if(style==='none' && profile?.capsules){
        const [width,height,ax,ay]=profile.capsules[index], [cx,cy]=eye;
        const radius=width/2, stem=Math.max(0,(height-width)/2);
        const points=[],shut=[],triangles=[],rim=[];
        // A round shell curves away rapidly at the outer eye. Lay its capsule
        // along the tangent plane so turning the head keeps the sides even.
        const across=new T.Vector3(-ay,ax,0),along=new T.Vector3(ax,ay,0);
        const normal=new T.Vector3(0,0,1);
        const round=body.referenceShape==='orb';
        if(round){
          const h=.012,depth=(x,y)=>scannedDepth(eye,size,x,y);
          const gx=(depth(cx+h,cy)-depth(cx-h,cy))/(2*h);
          const gy=(depth(cx,cy+h)-depth(cx,cy-h))/(2*h);
          normal.set(-gx,-gy,1).normalize();
          along.z=ax*gx+ay*gy;along.normalize();
          across.crossVectors(normal,along).normalize();
          across.multiplyScalar(Math.min(1.15,1/Math.hypot(across.x,across.y)));
          along.multiplyScalar(Math.min(1.15,1/Math.hypot(along.x,along.y)));
        }
        // Subdivide both straight edges too. Their projected depth changes
        // along the cheek, especially on the outer eye of a round Bot.
        for(const end of [1,-1]){
          for(let j=0;j<=32;j++){
            const angle=(end===1?0:Math.PI)+Math.PI*j/32;
            rim.push([radius*Math.cos(angle),end*stem+radius*Math.sin(angle)]);
          }
          for(let j=1;j<12;j++)rim.push([-end*radius,end*stem*(1-j/6)]);
        }
        const steps=rim.length;
        function vertex(u,v){
          const sag=round?(u*u+v*v)/(2*body.depth):0;
          const x=cx+across.x*u+along.x*v-normal.x*sag;
          const y=cy+across.y*u+along.y*v-normal.y*sag,closedY=cy+.12*(y-cy);
          points.push(x,y,scannedDepth(eye,size,x,y)+.009);
          shut.push(x,closedY,scannedDepth(eye,size,x,closedY)+.009);
        }
        vertex(0,0);
        for(let ring=1;ring<=6;ring++){
          for(let j=0;j<steps;j++){
            const [u,v]=rim[j],t=ring/6;
            vertex(t*u,t*v);
            const a=1+(ring-1)*steps+j,b=1+(ring-1)*steps+(j+1)%steps;
            if(ring===1)triangles.push(0,b,a);
            else triangles.push(a-steps,b,a,b-steps,b,a-steps);
          }
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
        geo.morphAttributes.position=[new T.Float32BufferAttribute(shut,3)];
        geo.setIndex(triangles);
        parent.add(new T.Mesh(geo,capsuleMaterial));return;
      }
      const span=size*(playful?2.02:1.48);
      const orb=body.referenceShape==='orb';
      const cx=eye[0]+(playful?((eye[0]-centers[1-index][0])*.055-(orb?.032:0)):0);
      const cy=eye[1]-(playful&&orb?.036:0);
      const geo=new T.PlaneGeometry(span,span,playful?24:14,playful?24:14);
      const pos=geo.attributes.position,closed=[];
      const at=(x,y)=>(profile?scannedDepth(eye,size,x,y):body.front(x,y))+(profile ? .014 : .008);
      // Give the decal equal physical scale in both directions. Near the rim
      // an XY projection stretches the outer pupil and folds the forehead edge.
      const h=.006,gx=(at(cx+h,cy)-at(cx-h,cy))/(2*h),gy=(at(cx,cy+h)-at(cx,cy-h))/(2*h);
      const slope=gx*gx+gy*gy,shrink=playful&&slope>0?(1-1/Math.sqrt(1+slope))/slope:0;
      for(let i=0;i<pos.count;i++){
        const u=pos.getX(i),v=pos.getY(i),k=(u*gx+v*gy)*shrink;
        const x=cx+u-gx*k,dy=v-gy*k,y=cy+dy;pos.setXYZ(i,x,y,at(x,y));
        const shut=cy+dy*.15;closed.push(x,shut,at(x,shut));
      }
      geo.morphAttributes.position=[new T.Float32BufferAttribute(closed,3)];geo.computeBoundingSphere();
      const piece=new T.Mesh(geo,artwork(style,index===1));piece.renderOrder=1;parent.add(piece);
    });
  }
  // Sample the visible ink through the same warped UV grid used for rendering.
  // Transparent canvas margins must not enlarge or displace the glasses.
  function visiblePoints(body,style,profile){
    const root=new T.Group();make(root,body,style,profile);
    const result=root.children.map(part=>{
      const geo=part.geometry,pos=geo.attributes.position,image=part.material.map?.image;
      if(!image)return Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i));
      const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
      const nx=geo.parameters.widthSegments,ny=geo.parameters.heightSegments,points=[];
      const sample=(x,y)=>{
        const gx=x/image.width*nx,gy=y/image.height*ny,i=Math.min(nx-1,Math.floor(gx)),j=Math.min(ny-1,Math.floor(gy));
        const a=new T.Vector3().fromBufferAttribute(pos,j*(nx+1)+i);
        const b=new T.Vector3().fromBufferAttribute(pos,j*(nx+1)+i+1);
        const c=new T.Vector3().fromBufferAttribute(pos,(j+1)*(nx+1)+i);
        const d=new T.Vector3().fromBufferAttribute(pos,(j+1)*(nx+1)+i+1);
        return a.lerp(b,gx-i).lerp(c.lerp(d,gx-i),gy-j);
      };
      for(let y=0;y<image.height;y+=3)for(let x=0;x<image.width;x+=3){
        if(pixels[(y*image.width+x)*4+3]>64)points.push(sample(x+.5,y+.5));
      }
      return points;
    });
    root.children.forEach(part=>part.geometry.dispose());return result;
  }
  const capsuleMaterial=new T.MeshBasicMaterial({color:0xfffffc,toneMapped:false,side:T.DoubleSide});
  return {ready,make,clearBakedEyes,visiblePoints,scannedDepth};
})();
