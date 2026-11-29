window.CabinBotCreator = (() => {
  const {mountOutfitControls}=CabinBotAccessories;
  const {portrait}=CabinCharacters;

  function outfitPreview(form,getAppearance){
    const image=form.querySelector('.bc-portrait');
    const view=form.querySelector('.bc-view');
    const comparison=document.createElement('details');
    comparison.className='bc-comparison';
    comparison.innerHTML='<summary>款式原图对照</summary><label>参考款式 <select aria-label="参考款式"></select></label><div><figure><img alt="款式原图"><figcaption>原图</figcaption></figure><figure><img alt="款式正面试穿"><figcaption></figcaption></figure></div>';
    const picker=comparison.querySelector('select');
    const [reference,render]=comparison.querySelectorAll('img');
    (form.querySelector('.bc-intro')||image.closest('.bc-stage')).after(comparison);
    const slotLabels={clothes:'服装',hat:'头饰',scarf:'颈饰'};
    const tryOn=document.createElement('button');tryOn.type='button';tryOn.className='bc-tryon';tryOn.textContent='打开 3D 试衣间 ↗';
    tryOn.style.cssText='margin:8px 0 12px;padding:9px 14px;border:1px solid #70876b;border-radius:8px;background:#e8eddf;color:#29453c';
    comparison.before(tryOn);
    tryOn.onclick=()=>CabinWardrobe.open({...getAppearance(),onApply:outfit=>{
      for(const [slot,value] of Object.entries(outfit)){
        const field=form.querySelector('[name="outfit-'+slot+'"]');if(field)field.value=value;
      }
      form.dispatchEvent(new Event('change',{bubbles:true}));update();
    }});

    let rear=false,previousShape,previousOutfit={},previewVersion=0;
    const updateComparison=()=>{
      if(comparison.hidden||!comparison.open||!picker.value)return;
      const {shape,color,name}=getAppearance();
      const [slot,style]=picker.value.split(':');
      const ref=CabinWardrobeReferences[shape][slot][style];
      reference.src=window.CabinSurfaceImages?.[ref.file]||'textures/'+ref.file;
      reference.alt=ref.name+'原图';
      const available=Boolean(CabinOutfit.options[slot].styles[style])&&CabinOutfit.available(shape,slot,style);
      render.hidden=!available;
      const ready=style!=='pipedCap'&&window.CabinWholeLooks?.[shape]?.[style];
      render.nextElementSibling.textContent=ready?'整身模型试穿':CabinSharedWear.styles.has(style)?'通用配饰 · 3D 试穿':available?'现有试穿 · 待整身建模':'待整身建模';
      if(available)render.src=portrait(shape,color,{[slot]:style},name,false);
      else render.removeAttribute('src');
    };
    comparison.addEventListener('toggle',updateComparison);
    picker.addEventListener('change',event=>{event.stopPropagation();updateComparison();});
    const update=()=>{
      const version=++previewVersion;
      const {shape,color,outfit,name}=getAppearance();
      const detailed=shape==='drop'&&window.CabinDropTailoring?.ids.includes(outfit.clothes);
      image.closest('.bc-stage').classList.toggle('bc-detailed',Boolean(detailed));
      view.hidden=!detailed&&(!outfit.back||outfit.back==='none')&&(!outfit.wings||outfit.wings==='none')&&!CabinOutfit.orbWear[outfit.clothes]&&!CabinOutfit.gardenWear[outfit.clothes]&&!CabinOutfit.tileWear[outfit.clothes]&&!CabinOutfit.badgeWear[outfit.clothes]&&!Object.values(outfit).some(v=>CabinSharedWear.styles.has(v));
      if(view.hidden)rear=false;
      view.textContent=rear?'看正面':'看背面';
      image.alt=rear?'Bot 背面预览':'Bot 正面预览';
      image.src=portrait(shape,color,outfit,name,rear);
      const before=window.CabinModelLoader?.loaded().length||0;
      if(window.CabinModelLoader?.lazy)CabinModelLoader.outfits([{shape,outfit}]).then(()=>{if(version===previewVersion&&image.isConnected&&CabinModelLoader.loaded().length>before)update();});
      const catalog=window.CabinWardrobeReferences?.[shape];
      comparison.hidden=!catalog;
      if(shape!==previousShape){
        picker.replaceChildren();
        for(const [slot,styles] of Object.entries(catalog||{})){
          const group=document.createElement('optgroup');group.label=slotLabels[slot];
          for(const [id,ref] of Object.entries(styles))group.append(new Option(ref.name,slot+':'+id));
          picker.append(group);
        }
        previousOutfit={};previousShape=shape;
      }
      if(catalog){
        for(const [slot,styles] of Object.entries(catalog)){
          if(previousOutfit[slot]!==outfit[slot]&&styles[outfit[slot]])picker.value=slot+':'+outfit[slot];
        }
        updateComparison();
      }else comparison.open=false;
      previousOutfit={...outfit};
    };
    view.addEventListener('click',()=>{rear=!rear;update();});
    return update;
  }

  function showError(error, message) {
    error.textContent=message;error.hidden=false;
    error.scrollIntoView({block:'nearest'});
  }

  function mount(container, onSubmit, onCancel, config={}) {
    const {colors, shapes} = window.CabinBotCatalog;
    const {roles} = window.CabinCharacters;
    const form = document.createElement('form');
    form.id = 'botCreateForm';
    form.className = 'bc-form';
    form.setAttribute('aria-label', '新增 Bot');
    form.innerHTML = `
      <div class="bc-intro">
        <div class="bc-stage"><img class="bc-portrait" width="80" height="80" alt="Bot 外观预览"><button type="button" class="bc-view" hidden>看背面</button></div>
        <div class="bc-name">
          <label for="newBotName">Bot 名字（选填）</label>
          <input id="newBotName" name="name" type="text" maxlength="20" placeholder="留空使用外形名称">
        </div>
      </div>
      <fieldset><legend>外形 <span class="bc-current-shape"></span></legend><div class="bc-shapes"></div></fieldset>
      <fieldset><legend>颜色 <span class="bc-current-color"></span></legend><div class="bc-colors"></div></fieldset>
      <fieldset><legend>装饰和服装</legend><div class="bc-outfit-options"></div></fieldset>
      <fieldset><legend>放置方式</legend>
        <label><input type="radio" name="botSource" value="local" checked> 放在我的小屋</label><br>
        ${window.CabinCommunity?.enabled?'<label><input type="radio" name="botSource" value="shared"> 公开投稿</label><br>':''}
        <label><input type="radio" name="botSource" value="grok"> 导入 Grok Bot</label>
        <p class="bc-hint" id="newBotSourceHint"></p>
        <div id="newBotImport" hidden>
          <label for="newBotImportText">Bot 链接或 JSON</label>
          <textarea id="newBotImportText" rows="3" placeholder="粘贴 Grok Bot 链接或 JSON"></textarea>
          <label for="newBotImportFile">或者选择 JSON 文件</label>
          <input id="newBotImportFile" type="file" accept=".json,application/json">
        </div>
        <div id="newBotSharedDetails">
          <label for="newBotSharedInstructions">工作说明</label>
          <textarea id="newBotSharedInstructions" rows="3" maxlength="2400" placeholder="写下这个 Bot 能做什么"></textarea>
        </div>
      </fieldset>
      <div class="bc-work">
        <label for="newBotSkill">它在小屋做什么？</label>
        <select id="newBotSkill" name="skill" aria-describedby="newBotSkillHint"></select>
        <p id="newBotSkillHint" class="bc-hint"></p>
      </div>
      <div class="bc-external" hidden>
        <label for="newBotUrl">Bot 网址</label>
        <input id="newBotUrl" type="url" name="url" placeholder="https://…" pattern="https://.+" title="请输入以 https:// 开头的完整网址" autocapitalize="off" spellcheck="false" disabled>
        <label for="newBotJob">工作名称 <span>（选填）</span></label>
        <input id="newBotJob" type="text" name="job" placeholder="外部助手" maxlength="20" disabled>
        <label for="newBotInstructions">可带到 Grok 的能力说明 <span>（选填）</span></label>
        <textarea id="newBotInstructions" name="instructions" rows="3" placeholder="贴入作者提供的 Prompt，或写清这项工作的输入、步骤和交付内容。" disabled></textarea>
      </div>
      <p class="bc-error" role="alert" hidden></p>
      <div class="bc-actions">
        <button type="button" class="bc-cancel">返回名册</button>
        <button type="submit" class="act" id="createBotSubmit">加入小屋</button>
      </div>
      <p class="bc-storage">新增的 Bot 保存在当前浏览器。</p>`;

    if(config.avatar){
      form.setAttribute('aria-label','新增形象');
      form.querySelector('label[for="newBotName"]').textContent='形象名称（选填）';
      form.querySelector('#newBotSourceHint').closest('fieldset').hidden=true;
      form.querySelector('.bc-work').hidden=true;
      form.querySelector('.bc-cancel').textContent='返回我的形象';
      form.querySelector('#createBotSubmit').textContent='保存形象';
      form.querySelector('.bc-storage').textContent='形象保存在当前浏览器，不会新增小屋里的 Bot。';
    }

    const outfitControls=mountOutfitControls(form.querySelector('.bc-outfit-options'),form.id,undefined,shapes[0].value);
    const {read:readOutfit}=outfitControls;
    const wardrobes=new Map();
    let wardrobeShape=shapes[0].value;
    const field = form.elements;
    const shapeRow = form.querySelector('.bc-shapes');
    const colorRow = form.querySelector('.bc-colors');
    const externalFields = form.querySelector('.bc-external');
    const hint = form.querySelector('#newBotSkillHint');
    const error = form.querySelector('.bc-error');
    let sharedRequestId='';

    function addChoice(row, group, choice, face, checked) {
      const label = document.createElement('label');
      label.className = 'bc-choice';
      label.title = choice.name;
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = group;
      radio.value = choice.value;
      radio.checked = checked;
      radio.setAttribute('aria-label', choice.name);
      label.append(radio, face);
      row.append(label);
    }

    shapes.forEach((shape, index) => {
      const face = document.createElement('span');
      const image = document.createElement('img');
      image.alt = '';
      image.width = image.height = 40;
      face.append(image);
      addChoice(shapeRow, 'shape', shape, face, index === 0);
    });
    colors.forEach((color,index) => {
      const face = document.createElement('span');
      face.style.setProperty('--bot-color', color.value);
      addChoice(colorRow, 'color', color, face, index === 0);
    });
    if(config.avatar&&config.initial){
      const initial=config.initial;
      field.namedItem('name').value=initial.name;
      const shapeChoice=[...form.querySelectorAll('input[name="shape"]')].find(input=>input.value===initial.shape);
      if(shapeChoice)shapeChoice.checked=true;
      let colorChoice=[...form.querySelectorAll('input[name="color"]')].find(input=>input.value.toLowerCase()===initial.color.toLowerCase());
      if(!colorChoice){const face=document.createElement('span');face.style.setProperty('--bot-color',initial.color);addChoice(colorRow,'color',{name:'原有颜色',value:initial.color},face,false);colorChoice=colorRow.lastElementChild.querySelector('input');}
      colorChoice.checked=true;
      wardrobeShape=field.shape.value;outfitControls.populate(wardrobeShape,initial.outfit);
      form.setAttribute('aria-label','编辑形象');form.querySelector('#createBotSubmit').textContent='保存修改';
    }
    for (const role of roles) field.skill.add(new Option((role.guest ?? role).job, role.id));
    field.skill.add(new Option('接入第三方 Bot', 'external'));

    const updatePreview=outfitPreview(form,()=>({
      shape:field.shape.value,color:field.color.value,outfit:readOutfit(),name:field.namedItem('name').value.trim()
    }));

    function updateAppearance() {
      updatePreview();
      form.querySelector('.bc-current-shape').textContent = shapes.find(s => s.value === field.shape.value).name;
      form.querySelector('.bc-current-color').textContent = colors.find(c => c.value === field.color.value)?.name || '原有颜色';
      shapeRow.querySelectorAll('img').forEach((image, index) => {
        image.src = portrait(shapes[index].value, field.color.value);
      });
    }

    function updateSkill() {
      const external = field.skill.value === 'external';
      externalFields.hidden = !external;
      field.url.disabled = field.job.disabled = field.instructions.disabled = !external;
      field.url.required = external;
      const role = roles.find(candidate => candidate.id === field.skill.value);
      hint.textContent = external ? '访客可以从它的名片在新标签页打开这个网址。' :
        '访客可以让它「' + (role.guest ?? role).tool + '」。';
    }

    function updateSource(){
      const importing=field.botSource.value==='grok';
      const publish=field.botSource.value==='shared';
      form.querySelector('#newBotImport').hidden=!importing;
      form.querySelector('#newBotSharedDetails').hidden=!publish;
      form.querySelector('.bc-work').hidden=importing;
      externalFields.hidden=importing||field.skill.value!=='external';
      for(const input of externalFields.querySelectorAll('input,textarea'))input.disabled=importing||field.skill.value!=='external';
      const note=importing?'支持 Grok 链接或 JSON 文件。':publish?'投稿后，其他人可在名册里找到这位 Bot。':'';
      const sourceHint=form.querySelector('#newBotSourceHint');
      sourceHint.textContent=note;sourceHint.hidden=!note;
      if(!config.avatar)form.querySelector('.bc-storage').textContent=publish?'公开投稿由创建者管理。':'Bot 保存在当前浏览器，下次打开小屋还在。';
    }

    form.addEventListener('change', ({target}) => {
      if(target.name==='shape'){
        wardrobes.set(wardrobeShape,readOutfit());
        wardrobeShape=field.shape.value;
        outfitControls.populate(wardrobeShape,wardrobes.get(wardrobeShape));
      }
      if (target.name === 'color' || target.name === 'shape') updateAppearance();
      if (target.name==='name'||target.name?.startsWith('outfit-')) updatePreview();
      if (target === field.skill) updateSkill();
      if (target.name==='botSource'||target===field.skill) updateSource();
    });
    form.addEventListener('input', () => { error.hidden = true; sharedRequestId=''; });
    form.addEventListener('change',()=>{sharedRequestId='';});
    form.querySelector('.bc-cancel').addEventListener('click', onCancel);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const submit=form.querySelector('#createBotSubmit');if(submit.disabled)return;
      submit.disabled=true;error.hidden=true;
      try {
      if(window.CabinModelLoader?.lazy)await CabinModelLoader.outfits([{shape:field.shape.value,outfit:readOutfit()}]);
      if(config.avatar){
        const result=await onSubmit({name:field.namedItem('name').value,shape:field.shape.value,color:field.color.value,outfit:readOutfit()});
        if(!result.ok)showError(error,result.error);
        return;
      }
      const external = field.skill.value === 'external';
      const importing=field.botSource.value==='grok';
      let imported;
      if(importing){
        const file=form.querySelector('#newBotImportFile').files[0];
        if(file?.size>120000)throw new Error('这个 Bot JSON 文件太大。');
        const text=file?await file.text():form.querySelector('#newBotImportText').value;
        imported=await CabinBotPacket.unpack(text,field.namedItem('name').value);
      }
      const publish=field.botSource.value==='shared';
      if(publish&&!sharedRequestId){
        sharedRequestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      }
      const result = await onSubmit({
        name: field.namedItem('name').value,
        shape: field.shape.value,
        color: field.color.value,
        outfit: readOutfit(),
        skill: field.skill.value,
        url: external ? field.url.value : '',
        job: external ? field.job.value.trim() || '外部助手' : '',
        instructions: external ? field.instructions.value.trim() : '',
        sharedInstructions:form.querySelector('#newBotSharedInstructions').value.trim(),
        imported,publish,sharedRequestId
      });
      if (!result.ok) showError(error,result.error);
      }catch(e){showError(error,e.message||'无法读取 Bot 资料。');}
      finally{submit.disabled=false;}
    });
    updateAppearance();
    updateSkill();
    updateSource();
    if(config.avatar)form.querySelector('.bc-work').hidden=true;
    container.replaceChildren(form);
  }

  function mountOutfit(container,bot,onSubmit,onCancel) {
    const form=document.createElement('form');
    form.id='botOutfitForm';form.className='bc-form';form.setAttribute('aria-label','Bot 装饰和服装');
    form.innerHTML=`
      <div class="bc-stage"><img class="bc-portrait" width="158" height="158" alt="Bot 外观预览"><button type="button" class="bc-view" hidden>看背面</button></div>
      <div class="bc-outfit-options"></div>
      <p class="bc-error" role="alert" hidden></p>
      <div class="bc-actions">
        <button type="button" class="bc-cancel">取消</button>
        <button type="submit" class="act">保存装饰和服装</button>
      </div>`;
    const {read:readOutfit}=mountOutfitControls(form.querySelector('.bc-outfit-options'),form.id,bot.outfit,bot.shape);
    const error=form.querySelector('.bc-error');
    const updatePreview=outfitPreview(form,()=>({...bot,outfit:readOutfit()}));
    form.addEventListener('change',()=>{error.hidden=true;updatePreview();});
    form.querySelector('.bc-cancel').addEventListener('click',onCancel);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const value=readOutfit();
      if(window.CabinModelLoader?.lazy)await CabinModelLoader.outfits([{shape:bot.shape,outfit:value}]);
      const result=onSubmit(value);
      if(!result.ok)showError(error,result.error);
    });
    updatePreview();
    container.replaceChildren(form);
  }
  function mountSharedEdit(container,bot,onSubmit,onCancel){
    const form=document.createElement('form');
    form.className='bc-form';form.setAttribute('aria-label','编辑共享 Bot');
    form.innerHTML=`<p>只有创建者可以修改，修改会显示给所有访问小屋的人。</p>
      <label>Bot 名字 <input name="name" maxlength="20" required></label>
      <label>岗位 <input name="job" maxlength="20" required></label>
      <label>工作说明 <textarea name="instructions" maxlength="2400" rows="4" required></textarea></label>
      <label>Bot 链接 <input name="botLink" type="url" placeholder="https://…（选填）"></label>
      <label>外形 <select name="shape"></select></label>
      <label>颜色 <input name="color" type="color"></label>
      <div class="bc-outfit-options"></div><p class="bc-error" role="alert" hidden></p>
      <div class="bc-actions"><button type="button" class="bc-cancel">取消</button><button class="act" type="submit">保存修改</button></div>`;
    const f=form.elements;f.namedItem('name').value=bot.name;f.job.value=bot.job;f.instructions.value=bot.instructions;f.color.value=bot.color;f.botLink.value=bot.templateUrl||bot.externalUrl||'';
    for(const shape of CabinBotCatalog.shapes)f.shape.add(new Option(shape.name,shape.value));
    f.shape.value=bot.shape;
    const controls=mountOutfitControls(form.querySelector('.bc-outfit-options'),'sharedEdit',bot.outfit,bot.shape);
    f.shape.addEventListener('change',()=>controls.populate(f.shape.value,{}));
    form.querySelector('.bc-cancel').onclick=onCancel;
    form.addEventListener('submit',async event=>{
      event.preventDefault();const button=form.querySelector('[type=submit]');if(button.disabled)return;
      button.disabled=true;
      try{
        if(window.CabinModelLoader?.lazy)await CabinModelLoader.outfits([{shape:f.shape.value,outfit:controls.read()}]);
        const link=f.botLink.value.trim(),templateUrl=CabinBotCatalog.grokTemplateLink(link);
        const result=await onSubmit({name:f.namedItem('name').value,job:f.job.value,instructions:f.instructions.value,templateUrl,externalUrl:templateUrl?'':link,shape:f.shape.value,color:f.color.value,outfit:controls.read()});
        if(!result.ok)showError(form.querySelector('.bc-error'),result.error);
      }catch(e){showError(form.querySelector('.bc-error'),e.message||'保存失败。');}
      finally{button.disabled=false;}
    });
    container.replaceChildren(form);
  }
  function mountLocalEdit(container,bot,onSubmit,onCancel){
    const form=document.createElement('form');form.className='bc-form';
    form.setAttribute('aria-label','编辑我的 Bot');
    form.innerHTML=`<label>Bot 名字 <input name="name" maxlength="20" required></label>
      <label>Bot 链接 <input name="link" type="url" placeholder="https://…"></label>
      <label>外形 <select name="shape"></select></label><label>颜色 <select name="color"></select></label>
      <div class="bc-outfit-options"></div><p class="bc-error" role="alert" hidden></p>
      <div class="bc-actions"><button type="button" class="bc-cancel">取消</button><button class="act" type="submit">保存修改</button></div>`;
    const f=form.elements;f.namedItem('name').value=bot.name;
    f.link.value=bot.skill==='grok'?(bot.templateUrl||''):(bot.url||'');
    f.link.disabled=!['grok','external'].includes(bot.skill);
    for(const shape of CabinBotCatalog.shapes)f.shape.add(new Option(shape.name,shape.value));f.shape.value=bot.shape;
    for(const color of CabinBotCatalog.colors)f.color.add(new Option(color.name,color.value));
    if(![...f.color.options].some(option=>option.value===bot.color))f.color.add(new Option('原有颜色',bot.color));
    f.color.value=bot.color;
    const controls=mountOutfitControls(form.querySelector('.bc-outfit-options'),'localEdit',bot.outfit,bot.shape);
    f.shape.addEventListener('change',()=>controls.populate(f.shape.value,{}));
    form.querySelector('.bc-cancel').onclick=onCancel;
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const changes={name:f.namedItem('name').value,shape:f.shape.value,color:f.color.value,outfit:controls.read()};
      if(window.CabinModelLoader?.lazy)await CabinModelLoader.outfits([changes]);
      if(bot.skill==='grok')changes.templateUrl=f.link.value;
      if(bot.skill==='external')changes.url=f.link.value;
      const result=onSubmit(changes);
      if(!result.ok)showError(form.querySelector('.bc-error'),result.error);
    });
    container.replaceChildren(form);
  }
  return {mount,mountOutfit,mountSharedEdit,mountLocalEdit};
})();
