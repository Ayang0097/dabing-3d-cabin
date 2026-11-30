(async () => {
  await window.CabinOutfitModelsReady;
  const $=s=>document.getElementById(s),T=THREE,K=HouseKit,canvas=$('world'),main=$('house'),hoverTag=$('hoverTag');
  const publicSite=Boolean(window.CabinPublication);
  const cabinMark=$('cabinMark');
  cabinMark.src=CabinBotArt.portrait('badge');
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});}
  catch(e){$('unsupported').hidden=false;document.getElementById('webBoot')?.remove();return;}
  const treeLink=$('treeSceneLink'),classroomDialog=$('treeClassroom'),classroomBack=$('treeClassroomBack');
  const classroomURL=new URL(treeLink.href);
  classroomURL.searchParams.set('from','cabin');
  let classroomFrame=null,returningFromClassroom=false;
  let openingReady=false,openingShown=false;
  // Initial room textures, photo prints and reflections use the same loader.
  const openingImages=new Promise(resolve=>{T.DefaultLoadingManager.onLoad=resolve;});
  Promise.all([openingImages,cabinMark.decode().catch(()=>{})]).then(()=>{openingReady=true;});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(); scene.background=new T.Color(0x435760);scene.fog=new T.FogExp2(0x594b43,.023);
  const camera=new T.PerspectiveCamera(63,1,.045,75);camera.rotation.order='YXZ';
  $('captureScene').addEventListener('click',()=>{
    const button=$('captureScene');if(button.disabled)return;
    button.disabled=true;
    try{
      // Render immediately before reading: WebGL may discard the drawing buffer
      // after a frame, and keeping it permanently would cost memory and speed.
      renderer.render(scene,camera);
      canvas.toBlob(blob=>{
        button.disabled=false;
        if(!blob){toast('拍照失败，请再试一次');return;}
        const url=URL.createObjectURL(blob),link=document.createElement('a');
        const stamp=new Date().toLocaleString('sv-SE').replace(/[ :]/g,'-');
        link.href=url;link.download='大冰的小屋-'+stamp+'.png';document.body.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);toast('正在下载照片');
      },'image/png');
    }catch(error){button.disabled=false;console.error('场景拍照失败',error);toast('拍照失败，请检查场景图片是否允许导出');}
  });
  const room=buildFolkRoom(scene),art=makeCabinArt(scene),nav=createRoomPaths(room.obstacles);
  const leadSinger=CabinCharacters.roles.find(role=>role.id==='vocal');
  room.loftHide.push(...makeCabinStreet(scene,leadSinger.name));
  const roomLights=installCabinLights(scene,renderer,room.fixtures,art);
  const hearthFire=makeCabinFire(scene,room.fixtures.hearthEmbers);
  window.SCENE_READY=false;window.SCENE_STATUS={hearth:"loading"};
  hearthFire.ready.then(result=>{window.SCENE_STATUS.hearth=result.loaded?"loaded":"fallback";if(result.error)window.SCENE_STATUS.error=result.error;renderer.shadowMap.needsUpdate=true;});
  const cutaway=makeCabinOverview(scene);
  function roofEnd(z){
    const positions=[],uv=[],indices=[],boards=78,w=13.98/boards;
    const top=x=>4.98-1.10*Math.abs(x)/6.99;
    for(let j=0;j<boards;j++){
      const x=-6.99+j*w+.0012,right=x+w-.0024,start=positions.length/3,offset=(j*.618)%1;
      for(const [px,py] of [[x,3.88],[right,3.88],[right,top(right)],[x,top(x)]]){
        positions.push(px,py,z);uv.push(offset+(px-x)/1.44,(py-3.88)/1.44+offset*.47);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    const finish=CabinSurfaces.wood(0xb4a38d).clone();finish.side=T.DoubleSide;
    const end=new T.Mesh(geo,finish);end.receiveShadow=true;scene.add(end);room.loftHide.push(end);
  }
  roofEnd(-5.64);roofEnd(5.59);
  const capacity=100; // Residents include the house band. The player has a separate avatar.
  const bots=[],residents=new Map(),byId=id=>residents.get(id);
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const opening={position:new T.Vector3(.62,1.60,11.44),yaw:.07,pitch:.060,fov:59};
  const roomZoom=64,arrivalYaw=.10,arrivalPitch=-.20,landing=new T.Vector3(.45,0,3.58);
  // Use the former size on the hearth cushions as the player's size in every pose.
  const player=CabinCharacters.make(scene,{id:'you',name:'你',shape:'orb',color:CabinBotArt.palette.black,scale:.275*CabinCharacters.guestScale,
    fixedSize:true,x:landing.x,z:landing.z,yaw:Math.PI+arrivalYaw},8);
  player.walkSpeed=2.16;fitCollision(player);player.root.name='玩家 Bot';player.root.visible=false;
  const playerMaterials=new Map();
  function preparePlayerMaterials(){
    playerMaterials.clear();
    const copy=shared=>{
      if(!playerMaterials.has(shared)){
        const material=shared.clone();
        material.onBeforeCompile=(shader,render)=>{
          shared.onBeforeCompile(shader,render);
          if(shared.userData.cabinBlink)material.userData.cabinBlink=shared.userData.cabinBlink;
        };
        material.customProgramCacheKey=()=>shared.customProgramCacheKey();
        playerMaterials.set(shared,material);
      }
      return playerMaterials.get(shared);
    };
    player.root.traverse(object=>{
      if(!object.isMesh)return;
      object.castShadow=false;
      object.material=Array.isArray(object.material)?object.material.map(copy):copy(object.material);
    });
  }
  preparePlayerMaterials();
  setPlayerReveal(0);
  const pos=player.root.position.copy(opening.position),velocity=new T.Vector3(),playerView=makeCabinPlayerView(room);
  const jumpApex=.90,idleJumpRise=.30,jumpGravity=8.8;
  let jumpSpeed=null;
  const contacts=makeCabinContacts(nav,bots,player);
  let entered=false,entering=false,doorShadowDirty=false,afterSeatMotion=null,elapsed=0,tNow=0,grokArrival=null;
  let yaw=opening.yaw,pitch=opening.pitch,zoom=roomZoom,openingFov=opening.fov,doorProgress=0;
  let interactiveUntil=0,lastEvent=-10,toastTimer,drawerMode=null,selectedId=null;
  const keys=new Set();
  const moveKeys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown'];
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movePoint=new T.Mesh(new T.RingGeometry(.095,.125,26),new T.MeshBasicMaterial({color:0xf7d99f,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false}));movePoint.rotation.x=-Math.PI/2;scene.add(movePoint);
  const partM=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
  const proxies=[],makeProxy=(w,h,d,x,y,z,data,parent=scene,geometry=new T.BoxGeometry(w,h,d))=>{const o=new T.Mesh(geometry,partM);o.position.set(x,y,z);o.visible=false;o.userData=data;parent.add(o);proxies.push(o);return o;};
  function routeRadius(def){return ((def.skill||def.id)==='singer'?.87:.73)*def.scale+.018;}
  function fitCollision(bot,body=CabinCharacters.bodyRadius(bot,bot.accessoryModel)){
    const radius=collisionRadius(bot,body);
    bot.routeRadius=routeRadius(bot);
    bot.bodyRadius=radius;
    // The walking envelope includes room to swing an instrument sideways.
    // In the listening rows the guitarist holds it upright; the head and
    // accessories keep their own measured envelope.
    const heldReach=bot.props.guitar||bot.props.shaker ? .68 : .62;
    bot.benchEnvelope=Object.keys(bot.props).length
      ?Math.max(body,heldReach*bot.scale+.012)
      :radius;
    bot.cupRadius=Math.max(radius,.662*bot.scale+.012);
    bot.routeRadius=Math.max(bot.routeRadius,bot.cupRadius);
  }
  function collisionRadius(bot,body){
    return Object.keys(bot.props).length?Math.max(routeRadius(bot),body):body;
  }
  function registerBot(b){
    if(b.root.parent!==scene)scene.add(b.root);
    b.frameStartX=b.root.position.x;b.frameStartZ=b.root.position.z;
    b.root.traverse(o=>{if(o.isMesh)o.castShadow=false;});
    if(b.bodyRadius===undefined)fitCollision(b);
    contacts.track(b);
    b.hit=makeProxy(...b.pickSize,b.x,b.root.position.y+b.outfitHeight/2,b.z,{kind:'bot',bot:b});
    b.hit.rotation.y=b.root.rotation.y;b.hit.updateMatrixWorld();
    bots.push(b);residents.set(b.id,b);
    $('botCount').textContent=String(bots.length).padStart(2,'0');
    return b;
  }
  for(const role of CabinCharacters.roles){
    const outfit=CabinBotCatalog.roleOutfit(role.id);
    const kit=role.id==='beat'?room.fixtures.drumKit:null;
    const spot=kit?.seat??(role===leadSinger?art.vocalSpot:null);
    const placement=spot?{x:spot[0],base:spot[1],z:spot[2]}:{};
    registerBot(CabinCharacters.make(scene,{...role,...placement,outfit},bots.length,kit));
  }
  for(const s of room.seats){
    const size=s.pickSize||[.60,.91,.56];
    const {x,z}=s.cushion??s;
    s.hit=makeProxy(...size,x,s.pickY??.47,z,{kind:'seat',seat:s});
    if(s.bench){s.hit.rotation.y=s.yaw;s.hit.updateMatrixWorld();}
  }
  for(const l of room.landmarks){
    const counter=l.action==='bar';
    const size=l.pickSize??(counter?[4.9,1.1,.44]:[1.3,1,.44]);
    makeProxy(...size,l.x,l.y-(counter?.50:0),l.z,{kind:'station',station:l});
  }
  for(const exhibit of room.exhibits){
    for(const {size,center,parent,hint} of exhibit.hits){
      makeProxy(...size,...center,{kind:'exhibit',exhibit,hint},parent);
    }
  }
  const portalHit=room.portal.hit;
  makeProxy(...portalHit.size,...portalHit.center,{kind:'portal',hint:'树洞 · 进入且曼教室'},portalHit.parent,portalHit.geometry);
  for(const {city,size,center,parent} of art.stagePhotos){
    const exhibit=room.exhibits.find(item=>item.city===city);
    if(exhibit)makeProxy(...size,...center,{kind:'exhibit',exhibit,hint:city+' · 小屋照片　看故事'},parent);
  }
  const xitangStory=$('xitangStory');
  let xitangHovered=false;
  function updateXitangStory(){
    const near=entered&&!overview&&!drawerMode&&pos.z< -3.85&&pos.x> -5.8&&pos.x< -2.5;
    xitangStory.hidden=!(entered&&!drawerMode&&(xitangHovered||near));
  }
  $('xitangStoryImage').src=window.CabinExhibitImages?.['xitang-cabin-stage.png']||'exhibit-images/xitang-cabin-stage.png';
  makeProxy(1.85,1.85,.14,-3.25,2.35,-5.34,{kind:'xitangStory',hint:'西塘小屋 · 看介绍'});
  makeProxy(1.55,1.28,.14,-5.05,2.96,-5.34,{kind:'xitangStory',hint:'西塘小屋 · 看介绍'});
  const cardSpots={singer:{x:-4.33,z:-2.04},vocal:{x:-2.3,z:-1.61},beat:{x:-.13,z:-3.20},bar:{x:3.7,z:-1.2}};
  const seatGazes=room.seats.map(seat=>{
    const random=K.seeded(2701+seat.id*433);
    const [x,,z]=art.vocalSpot;
    const stageTurn=T.MathUtils.clamp(yawDelta(seat.yaw,Math.atan2(x-seat.x,z-seat.z)),-.82,.82);
    const offset=(random()-.5)*.44;
    // Each seat has a repeatable resting angle, with some turned farther toward the singer.
    return random()<.62?stageTurn*(.72+.28*random())+offset*.24:stageTurn*.32+offset;
  });
  function toast(msg){$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2600);}
  function notify(msg,force=false){if(!entered||(!force&&elapsed-lastEvent<5))return;$('ambientEvent').textContent=msg;lastEvent=elapsed;}
  const barOrders=new Map(),barSpots=[{x:3.39,z:-1.39},{x:4.49,z:-1.39}];
  let nextDrinkTrip=90,nextSeatTrip=0,nextSeatChat=0;
  const seatTripLimit=6;
  const audienceRandom=K.seeded(2547),seatGestureRandom=K.seeded(962);
  const inStageAisle=({x,z})=>x>-.78&&x<1.65&&z>-3.12&&z<1.10;
  function crossesOccupant(other,from,to,radius,margin){
    const p=other.root.position,clearance=radius+other.radius+margin,motion=other.seatMotion;
    if(!motion)return !nav.misses(from,to,p.x,p.z,clearance);
    const end=motion.destination;
    if(!nav.corridorsClear(from,to,p,end,clearance))return true;
    // The walker unfolds at the exit of a tightly spaced bench.
    return motion.rising&&other.standingRadius>other.radius&&
      !nav.misses(from,to,end.x,end.z,radius+other.standingRadius+margin);
  }
  function blocker(b,from,to,clearanceRadius=b.radius,margin=contacts.padding+.004){
    const inTheWay=other=>other!==b&&other.root.visible&&crossesOccupant(other,from,to,clearanceRadius,margin);
    if(player.root.visible&&inTheWay(player))return player;
    return bots.find(inTheWay);
  }
  function canPass(b,from,to){return !blocker(b,from,to);}
  const playerAvatarKey='folkhouse-player-avatar-v1';
  const avatarPrefix='folkhouse-appearance-v1:';
  const avatarIdPattern=/^appearance-[a-f0-9]{32}$/;
  function playerAppearances(){
    const records=[];
    try{for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);if(!key?.startsWith(avatarPrefix))continue;
      try{const r=JSON.parse(localStorage.getItem(key));
        if(r?.id===key.slice(avatarPrefix.length)&&avatarIdPattern.test(r.id)&&typeof r.name==='string'&&r.name.trim()&&CabinBotArt.shapes.some(s=>s.value===r.shape)&&/^#[0-9a-f]{6}$/i.test(r.color))records.push({...r,outfit:CabinOutfit.normalize(r.outfit,r.shape)});
      }catch{}
    }}catch{}
    return records.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  }
  function createPlayerAppearance(raw){
    const name=(typeof raw?.name==='string'?raw.name.trim():'')||CabinBotCatalog.defaultName(raw?.shape);
    if(!name||name.length>20)return {ok:false,error:'请输入 1 到 20 字的形象名称。'};
    if(!CabinBotArt.shapes.some(s=>s.value===raw.shape)||!/^#[0-9a-f]{6}$/i.test(raw.color||''))return {ok:false,error:'请选择有效的外形和颜色。'};
    const id='appearance-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    const record={id,name,shape:raw.shape,color:raw.color,outfit:CabinOutfit.normalize(raw.outfit,raw.shape),createdAt:Date.now()};
    try{localStorage.setItem(avatarPrefix+id,JSON.stringify(record));}catch{return {ok:false,error:'浏览器未能保存形象，请检查存储权限。'};}
    return {ok:true,record};
  }
  function updatePlayerAppearance(id,raw){
    const previous=playerAppearances().find(r=>r.id===id);
    if(!previous)return {ok:false,error:'找不到这个形象。'};
    const name=(typeof raw?.name==='string'?raw.name.trim():'')||previous.name;
    if(name.length>20)return {ok:false,error:'请输入 1 到 20 字的形象名称。'};
    if(!CabinBotArt.shapes.some(s=>s.value===raw.shape)||!/^#[0-9a-f]{6}$/i.test(raw.color||''))return {ok:false,error:'请选择有效的外形和颜色。'};
    if(playerAvatarId===id&&entered&&(player.seat!=null||player.seatMotion))return {ok:false,error:'请先起身，再修改当前形象。'};
    const record={...previous,name,shape:raw.shape,color:raw.color,outfit:CabinOutfit.normalize(raw.outfit,raw.shape)};
    try{localStorage.setItem(avatarPrefix+id,JSON.stringify(record));}catch{return {ok:false,error:'浏览器未能保存形象，请检查存储权限。'};}
    if(playerAvatarId===id){
      const result=selectPlayerAvatar(id,false);
      if(!result.ok){try{localStorage.setItem(avatarPrefix+id,JSON.stringify(previous));}catch{}return result;}
    }
    return {ok:true,record};
  }
  function deletePlayerAppearance(id){
    if(!playerAppearances().some(r=>r.id===id))return {ok:false,error:'找不到这个形象。'};
    if(playerAvatarId===id){const result=selectPlayerAvatar('default');if(!result.ok)return result;}
    try{localStorage.removeItem(avatarPrefix+id);}catch{return {ok:false,error:'浏览器未能删除形象。'};}
    return {ok:true};
  }
  let playerAvatarId='default';
  function selectPlayerAvatar(id,save=true){
    const record=id==='default'?null:(playerAppearances().find(item=>item.id===id)||CabinBotCatalog.all().find(item=>item.id===id)||window.CabinCommunity?.myBots().find(item=>item.id===id));
    if(id!=='default'&&!record)return {ok:false,error:'找不到这个形象，请重新选择。'};
    if(entered&&(player.seat!=null||player.seatMotion))return {ok:false,error:'请先起身，再切换形象。'};
    const appearance=record||{shape:'orb',color:CabinBotArt.palette.black,outfit:{}};
    const candidate=CabinCharacters.make(new T.Group(),{
      id:'you',name:'你',skill:'avatar',shape:appearance.shape,color:appearance.color,outfit:appearance.outfit,
      scale:player.scale,fixedSize:true,x:0,z:0,yaw:0
    },8);
    fitCollision(candidate);
    const position=player.root.position;
    if(entered&&candidate.radius>player.radius&&
      (!nav.clear(position.x,position.z,candidate.routeRadius)||blocker(player,position,position,candidate.radius,contacts.padding))){
      candidate.shade.geometry.dispose();
      return {ok:false,error:'附近空间不够，请先走到宽敞处再切换。'};
    }
    if(entered)cancelPath();
    const oldModel=player.model,oldShade=player.shade;
    player.root.remove(oldModel,oldShade);
    player.root.add(candidate.model,candidate.shade);
    for(const key of ['shape','color','model','motion','frame','body','eyes','props','cup','shade',
      'width','height','depth','faceHeight','accessoryModel','outfit','eyeExpression','eyesCovered',
      'fireflies','lantern','outfitHeight','pickSize','visualHeight','rockPivot','bodyRadius','routeRadius',
      'cupRadius','benchEnvelope'])player[key]=candidate[key];
    oldShade.geometry.dispose();
    for(const material of playerMaterials.values())material.dispose();
    preparePlayerMaterials();
    setPlayerReveal(entered?1:0);
    playerAvatarId=id;
    if(save)try{localStorage.setItem(playerAvatarKey,id);}catch{}
    playerView.reset();
    return {ok:true,name:record?.name||'黑色圆球'};
  }
  function takeCup(bot){
    const point=bot.root.position;
    const reach=T.MathUtils.lerp(bot.cupRadius,Math.min(bot.cupRadius,bot.benchLimit),bot.benchMix);
    if(reach>bot.radius&&blocker(bot,point,point,reach,contacts.padding))return false;
    bot.hasCup=true;return true;
  }
  let lastPlanFrame=-1,agentPlans=0;
  function plan(b,goal,pass){
    const from=b.root.position;
    function clearance(other){
      const p=other.root.position,reach=b.radius+other.radius+contacts.padding;
      // Leave a little steering room except when already standing just beside this bot.
      const room=Math.max(0,Math.hypot(from.x-p.x,from.z-p.z)-reach-.001);
      return {x:p.x,z:p.z,r:reach+Math.min(b===player?.004:.014,room)};
    }
    // Walkers can make room locally. Plan around a particular walker only
    // if actual contact showed that there was no space to displace it.
    const discs=[];
    for(const other of bots){
      if(other!==b&&other.root.visible&&(other===pass?.other||!contacts.canYield(other)))discs.push(clearance(other));
    }
    if(player.root.visible&&b!==player)discs.push(clearance(player));
    const radius=b.routeRadius;
    if(bots.length>=24&&b!==player){
      if(!pass&&nav.segment(from,goal,radius,discs))return [goal];
      // Stagger expensive routes in a crowd. Player input always has an immediate route.
      if(lastPlanFrame!==elapsed){lastPlanFrame=elapsed;agentPlans=0;}
      if(agentPlans>=2)return null;
      agentPlans++;
    }
    if(pass?.x!==undefined&&Math.hypot(goal.x-from.x,goal.z-from.z)>.62){
      const {other,x,z}=pass,p=other.root.position,offset=b.radius+other.radius+.065;
      for(const side of [1,-1]){
        // Each Bot first tries its right. Facing Bots therefore choose opposite sides.
        const rightX=z*side*offset,rightZ=-x*side*offset;
        const approach={x:p.x+rightX-x*offset*.72,z:p.z+rightZ-z*offset*.72};
        const exit={x:p.x+rightX+x*offset*.57,z:p.z+rightZ+z*offset*.57};
        if(!nav.segment(from,approach,radius,discs)||!nav.segment(approach,exit,radius,discs))continue;
        const onward=nav.route(exit,goal,radius,discs);
        if(onward)return nav.roundCorners(from,[approach,exit,...onward],radius,discs);
      }
    }
    if(pass?.localOnly)return null;
    const path=nav.route(from,goal,radius,discs);
    return path&&nav.roundCorners(from,path,radius,discs);
  }
  function walk(b,goal,done,status,path=plan(b,goal)){
    if(!path)return false;
    b.walk={path,goal:path[path.length-1],done,blockedAt:null,retryAt:0};
    b.speed=0;b.status=status;b.hold=null;return true;
  }
  function yawDelta(from,to){
    const angle=to-from;
    return Math.atan2(Math.sin(angle),Math.cos(angle));
  }
  function turnTo(b,yaw,dt){
    const turn=yawDelta(b.root.rotation.y,yaw)*(1-Math.exp(-8*dt));
    b.root.rotation.y+=T.MathUtils.clamp(turn,-4.8*dt,4.8*dt);
  }
  function seatPoint(b,s){
    const forward=s.stool?0:Math.max(.04,b.depth*.5-.235);
    return {x:s.x+Math.sin(s.yaw)*forward,z:s.z+Math.cos(s.yaw)*forward};
  }
  function clearSeatPassage(b,s,entry,target){
    if(!s.bench)return canPass(b,entry,target);
    // Tuck in at the aisle before sliding onto the cushion. On the return,
    // the full walking footprint must fit at the same landing.
    return !blocker(b,entry,entry,b.standingRadius)&&
      !blocker(b,entry,target,Math.min(b.standingRadius,s.benchRadius));
  }
  function seatEntrance(b,s,reachable){
    const target=seatPoint(b,s);
    const forwardX=Math.sin(s.yaw),forwardZ=Math.cos(s.yaw);
    return nav.approach(s,b.routeRadius,p=>{
      const front=(p.x-s.x)*forwardX+(p.z-s.z)*forwardZ;
      return (!s.backrest||front>.18)&&clearSeatPassage(b,s,p,target)&&(!reachable||reachable(p));
    });
  }
  function seatRoute(b,s){
    let path;
    // In a narrow aisle, a clear landing can still be cut off from the
    // walker. Try the other suitable landings before giving up.
    seatEntrance(b,s,p=>{path=plan(b,p);return !!path;});
    return path;
  }
  function settleInSeat(b,s,arriving=false){
    const centre=seatPoint(b,s);
    b.benchLimit=s.benchRadius??Infinity;b.benchMix=s.bench?1:0;
    s.occupied=b.id;s.reserved=null;b.targetSeat=null;b.returnSeat=null;b.seat=s.id;
    b.root.position.set(centre.x,s.surfaceY-.014,centre.z);
    b.root.rotation.y+=yawDelta(b.root.rotation.y,s.yaw);
    b.speed=0;b.walk=null;
    if(b===player){
      $('seatBadge').hidden=false;
      targetLook(pos.x+Math.sin(s.yaw)*2,pos.y+.65,pos.z+Math.cos(s.yaw)*2);
      notify('你坐在'+s.label,true);
      finishPlayerSeatMotion();return;
    }
    holdSeat(b);
    if(arriving)welcomeDrinks(b);
    b.status=b.hasCup?'坐着慢慢喝':'坐着歇一会儿';
    notify(b.name+' 在'+s.label+'坐下了');
  }
  function holdSeat(b){
    const duration=b.hasCup?18+Math.random()*10:18+Math.random()*16;
    b.hold={kind:'seat',until:elapsed+duration,nextChat:elapsed+4+audienceRandom()*10,
      nextSip:elapsed+2+audienceRandom()*4};
  }
  function startSeatMotion(b,seat,entry,rising,done){
    const centre=seatPoint(b,seat),height=seat.surfaceY-.014;
    const distance=Math.hypot(centre.x-entry.x,centre.z-entry.z);
    const fromYaw=b.root.rotation.y;
    const finalYaw=rising?Math.atan2(entry.x-centre.x,entry.z-centre.z):seat.yaw;
    b.benchLimit=seat.benchRadius??Infinity;
    b.seatMotion={seat,entry,centre,height,rising,done,destination:rising?entry:centre,
      time:0,duration:.91+distance*.36+height*.24,fromYaw,turn:yawDelta(fromYaw,finalYaw),
      seated:rising?1:0,lean:0};
    contacts.track(b);
    b.speed=0;b.walk=null;b.hold=null;
    b.status=rising?'正在起身':'正在坐下';
  }
  function beginSitting(b,s){
    if((s.occupied&&s.occupied!==b.id)||s.reserved!==b.id)return false;
    const {x,z}=b.root.position;
    if(!clearSeatPassage(b,s,b.root.position,seatPoint(b,s)))return false;
    startSeatMotion(b,s,{x,z},false);
    return true;
  }
  function strollDestination(b,entry,acceptable){
    const start=Math.floor(Math.random()*arrivalPoints.length);
    let shortStep=null;
    for(let i=0;i<arrivalPoints.length;i++){
      const point=arrivalPoints[(start+i)%arrivalPoints.length];
      const distance=Math.hypot(point.x-entry.x,point.z-entry.z);
      if(distance<.60||distance>2.7||(shortStep&&distance<1.1)||inStageAisle(point))continue;
      if(acceptable&&!acceptable(point))continue;
      if(!nav.clear(point.x,point.z,b.routeRadius+.08)||!nav.segment(entry,point,b.routeRadius))continue;
      if(blocker(b,entry,point,b.standingRadius)||alreadyHeadingThere(b,point))continue;
      if(distance>=1.1)return point;
      shortStep=point;
    }
    return shortStep;
  }
  function beginSeatTrip(b,sound){
    const seat=room.seats[b.seat];
    const canOrder=elapsed>=nextDrinkTrip&&!barOrders.size&&!sound?.singing()&&
      !sound?.isServing('bar')&&openGuestSeats().length;
    const counter=canOrder&&barSpots.find(point=>canPass(b,point,point));
    let destination;
    const entry=seatEntrance(b,seat,counter?undefined:point=>{
      destination=strollDestination(b,point);
      return !!destination;
    });
    if(!entry)return false;
    b.returnSeat=seat;
    b.returnSeatUntil=elapsed+(counter?45:26);
    if(counter){
      barOrders.set(b.id,counter);
      nextDrinkTrip=elapsed+90;
      startSeatMotion(b,seat,entry,true,()=>order(b));
    }else{
      startSeatMotion(b,seat,entry,true,()=>walk(b,destination,()=>{
        b.status='停下来听歌';
        b.hold={kind:'listen',until:elapsed+2.5+Math.random()*2};
      },'在屋里走走',[destination]));
    }
    return true;
  }
  function tickSeatTrips(sound){
    if(!entered||elapsed<nextSeatTrip)return;
    nextSeatTrip=elapsed+.45;
    let active=0;
    const ready=[];
    for(const b of bots){
      if(b.returnSeat)active++;
      const hold=b.hold;
      if(!b.sharedRoutine&&b.seat!=null&&hold?.kind==='seat'&&!hold.chat&&!b.hasCup&&!cardSpots[b.id]&&
        elapsed>=hold.until&&elapsed>=(hold.retryAt??0)&&!isTalking(b))ready.push(b);
    }
    if(active>=seatTripLimit)return;

    // Keep the original deadline when retrying a blocked aisle so later
    // arrivals do not repeatedly take the earlier Bot's turn.
    ready.sort((a,b)=>a.hold.until-b.hold.until||a.ix-b.ix);
    for(const b of ready.slice(0,3)){
      if(beginSeatTrip(b,sound)){
        // Space out about thirty departures over the first three and a half minutes.
        nextSeatTrip=elapsed+6.04+Math.random()*1.05;
        return;
      }
      b.hold.retryAt=elapsed+3+Math.random()*3;
    }
  }
  function poseSeatMotion(b,motion,t){
    const {seat,entry,centre,height,rising}=motion,intoSeat=rising?1-t:t;
    const ease=T.MathUtils.smootherstep;
    const bench=!!seat.approachDirection;
    b.benchMix=bench?ease(intoSeat,0,.32):0;
    const across=ease(intoSeat,bench ? .34 : .16,.92);
    // Lift the base above the seat rim before the horizontal path reaches it.
    const clearance=Math.min(.05,height*.35);
    const lift=(height+clearance)*ease(intoSeat,.08,bench ? .44 : .55)-clearance*ease(intoSeat,.70,1);
    b.root.position.set(T.MathUtils.lerp(entry.x,centre.x,across),lift,
      T.MathUtils.lerp(entry.z,centre.z,across));
    b.root.rotation.y=motion.fromYaw+motion.turn*ease(t,0,.71);
    motion.seated=ease(intoSeat,.67,1);
    motion.lean=.090*Math.sin(Math.PI*across);
  }
  function advanceSeatMotion(b,dt){
    const motion=b.seatMotion,{seat,rising}=motion;
    motion.time=Math.min(motion.duration,motion.time+dt);
    const t=motion.time/motion.duration;
    poseSeatMotion(b,motion,t);
    contacts.track(b);
    if(t<1)return;

    b.seatMotion=null;
    if(!rising){
      settleInSeat(b,seat);
      return;
    }
    seat.occupied=null;
    b.seat=null;b.benchMix=0;b.benchLimit=Infinity;
    if(b===player){finishPlayerSeatMotion();return;}
    seat.reserved=b.id;
    motion.done();
  }
  function releaseTripReservations(b){
    // A blocked return route keeps the Bot's original seat reserved.
    if(b.targetSeat?.reserved===b.id&&b.targetSeat!==b.returnSeat)b.targetSeat.reserved=null;
    b.targetSeat=null;barOrders.delete(b.id);
  }
  function abandon(b){
    if(b===player){cancelPath();toast('过道有点挤，换个落脚点试试');return;}
    releaseTripReservations(b);b.walk=null;b.speed=0;
    b.status='等旁边的伙伴先过';b.hold={kind:'idle',until:elapsed+.55+Math.random()};
  }
  function openGuestSeats(near){
    const free=room.seats.filter(s=>!s.sharedHome&&!s.occupied&&!s.reserved);
    // Keep a seat near the entrance available for the player.
    if(free.length&&player.seat===null&&!player.targetSeat){
      const distance=s=>(s.x-landing.x)**2+(s.z-landing.z)**2;
      const closest=free.reduce((best,s)=>distance(s)<distance(best)?s:best);
      free.splice(free.indexOf(closest),1);
    }
    if(near){
      const distance=s=>(s.x-near.x)**2+(s.z-near.z)**2;
      free.sort((a,c)=>distance(a)-distance(c));
    }
    return free;
  }
  function findSeat(b){
    if(b.returnSeat&&elapsed>=b.returnSeatUntil){
      if(b.returnSeat.reserved===b.id)b.returnSeat.reserved=null;
      b.returnSeat=null;
    }
    const free=b.returnSeat?[b.returnSeat]:openGuestSeats(b.root.position);
    const attempts=bots.length>=24?Math.min(4,free.length):free.length;
    for(let i=0;i<attempts;i++){
      const s=free[i],path=seatRoute(b,s);
      if(!path)continue;
      const status=b.returnSeat?'回原来的座位':'去'+s.label;
      if(walk(b,path.at(-1),()=>{if(!beginSitting(b,s))abandon(b);},status,path)){
        s.reserved=b.id;b.targetSeat=s;return true;
      }
    }
    b.status=free.length?'等过道空一点':'在旁边等座';
    b.hold={kind:'idle',until:elapsed+4+Math.random()*4};
    return false;
  }
  function alreadyHeadingThere(b,goal){
    return bots.some(o=>o!==b&&o.walk&&Math.hypot(o.walk.goal.x-goal.x,o.walk.goal.z-goal.z)<b.radius+o.radius+.08);
  }
  function order(b){
    if(walk(b,barOrders.get(b.id),()=>{
      b.status='在吧台点单';b.hold={kind:'ordering',until:elapsed+2.8};
      notify(b.name+' 到吧台点了一杯'+['梅子酒','豆奶','果汁气泡'][b.ix%3]);
    },'走向吧台'))return;
    barOrders.delete(b.id);
    findSeat(b);
  }
  function isTalking(b){
    return ((drawerMode==='bot'||drawerMode==='outfit')&&selectedId===b.id)||b.waitForGuestUntil>elapsed;
  }
  function walkingPeer(b,other){
    return !!other?.walk?.path.length&&contacts.canYield(b)&&contacts.canYield(other)&&!isTalking(other);
  }
  function tryPassing(b,other,x,z){
    const trip=b.walk;
    if(elapsed<trip.retryAt||other?.walk?.yielding?.other===b)return false;
    trip.retryAt=elapsed+.65+Math.min(.20,b.ix*.022);
    const peer=walkingPeer(b,other)&&!other.walk.yielding;
    let detour=plan(b,trip.goal,other?{other,x,z,localOnly:peer}:null);
    if(!detour&&peer){
      // When a shoulder is too narrow, let just one walker clear the lane.
      const lowerPriority=(b.ix-other.ix||b.id.localeCompare(other.id))>0;
      const first=lowerPriority?b:other,second=lowerPriority?other:b;
      if(yieldPath(first,second)||yieldPath(second,first))return true;
      if(lowerPriority)detour=plan(b,trip.goal,{other});
    }
    if(!detour)return false;
    trip.path=detour;return true;
  }
  function clearStep(b,from,to){
    // Allow a Bot that is already shoulder-to-shoulder to move outward.
    return nav.segment(from,to,b.routeRadius)&&!blocker(b,from,to,b.radius,contacts.padding);
  }
  function findSideStep(b,from,heading,passer){
    let nearby=null;
    const distances=passer?[.46,.72,1.16,1.65]:[.72,1.16,1.65,.45];
    for(const distance of distances){
      for(const turn of [-Math.PI/2,Math.PI/2,-2.38,2.38,Math.PI]){
        const goal={x:from.x+Math.sin(heading+turn)*distance,z:from.z+Math.cos(heading+turn)*distance};
        if(!clearStep(b,from,goal)||alreadyHeadingThere(b,goal))continue;
        if(passer&&!routeClearOf(goal,passer.root.position,passer.walk.path,b.radius+passer.radius+.04))continue;
        if(passer||!inStageAisle(goal))return goal;
        nearby??=goal;
      }
    }
    return nearby;
  }
  function yieldPath(b,other){
    const from=b.root.position,trip=b.walk,next=trip.path[0];
    const heading=Math.atan2(next.x-from.x,next.z-from.z);
    const x=Math.sin(heading),z=Math.cos(heading);
    const path=[];
    let side=findSideStep(b,from,heading,other);
    if(!side){
      // Back up along the lane to a gap between pieces of furniture.
      for(const distance of [.50,.92,1.42]){
        const behind={x:from.x-x*distance,z:from.z-z*distance};
        if(!clearStep(b,from,behind))break;
        side=findSideStep(b,behind,heading,other);
        if(side){path.push(behind);break;}
      }
    }
    if(!side)return false;
    path.push(side);
    trip.yielding={other,x,z,status:b.status};
    trip.path=path;trip.blockedAt=null;trip.retryAt=0;
    b.speed=0;b.status='往旁边让路';
    return true;
  }
  function resumeAfterYield(b,trip){
    if(elapsed<trip.retryAt)return;
    const {other,x,z,until,status}=trip.yielding;
    const from=b.root.position,p=other.root.position,clearance=b.radius+other.radius+.08;
    if(elapsed<until&&walkingPeer(b,other)&&
      (p.x-from.x)*x+(p.z-from.z)*z>-clearance&&
      !routeClearOf(from,p,other.walk.path,clearance+.48))return;
    const path=plan(b,trip.goal);
    if(!path){
      if(elapsed>=until+3)abandon(b);
      else trip.retryAt=elapsed+.28;
      return;
    }
    trip.path=path;trip.yielding=null;trip.blockedAt=null;trip.retryAt=0;b.status=status;
  }
  function stepAside(b,x,z){
    const sidestep=findSideStep(b,b.root.position,Math.atan2(x,z));
    if(!sidestep)return false;
    releaseTripReservations(b);
    return walk(b,sidestep,()=>{
      const inPassage=inStageAisle(b.root.position);
      b.status=inPassage?'等过道空一点':'在旁边歇一会儿';
      b.hold={kind:'idle',until:elapsed+(inPassage?.65:2.7)+Math.random()*(inPassage?.60:2.4)};
    },'往旁边让路',[sidestep]);
  }
  function waitForPassage(b,other,x,z){
    const trip=b.walk;
    const from=b.root.position;
    if(trip.blockedAt===null){
      trip.blockedAt=elapsed;trip.blockedX=from.x;trip.blockedZ=from.z;
    }
    const waited=elapsed-trip.blockedAt;
    if(trip.yielding){
      if(waited>.45){trip.path.length=0;trip.yielding.until=elapsed+.78;b.speed=0;}
      return;
    }
    if(b===player){
      if(waited>4&&(!other||(!contacts.canYield(other)&&!other.seatMotion))){abandon(b);return;}
    }else{
      // Stagger retreats so one Bot can clear space for the others.
      const patience=inStageAisle(from)?1.25+(b.ix%5)*.19:3.8+(b.ix%5)*.19;
      if(waited>=patience&&elapsed>=(trip.nextYieldAt??0)){
        trip.nextYieldAt=elapsed+.45;
        if(stepAside(b,x,z))return;
        if(waited>=patience+1.1){abandon(b);return;}
      }
    }
    tryPassing(b,other,x,z);
  }
  function advance(b,dt){
    const trip=b.walk,p=b.root.position,cruise=b.walkSpeed;
    if(!trip.path.length){resumeAfterYield(b,trip);return;}
    const horizon=b===player?.54:.81;
    let path=trip.path;
    const vx=path[0].x-p.x,vz=path[0].z-p.z,headingLength=Math.hypot(vx,vz);
    const alongX=vx/(headingLength||1),alongZ=vz/(headingLength||1);
    const firstHorizon=path.length===1?Math.min(horizon,headingLength/cruise):horizon;
    const risk=!trip.yielding&&contacts.ahead(b,alongX*cruise,alongZ*cruise,firstHorizon,contacts.canYield(b));
    if(risk){
      const other=risk.bot,flow=other.vx*alongX+other.vz*alongZ;
      if(flow<cruise*.35||trip.blockedAt!==null){
        if(tryPassing(b,other,alongX,alongZ))path=trip.path;
      }
    }
    const next=path[0],after=path[1];
    const dx=next.x-p.x,dz=next.z-p.z,distance=Math.hypot(dx,dz);
    const acceleration=b===player?5.2:2.1,braking=b===player?6.5:2.35;
    let remaining=distance;
    for(let i=1;i<path.length&&remaining<cruise*cruise/(2*braking);i++){
      remaining+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
    }
    // Allow for the next frame's travel when braking, with room for the final short step.
    const brakingDistance=Math.max(remaining*.55,remaining-b.speed*dt);
    let targetSpeed=Math.min(cruise,Math.sqrt(2*braking*brakingDistance));
    let traffic=null;
    if(distance>.001){
      const remainingHorizon=after?horizon:Math.min(horizon,distance/cruise);
      traffic=contacts.ahead(b,dx/distance*cruise,dz/distance*cruise,remainingHorizon);
      if(traffic){
        const lead=Math.max(0,(traffic.bot.vx*dx+traffic.bot.vz*dz)/distance);
        targetSpeed=Math.min(targetSpeed,lead+Math.sqrt(2*braking*Math.max(0,traffic.distance-.004)));
      }
      const heading=Math.atan2(dx,dz);
      let facing=heading;
      if(after){
        const bend=yawDelta(heading,Math.atan2(after.x-next.x,after.z-next.z));
        const cornerSpeed=cruise*(.24+.76*Math.max(0,Math.cos(bend)));
        targetSpeed=Math.min(targetSpeed,Math.sqrt(cornerSpeed*cornerSpeed+2*braking*distance));
        facing+=bend*.62*(1-T.MathUtils.smoothstep(distance,0,.28));
      }
      turnTo(b,facing,dt);
      targetSpeed*=.48+.52*Math.max(0,Math.cos(yawDelta(b.root.rotation.y,heading)));
    }
    const previous=b.speed;
    b.speed+=T.MathUtils.clamp(targetSpeed-b.speed,-braking*dt,acceleration*dt);
    let travel=(previous+b.speed)*.5*dt;
    if(travel<.0001&&traffic){
      waitForPassage(b,traffic.bot,dx/distance,dz/distance);return;
    }
    while(path.length){
      const waypoint=path[0],x=waypoint.x-p.x,z=waypoint.z-p.z,length=Math.hypot(x,z);
      const arrived=length<=travel;
      const wanted=arrived?length:travel;
      const oldX=p.x,oldZ=p.z;
      const other=contacts.move(b,length?x*wanted/length:0,length?z*wanted/length:0,dt);
      const moved=Math.hypot(p.x-oldX,p.z-oldZ);
      // Contact can move a Bot a few millimetres without actually clearing the queue.
      if(b!==player&&trip.blockedAt!==null&&Math.hypot(p.x-trip.blockedX,p.z-trip.blockedZ)>.24)trip.blockedAt=null;
      if(moved+.00008<wanted){
        b.speed=Math.min(b.speed,moved/dt);
        waitForPassage(b,other,x/length,z/length);return;
      }
      if(b===player)trip.blockedAt=null;
      if(!arrived||(b===player&&path.length===1&&p.y>0))return;
      path.shift();
      travel-=length;
    }
    b.speed=0;
    if(trip.yielding){trip.yielding.until=elapsed+1.05;return;}
    b.walk=null;trip.done?.();
  }
  function routeClearOf(point,start,path,clearance){
    let last=start;
    for(const next of path||[]){
      if(!nav.misses(last,next,point.x,point.z,clearance))return false;
      last=next;
    }
    return true;
  }
  // Fill the room in a dispersed order. Keep a clear aisle from the front door
  // and leave standing room at the counter, stage and exhibit viewing points.
  const arrivalPoints=[];
  const barChats=[
    [{x:3.12,z:-.63},{x:3.64,z:-.43}],
    [{x:6.13,z:-.75},{x:6.17,z:-.15},{x:5.68,z:-.38}],
  ].map(spots=>({spots,members:[],startedAt:null,joinUntil:null}));
  const visitPoints=[...Object.values(cardSpots),...barSpots,...room.exhibits.map(e=>({x:e.from[0],z:e.from[1]}))];
  function reservedFloor(x,z){
    return (Math.abs(x-landing.x)<.58&&z>-.8)||visitPoints.some(p=>Math.hypot(p.x-x,p.z-z)<.52);
  }
  for(let row=0,z=-4.95;z<5;row++,z+=.46){
    for(let x=-6.26+(row%2)*.24;x<6.3;x+=.48){
      if(reservedFloor(x,z))continue;
      if(nav.clear(x,z,.12))arrivalPoints.push({x,z});
    }
  }
  const mix=K.seeded(719);
  for(let i=arrivalPoints.length-1;i>0;i--){
    const j=Math.floor(mix()*(i+1));
    [arrivalPoints[i],arrivalPoints[j]]=[arrivalPoints[j],arrivalPoints[i]];
  }
  const listeningSpots=arrivalPoints.filter(p=>!inStageAisle(p)&&
    (p.x< -5.15||p.x>5.30||p.z>4)&&p.z> -2.65);
  const sharedAudience=window.CabinPublication?.sharedAudience
    ?makeSharedCabinAudience(room.seats,nav,arrivalPoints.map(p=>({...p,listening:listeningSpots.includes(p)})),landing,inStageAisle):null;
  const sharedHouseGuests=bots.filter(b=>!cardSpots[b.id]);
  const sharedChats=new Map(),sharedBar={members:[],startedAt:0};
  let lastSharedTick=0,sharedRows=[],sharedMembers=[];
  let nextArrivalPoint=0;

  function guestSpawn(guest,nearby,spots){
    const radius=guest.bodyRadius,walkRadius=Math.max(radius,guest.routeRadius);
    const visitor=entered?pos:landing;
    function canSpawn(p){
      if(!nav.clear(p.x,p.z,walkRadius)||Math.hypot(visitor.x-p.x,visitor.z-p.z)<radius+.58)return false;
      if(Math.abs(p.x-landing.x)<.58&&p.z>-.8)return false;
      if(!routeClearOf(p,pos,player.walk?.path,radius+player.radius+.02))return false;
      if(player.seatMotion&&crossesOccupant(player,p,p,radius,.02))return false;
      for(const b of bots){
        const centre=b.root.position,clearance=radius+b.radius+.018;
        if(b===guest)continue;
      if(crossesOccupant(b,p,p,radius,.018))return false;
        if(b.walk&&!nav.misses(centre,{x:centre.x+(b.vx||0)*.35,z:centre.z+(b.vz||0)*.35},p.x,p.z,clearance))return false;
      }
      return !!nav.route(p,landing,walkRadius);
    }
    if(spots)return spots.find(canSpawn);
    if(nearby){
      const direction=entered?yaw:0;
      for(const distance of [2.2,1.6,2.9])for(const turn of [0,.45,-.45,.9,-.9,1.65,-1.65,Math.PI]){
        const p={x:visitor.x-Math.sin(direction+turn)*distance,z:visitor.z-Math.cos(direction+turn)*distance};
        if(canSpawn(p))return p;
      }
    }
    for(let i=0;i<arrivalPoints.length;i++){
      const p=arrivalPoints[nextArrivalPoint];
      nextArrivalPoint=(nextArrivalPoint+1)%arrivalPoints.length;
      if(canSpawn(p))return p;
    }
    // A walkable gap between dressed guests can fall between two regular
    // arrival points. Only pay for a closer search if the first pass is full.
    for(let z=-5;z<5.04;z+=.14){
      for(let x=-6.32;x<6.38;x+=.14){
        if(!reservedFloor(x,z)&&canSpawn({x,z}))return {x,z};
      }
    }
    return null;
  }
  function placeAtBarChat(b,group){
    if(group.startedAt!=null||group.members.length>=group.spots.length)return false;
    const spot=guestSpawn(b,false,group.spots);
    if(!spot)return false;

    const focus=group.spots.find(point=>point!==spot);
    b.x=spot.x;b.z=spot.z;b.root.position.set(spot.x,0,spot.z);
    b.root.rotation.y=Math.atan2(focus.x-spot.x,focus.z-spot.z);
    b.status='在吧台边等同伴';
    b.hold={kind:'barChat',group,spot,until:Infinity};
    group.members.push(b);
    if(b.hit)contacts.track(b);
    return true;
  }
  function leaveBarChat(b){
    if(findSeat(b))return;
    const point=strollDestination(b,b.root.position,p=>barChats.every(group=>
      group.spots.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>.65)));
    if(point){
      walk(b,point,()=>{
        b.status='在旁边等座';
        b.hold={kind:'listen',until:elapsed+5+audienceRandom()*4};
      },'走到旁边等座',[point]);
    }else b.hold.kind='barChatExit';
  }
  function tickBarChats(){
    if(!entered)return;
    for(const group of barChats){
      const members=group.members.filter(bot=>{
        const hold=bot.hold;
        if(hold?.group!==group||byId(bot.id)!==bot)return false;
        const p=bot.root.position;
        if(Math.hypot(p.x-hold.spot.x,p.z-hold.spot.z)<.55)return true;
        hold.until=elapsed;
        return false;
      });
      group.members=members;
      if(!members.length){
        group.startedAt=null;group.joinUntil=null;
        continue;
      }
      if(group.startedAt!=null){
        if(members.length===1)members[0].hold.until=Math.min(members[0].hold.until,elapsed+.7);
        continue;
      }

      group.joinUntil??=elapsed+3.5;
      if(members.length<group.spots.length&&elapsed<group.joinUntil)continue;
      group.startedAt=elapsed;
      const duration=members.length>1?13+audienceRandom()*7:.7;
      for(const [index,b] of members.entries())b.hold.until=elapsed+duration+index*1.1;
    }
  }

  function seatArrivingGuest(guest,preferNearest=false){
    const open=openGuestSeats(preferNearest?guest.root.position:null);
    const start=preferNearest?0:bots.length;
    for(let i=0;i<open.length;i++){
      const seat=open[(start+i)%open.length],centre=seatPoint(guest,seat);
      if(blocker(guest,centre,centre,Math.min(guest.standingRadius,seat.benchRadius??Infinity)))continue;
      settleInSeat(guest,seat,true);
      guest.x=centre.x;guest.z=centre.z;guest.sitMix=1;
      return true;
    }
    return false;
  }
  function discardArrival(guest){
    if(guest.seat!=null)room.seats[guest.seat].occupied=null;
    guest.shade.geometry.dispose();
  }
  function makeGuest(record,nearby=false){
    if(bots.length>=capacity)return null;
    const def=CabinBotCatalog.definition(record);
    const guest=CabinCharacters.make(new T.Group(),{...def,x:0,z:0},bots.length);
    fitCollision(guest);
    if(sharedAudience&&record.community)return guest;
    if(!nearby&&(entered||entering)&&barChats.some(group=>placeAtBarChat(guest,group)))return guest;
    // Keep a few visitors along the edges, clear of the doors and the stage aisle.
    const preferStanding=!nearby&&(entered||entering)&&guest.ix%10===0&&
      bots.filter(b=>b.hold?.kind==='listen'&&!b.returnSeat).length<6;
    const standing=preferStanding&&guestSpawn(guest,false,listeningSpots);
    if(!standing&&!nearby&&seatArrivingGuest(guest))return guest;
    const point=standing||guestSpawn(guest,nearby);
    if(!point){
      if(nearby&&seatArrivingGuest(guest))return guest;
      discardArrival(guest);return null;
    }
    const focus=standing?cardSpots.vocal:entered?pos:landing;
    guest.x=point.x;guest.z=point.z;guest.root.position.set(point.x,0,point.z);
    guest.root.rotation.y=Math.atan2(focus.x-point.x,focus.z-point.z);
    guest.status=standing?'靠边站着听歌':'刚到小屋';
    guest.hold=standing?{kind:'listen',until:elapsed+10+audienceRandom()*13}:
      {kind:'idle',until:elapsed+2+Math.random()*4};
    return guest;
  }
  function createBot(raw){
    const checked=CabinBotCatalog.prepare(raw);
    return checked.ok?saveGuest(checked.record):checked;
  }
  async function importGrok(raw){
    const checked=await CabinBotCatalog.prepareGrok(raw);
    if(!checked.ok)return checked;
    const record=checked.record,existing=byId(record.id);
    if(existing)return {ok:true,bot:existing,existed:true};
    if(waitingGuests.some(b=>b.id===record.id))return {ok:true,record,waiting:true};
    return saveGuest(record);
  }
  function saveGuest(record){
    try{CabinBotCatalog.save(record);}
    catch{return {ok:false,error:'未能保存 Bot，请检查浏览器的存储权限和剩余空间。'};}
    const guest=makeGuest(record,true);
    if(guest)return {ok:true,bot:registerBot(guest)};
    waitingGuests.push(record);
    return {ok:true,record,waiting:true};
  }
  function showImportedBot(id){
    if(entered)greetArrival(id);
    else{grokArrival=id;enter();}
  }
  function greetArrival(id){
    const bot=byId(id);
    if(!bot)return;
    if(bot.community){
      if(overview)setOverview(false);
      cancelPath();
      const point=bot.root.position;
      targetLook(point.x,point.y+bot.faceHeight,point.z);
    }
    openPanel('bot',id);
  }
  function removeGuest(bot){
    for(const seat of room.seats){
      if(seat.occupied===bot.id)seat.occupied=null;
      if(seat.reserved===bot.id)seat.reserved=null;
      if(seat.sharedHome===bot.id)seat.sharedHome=null;
    }
    if(bot.sharedRoutine){
      sharedMembers=sharedMembers.filter(b=>b!==bot);
      for(const row of sharedRows)row.peers=row.peers.filter(b=>b!==bot);
      sharedChats.clear();
    }
    barOrders.delete(bot.id);
    if(lastHover?.bot===bot)clearHover();
    bot.root.removeFromParent();
    bot.shade.geometry.dispose();
    bot.hit.removeFromParent();
    bot.hit.geometry.dispose();
    proxies.splice(proxies.indexOf(bot.hit),1);
    bots.splice(bots.indexOf(bot),1);residents.delete(bot.id);
  }
  function editLocalBot(id,changes){
    const old=byId(id),saved=CabinBotCatalog.all().find(r=>r.id===id);
    if(!old||old.community||!saved)return {ok:false,error:'只能编辑当前浏览器里自己的 Bot。'};
    let record;
    try{record=CabinBotCatalog.update(id,changes);}catch(error){return {ok:false,error:error.message};}
    const position=old.root.position.clone(),rotation=old.root.rotation.y;
    const replacement=CabinCharacters.make(new T.Group(),{...CabinBotCatalog.definition(record),x:position.x,z:position.z,yaw:rotation},bots.length);
    fitCollision(replacement);
    removeGuest(old);
    replacement.root.position.set(position.x,0,position.z);replacement.x=position.x;replacement.z=position.z;
    registerBot(replacement);
    if(id===playerAvatarId){const result=selectPlayerAvatar(id,false);if(!result.ok)return {ok:true,notice:'资料已保存；'+result.error};}
    return {ok:true};
  }
  function deleteLocalBot(id){
    const bot=byId(id);
    if(!bot||bot.community||!CabinBotCatalog.all().some(r=>r.id===id))return {ok:false,error:'只能删除当前浏览器里自己的 Bot。'};
    if(playerAvatarId===id){const result=selectPlayerAvatar('default');if(!result.ok)return result;}
    try{CabinBotCatalog.remove(id);}catch(error){return {ok:false,error:error.message};}
    removeGuest(bot);$('botCount').textContent=String(bots.length).padStart(2,'0');
    return {ok:true};
  }
  function makeRoomForVisit(){
    if(bots.length<capacity)return true;
    const lastGuest=bots.slice().reverse().find(b=>(b.community||b.id.startsWith('guest-'))&&b.id!==selectedId&&
      !window.CabinWork?.singing(b.id)&&!window.CabinWork?.playingGuitar(b.id)&&!window.CabinWork?.isBeating(b.id));
    if(!lastGuest)return false;
    if(!lastGuest.community){
      const saved=CabinBotCatalog.all().find(r=>r.id===lastGuest.id);
      if(!saved)return false;
      waitingGuests.push(saved);
    }
    removeGuest(lastGuest);
    $('botCount').textContent=String(bots.length).padStart(2,'0');
    return true;
  }
  function visitWaitingGuest(id){
    const record=waitingGuests.find(r=>r.id===id);
    if(!record||!makeRoomForVisit())return;
    const guest=makeGuest(record,true);
    if(!guest){toast('过道暂时拥挤，稍后可以再进场');return;}
    waitingGuests.splice(waitingGuests.indexOf(record),1);
    registerBot(guest);
    showImportedBot(id);
  }
  function syncCommunityBots(profiles,featuredId,publicOrder=profiles){
    const incoming=new Map();
    for(const profile of profiles){
      const previous=incoming.get(profile.id);
      if(!previous||(profile.revision??0)>(previous.revision??0))incoming.set(profile.id,profile);
    }
    function latest(raw){
      const resident=byId(raw.id);
      const revision=raw.revision??0, residentRevision=resident?.revision??0;
      if(resident&&(residentRevision>revision||
        (residentRevision===revision&&resident.submitterName===CabinBotCatalog.communitySubmitterName(raw))))return resident;
      return CabinBotCatalog.fromCommunity(raw)||resident;
    }
    const desired=new Map();
    const privateGuests=bots.filter(b=>!b.community);
    let limit=capacity-privateGuests.length;
    // Visiting a named public Bot also works in a room filled entirely with
    // saved residents. Keep the displaced resident in the normal admission queue.
    if(limit===0&&featuredId&&profiles[0]?.id===featuredId&&makeRoomForVisit())limit++;
    const featured=incoming.get(featuredId);
    if(featured&&limit>0){
      const record=latest(featured);
      if(record?.id===featuredId)desired.set(record.id,record);
    }
    const reading=byId(selectedId);
    const readingRevision=reading?.revision, readingSubmitter=reading?.submitterName;
    if(reading?.community&&desired.size<limit&&!desired.has(reading.id)){
      const raw=incoming.get(reading.id);
      desired.set(reading.id,raw?latest(raw):reading);
    }
    for(const raw of incoming.values()){
      if(desired.size>=limit)break;
      if(desired.has(raw.id))continue;
      const record=latest(raw);
      if(record?.community)desired.set(record.id,record);
    }
    let changed=false;
    for(const bot of bots.slice()){
      if(!bot.community)continue;
      const record=desired.get(bot.id);
      if(record===bot)continue;
      const sameOutfit=record&&Object.keys(record.outfit).every(key=>record.outfit[key]===bot.outfit[key]);
      const sameSign=record&&(record.outfit.sign!=='name'||record.name===bot.name);
      if(record&&record.shape===bot.shape&&record.color===bot.color&&sameOutfit&&sameSign){
        Object.assign(bot,record);
      }else removeGuest(bot);
      changed=true;
    }
    for(const record of desired.values()){
      if(byId(record.id))continue;
      const guest=makeGuest(record,record.id===featuredId);
      if(guest){registerBot(guest);changed=true;}
    }
    if(sharedAudience)assignSharedAudience(publicOrder);
    if(changed){
      $('botCount').textContent=String(bots.length).padStart(2,'0');
      if(drawerMode==='roster')window.CabinWork?.render('roster');
      const current=reading&&byId(reading.id);
      if(drawerMode==='bot'&&reading?.community&&
        (current?.revision!==readingRevision||current?.submitterName!==readingSubmitter)){
        window.CabinWork?.render('bot',reading.id);
      }
    }
  }
  function setBotOutfit(id,raw){
    const b=byId(id);
    if(!b)return {ok:false,error:'找不到这位伙伴。'};
    const outfit=CabinBotAccessories.normalize(raw,b.shape);
    if(Object.keys(outfit).every(key=>outfit[key]===b.outfit[key]))return {ok:true};
    const model=CabinBotAccessories.build(b.shape,b.body,outfit,b.name),previousSize=b.pickSize;
    const body=CabinCharacters.bodyRadius(b,model),radius=collisionRadius(b,body),point=b.root.position;
    const reach=T.MathUtils.lerp(radius,Math.min(radius,b.benchLimit),b.benchMix);
    if(reach>b.radius&&blocker(b,point,point,reach,contacts.padding))
      return {ok:false,error:'身边有伙伴，等它让出一点空间再换装。'};
    try{CabinBotCatalog.saveOutfit(id,outfit);}
    catch{return {ok:false,error:'浏览器未能保存装饰，稍后可以再试。'};}
    CabinCharacters.dress(b,outfit,model);
    fitCollision(b,body);
    if(b.pickSize.some((size,i)=>size!==previousSize[i])){
      b.hit.geometry.dispose();b.hit.geometry=new T.BoxGeometry(...b.pickSize);
    }
    if(id===playerAvatarId){
      const update=selectPlayerAvatar(id,false);
      if(!update.ok)return {ok:true,notice:'装扮已保存；'+update.error};
    }
    return {ok:true};
  }
  if(!sharedAudience){
    for(const seat of room.seats){
      if(seat.initialGuest)settleInSeat(byId(seat.initialGuest),seat);
    }
    for(const b of bots){
      if(cardSpots[b.id]||b.seat!=null)continue;
      if(placeAtBarChat(b,barChats[0]))continue;
      if(!seatArrivingGuest(b,true))b.hold={kind:'idle',until:1.5+b.ix*.8};
    }
  }
  const waitingGuests=CabinBotCatalog.all();
  function admitSavedGuests(){
    while(waitingGuests.length&&bots.length<capacity){
      const b=makeGuest(waitingGuests[0]);
      if(!b)break;
      registerBot(b);waitingGuests.shift();
    }
  }
  admitSavedGuests();
  try{
    const saved=localStorage.getItem(playerAvatarKey);
    if(saved&&saved!=='default')selectPlayerAvatar(saved,false);
  }catch{}
  function assignSharedAudience(roster){
    const order=[...new Map(roster.map(record=>[record.id,record])).values()]
      .sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
    const ids=[...sharedHouseGuests.map(b=>b.id),...order.map(record=>record.id)];
    // A featured submission may be shown before the full catalogue arrives.
    for(const b of bots)if(b.community&&!ids.includes(b.id))ids.push(b.id);
    const next=new Map();
    for(const [index,id] of ids.entries()){
      const b=byId(id);
      const track=sharedAudience.seats[index]??sharedAudience.floor[index-sharedAudience.seats.length];
      if(b&&track)next.set(b,track);
    }
    if(next.size===sharedMembers.length&&sharedMembers.every(b=>next.get(b)===b.sharedRoutine))return;
    for(const b of sharedMembers){
      const old=b.sharedRoutine.seat;
      if(next.get(b)===b.sharedRoutine)continue;
      if(old?.occupied===b.id)old.occupied=null;
      if(old?.reserved===b.id)old.reserved=null;
      if(old?.sharedHome===b.id)old.sharedHome=null;
      b.sharedRoutine=null;b.sharedWalking=false;
    }
    sharedMembers=[...next.keys()];
    const rows=new Map();
    for(const [b,track] of next){
      const s=track.seat;
      if(b.sharedRoutine!==track){
        b.sharedRoutine=track;b.sharedCentre=s?seatPoint(b,s):null;b.hold=null;b.walk=null;b.seat=null;b.seatMotion=null;
        b.targetSeat=null;b.returnSeat=null;
      }
      if(!s)continue;
      s.sharedHome=b.id;
      if(s.rowName){
        const row=rows.get(s.rowName)??{anchor:room.seats.find(other=>other.rowName===s.rowName).id,peers:[]};
        row.peers.push(b);rows.set(s.rowName,row);
      }
    }
    sharedRows=[...rows.values()];
    for(const row of sharedRows)row.peers.sort((a,b)=>a.sharedRoutine.seat.placeNumber-b.sharedRoutine.seat.placeNumber);
    // A private guest may have sat down while the catalogue was loading.
    for(const b of bots){
      if(b.sharedRoutine||cardSpots[b.id])continue;
      const seat=room.seats[b.seat],target=b.targetSeat;
      if(!seat?.sharedHome&&!target?.sharedHome)continue;
      if(seat?.occupied===b.id)seat.occupied=null;
      releaseTripReservations(b);
      b.seat=null;b.seatMotion=null;b.benchMix=0;b.benchLimit=Infinity;
      const floor=guestSpawn(b);
      if(floor)b.root.position.set(floor.x,0,floor.z);
      abandon(b);
    }
    sharedChats.clear();
    updateSharedAudience(0);
  }

  const sharedTripSeconds=track=>track.trip?.duration??0;
  function sharedSeatPose(b,track,time){
    const {seat,trip}=track,root=b.root;
    const centre=b.sharedCentre,height=seat.surfaceY-.014;
    const age=sharedAudience.phase(time,track);
    b.sharedWalking=false;
    b.speed=0;b.seatMotion=null;
    b.benchLimit=seat.benchRadius??Infinity;
    if(!trip||age>=trip.duration){
      root.position.set(centre.x,height,centre.z);root.rotation.y=seat.yaw;
      b.seat=seat.id;b.benchMix=seat.bench?1:0;
      if(b.hold?.kind!=='seat')b.hold={kind:'seat',until:Infinity};
      b.status=b.hasCup?'坐着慢慢喝':'坐着歇一会儿';
      b.hold.nextSip=elapsed-(sharedAudience.wrap(time+seat.id*.87,9)-3.3);
      return;
    }
    const index=trip.legs.findIndex(leg=>age<leg.end);
    const leg=trip.legs[index],part=(age-leg.start)/(leg.end-leg.start);
    const {from,to,kind,heading}=leg;
    b.hold=null;b.seat=null;b.benchMix=0;
    if(kind==='rise'||kind==='sit'){
      const rising=kind==='rise';
      const fromYaw=rising?seat.yaw:trip.legs[index-1].heading;
      const finalYaw=rising?trip.legs[index+1].heading:seat.yaw;
      const motion={seat,entry:trip.entry,centre,height,rising,destination:rising?trip.entry:centre,
        fromYaw,turn:yawDelta(fromYaw,finalYaw)};
      b.seatMotion=motion;
      if(rising)b.seat=seat.id;
      poseSeatMotion(b,motion,part);
      b.status=rising?'正在起身':'正在坐下';
    }else if(kind==='pause'){
      root.position.set(from.x,0,from.z);
      const ageInLeg=age-leg.start,duration=leg.end-leg.start,ease=T.MathUtils.smoothstep;
      const glance=heading+yawDelta(heading,leg.facing)*ease(ageInLeg,0,.7);
      root.rotation.y=glance+yawDelta(glance,leg.exitHeading)*ease(ageInLeg,duration-.8,duration);
      if(track.bar)b.hold={kind:'barChat',group:sharedBar};
      else b.hold={kind:'listen'};
      b.status=track.bar?'在吧台边等同伴':from.x< -1.0?'站在火塘边听歌':'停下看看';
    }else{
      const ease=T.MathUtils.smoothstep(part,0,1);
      root.position.set(T.MathUtils.lerp(from.x,to.x,ease),0,T.MathUtils.lerp(from.z,to.z,ease));
      root.rotation.y=heading;
      b.sharedWalking=true;
      b.speed=Math.min(b.walkSpeed,Math.hypot(to.x-from.x,to.z-from.z)/(leg.end-leg.start)*6*part*(1-part));
      b.walkPhase=age*7.1;
      b.status=kind==='return'?'回原来的座位':'在屋里走走';
    }
  }

  function sharedSeatChats(time,dt){
    for(const {anchor,peers} of sharedRows){
      if(peers.length<2)continue;
      const period=18,rowTime=time+anchor*3.81;
      const phase=sharedAudience.wrap(rowTime,period),slot=Math.floor(rowTime/period);
      const random=sharedAudience.random(slot+anchor*499),delay=1.2+random()*3.2;
      if(phase<delay||phase>delay+10)continue;
      const starts=time-phase+delay;
      const stays=b=>{
        const track=b.sharedRoutine,age=sharedAudience.phase(starts,track);
        return b.hold?.kind==='seat'&&age>=sharedTripSeconds(track)&&
          (!track.trip||sharedAudience.phase(starts+10,track)>=age);
      };
      const pairs=[];
      for(let i=1;i<peers.length;i++){
        const first=peers[i-1],second=peers[i];
        if(adjacentSeats(first,second)&&stays(first)&&stays(second))pairs.push([first,second]);
      }
      if(!pairs.length)continue;
      const pair=pairs[Math.floor(random()*pairs.length)];
      if(random()<.5)pair.reverse();
      const [first,second]=pair;
      let chat=sharedChats.get(anchor);
      if(chat?.slot!==slot||chat.first!==first||chat.second!==second){
        chat=makeSeatChat(first,second,elapsed-(time-starts),random,true);
        chat.slot=slot;sharedChats.set(anchor,chat);
      }
      // Use the wall clock even in a throttled tab or on the first rendered frame.
      const localStart=elapsed-(time-starts),offsetTime=localStart-chat.start;
      chat.start=localStart;chat.until+=offsetTime;
      if(chat.clink){chat.clink.start+=offsetTime;chat.clink.contactAt+=offsetTime;}
      if(elapsed>=chat.until)continue;
      first.hold.chat=second.hold.chat=chat;
      if(chat.clink&&!chat.clink.tapped&&elapsed>=chat.clink.contactAt){
        chat.clink.tapped=true;
        if(entered&&dt>0&&time-lastSharedTick<.22&&elapsed-chat.clink.contactAt<.16){
          const {x,z}=chat.clink.point;
          window.CabinWork?.clink?.(Math.hypot(pos.x-x,pos.z-z));
        }
      }
    }
  }

  function sharedFloorPose(b,track,time){
    const {stroll}=track,root=b.root;
    b.sharedWalking=false;b.speed=0;
    b.hold??={kind:'listen'};
    b.status='靠边站着听歌';
    root.position.set(track.x,0,track.z);root.rotation.y=track.yaw;
    if(!stroll)return;
    const {end,heading,seconds,interval,offset}=stroll;
    const age=sharedAudience.wrap(time+offset,interval);
    const wait=2.6,leaving=age>=seconds+wait;
    if(age>=2*seconds+wait+.7){
      root.rotation.y=track.yaw+yawDelta(track.yaw,heading)*T.MathUtils.smoothstep(age,interval-.75,interval);
      return;
    }
    if(age>=seconds&&age<seconds+wait){
      root.position.set(end.x,0,end.z);
      root.rotation.y=heading+Math.PI*T.MathUtils.smoothstep(age-seconds,wait-.7,wait);
      return;
    }
    const step=T.MathUtils.clamp((leaving?age-seconds-wait:age)/seconds,0,1);
    const progress=T.MathUtils.smoothstep(step,0,1),fraction=leaving?1-progress:progress;
    root.position.set(T.MathUtils.lerp(track.x,end.x,fraction),0,T.MathUtils.lerp(track.z,end.z,fraction));
    const incoming=heading+(leaving?Math.PI:0);
    root.rotation.y=leaving&&step===1
      ?incoming+yawDelta(incoming,track.yaw)*T.MathUtils.smoothstep(age-2*seconds-wait,0,.7):incoming;
    if(step===1)return;
    b.sharedWalking=true;b.speed=.40*6*step*(1-step);b.walkPhase=age*7.1;
    b.hold=null;b.status='在屋里走走';
  }

  function updateSharedAudience(dt){
    if(!sharedAudience)return;
    const time=sharedAudience.clock();
    for(const b of sharedMembers){
      const track=b.sharedRoutine,s=track.seat,point=b.root.position,oldX=point.x,oldZ=point.z;
      b.sharedTime=time;
      if(s){
        b.hasCup=s.id%9===1||s.id%9===2;
        sharedSeatPose(b,track,time);
        // The catalogue may finish while the local visitor is already on this seat.
        const takenByVisitor=s.occupied===player.id||s.reserved===player.id;
        b.root.visible=!takenByVisitor||(!b.seatMotion&&b.seat==null);
        if(!b.root.visible){b.seat=null;b.seatMotion=null;b.hold=null;}
        if(b.hold)b.hold.chat=null;
        if(!s.occupied||s.occupied===b.id)s.occupied=b.seat==null?null:b.id;
        if(!s.reserved||s.reserved===b.id)s.reserved=b.seat==null?b.id:null;
      }else{
        b.root.visible=true;b.seat=null;b.seatMotion=null;b.benchMix=0;b.benchLimit=Infinity;
        sharedFloorPose(b,track,time);
      }
      const step=time-lastSharedTick;
      const moved=dt>0&&step>0&&step<.2;
      b.travelX=moved?(point.x-oldX)/step:0;b.travelZ=moved?(point.z-oldZ)/step:0;
    }
    sharedBar.members=sharedMembers.filter(b=>b.hold?.group===sharedBar);
    sharedBar.startedAt=elapsed-sharedAudience.wrap(time-27,93);
    sharedSeatChats(time,dt);
    lastSharedTick=time;
  }

  function adjacentSeats(first,second){
    const a=room.seats[first.seat],b=room.seats[second.seat];
    return a?.rowName&&a.rowName===b?.rowName&&Math.abs(a.placeNumber-b.placeNumber)===1;
  }
  function welcomeDrinks(b){
    const ownDrink=b.ix%11===6&&takeCup(b);
    if(ownDrink)b.hold.shareDrink=true;
    const neighbor=bots.find(other=>other!==b&&other.hold?.kind==='seat'&&adjacentSeats(b,other)&&
      (ownDrink?!other.hasCup:other.hasCup&&other.hold.shareDrink));
    if(!neighbor)return;
    const giver=ownDrink?b:neighbor,receiver=ownDrink?neighbor:b;
    if(takeCup(receiver)){
      giver.hold.shareDrink=false;
      receiver.hold.until=Math.max(receiver.hold.until,elapsed+16);
      const meetAt=elapsed+2.8+audienceRandom()*3;
      giver.hold.nextChat=Math.min(giver.hold.nextChat,meetAt);
      receiver.hold.nextChat=Math.min(receiver.hold.nextChat,meetAt);
    }
  }
  const seatRow=b=>room.seats[b.seat].rowName??b.seat;
  const readyToChat=b=>b.seat!=null&&b.hold?.kind==='seat'&&!b.seatMotion&&!isTalking(b);
  function nearbySeatmate(b,busyRows){
    const p=b.root.position;
    let partner=null,closest=1.02;
    for(const other of bots){
      if(other===b||other.sharedRoutine||!readyToChat(other)||other.hold.chat||busyRows.has(seatRow(other))||
        other.hold.nextChat>elapsed+4||other.sipMix>.10)continue;
      const q=other.root.position,dx=q.x-p.x,dz=q.z-p.z;
      const distance=Math.hypot(dx,dz);
      if(distance>1.02||Math.abs(q.y-p.y)>.19)continue;
      const score=b.hasCup&&other.hasCup&&adjacentSeats(b,other)?distance*.55:distance;
      if(score>=closest)continue;
      const direction=Math.atan2(dx,dz);
      if(Math.abs(yawDelta(b.root.rotation.y,direction))>2.06||
        Math.abs(yawDelta(other.root.rotation.y,direction+Math.PI))>2.06)continue;
      partner=other;closest=score;
    }
    return partner;
  }
  function prepareClink(first,second,start,shared){
    if(!first.hasCup||!second.hasCup||!adjacentSeats(first,second)||
      (!shared&&(elapsed<(first.nextClink??0)||elapsed<(second.nextClink??0))))return null;
    const a=first.root.position,b=second.root.position,dx=b.x-a.x,dz=b.z-a.z;
    const spacing=Math.hypot(dx,dz),fx=first.root.rotation.y,sx=second.root.rotation.y;
    if(spacing<.14||spacing>.42||Math.abs(a.y-b.y)>.08||Math.cos(fx-sx)<.65)return null;
    if(!shared)first.nextClink=second.nextClink=elapsed+26;
    return {start,contactAt:start+1.04,direction:new T.Vector3(dx/spacing,0,dz/spacing),
      point:new T.Vector3((a.x+b.x)/2+.080*(Math.sin(fx)+Math.sin(sx)),
        (a.y+b.y)/2+Math.min(first.height,second.height)*.74,
        (a.z+b.z)/2+.080*(Math.cos(fx)+Math.cos(sx)))};
  }
  function makeSeatChat(first,second,start,random,shared=false){
    const replyAt=2.8+random()*.8,lineEnd=replyAt-.72;
    const replyEnd=replyAt+1.5+random()*.55;
    const clink=prepareClink(first,second,start+replyEnd+.78,shared);
    const sipAt=clink?replyEnd+2.66:replyEnd+.70;
    const sipper=random()<.65?(second.hasCup?second:first.hasCup?first:null):null;
    const turnBackAt=replyEnd+(clink?2.55:.67);
    // The listener settles a little later. Both turns fit in the shared 10-second window.
    const until=start+turnBackAt+1.78;
    return {first,second,start,lineEnd,replyAt,replyEnd,turnBackAt,until,clink,sipper,sipAt,shared};
  }
  function startSeatChat(first,second){
    const chat=makeSeatChat(first,second,elapsed,audienceRandom);
    for(const b of [first,second]){
      b.hold.chat=chat;
      b.hold.nextChat=chat.until+9+audienceRandom()*13;
      b.hold.nextSip=Math.max(b.hold.nextSip,chat.until+1.4+audienceRandom()*3);
    }
  }
  function tickSeatChats(performing,sound){
    if(!entered)return;
    const busyRows=new Set();
    for(const b of bots){
      const chat=b.hold?.chat;
      if(!chat)continue;
      if(chat.shared){busyRows.add(seatRow(b));continue;}
      const {first,second,clink}=chat;
      if(elapsed>=chat.until||[first,second].some(peer=>!readyToChat(peer)||
        peer.hold.chat!==chat||byId(peer.id)!==peer)){
        for(const peer of [first,second])if(peer.hold?.chat===chat)peer.hold.chat=null;
        continue;
      }
      busyRows.add(seatRow(b));
      if(b===first&&clink&&!clink.tapped&&first.hasCup&&second.hasCup&&elapsed>=clink.contactAt){
        clink.tapped=true;
        sound?.clink?.(Math.hypot(pos.x-clink.point.x,pos.z-clink.point.z));
      }
    }
    if(elapsed<nextSeatChat)return;
    nextSeatChat=elapsed+.42;
    for(const b of bots){
      if(b.sharedRoutine||!readyToChat(b)||b.hold.chat||elapsed<b.hold.nextChat||busyRows.has(seatRow(b))||b.sipMix>.10)continue;
      b.hold.nextChat=elapsed+2.4+audienceRandom()*4;
      if(performing&&audienceRandom()>.24)continue;
      const partner=nearbySeatmate(b,busyRows);
      if(!partner)continue;
      startSeatChat(b,partner);
      nextSeatChat=elapsed+.72+audienceRandom()*.78;
      break;
    }
  }
  function sipPulse(age,duration){
    return age>=0&&age<duration?Math.sin(Math.PI*age/duration)**2:0;
  }

  function conversationNod(age,speaking){
    return speaking?.042*Math.sin(age*9):.048*(.5+.5*Math.sin(age*4.8));
  }
  function closestSeatTurn(b,candidates,range,towardSeatmate=false){
    const p=b.root.position;
    let closestTurn=null,nearest=range*range;
    for(const other of candidates){
      if(other===b||other.seatMotion||(towardSeatmate&&other.hold?.kind!=='seat'))continue;
      const q=other.root.position,dx=q.x-p.x,dz=q.z-p.z;
      const distance=dx*dx+dz*dz;
      if(distance>=nearest||Math.abs(q.y-p.y)>.65)continue;
      const turn=yawDelta(b.root.rotation.y,Math.atan2(dx,dz));
      if(Math.abs(turn)>(towardSeatmate?2.05:1.55))continue;
      closestTurn=turn;nearest=distance;
    }
    return closestTurn;
  }
  function sharedQuietGesture(b,time,passers){
    const seat=b.sharedRoutine.seat.id,clock=time+.731*seat,period=10.7;
    const random=sharedAudience.random(Math.floor(clock/period)+seat*263);
    const age=sharedAudience.wrap(clock,period)-random()*5.9;
    const duration=1.55+random()*.93;
    if(age<0||age>=duration)return null;
    return {start:elapsed-age,duration,side:random()<.5?-1:1,turn:closestSeatTurn(b,passers,1.3)};
  }
  function quietSeatGesture(b,hold,passers){
    let gesture=hold.gesture;
    if(gesture&&elapsed<gesture.start+gesture.duration)return gesture;
    hold.gesture=null;
    hold.nextGesture??=elapsed+1.2+seatGestureRandom()*5;
    hold.nextLook??=elapsed+seatGestureRandom();
    let turn=null;
    if(elapsed>=hold.nextLook){
      hold.nextLook=elapsed+.55+seatGestureRandom()*.55;
      turn=closestSeatTurn(b,passers,1.35);
      if(turn!=null)hold.nextLook=elapsed+5+seatGestureRandom()*3;
    }
    if(turn==null&&elapsed<hold.nextGesture)return null;
    if(turn==null&&seatGestureRandom()<.38)turn=closestSeatTurn(b,bots,1.05,true);
    hold.nextGesture=elapsed+6+seatGestureRandom()*7;
    gesture={start:elapsed,duration:1.65+seatGestureRandom()*.9,turn,
      side:seatGestureRandom()<.5?-1:1};
    return hold.gesture=gesture;
  }

  const musicListeners=new Set();
  function canFollowMusic(b){
    const {x,z}=b.root.position;
    return b.root.visible&&!b.seatMotion&&!b.walk&&!b.sharedWalking&&
      (b.hold?.kind==='seat'||b.hold?.kind==='listen')&&
      x>-5.85&&x<2.4&&z> -2.45&&z<3.45;
  }
  function chooseMusicListeners(beat){
    if(beat==null){musicListeners.clear();return;}
    for(const b of musicListeners)if(!canFollowMusic(b))musicListeners.delete(b);
    if(musicListeners.size>=7)return;

    const candidates=bots.filter(canFollowMusic);
    const total=Math.min(7,Math.ceil(candidates.length*.28));
    if(musicListeners.size>=total)return;
    const score=b=>Math.hypot(b.root.position.x+2.8,b.root.position.z+.80)+.9*((b.ix*37)%17)/17;
    candidates.sort((a,b)=>score(a)-score(b));
    for(const b of candidates){
      musicListeners.add(b);
      if(musicListeners.size>=total)break;
    }
  }

  function audiencePose(b,talking,performing,beat,dt,passers){
    const hold=b.hold;
    const seated=hold?.kind==='seat'&&b.seat!=null;
    const barChat=hold?.kind==='barChat'?hold.group:null;
    const standing=hold?.kind==='listen'||barChat;
    b.sipMix=0;
    if((!entered&&!b.sharedRoutine)||b.seatMotion||b.walk||(!seated&&!standing))return null;

    const point=b.root.position;
    let focus=cardSpots.vocal;
    const activityTime=b.sharedTime??elapsed;
    let pitch=.019*Math.sin(activityTime*1.15+b.phase),lean=.026*Math.sin(activityTime*.64+b.phase);

    let chatTurn=0,toast=null;
    if(seated){
      const chat=hold.chat;
      b.status=chat?'和邻座低声聊天':b.hasCup?'坐着慢慢喝':performing?'坐着听歌':'坐着歇一会儿';
      if(chat){
        const first=chat.first===b,age=elapsed-chat.start;
        const {lineEnd,replyAt,replyEnd,turnBackAt,clink}=chat;
        focus=(first?chat.second:chat.first).root.position;
        const sayAt=first?.37:replyAt,sayEnd=first?lineEnd:replyEnd;
        const {smoothstep:ease,smootherstep:turnEase}=T.MathUtils;
        const backAt=turnBackAt+(first?0:.22);
        chatTurn=turnEase(age,first?0:.62,first?.76:1.42)*(1-turnEase(age,backAt,backAt+(first?1.52:1.56)));
        const speaking=ease(age,sayAt,sayAt+.22)*(1-ease(age,sayEnd-.23,sayEnd));
        const nod=sipPulse(age-(first?replyEnd+.14:lineEnd+.08),.50);
        pitch+=(.048+.032*Math.sin((age-sayAt)*10))*speaking+.13*nod;
        if(chat.sipper===b)b.sipMix=sipPulse(age-chat.sipAt,1.25);
        if(clink&&chat.first.hasCup&&chat.second.hasCup){
          const reach=ease(elapsed,clink.start+(first?0:.23),clink.contactAt)*
            (1-ease(elapsed,clink.contactAt+.12,clink.contactAt+(first?.88:.67)));
          if(reach>.001){
            toast={point:clink.point,direction:clink.direction,side:first?-1:1,reach};
            b.status='和邻座碰杯';
          }
        }
      }else if(!talking&&b.hasCup){
        const age=elapsed-hold.nextSip;
        if(age>1.65)hold.nextSip=elapsed+5+audienceRandom()*5;
        else b.sipMix=sipPulse(age,1.65);
      }
      pitch+=.06*b.sipMix;
    }
    if(barChat){
      const members=barChat.members;
      b.status=members.length>1?'在吧台边站着聊天':'在吧台边等同伴';
      if(members.length>1){
        const age=elapsed-(barChat.startedAt??elapsed);
        const speaker=members[Math.floor(age/1.25)%members.length];
        const listener=members[(members.indexOf(b)+1)%members.length];
        focus=(b===speaker?listener:speaker).root.position;
        pitch+=conversationNod(age,b===speaker);
      }
    }
    if(talking)focus=pos;
    const heading=Math.atan2(focus.x-point.x,focus.z-point.z);
    if(standing&&!talking&&!b.sharedRoutine)turnTo(b,heading,dt);
    const offset=yawDelta(b.root.rotation.y,heading);
    if(chatTurn)lean+=.078*Math.sign(offset)*chatTurn;
    if(!talking&&!hold.chat&&b.sipMix<.10&&beat!=null&&musicListeners.has(b)){
      const offset=.02+(b.ix*7%11)*.014;
      const accent=beat-offset-b.ix%2;
      const pulse=.5+.5*Math.cos(Math.PI*accent);
      const moreSway=b.ix%3===0,mix=.72+(b.ix*3%5)*.07;
      pitch+=(moreSway?.080:.135)*mix*pulse**3;
      lean+=(moreSway?.095:.057)*mix*Math.sin(Math.PI*.5*accent+(b.ix%4-1.5)*.20);
    }
    const amount=reduceMotion?.62:1;
    const relaxed=seated&&!performing&&!hold.chat&&!talking&&b.sipMix===0;
    let yaw=T.MathUtils.clamp(offset,-.36,.36),settle=0;
    if(seated&&!talking){
      yaw=T.MathUtils.lerp(seatGazes[b.seat],T.MathUtils.clamp(offset,-1.10,1.10),chatTurn);
    }
    if(relaxed){
      const gesture=b.sharedRoutine?sharedQuietGesture(b,activityTime,passers):quietSeatGesture(b,hold,passers);
      if(gesture){
        const progress=(elapsed-gesture.start)/gesture.duration;
        const ease=T.MathUtils.smoothstep(progress,0,.26)*(1-T.MathUtils.smoothstep(progress,.65,1));
        if(gesture.turn!=null){
          yaw=T.MathUtils.lerp(yaw,T.MathUtils.clamp(gesture.turn,-.72,.72),ease);
          pitch+=.083*ease;lean+=.045*Math.sign(gesture.turn)*ease;
        }else{
          pitch+=.065*ease;lean+=.18*gesture.side*ease;settle=.037*ease;
        }
      }
    }else if(seated)hold.gesture=null;
    const pose=b.audiencePose??={yaw:0,pitch:0,lean:0,settle:0};
    pose.yaw=yaw*amount;pose.pitch=pitch*amount;pose.lean=lean*amount;pose.settle=settle*amount;pose.toast=toast;
    return pose;
  }

  if(sharedAudience)assignSharedAudience([]);
  let nextAdmission=8;
  function tickAgents(dt){
    if(waitingGuests.length&&elapsed>=nextAdmission){admitSavedGuests();nextAdmission=elapsed+8;}
    const snd=window.CabinWork;
    const performing=snd?.singing()||snd?.playingGuitar()||snd?.isBeating('beat');
    const beat=snd?.audienceBeat?.();
    tickBarChats();
    tickSeatChats(performing,snd);
    chooseMusicListeners(beat);
    const passers=!performing&&entered?bots.filter(b=>(b.walk||b.sharedWalking)&&b.speed>.10):[];
    if(!performing&&player.root.visible&&player.speed>.10)passers.push(player);
    for(const b of bots){const talking=isTalking(b);
      if(!b.sharedRoutine){
        if(b.seatMotion)advanceSeatMotion(b,dt);
        else if(!talking&&b.walk)advance(b,dt);
        else if(!talking&&b.hold&&elapsed>b.hold.until&&(b.hold.kind!=='seat'||(b.hasCup&&!b.hold.chat))){
          const kind=b.hold.kind;b.hold=null;
          if(kind==='ordering'){
            takeCup(b);barOrders.delete(b.id);findSeat(b);
          }else if(kind==='seat'){
            b.hasCup=false;b.status='坐着听歌';holdSeat(b);
          }else if(kind==='barChat'||kind==='barChatExit')leaveBarChat(b);
          else findSeat(b);
        }
      }
      b.listening=talking||b.walk?.blockedAt!=null;
      if(talking&&!b.sharedRoutine)b.speed=0;
      if(!b.sharedRoutine&&!b.seatMotion&&talking&&b.seat==null&&!cardSpots[b.id])turnTo(b,Math.atan2(pos.x-b.root.position.x,pos.z-b.root.position.z),dt);
      else if(b.hold?.kind==='ordering')turnTo(b,Math.PI,dt);
      CabinCharacters.animate(b,b.sharedTime??tNow,dt,b.props.guitar?snd?.guitarCue(b.id):null,
        (b.id==='bar'&&barOrders.size>0)||!!snd?.isServing(b.id),!!snd?.isBeating(b.id),
        b.props.kit?snd?.kitCue(b.id):null,b.props.voice?snd?.vocalCue(b.id):null,
        audiencePose(b,talking,performing,beat,dt,passers));
    }
    tickSeatTrips(snd);
    // A later walker may have nudged an earlier one. Use the final positions
    // for both next frame's motion prediction and this frame's click targets.
    for(const b of bots){
      const p=b.root.position;
      if(!b.sharedRoutine){b.travelX=(p.x-b.frameStartX)/dt;b.travelZ=(p.z-b.frameStartZ)/dt;}
      const liftY=b.motion.position.y*b.model.scale.y;
      b.hit.position.set(p.x,p.y+(b.visualHeight+liftY)/2,p.z);
      b.hit.rotation.y=b.root.rotation.y;b.hit.scale.y=b.motion.scale.y*b.seatedHeightScale;b.hit.updateMatrixWorld();
      roomLights.contactShadow(b);
    }
    byId('singer').status=snd?.playingGuitar('singer')?'正在弹吉他':'抱琴候场';
    byId('vocal').status=snd?.singing('vocal')?'正在演唱':'麦克风前候场';
    byId('beat').status=snd?.followingMusic('beat')?'随音乐跟拍':snd?.isBeating('beat')?'正在打架子鼓':'鼓凳上候场';
    byId('bar').status=barOrders.size||snd?.isServing('bar')?'正在调饮':'照看吧台';
  }
  const ray=new T.Raycaster(),mouse=new T.Vector2(),ground=new T.Plane(new T.Vector3(0,1,0),0),floorHit=new T.Vector3();
  function cast(e){
    const {left,top,width,height}=canvasBox;
    mouse.set((e.clientX-left)/width*2-1,1-(e.clientY-top)/height*2);
    ray.setFromCamera(mouse,camera);
  }
  function visibleSceneTarget(hit){
    // Leave room for trim and accessories on the object being picked.
    const previousFar=ray.far,blockers=[];
    ray.far=Math.max(0,hit.distance-.16);
    scene.traverseVisible(o=>{
      if(!blockers.length&&o.isMesh&&o.material.visible&&!o.material.transparent){
        ray.intersectObject(o,false,blockers);
      }
    });
    ray.far=previousFar;
    return !blockers.length;
  }
  function pick(e,hover=false){
    cast(e);
    // A door leaf moves during entry and disappears with the roof in cutaway view.
    const active=proxies.filter(proxy=>{
      if(proxy.parent===scene)return proxy.userData.bot?.root.visible!==false;
      for(let p=proxy.parent;p;p=p.parent)if(!p.visible)return false;
      proxy.updateWorldMatrix(true,false);
      return true;
    });
    const hits=ray.intersectObjects(active,false);
    const first=hits[0];
    if(!first||(!overview&&first.distance>16.5))return null;
    // A work station covers a whole desk. Its tabletop or song board has its own story.
    if(first.object.userData.kind==='station'){
      const detail=hits.find(h=>h.distance-first.distance<.65&&h.object.userData.kind==='exhibit');
      if(detail&&visibleSceneTarget(detail))return detail.object.userData;
    }
    const target=first.object.userData;
    if((target.exhibit||target.kind==='portal'||(hover&&target.bot))&&!visibleSceneTarget(first))return null;
    return target;
  }
  function finishPlayerSeatMotion(){
    const action=afterSeatMotion;afterSeatMotion=null;action?.();
  }
  function stand(silent=false,after=null){
    if(player.seatMotion){
      afterSeatMotion=player.seatMotion.rising?after:()=>stand(silent,after);
      return true;
    }
    if(player.seat==null)return false;
    const seat=room.seats[player.seat],entry=seatEntrance(player,seat);
    if(!entry){toast('等旁边的伙伴让出过道再起身');return false;}
    afterSeatMotion=after;desiredLook=null;
    startSeatMotion(player,seat,entry,true);$('seatBadge').hidden=true;
    if(!silent)toast('正在起身');
    return true;
  }
  function cancelPath(){
    if(player.walk){player.walk=null;player.speed=0;}
    afterSeatMotion=null;
    if(!player.seatMotion&&player.targetSeat){player.targetSeat.reserved=null;player.targetSeat=null;}
  }
  function jumpPlayer(){
    if(!entered||document.hidden||jumpSpeed!==null||overview||drawerMode||mapDialog.open||classroomDialog.open)return;
    if(player.seat!==null||player.seatMotion){stand(true,jumpPlayer);return;}
    cancelPath();
    desiredLook=null;framedExhibit=null;
    const maximumRise=Math.max(.16,jumpApex-pos.y);
    const rise=moveKeys.some(key=>keys.has(key))?maximumRise:Math.min(idleJumpRise,maximumRise);
    jumpSpeed=Math.sqrt(2*jumpGravity*rise);
  }
  function pathPlayer(target,done,path){
    clearKeys();cancelPath();framedExhibit=null;desiredLook=null;
    if(player.seat!=null||player.seatMotion)return stand(true,()=>pathPlayer(target,done));
    if(!walk(player,target,done,'在屋里走动',path)){toast('那里走不过去，请换一个落脚点');return false;}
    const end=player.walk.goal;
    movePoint.position.set(end.x,.032,end.z);movePoint.material.opacity=.88;
    return true;
  }
  function chooseSeat(s){
    if(overview)setOverview(false);
    if(s.occupied===player.id){stand();return;}
    if(s.occupied||s.reserved||s.sharedHome){toast('这个座位已经有人选了');return;}
    close();cancelPath();
    if(player.seat!=null||player.seatMotion){stand(true,()=>chooseSeat(s));return;}
    const path=seatRoute(player,s);
    if(!path){toast('通往这个座位的过道暂时被挡住了');return;}
    if(!pathPlayer(path.at(-1),()=>{if(!beginSitting(player,s)){cancelPath();toast('这个位置暂时坐不下');}},path))return;
    s.reserved=player.id;player.targetSeat=s;toast('去'+s.label+'坐下');
  }
  const roomCanvasHint=canvas.getAttribute('aria-label'),roomMotionHint=$('motionHelp').textContent;
  let desiredLook=null,overview=false,indoorFov=roomZoom;
  function setOverview(next){
    if(!entered&&next)return;
    overview=next;
    for(const o of room.loftHide)o.visible=!next;
    releaseCanvasPointer();clearHover();
    const toggle=$('overviewBtn');
    toggle.lastChild.textContent=next?'回屋内':'全屋';toggle.setAttribute('aria-pressed',String(next));
    main.classList.toggle('overview',next);
    $('motionHelp').textContent=next?'点 Bot 互动 · 点物件看故事 · 点地板回屋内':roomMotionHint;
    canvas.setAttribute('aria-label',next?'小屋全景。点机器人互动，点物件查看故事，点地板走进屋内。':roomCanvasHint);
    cutaway.stage.visible=next;
    scene.background.set(next?cutaway.background:0x435760);renderer.shadowMap.needsUpdate=true;
    interactiveUntil=elapsed+.45;
    if(next){
      indoorFov=camera.fov;
      desiredLook=null;framedExhibit=null;clearKeys();cancelPath();close();fitOverview();
    }else{
      camera.fov=indoorFov;
      camera.clearViewOffset();
    }
    canvas.focus({preventScroll:true});
  }
  $('overviewBtn').onclick=()=>setOverview(!overview);

  function targetLook(x,y,z){interactiveUntil=elapsed+.85;desiredLook={x,y,z};}
  function playerRouteBeside(bot,angle,extraClearance){
    const p=bot.root.position,gap=player.radius+bot.radius+contacts.padding+.008;
    for(const extra of extraClearance)for(const offset of [0,.45,-.45,.90,-.90,1.48,-1.48,2.25,-2.25,Math.PI]){
      const heading=angle+offset,distance=gap+extra;
      const goal={x:p.x+Math.sin(heading)*distance,z:p.z+Math.cos(heading)*distance};
      if(!nav.clear(goal.x,goal.z,player.routeRadius)||!canPass(player,goal,goal))continue;
      const path=plan(player,goal);
      if(path)return path;
    }
    return null;
  }
  let socialMotion=null;
  const snowballs=[];
  const snowGeometry=new T.SphereGeometry(.035,16,12);
  const snowMaterial=new T.MeshStandardMaterial({color:0xf8fcff,roughness:.9});
  function interactWithBot(id,action){
    const bot=byId(id);
    if(!entered||!bot){toast('请先进屋，再选择一位 Bot');return false;}
    if(action==='sit'){
      const available=room.seats.filter(s=>!s.occupied&&!s.reserved).sort((a,b)=>
        Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z));
      const seat=available.find(s=>seatRoute(player,s));
      if(!seat){toast('附近暂时没有可到达的空座');return false;}
      chooseSeat(seat);return true;
    }
    if(action==='snowball'){
      const snow=new T.Mesh(snowGeometry,snowMaterial);snow.name='雪球';snow.castShadow=true;scene.add(snow);
      const from=pos.clone().add(new T.Vector3(0,player.height*.75+.08,0));
      snow.position.copy(from);snowballs.push({snow,from,target:bot,start:elapsed});
      close();toast('向 '+bot.name+' 扔了一个雪球');return true;
    }
    if(action!=='fly'&&action!=='roll')return false;
    if(player.seat!=null||player.seatMotion){stand(true,()=>interactWithBot(id,action));return true;}
    if(socialMotion?.previousSpeed!=null)player.walkSpeed=socialMotion.previousSpeed;
    socialMotion={kind:action,start:elapsed,previousSpeed:player.walkSpeed};
    close();
    if(action==='roll'){
      player.walkSpeed=socialMotion.previousSpeed*2.3;
      const p=bot.root.position,dx=pos.x-p.x,dz=pos.z-p.z;
      const path=playerRouteBeside(bot,Math.atan2(dx,dz),[.12,.26,.53]);
      if(path)pathPlayer(path.at(-1),undefined,path);else toast('附近没有可滚动的通道');
    }else{cancelPath();toast('飞起来啦');}
    return true;
  }
  function updateSocialEffects(){
    for(let i=snowballs.length-1;i>=0;i--){
      const item=snowballs[i],u=T.MathUtils.clamp((elapsed-item.start)/.85,0,1),target=item.target.root.position;
      item.snow.position.lerpVectors(item.from,new T.Vector3(target.x,target.y+item.target.height*.55,target.z),u);
      item.snow.position.y+=.38*Math.sin(Math.PI*u);
      if(u>=1){scene.remove(item.snow);snowballs.splice(i,1);}
    }
    if(!socialMotion)return;
    const t=elapsed-socialMotion.start,duration=socialMotion.kind==='fly'?2.8:2.4;
    if(t>=duration){player.walkSpeed=socialMotion.previousSpeed;socialMotion=null;return;}
    const envelope=Math.sin(Math.PI*t/duration);
    if(socialMotion.kind==='fly'){
      player.motion.position.y+=.55*envelope/Math.max(player.model.scale.y,.01);
      player.motion.rotation.z+=.12*Math.sin(t*5)*envelope;
    }else player.motion.rotation.z+=t*13*envelope;
  }

  function goFloor(destination){
    if(player.seat!=null||player.seatMotion){stand(true,()=>goFloor(destination));return;}
    let path=plan(player,destination);
    if(!path){
      const near=blocker(player,destination,destination);
      if(near&&!near.seatMotion){
        const centre=near.root.position;
        const from=Math.hypot(destination.x-centre.x,destination.z-centre.z)>.02?destination:pos;
        path=playerRouteBeside(near,Math.atan2(from.x-centre.x,from.z-centre.z),[0,.10]);
      }
    }
    pathPlayer(destination,undefined,path);
  }
  function goBot(id){
    if(overview)setOverview(false);
    const b=byId(id);if(!b)return;
    close();b.waitForGuestUntil=elapsed+10;
    const greet=()=>{targetLook(b.root.position.x,b.root.position.y+b.faceHeight,b.root.position.z);openPanel('bot',id);};
    if(cardSpots[id]){pathPlayer(cardSpots[id],greet);return;}
    if(player.seat!=null||player.seatMotion){stand(true,()=>goBot(id));return;}
    clearKeys();cancelPath();
    const p=b.root.position,dx=pos.x-p.x,dz=pos.z-p.z;
    if(Math.hypot(dx,dz)<player.radius+b.radius+.048){greet();return;}
    const path=playerRouteBeside(b,Math.atan2(dx,dz),[0,.10,.26,.53]);
    if(path)pathPlayer(path.at(-1),greet,path);else toast('它身边暂时没有落脚点');
  }
  // Width and height in metres of the group a visitor came to inspect.
  // Portrait and landscape use the same framing without cropping the subject.
  const objectFrame={
    丽江:[3.75,1.86],大理:[3.05,2.32],成都:[2.34,1.58],西塘:[1.79,1.20],苏州:[1.42,1.56],
    阳朔:[2.95,2.95],贵阳:[.64,.54],郑州:[3.4,2.86],临沂:[2.12,1.96],合肥:[1.09,1.14],
    重庆:[3.85,1.75],西安:[3.90,3.08],厦门:[1.91,.82],拉萨:[2.08,1.67],
    济南:[5.35,3.32],青岛:[2.05,1.85],武汉:[.88,1.26],长沙:[.52,.53]
  };
  let entranceExhibit=null,framedExhibit=null,inspectionZoom=0;
  function frameExhibit(exhibit){
    framedExhibit=exhibit;inspectionZoom=0;targetLook(...exhibit.look);
    notify(exhibit.city+' · '+exhibit.item+'　点物件看故事',true);
  }
  function visitExhibit(city){
    const exhibit=room.exhibits?.find(item=>item.city===city);
    if(!exhibit)return;
    close();
    if(!entered){
      entranceExhibit=city;
      enter();
      return;
    }
    if(overview)setOverview(false);
    clearKeys();
    const [x,z]=exhibit.from;
    desiredLook=null;
    if(pathPlayer({x,z},()=>frameExhibit(exhibit))){
      toast('去看'+exhibit.city+'的'+exhibit.item);
    }
    canvas.focus({preventScroll:true});
  }
  const exhibitDialog=$('exhibitDialog');
  const paperGrain=window.CabinSurfaceImages?.['exhibit-aged-paper.webp']||'textures/exhibit-aged-paper.webp';
  exhibitDialog.style.setProperty('--book-grain',`url("${paperGrain}")`);
  const indexGrain=window.CabinSurfaceImages?.['music-paper-tooth.webp']||'textures/music-paper-tooth.webp';
  $('drawer').style.setProperty('--index-grain',`url("${indexGrain}")`);
  const drawerWood=window.CabinSurfaceImages?.['timber-color.webp']||'textures/timber-color.webp';
  $('drawer').style.setProperty('--drawer-wood',`url("${drawerWood}")`);
  let exhibitReturn=null;
  function openPanel(which,id){
    if(which==='creator')which='submission';
    if(which!=='submission')window.CabinSubmission?.dispose();
    if(publicSite&&which==='exchange')return;
    if(!entered&&which!=='origins'&&which!=='exhibit'&&which!=='exchange')return;
    if(which==='exhibit'&&!room.exhibits.some(e=>e.city===id))return;
    clearKeys();clearHover();
    if(which==='exhibit'){
      if(drawerMode!=='exhibit'){
        exhibitReturn=drawerMode==='origins'?{city:id,scroll:$('drawer').scrollTop}:null;
      }
      cancelPath();
      $('drawer').hidden=true;
      $('drawerBody').replaceChildren();
    }else{
      if(exhibitDialog.open)exhibitDialog.close();
      exhibitReturn=null;
      $('drawer').hidden=false;
    }
    drawerMode=which;selectedId=id||null;main.classList.add('panel-open');
    window.CabinWork?.render(which,id);
    if(which==='exhibit'){
      if(!exhibitDialog.open)exhibitDialog.showModal();
      exhibitDialog.querySelector('.exhibit-scroll').scrollTop=0;
      $('exhibitClose').focus({preventScroll:true});
    }else{
      $('drawer').scrollTop=0;$('closeDrawer').focus({preventScroll:true});
    }
  }
  function close(){
    window.CabinSubmission?.dispose();
    if(exhibitDialog.open)exhibitDialog.close();
    exhibitReturn=null;drawerMode=null;selectedId=null;
    $('drawer').hidden=true;main.classList.remove('panel-open');
  }
  function dismissExhibit(){
    const previous=exhibitReturn;
    close();
    if(previous){
      openPanel('origins');
      $('drawer').scrollTop=previous.scroll;
      $('drawerBody').querySelector('[data-story="'+previous.city+'"]')?.focus({preventScroll:true});
    }else{
      (entered?canvas:$('enter')).focus({preventScroll:true});
    }
  }
  $('exhibitClose').onclick=dismissExhibit;
  exhibitDialog.addEventListener('cancel',e=>{e.preventDefault();dismissExhibit();});
  function outsideCard(e){
    const box=exhibitDialog.getBoundingClientRect();
    return e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom;
  }
  let backdropPress=false;
  exhibitDialog.addEventListener('pointerdown',e=>{backdropPress=e.target===exhibitDialog&&outsideCard(e);});
  exhibitDialog.addEventListener('click',e=>{
    if(backdropPress&&e.target===exhibitDialog&&outsideCard(e))dismissExhibit();
    backdropPress=false;
  });
  function setPlayerReveal(opacity){
    player.model.visible=player.shade.visible=opacity>0;
    for(const [shared,material] of playerMaterials){
      material.opacity=shared.opacity*opacity;
      const transparent=shared.transparent||opacity<1;
      if(material.transparent!==transparent){
        material.transparent=transparent;
        material.needsUpdate=true;
      }
    }
  }
  function enter(){
    if(entering||entered)return;
    const spawn=[landing,...[-.62,.62,-1.12,1.12].map(offset=>new T.Vector3(landing.x+offset,0,landing.z)),
      new T.Vector3(landing.x,0,landing.z+.32)].find(point=>nav.clear(point.x,point.z,player.routeRadius)&&canPass(player,point,point));
    if(!spawn){toast('门口有点挤，等伙伴走开再进屋');return;}
    releaseCanvasPointer();
    pos.copy(spawn);yaw=arrivalYaw;pitch=arrivalPitch;player.root.rotation.y=Math.PI+yaw;
    player.root.visible=true;playerView.reset();
    entering=true;doorProgress=0;doorShadowDirty=true;
    main.classList.add('entered');$('enter').disabled=true;$('entry').setAttribute('inert','');
    canvas.focus({preventScroll:true});
    window.CabinCommunity?.enterRoom();
  }
  const pointer={id:null,x:0,y:0,lx:0,ly:0,moved:false};
  let hoverPoint=null,hoverDirty=false,lastHover=null,lastHoverTime=-Infinity,touchTap=null;
  function releaseCanvasPointer(){
    const id=pointer.id;
    pointer.id=null;canvas.classList.remove('drag');
    if(id!==null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  function clearHover(){
    hoverPoint=null;hoverDirty=false;lastHover=null;lastHoverTime=-Infinity;
    hoverTag.hidden=true;xitangHovered=false;updateXitangStory();canvas.classList.remove('picking');
  }
  function updateHover(now,sceneMoving){
    if(!hoverPoint||(!hoverDirty&&!sceneMoving)||now-lastHoverTime<55)return;
    lastHoverTime=now;
    const h=pick(hoverPoint,true);
    const reposition=hoverDirty||h!==lastHover;
    hoverDirty=false;lastHover=h;
    canvas.classList.toggle('picking',!!h);
    xitangHovered=h?.kind==='xitangStory';updateXitangStory();
    if(h?.kind==='xitangStory'){hoverTag.hidden=true;return;}
    if(!h){hoverTag.hidden=true;return;}
    const botLabel=h.bot?.job?`${h.bot.name} · ${h.bot.job}`:h.bot?.name;
    const label=h.hint??botLabel??(h.exhibit?h.exhibit.city+' · '+h.exhibit.item+'　看故事':h.seat?(h.seat.occupied||h.seat.reserved?'有人 · ':'落座 · ')+h.seat.label:h.station.name);
    if(!reposition&&hoverTag.textContent===label)return;
    const {left,top,width,height}=canvasBox;
    hoverTag.textContent=label;hoverTag.hidden=false;
    hoverTag.style.left=Math.max(8,Math.min(width-hoverTag.offsetWidth-7,hoverPoint.clientX-left+13))+'px';
    hoverTag.style.top=Math.max(4,Math.min(height-hoverTag.offsetHeight-4,hoverPoint.clientY-top+16))+'px';
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||entering)return;
    if(pointer.id!==null){
      if((!entered||overview)&&e.pointerType==='touch')pointer.moved=true;
      return;
    }
    touchTap=null;clearHover();
    pointer.id=e.pointerId;pointer.x=pointer.lx=e.clientX;pointer.y=pointer.ly=e.clientY;
    pointer.moved=false;canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove',e=>{
    if(pointer.id===null){
      if(e.pointerType==='mouse'&&entered&&!drawerMode){
        hoverPoint={clientX:e.clientX,clientY:e.clientY};hoverDirty=true;
      }
      return;
    }
    if(pointer.id!==e.pointerId)return;
    const dx=e.clientX-pointer.lx,dy=e.clientY-pointer.ly;pointer.lx=e.clientX;pointer.ly=e.clientY;
    if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>4)pointer.moved=true;
    if(!entered||overview||!pointer.moved)return;
    desiredLook=null;framedExhibit=null;interactiveUntil=elapsed+.35;canvas.classList.add('drag');
    yaw+=dx*.0041;pitch=T.MathUtils.clamp(pitch+dy*.0034,-1.04,.60);
  });
  function useTarget(hit){
    if(hit.exhibit){cancelPath();openPanel('exhibit',hit.exhibit.city);}
    else if(hit.kind==='portal')openClassroom();
    else if(hit.bot)openPanel('bot',hit.bot.id);
    else if(hit.seat)chooseSeat(hit.seat);
    else if(hit.station)openPanel('bot',hit.station.action);
  }
  function tap(e){
    if(drawerMode){close();return;}
    if(!entered){enter();return;}
    const h=pick(e);if(h){useTarget(h);return;}
    cast(e);if(!ray.ray.intersectPlane(ground,floorHit)||(!overview&&floorHit.distanceTo(camera.position)>17))return;
    if(Math.abs(floorHit.x)>6.80||floorHit.z>5.12||floorHit.z< -5.23)return;const destination=floorHit.clone();if(overview)setOverview(false);goFloor(destination);
  }
  canvas.addEventListener('pointerup',e=>{
    if(pointer.id!==e.pointerId)return;
    const single=!pointer.moved;releaseCanvasPointer();
    if(!single)return;
    if(e.pointerType==='touch')touchTap={clientX:e.clientX,clientY:e.clientY};
    else tap(e);
  });
  // A touch can send its click to a control that appeared under the finger on pointerup.
  canvas.addEventListener('click',e=>{
    if(!e.detail||!touchTap)return;
    const point=touchTap;touchTap=null;tap(point);
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(pointer.id===e.pointerId)releaseCanvasPointer();
  });
  canvas.addEventListener('pointerleave',clearHover);
  canvas.addEventListener('wheel',e=>{
    if(drawerMode)return;
    e.preventDefault();
    if(!entered||overview)return;
    interactiveUntil=elapsed+.65;
    if(framedExhibit)inspectionZoom=T.MathUtils.clamp(inspectionZoom+Math.sign(e.deltaY)*2,-22,38);
    else zoom=T.MathUtils.clamp(zoom+Math.sign(e.deltaY)*2.1,46,83);
  },{passive:false});
  function clearKeys(){keys.clear();velocity.set(0,0,0);}
  window.addEventListener('blur',()=>{clearKeys();clearHover();});
  function showClassroom(){
    if(classroomFrame)return;
    releaseCanvasPointer();touchTap=null;
    returningFromClassroom=false;
    classroomBack.hidden=false;
    classroomFrame=document.createElement('iframe');
    classroomFrame.title=classroomDialog.getAttribute('aria-label');
    classroomFrame.src=classroomURL.href;
    classroomDialog.append(classroomFrame);
    classroomDialog.showModal();
    syncRoomFrames();
    window.CabinWork?.setPaused(true);
  }
  function hideClassroom(){
    if(!classroomFrame)return;
    classroomFrame.remove();classroomFrame=null;
    classroomDialog.close();
    if(openingShown&&!document.hidden)renderer.render(scene,camera);
    syncRoomFrames();
    window.CabinWork?.setPaused(false);
  }
  function openClassroom(){
    if(classroomFrame)return;
    // One history entry for the classroom, with the live cabin below it.
    history.pushState({...history.state,cabinClassroom:true},'');
    showClassroom();
  }
  function returnFromClassroom(){
    if(!classroomFrame||returningFromClassroom)return;
    returningFromClassroom=true;
    hideClassroom();
    if(history.state?.cabinClassroom)history.back();
  }
  classroomBack.onclick=returnFromClassroom;
  classroomDialog.addEventListener('cancel',event=>{event.preventDefault();returnFromClassroom();});
  treeLink.addEventListener('click',event=>{
    if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    openClassroom();
  });
  window.addEventListener('message',event=>{
    if(!classroomFrame||event.source!==classroomFrame.contentWindow||event.origin!==classroomURL.origin)return;
    if(event.data==='cabin-classroom-ready'){
      if(document.activeElement===classroomBack)classroomFrame.focus();
      classroomBack.hidden=true;
    }
    else if(event.data==='cabin-classroom-return')returnFromClassroom();
  });
  window.addEventListener('popstate',event=>{
    if(event.state?.cabinClassroom)showClassroom();
    else hideClassroom();
  });
  function backToDoor(){
    if(overview)setOverview(false);
    close();
    if(player.seat!==null)room.seats[player.seat].occupied=null;
    player.seat=null;player.seatMotion=null;player.benchMix=0;player.benchLimit=Infinity;cancelPath();$('seatBadge').hidden=true;
    player.root.visible=false;player.speed=player.stride=player.sitMix=0;playerView.reset();
    setPlayerReveal(0);
    player.travelX=player.travelZ=player.impact=0;player.touching=null;jumpSpeed=null;
    releaseCanvasPointer();clearKeys();
    entered=false;entering=false;framedExhibit=null;entranceExhibit=null;grokArrival=null;doorProgress=0;
    window.CabinCommunity?.leaveRoom();
    pos.copy(opening.position);yaw=opening.yaw;pitch=opening.pitch;zoom=roomZoom;desiredLook=null;interactiveUntil=0;
    clearHover();
    main.classList.remove('entered','in-room');$('entry').hidden=false;$('entry').removeAttribute('inert');$('enter').disabled=false;$('playUI').hidden=true;$('player-location').hidden=true;
    for(const {door,side} of room.doors)door.rotation.y=side*1.37;
    doorShadowDirty=false;renderer.shadowMap.needsUpdate=true;
    window.CabinWork?.leave?.();$('enter').focus({preventScroll:true});}

  document.addEventListener('keydown',e=>{
    if(classroomDialog.open||$('roomMapDialog').open||exhibitDialog.open)return;
    if(e.code==='Escape'){if(drawerMode)close();else if(overview)setOverview(false);else if(player.seat!=null||player.seatMotion)stand();else cancelPath();clearKeys();return;}
    const focused=document.activeElement;
    if(focused?.matches('input,textarea,select')||focused?.isContentEditable||drawerMode)return;
    if(!entered){if(e.code==='Enter'&&focused===canvas)enter();return;}
    if(e.code==='Space'){
      if(overview||focused?.closest('a,button,summary,[role="button"]')||e.altKey||e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      if(!e.repeat)jumpPlayer();
      return;
    }
    const moveKey=moveKeys.includes(e.code);
    if(moveKey||e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();if(overview||keys.has(e.code))return;
      keys.add(e.code);
      if(afterSeatMotion===jumpPlayer)return;
      cancelPath();
      if(moveKey&&(player.seat!==null||player.seatMotion))stand(true);
    }
  });document.addEventListener('keyup',e=>keys.delete(e.code));
  $('uploadBot').onclick=e=>{e.preventDefault();openPanel('submission');};
  $('enter').onclick=enter;$('closeDrawer').onclick=close;$('standBtn').onclick=()=>stand();
  for(const b of document.querySelectorAll('[data-open]'))b.onclick=()=>openPanel(b.dataset.open);
  let last=performance.now(),raf=0,nextFrame=0,previousRate=0,botMotionUntil=0;
  const locationLabel=$('loc-text'),ambientEvent=$('ambientEvent'),mapDialog=$('roomMapDialog'),dock=main.querySelector('.dock');
  const renderScales=[1,.85,.72,.60];
  let baseRatio=1,loadLevel=0,scaleLevel=0,sampleTime=0,slowTime=0,settledAt=0;
  let canvasBox;
  function setResolution(level){
    scaleLevel=level;
    const ratio=Math.min(baseRatio,Math.max(.70,baseRatio*renderScales[level]));
    renderer.setDrawingBufferSize(canvasBox.width,canvasBox.height,ratio);
  }
  function fitOverview(){
    const {width,height,top}=canvasBox;
    cutaway.fitCamera(camera,width,height,dock.getBoundingClientRect().top-top);
  }
  function size(){
    const previous=canvasBox;
    canvasBox=canvas.getBoundingClientRect();
    if(hoverPoint&&previous!==undefined&&
      (previous.left!==canvasBox.left||previous.top!==canvasBox.top||
        previous.width!==canvasBox.width||previous.height!==canvasBox.height))hoverDirty=true;
    const {width:w,height:h}=canvasBox;
    if(!w||!h)return;
    const zoom=window.visualViewport?.scale||1;
    const ratio=Math.min((devicePixelRatio||1)*zoom,(w<800?1.65:1.50)*zoom,Math.sqrt(2200000/(w*h)));
    if(previous?.width===w&&previous.height===h&&ratio===baseRatio)return;
    baseRatio=ratio;
    sampleTime=slowTime=0;setResolution(scaleLevel);
    camera.aspect=w/h;
    // Keep the same sightline on narrow screens while fitting both entrance lanterns.
    const lanternFov=T.MathUtils.radToDeg(2*Math.atan(.54/camera.aspect));
    openingFov=T.MathUtils.clamp(lanternFov,opening.fov,106);
    if(overview)fitOverview();
    else camera.updateProjectionMatrix();
  }
  function fitViewport(){
    // HUD anchors and ray picking share the visible rectangle when a browser
    // pans a magnified page or the on-screen keyboard reduces the usable height.
    const view=window.visualViewport,root=document.documentElement;
    const bounds={left:view?.offsetLeft??0,top:view?.offsetTop??0,
      width:view?.width??root.clientWidth,height:view?.height??root.clientHeight};
    bounds.right=Math.max(0,root.clientWidth-bounds.left-bounds.width);
    bounds.bottom=Math.max(0,root.clientHeight-bounds.top-bounds.height);
    for(const [edge,length] of Object.entries(bounds)){
      const key='--view-'+edge,value=length+'px';
      if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);
    }
    size();
  }
  // Measure actual presentation intervals only during continuous full-rate motion.
  // A single slow frame, a reading panel or a background tab shouldn't lower image quality.
  function paceResolution(time,delta,rate,continuing){
    if(rate!==60){
      sampleTime=slowTime=0;
      if(scaleLevel&&time-settledAt>1100)setResolution(0);
      return;
    }
    settledAt=time;
    if(continuing){
      const sample=Math.min(delta,100);
      sampleTime+=sample;
      if(delta>23)slowTime+=sample;
      if(sampleTime>=480&&slowTime>sampleTime*.55&&loadLevel<renderScales.length-1){
        loadLevel++;sampleTime=slowTime=0;
      }else if(sampleTime>=2400){
        if(slowTime<sampleTime*.06&&loadLevel>0)loadLevel--;
        sampleTime=slowTime=0;
      }
    }
    if(scaleLevel!==loadLevel)setResolution(loadLevel);
  }
  fitViewport();
  window.addEventListener('resize',fitViewport);
  window.visualViewport?.addEventListener('resize',fitViewport);
  window.visualViewport?.addEventListener('scroll',fitViewport);
  new ResizeObserver(size).observe(canvas);
  const projection=new T.Vector3();
  function hasVisibleBotMotion(){
    const {width,height}=canvasBox;
    return bots.some(bot=>{
      const animated=bot.stride>.025||bot.seatMotion||(bot.hasCup&&bot.seat!==null)||bot.props.shaker?.visible;
      if(!animated)return false;
      projection.copy(bot.root.position);
      projection.y+=bot.visualHeight+.105;
      projection.project(camera);
      if(projection.z>=1||projection.z<=-1)return false;
      const x=(projection.x*.5+.5)*width,y=(.5-projection.y*.5)*height;
      return x>-36&&x<width+36&&y>-36&&y<height+36;
    });
  }
  function steerPlayer(dt){
    if(!keys.size&&velocity.lengthSq()<=.0001){player.speed=0;return;}
    const forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const speed=player.walkSpeed*(jumpSpeed===null?1:1.7)/(Math.hypot(forward,side)||1);
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    let x=(-sin*forward+cos*side)*speed,z=(-cos*forward-sin*side)*speed;
    const traffic=contacts.ahead(player,x,z,.46);
    if(traffic){
      const pace=Math.hypot(x,z),lead=Math.max(0,(traffic.bot.vx*x+traffic.bot.vz*z)/(pace||1));
      const gap=Math.max(0,traffic.distance-.002);
      const limit=lead+Math.max(.072,Math.min(Math.sqrt(8.4*gap),9*gap));
      const inward=Math.max(0,-(x*traffic.x+z*traffic.z));
      const correction=inward*(1-Math.min(1,limit/(pace||1)));
      x+=traffic.x*correction;z+=traffic.z*correction;
    }
    const response=traffic?17:forward||side?12:22;
    velocity.x=T.MathUtils.damp(velocity.x,x,response,dt);
    velocity.z=T.MathUtils.damp(velocity.z,z,response,dt);
    const oldX=pos.x,oldZ=pos.z,dx=velocity.x*dt,dz=velocity.z*dt;
    contacts.move(player,dx,dz,dt,true);
    velocity.x=(pos.x-oldX)/dt;velocity.z=(pos.z-oldZ)/dt;
    const pace=Math.hypot(pos.x-oldX,pos.z-oldZ)/dt;
    player.speed=jumpSpeed===null?Math.min(player.walkSpeed,pace):0;
    if(pace>.055)turnTo(player,Math.atan2(pos.x-oldX,pos.z-oldZ),dt);
  }
  function advancePlayerLift(dt){
    const support=nav.surfaceBelow(pos,Math.max(player.routeRadius,player.radius));
    if(jumpSpeed===null&&pos.y===support)return;
    const previousSpeed=jumpSpeed??0;
    const height=pos.y+(previousSpeed-jumpGravity*dt*.5)*dt;
    const nextSpeed=previousSpeed-jumpGravity*dt;
    if(nextSpeed<=0&&height<=support){
      pos.y=support;jumpSpeed=null;
      player.impact=Math.max(player.impact||0,Math.min(.84,-nextSpeed*.16));
      player.impactX=player.impactZ=0;
    }else{
      pos.y=height;jumpSpeed=nextSpeed;
    }
  }
  function advancePlayerJump(dt){
    // Use shorter collision steps when rendering slows down near an edge.
    const steps=Math.ceil(dt/.025),step=dt/steps;
    for(let i=0;i<steps&&jumpSpeed!==null;i++){
      steerPlayer(step);
      advancePlayerLift(step);
    }
  }
  function updatePlayer(dt){
    const beforeX=pos.x,beforeZ=pos.z;
    if(entering){
      doorProgress=Math.min(1,doorProgress+dt*(reduceMotion?3:.44));
      const progress=T.MathUtils.smootherstep(doorProgress,0,1);
      for(const {door,side} of room.doors)door.rotation.y=side*(1.37+progress*.52);
      setPlayerReveal(T.MathUtils.smootherstep(doorProgress,.36,.94));
      if(doorProgress>=1){
        entering=false;entered=true;main.classList.add('in-room');
        $('entry').hidden=true;$('playUI').hidden=false;$('player-location').hidden=false;
        if(grokArrival){const id=grokArrival;grokArrival=null;greetArrival(id);}
        else if(entranceExhibit){const city=entranceExhibit;entranceExhibit=null;visitExhibit(city);}
        else notify('点「公开投稿」分享伙伴，点地板可以走动。',true);
      }
    }else if(entered){
      for(const {door,side} of room.doors)door.rotation.y=T.MathUtils.damp(door.rotation.y,side*.78,2.3,dt);
      if(doorShadowDirty&&room.doors.every(({door,side})=>Math.abs(door.rotation.y-side*.78)<.025)){
        doorShadowDirty=false;renderer.shadowMap.needsUpdate=true;
      }
      if(keys.size){
        yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt*1.55;
        desiredLook=null;framedExhibit=null;
      }
      if(player.seatMotion)advanceSeatMotion(player,dt);
      else if(jumpSpeed!==null)advancePlayerJump(dt);
      else if(player.seat===null){
        if(player.walk)advance(player,dt);else steerPlayer(dt);
        if(pos.y>0)advancePlayerLift(dt);
      }
      else player.speed=0;

      const seat=player.seat==null?null:room.seats[player.seat];
      const label=overview?'全屋俯瞰':seat?seat.label:pos.z>3?'门厅':pos.x< -1.1?(pos.z<-.9?'舞台边':'火塘边'):pos.x>2.1?(pos.z<0?'吧台边':'临窗席'):'小屋中央';
      if(locationLabel.textContent!==label)locationLabel.textContent=label;
      updateXitangStory();
      if(desiredLook){
        const heading=Math.atan2(pos.x-desiredLook.x,pos.z-desiredLook.z);
        yaw+=yawDelta(yaw,heading)*(1-Math.exp(-6*dt));
        if(player.seat==null&&!player.seatMotion&&!player.walk)turnTo(player,heading+Math.PI,dt);
      }
    }
    player.travelX=(pos.x-beforeX)/dt;player.travelZ=(pos.z-beforeZ)/dt;
    if(player.root.visible){
      CabinCharacters.animate(player,tNow,dt,null,false,false);
      roomLights.contactShadow(player);
      if(player.seat===null&&!player.seatMotion&&pos.y>0){
        const lift=pos.y-nav.surfaceBelow(pos,0);
        player.shade.position.y-=lift;
        player.shade.scale.x*=1+.42*lift;
        player.shade.scale.y*=1+.42*lift;
      }
    }
  }
  function updateLens(fov,dt,snap){
    const change=fov-camera.fov;
    if(Math.abs(change)<=.015)return;
    const step=change*(1-Math.exp(-7*dt)),maxStep=48*dt;
    camera.fov=snap?fov:camera.fov+T.MathUtils.clamp(step,-maxStep,maxStep);
    camera.updateProjectionMatrix();
  }
  function updateCamera(dt){
    if(overview){
      cutaway.frameCamera(camera);
    }else if(!player.root.visible){
      camera.position.copy(opening.position);camera.rotation.set(opening.pitch,opening.yaw,0,'YXZ');
      updateLens(openingFov,dt,true);
    }else{
      playerView.follow(camera,player,yaw,dt);
      const portrait=camera.aspect<1;
      let fov=zoom+(portrait?12:0);
      let lookTilt=pitch;
      if(desiredLook){
        const {x,y,z}=desiredLook;
        lookTilt=Math.atan2(y-camera.position.y,Math.hypot(x-camera.position.x,z-camera.position.z));
        pitch=T.MathUtils.damp(pitch,lookTilt,6,dt);
      }
      if(framedExhibit){
        const [w,h]=framedExhibit.frame??objectFrame[framedExhibit.city],[x,y,z]=framedExhibit.look;
        const distance=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z);
        const fit=T.MathUtils.radToDeg(2*Math.atan(Math.max(h,w/camera.aspect)/(2*distance)));
        const separation=Math.abs(lookTilt-playerView.bodyElevation(camera,player));
        const sharedFov=T.MathUtils.radToDeg(separation*1.85);
        fov=T.MathUtils.clamp(Math.max(fit+inspectionZoom,sharedFov),portrait?68:50,102);
      }
      const progress=T.MathUtils.smootherstep(doorProgress,0,1);
      updateLens(T.MathUtils.lerp(openingFov,fov,progress),dt,!entered);
      playerView.aim(camera,player,pitch,dt);
      if(!entered){
        camera.position.lerp(opening.position,1-progress);
        camera.rotation.set(T.MathUtils.lerp(opening.pitch,camera.rotation.x,progress),
          T.MathUtils.lerp(opening.yaw,yaw,progress),0,'YXZ');
      }
    }
    camera.updateMatrixWorld();
  }
  const api={interactWithBot,capacity,waitingGuests,visitWaitingGuest,overview:()=>overview,backToDoor,bots,byId,createBot,editLocalBot,deleteLocalBot,importGrok,showImportedBot,syncCommunityBots,setBotOutfit,selectPlayerAvatar,playerAppearances,createPlayerAppearance,updatePlayerAppearance,deletePlayerAppearance,playerAvatar:()=>playerAvatarId,player,room,scene,renderer,camera,open:openPanel,close,toast,notify,chooseSeat,goBot,visitExhibit,takeCup,entered:()=>entered,drawer:()=>drawerMode,selected:()=>selectedId,seat:()=>player.seat,position:()=>pos,roomTime:()=>elapsed*1000,serving:()=>barOrders.size>0,refresh:()=>drawerMode&&window.CabinWork?.render(drawerMode,selectedId)};
  window.Cabin=api;
  installCabinReflection(scene);
  const map=makeRoomMap(room,visitExhibit,clearKeys);
  map.update(pos,yaw);
  let nextDetailUpdate=0;
  function updateCrowdDetail(){
    if(elapsed<nextDetailUpdate)return;
    nextDetailUpdate=elapsed+.24;
    const focalPixels=canvasBox.height/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
    for(const bot of bots){
      const distance=camera.position.distanceTo(bot.root.position);
      const pixels=bot.width*focalPixels/Math.max(.1,distance);
      CabinBotArt.setDetail(bot,bots.length>=32&&pixels<(bot.distantMesh?62:48));
    }
  }
  function frame(n){
    if(document.hidden||classroomDialog.open)return;
    raf=requestAnimationFrame(frame);
    if(!openingReady||!window.CabinWork){last=n;return;}
    // Full-rate input and travel; the visible room keeps moving quietly behind a reading panel.
    const reading=exhibitDialog.open||mapDialog.open;
    const movingBots=!drawerMode&&entered&&elapsed<botMotionUntil;
    const active=entering||player.walk||player.seatMotion||jumpSpeed!==null||player.stride>.03||keys.size||
      (entered&&!overview&&pointer.id!==null)||elapsed<interactiveUntil||
      movingBots||window.CabinWork?.singing()||window.CabinWork?.playingGuitar()||window.CabinWork?.isBeating();
    const rate=reading?15:active?60:30,period=1000/rate;
    const continuing=rate===previousRate;
    if(!continuing){nextFrame=n;previousRate=rate;}
    if(n+.5<nextFrame)return;
    nextFrame+=period;
    if(nextFrame<=n+.5)nextFrame=n+period;
    paceResolution(n,n-last,rate,continuing);
    const dt=Math.min(.09,Math.max(.001,(n-last)/1000));last=n;elapsed+=dt;tNow+=dt;
    updateSharedAudience(dt);contacts.sync();updatePlayer(dt);updateSocialEffects();updateCamera(dt);map.update(pos,player.root.visible?player.root.rotation.y-Math.PI:yaw);tickAgents(dt);art.update(tNow);
    movePoint.material.opacity=Math.max(0,movePoint.material.opacity-dt*.55);movePoint.visible=movePoint.material.opacity>.01;
    if(elapsed-lastEvent>9&&ambientEvent.textContent)ambientEvent.textContent='';
    if(entered&&!drawerMode&&!reading){
      const visibleMotion=hasVisibleBotMotion();
      if(visibleMotion)botMotionUntil=elapsed+.28;
      updateHover(n,active||visibleMotion);
    }else if(hoverPoint)clearHover();
    const ambientTime=reduceMotion?0:tNow;
    room.portal.update(tNow);room.updateWindow(tNow);roomLights.update(ambientTime);hearthFire.update(ambientTime,tNow);
    updateCrowdDetail();window.CabinWork?.tick(dt);renderer.render(scene,camera);
    if(!window.SCENE_READY&&window.SCENE_STATUS.hearth!=="loading"){
      window.SCENE_READY=true;window.CabinFirstReadyAt=performance.now();window.finishCabinBoot?.();
      if(sharedAudience)window.CabinCommunity?.enterRoom();
    }
    if(!openingShown){
      openingShown=true;main.removeAttribute('data-loading');
    }
  }
  function syncRoomFrames(){
    cancelAnimationFrame(raf);
    if(document.hidden||classroomDialog.open){clearKeys();clearHover();return;}
    last=performance.now();previousRate=0;raf=requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',syncRoomFrames);
  if(history.state?.cabinClassroom)showClassroom();
  else syncRoomFrames();
})();
