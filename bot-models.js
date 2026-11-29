// Load independently modelled garments before room geometry and portraits are built.
// Rebuild the wrap UVs on the pink gingham underlayer. The original projection
// samples a narrow strip at the sides, turning the checks into long bands.
function cabinFitPinkGinghamWrap(part){
  const T=THREE, original=part.geometry;
  const geometry=original.index?original.toNonIndexed():original.clone();
  const position=geometry.attributes.position,uv=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    uv[i*2]=(Math.atan2(x,z)+Math.PI)/(2*Math.PI)*8;
    uv[i*2+1]=y*12;
  }
  // Unwrap triangles that cross the rear seam so the texture does not streak.
  for(let i=0;i<position.count;i+=3){
    const j=i*2,lo=Math.min(uv[j],uv[j+2],uv[j+4]),hi=Math.max(uv[j],uv[j+2],uv[j+4]);
    if(hi-lo>4)for(let k=0;k<3;k++)if(uv[j+k*2]<4)uv[j+k*2]+=8;
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));part.geometry=geometry;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#f8d5d9';ctx.fillRect(0,0,128,128);
  ctx.fillStyle='#df8b9d';ctx.fillRect(0,0,64,128);ctx.fillRect(0,0,128,64);
  ctx.fillStyle='#c66a80';ctx.fillRect(0,0,64,64);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
  part.material=new T.MeshStandardMaterial({map:texture,roughness:.9,side:T.DoubleSide});
}
// UV islands must stay separate, but their boundary normals must be shared.
function cabinJoinProjectionNormals(root){
  root.traverse(part=>{
    if(!part.isMesh||!part.geometry.attributes.normal)return;
    const geo=part.geometry,p=geo.attributes.position,n=geo.attributes.normal,groups=new Map();
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getZ(i))>.0021)continue;
      const key=Math.round(p.getX(i)*100000)+','+Math.round(p.getY(i)*100000);
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);
    }
    for(const ids of groups.values()){
      if(ids.length<2)continue;
      const v=new THREE.Vector3();for(const i of ids)v.add(new THREE.Vector3().fromBufferAttribute(n,i));
      v.normalize();for(const i of ids)n.setXYZ(i,v.x,v.y,v.z);
    }
    n.needsUpdate=true;
  });
}
window.CabinOutfitModels = {};
window.CabinWholeLooks = {bloom:{},star:{},badge:{},tile:{},cloud:{},orb:{}};
// Whole-character scans already include the face and clothing. Keep their
// registry separate from the garments that attach to a configurable body.
const cabinWholeAssets={
  ...Object.fromEntries(Object.keys(CabinOutfit.orbWear).map(id=>['whole_orb_'+id,['orb',id]])),
  ...Object.fromEntries(Object.keys(CabinOutfit.gardenWear).map(id=>['whole_cloud_'+id,['cloud',id]])),
  ...Object.fromEntries(Object.keys(CabinOutfit.tileWear).map(id=>['whole_tile_'+id,['tile',id]])),
  ...Object.fromEntries(Object.keys(CabinOutfit.badgeWear).map(id=>['whole_badge_'+id,['badge',id]])),
  whole_bloom_plumCorduroy:['bloom','plumCorduroy','tweedCap'],
  whole_bloom_quiltedGilet:['bloom','quiltedGilet','tartanScarf'],
  whole_bloom_linenPinafore:['bloom','linenPinafore','hibiscus'],
  whole_star_navyBlazer:['star','navyBlazer','newsboy'],
  whole_star_denimJacket:['star','denimJacket','aviator'],

  whole_bloom_navyBow:['bloom','navyBow'],
  whole_bloom_coralPleats:['bloom','coralPleats'],
  whole_star_varsity:['star','varsity'],
  whole_bloom_pipedCap:['bloom','pipedCap'],
  whole_star_roseBow:['star','roseBow'],
  whole_bloom_tartanScarf:['bloom','tartanScarf'],
  whole_star_lilacSatin:['star','lilacSatin'],
  whole_bloom_rugbyStripe:['bloom','rugbyStripe'],
  whole_four_canvasUtility:['bloom','canvasUtility'],
  whole_six_pinkGingham:['star','pinkGingham']
};
const cabinModelStyles = [...Object.keys(cabinWholeAssets),...[...CabinOutfit.orbAccessories,...CabinOutfit.gardenAccessories].map(([,id])=>'wear_'+id),'pinkGinghamFitted','lilacSatinFitted','sailorBlueFitted','peachFloralFitted','yellowKnitFitted','burgundyVelvetFitted','navyBlazerFitted','tweedVestFitted','denimJacketFitted','varsityFitted','rustCardiganFitted','tealJacketFitted','pinkCrossFitted','lilacWrapFitted','sailorDressFitted','hat_roseBow','hat_newsboy','hat_flowerPin','hat_aviator','hat_pearls','hat_beanie','hat_crown','hat_baseball','hat_flowerBeret'];
const cabinModelJobs=new Map(),cabinLoadedModels=new Set();
function cabinLoadModel(style){
  if(cabinModelJobs.has(style))return cabinModelJobs.get(style);
  const job=new Promise(resolve=>{
    if(window.CabinOutfitAssets && !window.CabinOutfitAssets[style]){resolve();return;}
    const source=window.CabinOutfitAssets?.[style] || 'bot-models/'+style+'.glb';
    new CabinGLTFLoader().load(source, gltf=>{
      if(style.endsWith('Fitted'))gltf.scene.traverse(part=>{
        if(!part.isMesh)return;
        if((style==='pinkGinghamFitted'||style==='pinkCrossFitted')&&part.name.includes('贴身布料'))cabinFitPinkGinghamWrap(part);
        for(const material of Array.isArray(part.material)?part.material:[part.material]){
          if(!material?.isMeshStandardMaterial || !material.map)continue;
          material.metalness=0;material.metalnessMap=null;material.normalMap=null;
          material.emissive.set(0xffffff);material.emissiveMap=material.map;
          material.emissiveIntensity=style==='navyBlazerFitted'?.35:.16;
          material.needsUpdate=true;
        }
      });
      if(cabinWholeAssets[style]){
        const [shape,look,includedAccessory]=cabinWholeAssets[style];
        gltf.scene.userData.faceAsset=style;
        gltf.scene.userData.includedAccessory=includedAccessory||null;
        gltf.scene.userData.referenceProjection=/^whole_(bloom|star|badge|tile|cloud|orb)_/.test(style);
        gltf.scene.userData.seamAtlas=/^whole_(badge|tile|cloud|orb)_/.test(style);
        if(gltf.scene.userData.seamAtlas)cabinJoinProjectionNormals(gltf.scene);
        window.CabinWholeLooks[shape][look]=gltf.scene;
      }else window.CabinOutfitModels[style]=gltf.scene;
      cabinLoadedModels.add(style);
      window.CabinBotAccessories?.invalidateModels?.();
      resolve();
    }, undefined, error=>{
      console.warn('Unable to load outfit '+style+'; using surface fallback.',error);
      resolve();
    });
  });
  cabinModelJobs.set(style,job);return job;
}
async function cabinLoadStyles(styles){
  const queue=[...new Set(styles)].filter(s=>cabinModelStyles.includes(s));
  await Promise.all(Array.from({length:Math.min(4,queue.length)},async()=>{while(queue.length)await cabinLoadModel(queue.shift());}));
  await window.CabinExpressions?.ready;
}
function cabinStylesForValues(values){
  const selected=new Set(values);
  return cabinModelStyles.filter(id=>selected.has(cabinWholeAssets[id]?.[1])||selected.has(id)||selected.has(id.replace(/^(wear_|hat_)/,''))||selected.has(id.replace(/Fitted$/,'')));
}
function cabinStylesForRecord(record){
  const styles=cabinStylesForValues(Object.values(record.outfit||{}));
  return styles.filter(id=>{
    if(!record.shape)return true;
    if(cabinWholeAssets[id])return cabinWholeAssets[id][0]===record.shape;
    if(id.endsWith('Fitted')||id.startsWith('hat_'))return record.shape==='star';
    return true;
  });
}
function cabinStartupStyles(){
  const styles=new Set();
  try{
    const activeAppearance='folkhouse-appearance-v1:'+localStorage.getItem('folkhouse-player-avatar-v1');
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key!==activeAppearance&&!/^folkhouse-(custom-bot|role-outfit)-v1:/.test(key))continue;
      try{
        const saved=JSON.parse(localStorage.getItem(key));
        if(!saved||typeof saved!=='object')continue;
        const record=key.startsWith('folkhouse-role-outfit-')?{outfit:saved}:saved;
        for(const id of cabinStylesForRecord(record))styles.add(id);
      }catch{/* Continue restoring the other saved Bots. */}
    }
  }catch{/* Storage can be unavailable in a private browsing session. */}
  return styles;
}
// The cabin (including the embedded file) only decodes outfits it actually uses.
const cabinLazyModels = window.CabinPublication?.lazyModels ?? Boolean(window.document?.getElementById('house'));
window.CabinModelLoader={
  lazy:cabinLazyModels,
  all:()=>cabinLoadStyles(cabinModelStyles),
  shape:shape=>cabinLoadStyles(cabinModelStyles.filter(id=>cabinWholeAssets[id]?cabinWholeAssets[id][0]===shape:id.startsWith('wear_')?CabinOutfit.accessoryOwner('hat',id.slice(5))===shape:shape==='star')),
  outfits:records=>cabinLoadStyles(records.flatMap(cabinStylesForRecord)),
  complete:()=>cabinModelStyles.every(id=>cabinLoadedModels.has(id)),
  loaded:()=>[...cabinLoadedModels]
};
window.CabinOutfitModelsReady=cabinLazyModels
  ?cabinLoadStyles(cabinStartupStyles())
  :cabinLoadStyles(cabinModelStyles);
