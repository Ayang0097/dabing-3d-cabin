// A lightweight placeholder while the web GLB arrives; the original export
// continues to use its full embedded fallback and source model.
window.makeCabinFire=(scene,position)=>{
  const root=new THREE.Group();root.position.set(position[0],0,position[2]);scene.add(root);
  const stones=new THREE.Mesh(new THREE.TorusGeometry(.47,.065,8,32),new THREE.MeshStandardMaterial({color:0x67584b,roughness:1}));
  stones.rotation.x=Math.PI/2;stones.position.y=.17;root.add(stones);
  return {root,update(){}};
};
