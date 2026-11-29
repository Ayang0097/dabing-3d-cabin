// Construct fitted fabric on the exact Bot surface and transfer the outfit's
// reference artwork onto the front; the back remains an independent fabric shell.
window.CabinFittedClothes = (() => {
  const T=THREE, cache=new Map();
  const looks={
    pinkGingham:[0xc96f83,'gingham'],lilacSatin:[0x9b79b3,'satin'],sailorBlue:[0x405a83,'sailor'],
    peachFloral:[0xc78f7b,'floral'],yellowKnit:[0xd2a650,'knit'],burgundyVelvet:[0x783246,'velvet'],
    pinkCross:[0xd47b8d,'gingham'],lilacWrap:[0xa086ba,'satin'],sailorDress:[0x526e9d,'sailor'],
    navyBlazer:[0x283a58,'tailored'],tweedVest:[0x826043,'tweed'],denimJacket:[0x405e80,'denim'],
    varsity:[0x345d45,'varsity'],rustCardigan:[0x9f5736,'knit'],tealJacket:[0x28605e,'brocade']
  };
  const tailored=new Set(['navyBlazer','tweedVest','denimJacket','varsity','rustCardigan','tealJacket']);
  const draped=new Set(['lilacWrap','sailorDress']);
  let baker;
  function bake(style,source){
    if(!baker){
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(1024,1024,false);renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-.55,.55,.55,-.55,.01,10);camera.position.z=4;
      scene.add(new T.HemisphereLight(0xffffff,0x8b684e,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(-2,3,5);scene.add(light);
      baker={renderer,scene,camera};
    }
    const {renderer,scene,camera}=baker,model=source.clone(true);
    model.scale.set(.47,tailored.has(style)?.25:draped.has(style)?.27:style==='pinkCross'?.29:.34,.40);
    model.position.set(.015,-.22,0);scene.add(model);
    renderer.render(scene,camera);
    const image=document.createElement('canvas');image.width=image.height=1024;
    image.getContext('2d').drawImage(renderer.domElement,0,0);scene.remove(model);
    const texture=new T.CanvasTexture(image);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
  }
  function make(body,style,source){
    if(cache.has(style))return cache.get(style).clone(true);
    const group=new T.Group(),[tone,pattern]=looks[style],base=new T.Color(tone),light=new T.Color(pattern==='gingham'?0xffdce2:0xe8d9bd);
    const positions=[],colors=[],indices=[],point=new T.Vector3(),color=new T.Color(),N=128,M=36;
    for(let row=0;row<=M;row++)for(let col=0;col<=N;col++){
      const a=2*Math.PI*col/N, top=-.48+.28*Math.abs(Math.sin(a)), t=row/M,e=-1.56+(top+1.56)*t;
      body.surface(a,e,point);point.multiplyScalar(1.018);positions.push(point.x,point.y,point.z);
      color.copy(base);
      if(pattern==='gingham')color.lerp(light,((Math.sin(a*18)>0?1:0)+(Math.sin(t*16)>0?1:0))*.16);
      else if(pattern==='floral'&&Math.sin(a*24)*Math.sin(t*34)>.83)color.lerp(light,.30);
      else if(['knit','tweed','denim','brocade'].includes(pattern))color.multiplyScalar(.91+.09*Math.cos(a*52)*Math.cos(t*55));
      else if((pattern==='sailor'||pattern==='varsity')&&(t>.91&&t<.94||t>.82&&t<.85))color.lerp(light,.68);
      colors.push(color.r,color.g,color.b);
      if(row<M&&col<N){const n=row*(N+1)+col;indices.push(n,n+1,n+N+1,n+1,n+N+2,n+N+1);}
    }
    const fabric=new T.BufferGeometry();fabric.setAttribute('position',new T.Float32BufferAttribute(positions,3));fabric.setAttribute('color',new T.Float32BufferAttribute(colors,3));fabric.setIndex(indices);fabric.computeVertexNormals();
    group.add(new T.Mesh(fabric,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide})));
    const geo=body.shell.geometry.clone(),pos=geo.attributes.position,uv=[],idx=geo.index,front=[];
    for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);uv.push((x+.55)/1.1,(y+.55)/1.1);pos.setXYZ(i,x*1.025,y*1.025,z*1.025);}
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    for(let i=0;i<idx.count;i+=3){let a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);if((pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3>0)front.push(a,b,c);}
    geo.setIndex(front);
    const decal=new T.MeshBasicMaterial({map:bake(style,source),transparent:true,depthWrite:false,side:T.FrontSide});
    decal.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('void main() {','varying float vClothDepth;\nvarying float vClothFacing;\nvoid main() {\n vClothDepth = position.z; vClothFacing = normal.z;');
      shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying float vClothDepth;\nvarying float vClothFacing;\nvoid main() {').replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a *= smoothstep(0.04,0.20,vClothDepth) * smoothstep(0.18,0.62,vClothFacing);');
    };
    group.add(new T.Mesh(geo,decal));cache.set(style,group);return group.clone(true);
  }
  return {make};
})();
