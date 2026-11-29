// Loads the original Meshy GLB intact, with its original material and maps.
(function(){
  const fallbackFactory=window.makeCabinFire;
  window.makeCabinFire=function(scene,position){
    const T=THREE,fallback=fallbackFactory(scene,position),clock={value:0};
    let settleReady;const ready=new Promise(resolve=>{settleReady=resolve;});
    const root=new T.Group();root.position.set(position[0],0,position[2]);root.name='Meshy 原始 GLB 火塘';scene.add(root);
    // Keep a visible, animated fire even while the original model is loading.
    fallback.root.children.slice(1).forEach(child=>{child.visible=false;});
      const fireMat=new T.ShaderMaterial({uniforms:{uTime:clock},transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
        vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float uTime;varying vec2 vUv;
          float flameNoise(vec2 p){return sin(p.x*9.0+sin(p.y*3.0))*sin(p.y*9.0+p.x*4.0);}
          void main(){
          float y=vUv.y;
          float bend=(sin(uTime*3.5+y*7.0)*.10+sin(uTime*5.4-y*12.0)*.045)*y;
          float x=vUv.x-.5+bend;
          float width=.30*pow(max(1.0-y,0.0),.65)+.008;
          float n=flameNoise(vec2(x*4.0,y*3.6-uTime*1.25));
          float body=1.0-smoothstep(width*.48,width,abs(x)+n*.035*y);
          float split=smoothstep(.34,.65,y)*(1.0-smoothstep(.04,.14,abs(x+.06*sin(y*13.0-uTime*3.0))));
          body*=1.0-.78*split;
          float alpha=body*smoothstep(.01,.15,y)*(1.0-smoothstep(.62,1.0,y));
          float core=(1.0-smoothstep(.005,width*.48,abs(x)))*(1.0-smoothstep(.05,.55,y));
          vec3 color=mix(vec3(1.0,.09,.004),vec3(1.0,.33,.008),smoothstep(.02,.55,y));
          color=mix(color,vec3(1.0,.70,.10),core*.62);
          gl_FragColor=vec4(color,alpha*.78);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
        `});
      const geo=new T.PlaneGeometry(.18,.27,8,12);geo.translate(0,.135,0);const flames=[];
      const heights=[.74,1.04,.65,.88,1.20,.70,.95,.58,1.08,.78,.68,.99,1.12,.64];
      for(let i=0;i<heights.length;i++){
        const a=i*Math.PI*2/heights.length+.12,r=.265+(i%4)*.026;
        const f=new T.Group();f.position.set(Math.cos(a)*r,.43,Math.sin(a)*r);
        f.rotation.y=a;f.scale.x=.65+(i%4)*.10;root.add(f);
        for(let k=0;k<2;k++){const face=new T.Mesh(geo,fireMat);face.rotation.y=k*Math.PI/2;face.renderOrder=3;f.add(face);}
        flames.push({f,phase:i*1.71,height:heights[i]});
      }
      root.userData.flames=flames;
    // Soft, separate puffs rise from the mouth of the spout.
    const steamCanvas=document.createElement('canvas');steamCanvas.width=steamCanvas.height=128;
    const steamCtx=steamCanvas.getContext('2d');
    const mist=steamCtx.createRadialGradient(64,64,4,64,64,62);
    mist.addColorStop(0,'rgba(255,255,255,.78)');mist.addColorStop(.38,'rgba(255,255,255,.47)');mist.addColorStop(1,'rgba(255,255,255,0)');
    steamCtx.fillStyle=mist;steamCtx.fillRect(0,0,128,128);
    const steamTexture=new T.CanvasTexture(steamCanvas);steamTexture.colorSpace=T.SRGBColorSpace;
    const steam=[];
    for(let i=0;i<18;i++){
      const material=new T.SpriteMaterial({map:steamTexture,color:0xffffff,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
      const puff=new T.Sprite(material);puff.renderOrder=4;root.add(puff);steam.push(puff);
    }
    const kettleClock={value:0};
    const onLoad=gltf=>{
      const model=gltf.scene;model.scale.setScalar(.83);model.position.y=.590312*.83;
      model.traverse(o=>{if(o.isMesh){
        o.castShadow=true;o.receiveShadow=true;
        // The original GLB is one mesh. Move only the small top disc and its knob.
        o.material=o.material.clone();o.material.userData.kettleClock=kettleClock;o.material.onBeforeCompile=shader=>{
          shader.uniforms.uKettleTime=kettleClock;
          shader.vertexShader='uniform float uKettleTime;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            vec3 p=position*.83+vec3(0.,.590312*.83,0.);
            float r=length(p.xz);
            float disc=step(.792,p.y)*(1.0-smoothstep(.16,.172,r))*step(p.y,.836);
            float knob=step(.819,p.y)*(1.0-smoothstep(.048,.057,r))*step(p.y,.89);
            float lid=max(disc,knob);
            float shake=sin(uKettleTime*5.2),side=sin(uKettleTime*4.1+.8);
            transformed.x+=lid*.007*side/.83;
            transformed.z+=lid*.005*sin(uKettleTime*4.8)/.83;
            transformed.y+=lid*(.006+.010*max(0.0,shake)+p.x*.055*side+p.z*.045*shake)/.83;
          `);
        };o.material.customProgramCacheKey=()=> 'cabin-kettle-lid-v1';o.material.needsUpdate=true;
      }});root.add(model);
      fallback.root.visible=false;settleReady({loaded:true});
    };
    const onError=err=>{console.error('火塘模型加载失败，保留旧模型：',err);settleReady({loaded:false,error:String(err)});};
    const loader=new window.CabinGLTFLoader();
    if(window.CabinPublication?.hearthURL){loader.load(window.CabinPublication.hearthURL,onLoad,undefined,onError);}
    else{
      const encoded=window.CabinOriginalHearthGLB,bytes=new Uint8Array(Math.floor(encoded.length*3/4));
      let off=0;for(let i=0;i<encoded.length;i+=1048576){const block=atob(encoded.slice(i,i+1048576));for(let j=0;j<block.length;j++)bytes[off++]=block.charCodeAt(j);}
      loader.parse(bytes.buffer.slice(0,off),'',onLoad,onError);
    }
    return {root,ready,update(t,effectTime=t){
      clock.value=t;kettleClock.value=effectTime;fallback.update(t);
      for(const x of root.userData.flames||[]){x.f.scale.y=x.height*(.87+.13*Math.sin(t*4.4+x.phase)+.06*Math.sin(t*7.3+x.phase));x.f.rotation.z=.14*Math.sin(t*3.2+x.phase)+.06*Math.sin(t*5.7+x.phase);}
      for(let i=0;i<steam.length;i++){
        const age=((effectTime*1.1+i*.15)%2.7),life=age/2.7,puff=steam[i];
        puff.position.set(-.38-.035*life+.028*Math.sin(age*2.7+i*.61)*life,.80+age*.23,.002+.035*Math.sin(age*2+i*.83)*life);
        const size=.042+.15*life;puff.scale.set(size,size,1);
        puff.material.opacity=.32*Math.pow(1-life,.75)*(.85+.15*Math.sin(effectTime*7+i));
      }
    }};
  };
})();
