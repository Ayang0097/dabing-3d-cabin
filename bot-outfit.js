globalThis.CabinOutfit = (() => {
  const options={
    hat:{name:'头部',styles:{
      pipedCap:'蓝色滚边鸭舌帽',baseball:'靛蓝鸭舌帽',sailor:'奶油水手帽',traveler:'烟棕旅行帽',sprout:'豆芽头饰',headphones:'复古耳机',
      strawHat:'浅麦草帽',aviator:'焦糖飞行帽',cookHat:'米白厨师帽',
      roseBow:'粉色蝴蝶结发夹',newsboy:'复古报童帽',flowerPin:'紫花发夹',pearls:'珍珠花朵发箍',
      beanie:'森林针织帽',crown:'小皇冠',flowerBeret:'花朵贝雷帽'
    }},
    clothes:{name:'服装',styles:{
      pinkGingham:'粉格蕾丝',lilacSatin:'紫色缎纱',sailorBlue:'蓝色水手服',
      starUtility:'橄榄工装马甲',starSailorStripe:'蓝白条纹水手服',starArgyle:'菱格针织开衫',
      peachFloral:'蜜桃碎花',yellowKnit:'雏菊针织',burgundyVelvet:'酒红丝绒',
      pinkCross:'粉格交叉裙',lilacWrap:'紫色裹身裙',sailorDress:'水手百褶裙',
      navyBlazer:'海军蓝西装',tweedVest:'粗花呢马甲',denimJacket:'牛仔外套',
      varsity:'绿色棒球服',rustCardigan:'赤陶针织开衫',tealJacket:'青色盘扣衫',
      canvasUtility:'沙色工装马甲',rugbyStripe:'蓝白条纹运动衫',quiltedGilet:'赭黄绗缝马甲',
      plumCorduroy:'梅紫灯芯绒夹克',olivePoncho:'橄榄绿斗篷',campShirt:'赤陶印花衬衫',
      linenPinafore:'湖蓝刺绣背带裙',coralPleats:'珊瑚褶裥斗篷裙',indigoDots:'靛蓝波点裙',
      sagePetal:'鼠尾草花瓣裙',apricotCrochet:'杏色钩花披肩',blueKimono:'靛蓝绗缝和风外套'
    }},
    glasses:{name:'眼镜',styles:{
      round:'复古圆框',square:'靛蓝方框',amber:'琥珀细框',blackSun:'炭黑方框墨镜',teaSun:'茶色圆框墨镜'
    }},
    scarf:{name:'颈饰',styles:{tartanScarf:'红格围巾',navyBow:'海军蓝领结',laceScarf:'蕾丝小围巾',plaidBow:'格纹小领结',knit:'砖红针织',stripe:'松绿条纹',kerchief:'姜黄方巾'}},
    eyes:{name:'眼睛表情',styles:{happy:'月牙眼',wink:'单眼眨',curious:'好奇眼',heartEyes:'心动爱心',starEyes:'闪闪星光',blushEyes:'害羞脸红',sleepyEyes:'困困半眯',boldEyes:'认真挑眉',surpriseEyes:'惊讶圆瞳',spiralEyes:'晕乎螺旋',pixelEyes:'像素低电量'}},
    sign:{name:'木牌',styles:{cabin:'小屋字样',name:'Bot 名字',note:'音符图案'}},
    back:{name:'背部',styles:{case:'迷你琴盒',littleBackpack:'焦糖迷你双肩包'}},
    wings:{name:'背部翅膀',styles:{littleWings:'奶油小翅膀',angelWings:'晨光天使羽翼',butterflyWings:'暮粉蝴蝶翼',fairyWings:'薄荷精灵翼',leafWings:'森林叶片翼',dragonWings:'苔绿小龙翼',batWings:'月夜蝙蝠翼',clockworkWings:'黄铜机械翼',crystalWings:'雾蓝冰晶翼'}},
    carry:{name:'随身物件',styles:{lantern:'暖光小提灯',satchel:'迷你斜挎邮差包'}},
    effect:{name:'跟随特效',styles:{fireflies:'萤火虫',starlight:'闪烁星光',hearts:'暖粉爱心',notes:'漂浮音符',petals:'飞舞花瓣',bubbles:'彩色泡泡',leaves:'轻盈落叶'}}
  };
  // Waterdrop collection: garments and accessories belong to this outline.
  Object.assign(options.clothes.styles,{
    dropRose:'蔷薇圆领裙',dropSailor:'晴蓝水手裙',dropLilac:'丁香针织斗篷',dropVelvet:'酒红丝绒礼裙',dropTweed:'奶油粗花呢裙',
    dropSuit:'海军蓝西装',dropDenim:'靛蓝背带装',dropDuffle:'赤陶牛角扣大衣',dropBomber:'雾蓝飞行夹克',dropVest:'燕麦针织背心'
  });
  // This collection belongs to the slanted pebble-shaped Bot.
  const pebbleWear={pebblePink:'粉色泡泡袖裙',pebbleDaisy:'奶油黄雏菊裙',pebbleLilac:'淡紫针织披肩裙',pebbleApron:'湖蓝刺绣围裙',pebbleBowDress:'豆沙蝴蝶结裙',pebbleSuit:'海军蓝小西装',pebbleTweed:'棕色粗花呢马甲',pebbleDenim:'牛仔小外套',pebbleVarsity:'森林绿棒球夹克',pebbleCardigan:'赭色针织开衫'};
  Object.assign(options.clothes.styles,pebbleWear);
  const cloudWear={cloudCoral:'珊瑚红刺绣短上衣（样衣）'};
  const gardenWear={
    gardenRose:'玫瑰碎花蕾丝裙',gardenApron:'粉格口袋围裙',gardenLilac:'丁香紫层叠花裙',gardenCable:'奶油绞花背带裙',gardenSailor:'海军蓝水手百褶裙',
    gardenDenim:'星章牛仔马甲',gardenBlazer:'校徽领带西装',gardenUtility:'橄榄绿多袋工装',gardenStripe:'船锚条纹水手衫',gardenArgyle:'菱格针织领结开衫'
  };
  const gardenAccessories=[
    ['hat','gardenRibbon','粉缎蝴蝶结发夹'],['hat','gardenPearls','珍珠花朵发箍'],['hat','gardenBeret','玫瑰粉贝雷帽'],['scarf','gardenLace','珍珠扣蕾丝颈巾'],
    ['hat','gardenCap','人字纹报童帽'],['scarf','gardenBowtie','棕格金扣领结'],['hat','gardenGoggles','黄铜飞行风镜'],['carry','gardenPouch','焦糖金扣斜挎包']
  ];
  Object.assign(cloudWear,gardenWear);
  Object.assign(options.clothes.styles,cloudWear);
  for(const [slot,id,name] of gardenAccessories)options[slot].styles[id]=name;
  Object.assign(options.hat.styles,{ovalBow:'粉色丝带蝴蝶结',ovalPearls:'奶油珍珠发箍',ovalFlower:'淡紫小花发夹',ovalLace:'奶油蕾丝发带',ovalTweedCap:'棕色报童帽',ovalBaseball:'海军蓝棒球帽'});
  Object.assign(options.scarf.styles,{ovalTartan:'砖红格纹围巾',ovalTie:'蓝色小领结'});
  Object.assign(options.hat.styles,{studioBow:'薰衣草缎带结',studioBeret:'烟粉贝雷帽',studioCap:'海军蓝棒球帽',studioHeadphones:'奶油焦糖耳机'});
  Object.assign(options.glasses.styles,{studioGlasses:'香槟圆框眼镜'});
  Object.assign(options.scarf.styles,{studioPearls:'奶油珍珠项链',studioScarf:'雾蓝格纹围巾'});
  options.pin={name:'胸针',styles:{studioCamellia:'象牙山茶花胸针',pinDaisy:'奶油雏菊胸针',pinStar:'鎏金星星胸针',pinHeart:'玫瑰爱心胸针',pinMoon:'琥珀月牙胸针',pinNote:'蓝色音符胸针',pinLeaf:'森林绿叶胸针'}};
  const dropClothes=new Set(Object.keys(options.clothes.styles).filter(id=>id.startsWith('drop')));
  const badgeWear={
    badgeEyelet:'杏色镂空裙',badgeWrap:'玫瑰粉芭蕾裹裙',badgeDenim:'牛仔背带裙',badgeVelvet:'梅紫丝绒胸针裙',badgePetals:'鼠尾草绿花瓣裙',
    badgeSailor:'海军蓝水手衫',badgeCord:'烟棕灯芯绒夹克',badgeFrog:'青绿盘扣衫',badgeWaistcoat:'人字纹领带马甲',badgeVarsity:'砖红棒球夹克'
  };
  const sharedWear={hat:{sharedBerry:'莓红缎面双蝴蝶结',sharedPearl:'珍珠发箍',sharedCamellia:'珐琅山茶花夹',sharedTweed:'棕色报童帽',sharedPilot:'护目镜皮飞行帽',sharedMoss:'苔绿针织帽'},scarf:{sharedChiffon:'藕粉侧结纱巾',sharedBeanTie:'藏蓝丝绒领结'}};
  Object.assign(options.clothes.styles,badgeWear);
  for(const [slot,map] of Object.entries(sharedWear))Object.assign(options[slot].styles,map);
  const tileWear={
    tileMarigold:'金盏黄格纹背带裙',tileMulberry:'桑葚紫侧结百褶裙',tileCeladon:'青瓷绿刺绣旗袍裙',tilePeacock:'孔雀蓝丝绒披肩',tileCoral:'珊瑚粉水手裙',
    tileOlive:'橄榄绿工装夹克',tileIndigo:'靛蓝刺子绣短褂',tileHoney:'蜂蜜色菱格针织背心',tileGarnet:'酒红双排扣制服',tileBotanical:'米白枝叶印花衬衫'
  };
  // Accessory order follows the two rows of the reference sheet.
  const tileAccessories=[
    ['hat','amberStar','琥珀色星星发夹'],['hat','silkKnot','雾蓝丝绸打结发带'],
    ['scarf','moonChoker','酒红丝绒月牙吊坠颈带'],['hat','featherPillbox','象牙白羽饰小礼帽'],
    ['hat','windowpaneCap','炭灰窗格报童帽'],['scarf','pineFringe','森林绿流苏围巾'],
    ['glasses','brassRounds','古铜圆框眼镜'],['carry','saddleBag','焦糖皮革斜挎包']
  ];
  Object.assign(options.clothes.styles,tileWear);
  for(const [slot,id,name] of tileAccessories)options[slot].styles[id]=name;
  const orbWear={orbQipao:'云蓝刺绣旗袍裙',orbVelvet:'莓红丝绒披肩裙',orbLeaf:'鼠尾草叶纹裹裙',orbCrochet:'杏色钩花流苏披肩',orbTulle:'孔雀蓝层纱裙',orbCord:'焦糖灯芯绒马甲',orbVarsity:'森林绿棒球夹克',orbMandarin:'酒红盘扣外套',orbFisher:'奶油渔夫针织衫',orbHerring:'炭灰人字纹马甲'};
  Object.assign(options.clothes.styles,orbWear);
  const orbAccessories=[
    ['hat','orbButterfly','珍珠蝴蝶发夹'],['hat','orbDaisyWreath','雏菊花环'],['hat','orbSunhat','丁香刺绣遮阳帽'],['scarf','orbNecklace','花朵水滴项链'],
    ['hat','orbFedora','森林绿礼帽'],['scarf','orbSuspenders','焦糖背带'],['hat','orbMonocle','黄铜单片眼镜'],['carry','orbCanvasBag','迷你帆布斜挎包']
  ];
  for(const [slot,id,name] of orbAccessories)options[slot].styles[id]=name;
  const playfulEyes={peekEyes:'偷偷瞄你',crossEyes:'认真斗鸡眼',pleadEyes:'委屈巴巴',stunnedEyes:'当场呆住',smirkEyes:'憋着坏主意',dozeEyes:'困到翻白眼'};
  Object.assign(options.eyes.styles,playfulEyes);
  const commonAccessories={
    glasses:{berryCat:'莓紫猫眼镜',honeyHex:'蜂蜜六角镜',daisyFrames:'雏菊花瓣镜'},
    scarf:{cherryCharm:'双樱桃吊坠',nightStar:'午夜星星项链',brassBell:'铃铛红绳'},
    sign:{fishTag:'摸鱼中 · 小鱼木牌',pickTag:'点首歌 · 拨片木牌',trailTag:'去露营 · 路标木牌'}
  };
  for(const [slot,styles] of Object.entries(commonAccessories))Object.assign(options[slot].styles,styles);
  // Each silhouette has its own bag and companion object, tailored to its outline.
  const shapedCarry={
    orb:{carryOrbBag:'圆球 · 弧形帆布包',carryOrbCup:'圆球 · 旅行水杯'},
    tile:{carryTileBag:'方糖 · 方形邮差包',carryTileBook:'方糖 · 随身笔记本'},
    cloud:{carryCloudBag:'云朵 · 云边小挎包',carryCloudUmbrella:'云朵 · 折叠小伞'},
    pebble:{carryPebbleBag:'卵石 · 椭圆皮包',carryPebbleCamera:'卵石 · 复古相机'},
    drop:{carryDropBag:'水滴 · 水滴小包',carryDropBottle:'水滴 · 随身水壶'},
    badge:{carryBadgeBag:'徽章 · 双扣邮差包',carryBadgeCompass:'徽章 · 小罗盘'},
    bloom:{carryBloomBag:'花朵 · 花瓣挎包',carryBloomBouquet:'花朵 · 小花束'},
    star:{carryStarBag:'星星 · 星形挎包',carryStarMusic:'星星 · 迷你音乐盒'}
  };
  for(const styles of Object.values(shapedCarry))Object.assign(options.carry.styles,styles);
  // Expression-fitted frames are exclusive to each silhouette.
  const fittedGlasses={
    orb:['orbReaders','圆球 · 可可椭圆镜'],tile:['tileReaders','方糖 · 靛蓝圆角方镜'],
    cloud:['cloudReaders','云朵 · 雾紫云边镜'],pebble:['pebbleReaders','卵石 · 琥珀椭圆镜'],
    drop:['dropReaders','水滴 · 香槟猫眼镜'],badge:['badgeReaders','徽章 · 古铜六角镜'],
    bloom:['bloomReaders','花朵 · 奶油花瓣镜'],star:['starReaders','星星 · 午夜星角镜']
  };
  for(const [id,name] of Object.values(fittedGlasses))options.glasses.styles[id]=name;
  // One ownership table drives selection, saved outfits and model construction.
  const accessorySlots=new Set(['hat','glasses','scarf','pin','carry','back','wings','sign']);
  const accessoryOwners=new Map();
  const own=(shape,ids)=>{for(const id of ids)accessoryOwners.set(id,shape);};
  for(const [shape,styles] of Object.entries(shapedCarry))own(shape,Object.keys(styles));
  for(const [shape,[id]] of Object.entries(fittedGlasses))own(shape,[id]);
  own('orb',orbAccessories.map(it=>it[1]));
  own('tile',tileAccessories.map(it=>it[1]));
  own('cloud',gardenAccessories.map(it=>it[1]));
  own('badge',Object.values(sharedWear).flatMap(map=>Object.keys(map)));
  own('pebble',['ovalBow','ovalPearls','ovalFlower','ovalLace','ovalTweedCap','ovalBaseball','ovalTartan','ovalTie']);
  own('drop',['studioBow','studioBeret','studioPearls','studioCamellia','studioCap','studioHeadphones','studioGlasses','studioScarf']);
  own('star',['roseBow','flowerPin','pearls','flowerBeret','newsboy','beanie','crown','aviator','baseball','blackSun']);
  own('bloom',['pipedCap','tartanScarf','navyBow','sprout','strawHat','stripe']);
  own('orb',['traveler','round','kerchief','case']);
  own('tile',['cookHat','square']);
  own('cloud',['sailor','amber','laceScarf','satchel']);
  own('pebble',['teaSun','plaidBow']);
  own('badge',['headphones','knit','lantern']);
  own('all',['littleBackpack',...Object.keys(options.wings.styles),'pinDaisy','pinStar','pinHeart','pinMoon','pinNote','pinLeaf',...Object.keys(commonAccessories.glasses),...Object.keys(commonAccessories.scarf),...Object.keys(options.sign.styles)]);
  const accessoryOwner=(key,style)=>accessorySlots.has(key)?accessoryOwners.get(style):undefined;
  const feminineAccessories=new Set(['sharedBerry','sharedPearl','sharedCamellia','sharedChiffon','roseBow','flowerPin','pearls','flowerBeret']);
  const masculineAccessories=new Set(['sharedTweed','sharedPilot','sharedMoss','sharedBeanTie','newsboy','beanie','crown','aviator']);
  const accessoryItems=Object.entries(options).flatMap(([slot,{styles}])=>!accessorySlots.has(slot)?[]:
    Object.entries(styles).map(([id,name])=>({id,name,slot,scope:accessoryOwner(slot,id),gender:feminineAccessories.has(id)?'女款':masculineAccessories.has(id)?'男款':'中性'})));
  const categories=Object.keys(options);

  // Reference designs are tied to the outline they were created for.
  const starClothes=new Set(['starUtility','starSailorStripe','starArgyle','pinkGingham','lilacSatin','sailorBlue','peachFloral','yellowKnit','burgundyVelvet','pinkCross','lilacWrap','sailorDress','navyBlazer','tweedVest','denimJacket','varsity','rustCardigan','tealJacket']);
  const bloomClothes=new Set(['canvasUtility','rugbyStripe','quiltedGilet','plumCorduroy','olivePoncho','campShirt','linenPinafore','coralPleats','indigoDots','sagePetal','apricotCrochet','blueKimono']);
  const starHats=new Set(['roseBow','newsboy','flowerPin','pearls','beanie','crown','flowerBeret']);
  const bloomAccessories=new Set(['pipedCap','tartanScarf','navyBow']);
  const exclusiveToBloom=(key,style)=>(key==='clothes'&&bloomClothes.has(style))||bloomAccessories.has(style);
  function available(shape,key,style){
    if(accessorySlots.has(key)&&style!=='none'&&accessoryOwner(key,style)!=='all'&&accessoryOwner(key,style)!==shape)return false;
    if(key==='clothes'&&Object.hasOwn(cloudWear,style))return shape==='cloud';
    if(key==='clothes'&&Object.hasOwn(orbWear,style))return shape==='orb';
    if(key==='clothes'&&Object.hasOwn(tileWear,style))return shape==='tile';
    if(key==='clothes'&&Object.hasOwn(pebbleWear,style))return shape==='pebble';
    if(key==='clothes'&&dropClothes.has(style))return shape==='drop';
    if(style==='pipedCap')return shape==='bloom';
    if(bloomAccessories.has(style))return shape==='bloom'&&Boolean(globalThis.CabinWholeLooks?.bloom?.[style]);
    if(key==='clothes'&&Object.hasOwn(badgeWear,style))return shape==='badge';
    if(key==='clothes')return (shape==='star'&&starClothes.has(style))||(shape==='bloom'&&bloomClothes.has(style));
    // Expressions and non-wearable effects remain available to every Bot.
    return true;
  }

  function normalize(raw,shape){
    return Object.fromEntries(categories.map(key=>{
      const style=raw?.[key];
      if(shape&&accessorySlots.has(key)&&accessoryOwner(key,style)!=='all'&&accessoryOwner(key,style)!==shape)return [key,'none'];
      if(shape&&key==='clothes'&&Object.hasOwn(cloudWear,style)&&shape!=='cloud')return [key,'none'];
      if(shape&&key==='clothes'&&Object.hasOwn(orbWear,style)&&shape!=='orb')return [key,'none'];
      if(shape&&key==='clothes'&&Object.hasOwn(tileWear,style)&&shape!=='tile')return [key,'none'];
      if(shape&&key==='clothes'&&Object.hasOwn(pebbleWear,style)&&shape!=='pebble')return [key,'none'];
      if(shape&&key==='clothes'&&Object.hasOwn(badgeWear,style)&&shape!=='badge')return [key,'none'];
      const allowed=!(shape&&key==='clothes'&&dropClothes.has(style)&&shape!=='drop');
      return [key,allowed&&typeof style==='string'&&Object.hasOwn(options[key].styles,style)?style:'none'];
    }));
  }

  function active(raw,shape){
    return Object.fromEntries(Object.entries(normalize(raw,shape)).filter(([,style])=>style!=='none'));
  }

  return {fittedGlasses,playfulEyes,commonAccessories,accessorySlots,accessoryOwner,accessoryItems,orbWear,orbAccessories,gardenWear,gardenAccessories,tileWear,tileAccessories,pebbleWear,badgeWear,sharedWear,starClothes,bloomClothes,options,categories,normalize,active,available,exclusiveToBloom,dropClothes};
})();
