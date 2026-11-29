// Meshy textured hearth, decoded from the converted GLB; flames animate independently.
window.makeCabinFire=function(scene,position){
  const T=THREE,d=window.CompleteHearthData;
  const decode=(s,C)=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new C(a.buffer);};
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(decode(d.positions,Float32Array),3));
  g.setAttribute('normal',new T.BufferAttribute(decode(d.normals,Float32Array),3));
  g.setAttribute('uv',new T.BufferAttribute(decode(d.uv,Float32Array),2));
  g.setIndex(new T.BufferAttribute(decode(d.indices,Uint32Array),1));g.computeBoundingSphere();
  const loader=new T.TextureLoader();
  const textures=d.images.map((url,i)=>{const t=loader.load(url);t.flipY=false;if(i===0)t.colorSpace=T.SRGBColorSpace;return t;});
  const material=new T.MeshStandardMaterial({map:textures[0],roughnessMap:textures[1],metalnessMap:textures[1],normalMap:textures[2],roughness:1,metalness:1,side:T.DoubleSide});
  const root=new T.Group();root.name='Meshy 带贴图完整火塘';root.position.set(position[0],0,position[2]);scene.add(root);
  const hearth=new T.Mesh(g,material);hearth.scale.setScalar(.83);hearth.position.y=.590312*.83;hearth.receiveShadow=true;hearth.castShadow=true;root.add(hearth);
  // Slender semi-transparent, crossed flame surfaces: the solid hearth and kettle stay still.
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;const c=canvas.getContext('2d');
  const grad=c.createLinearGradient(0,256,0,0);grad.addColorStop(0,'rgba(255,65,0,0)');grad.addColorStop(.12,'rgba(255,90,4,.78)');grad.addColorStop(.36,'rgba(255,186,36,.80)');grad.addColorStop(.7,'rgba(255,124,6,.52)');grad.addColorStop(1,'rgba(255,100,0,0)');
  c.fillStyle=grad;c.beginPath();c.moveTo(64,249);c.bezierCurveTo(13,228,28,173,42,144);c.bezierCurveTo(47,120,55,75,75,19);c.bezierCurveTo(70,80,106,133,101,176);c.bezierCurveTo(102,215,90,239,64,249);c.fill();
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const fireMat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide});
  const flames=[];const fg=new T.PlaneGeometry(.14,.28);fg.translate(0,.14,0);
  for(let i=0;i<7;i++){let a=i*Math.PI*2/7+.3,r=.27;const group=new T.Group();group.position.set(Math.cos(a)*r,.37,Math.sin(a)*r);group.rotation.y=a;root.add(group);for(let j=0;j<2;j++){const face=new T.Mesh(fg,fireMat);face.rotation.y=j*Math.PI/2;group.add(face);}flames.push({group,phase:i*1.73});}
  return {root,update(t){for(const {group,phase} of flames){group.scale.y=.86+.12*Math.sin(t*4.3+phase)+.05*Math.sin(t*7+phase);group.rotation.z=.08*Math.sin(t*3.5+phase);}}};
};
