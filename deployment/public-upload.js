(() => {
  const $ = id => document.getElementById(id);
  const embedded = document.documentElement.classList.contains('upload-embedded');
  const parentOrigin = document.referrer ? new URL(document.referrer).origin : location.origin;
  const notifyRoom = data => {if (embedded) parent.postMessage(data, parentOrigin === 'null' ? '*' : parentOrigin);};
  const form = document.querySelector('[data-mode="upload"]');
  const submit = form.querySelector('[type=submit]');
  const status = $('post-status');
  const statusHome = status.parentElement;
  const uploadKey = $('uploadKey');
  const templateLink = $('templateUrl');
  const botName = $('botName');
  const botIntro = $('botIntro');
  const profileStatus = $('profileStatus');
  const nameField = {input:botName, key:'name'};
  const introField = {input:botIntro, key:'introduction'};
  const profileFields = [nameField, introField];
  const botShape = $('botShape');
  const request = window.CabinBotApi;
  const editing = new URLSearchParams(location.search).get('mode') === 'edit';
  const access = $('myBotsAccess');
  const accessSubmit = access.querySelector('[type=submit]');
  const keyInput = $('personalKey');
  const choice = $('myBotChoice');
  const more = $('moreMyBots');
  const deleteButton = $('deleteMyBot');
  const tools = $('myBotsTools');
  const leave = $('switchPersonalKey');
  const bots = new Map();
  let memberKey = '', next, activeBot;
  let busy = false;
  let lastSubmission;
  let requestId;
  let profileLookup;
  const appearance = mountAppearance();

  function mountAppearance() {
    const {shapes, colors} = CabinBotArt;
    const {portrait,mountOutfitControls} = CabinBotAccessories;
    const swatches = $('botColors');
    const currentColor = $('botColorName');
    const preview = $('botPreview');
    const view = $('botPreviewTurn');
    const wardrobe = $('botWardrobe');
    const panel = $('botOutfit');
    const outfit = mountOutfitControls(panel,'public-outfit',undefined,shapes[0].value,{includeClothes:false});
    function read(){
      const selected=outfit.read();
      // Existing posts keep their recorded garment when editing the same shape.
      if(activeBot?.shape===botShape.value){
        const {clothes}=CabinOutfit.normalize(activeBot.outfit,botShape.value);
        if(clothes!=='none')selected.clothes=clothes;
      }
      return selected;
    }
    let renderer, rear = false;

    function swatch(color, checked) {
      const label = document.createElement('label');
      label.className = 'upload-swatch';
      label.title = color.name;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'botColor';
      input.value = color.value;
      input.checked = checked;
      input.setAttribute('aria-label', color.name);
      const sample = document.createElement('span');
      sample.style.setProperty('--swatch-color', color.value);
      label.append(input, sample);
      swatches.append(label);
      return label;
    }

    for (const shape of shapes) botShape.add(new Option(shape.name, shape.value));
    colors.forEach((color, index) => swatch(color, index === 0));

    let previewVersion=0;
    function updatePreview() {
      const version=++previewVersion;
      const color = form.elements.botColor.value;
      currentColor.textContent = colors.find(choice => choice.value === color)?.name || '原有颜色';
      const selected = read();
      const dressed = Object.values(selected).some(value => value !== 'none');
      if (dressed && renderer === undefined) {
        try {
          renderer = new THREE.WebGLRenderer({alpha:true, antialias:true});
          renderer.setSize(176,176,false);
        } catch { renderer = null; }
      }
      view.hidden = selected.back !== 'case' || !renderer;
      if (view.hidden) rear = false;
      view.textContent = rear ? '看正面' : '看背面';
      preview.alt = rear ? 'BOT 背面预览' : 'BOT 正面预览';
      preview.src = portrait(botShape.value, color, selected, botName.value.trim() || 'Grok BOT', rear, renderer);
      const before=window.CabinModelLoader?.loaded().length||0;
      if(window.CabinPublication?.lazyModels)CabinModelLoader.outfits([{shape:botShape.value,outfit:selected}]).then(()=>{if(version===previewVersion&&preview.isConnected&&CabinModelLoader.loaded().length>before)updatePreview();});
    }
    botShape.addEventListener('change', () => {outfit.populate(botShape.value,outfit.read());updatePreview();});
    swatches.addEventListener('change', updatePreview);
    panel.addEventListener('change', updatePreview);
    botName.addEventListener('change', updatePreview);
    view.addEventListener('click', () => {rear = !rear; updatePreview();});
    updatePreview();
    let custom;
    function set({shape, color, outfit:stored}) {
      botShape.value = shapes.some(option => option.value === shape) ? shape : shapes[0].value;
      outfit.populate(botShape.value, stored);
      custom?.remove();
      custom = null;
      if (!colors.some(option => option.value === color) && /^#[a-f0-9]{6}$/i.test(color)) {
        custom = swatch({name:'原有颜色', value:color}, true);
      }
      form.elements.botColor.value = /^#[a-f0-9]{6}$/i.test(color) ? color : colors[0].value;
      outfit.set(stored);
      if (Object.values(outfit.read()).some(value => value !== 'none')) wardrobe.open = true;
      rear = false;
      updatePreview();
    }
    let viewer;
    const visual = $('visualWardrobe');
    function closeViewer() {
      if (!viewer) return;
      const frame = viewer.querySelector('iframe');
      // The isolated document owns its model/thumbnail caches and animation loop.
      // Release its GPU context before removing the whole preview document.
      try {
        const previewRenderer = frame.contentWindow.CabinWardrobe?.scene().renderer;
        previewRenderer?.dispose();
        previewRenderer?.forceContextLoss();
      } catch {}
      viewer.remove();
      viewer = null;
      notifyRoom({type:'cabin-submission-fitting', open:false});
      visual.focus();
    }
    visual.addEventListener('click', () => {
      if (viewer) return;
      viewer = document.createElement('dialog');
      viewer.className = 'upload-visual-viewer';
      viewer.setAttribute('aria-label', '3D 装扮预览');
      const frame = document.createElement('iframe');
      frame.title = '3D 装扮预览';
      frame.src = visual.dataset.wardrobeSrc;
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '关闭预览';
      close.onclick = closeViewer;
      viewer.append(close, frame);
      document.body.append(viewer);
      viewer.addEventListener('cancel', event => {event.preventDefault();closeViewer();});
      viewer.showModal();
      notifyRoom({type:'cabin-submission-fitting', open:true});
    });
    window.addEventListener('message', event => {
      if (!viewer || event.source !== viewer.querySelector('iframe').contentWindow || event.origin !== location.origin) return;
      if (event.data?.type === 'cabin-wardrobe-ready') {
        event.source.postMessage({type:'cabin-wardrobe-open', appearance:{shape:botShape.value, color:form.elements.botColor.value, outfit:read()}}, location.origin);
      }
      if (event.data?.type === 'cabin-wardrobe-apply') {
        outfit.set(CabinOutfit.normalize(event.data.outfit, botShape.value));
        updatePreview();
        closeViewer();
      }
      if (event.data?.type === 'cabin-wardrobe-close') closeViewer();
      if (event.data?.type === 'cabin-wardrobe-error') {
        closeViewer();
        wardrobe.open = true;
        setStatus('3D 预览暂时无法打开，可继续选择配饰与表情。', true);
      }
    });
    window.addEventListener('pagehide', event => {
      closeViewer();
      // Keep the small form preview usable after browser Back restores the page.
      if (!event.persisted) {renderer?.dispose();renderer?.forceContextLoss();}
    });
    return {set, read, preview:updatePreview};
  }

  function setStatus(message, error = false, field) {
    const placement = field?.closest('.upload-field') || statusHome;
    if (placement !== status.parentElement) placement.append(status);
    status.textContent = message;
    status.toggleAttribute('data-error', error);
  }

  function updateSubmit() {
    const identified = editing ? memberKey && activeBot : uploadKey.value.trim();
    submit.disabled = !request || busy || !identified ||
      (profileLookup?.pending && needsTemplateProfile()) || (editing && !botName.value.trim()) ||
      (templateLink.required && !templateLink.value.trim());
    accessSubmit.disabled = !request || busy;
    choice.disabled = busy || !bots.size;
    more.disabled = busy;
    deleteButton.disabled = busy || !memberKey || !activeBot;
    leave.disabled = busy;
  }

  function clearProfileLookup() {
    clearTimeout(profileLookup?.timer);
    profileLookup = undefined;
    profileStatus.textContent = '';
  }

  function setProfileField(field, value = '', edited = false) {
    field.input.value = value;
    field.edited = edited;
    field.prefilled = false;
  }

  function currentTemplate() {
    try {
      const url = new URL(templateLink.value.trim());
      const match = /^\/bot\/([A-Za-z0-9_-]{16,120})\/?$/.exec(url.pathname);
      if (match && ['https://x.ai', 'https://www.x.ai'].includes(url.origin) && !url.username && !url.password) {
        return 'https://x.ai/bot/' + match[1];
      }
    } catch {}
    return '';
  }

  function needsTemplateProfile() {
    return (!editing && !botName.value.trim()) || profileFields.some(field => !field.edited);
  }

  function showProfileStatus() {
    let message = '';
    if (profileLookup && needsTemplateProfile()) {
      if (profileLookup.pending) {
        message = '正在读取 BOT 名称和使用介绍…';
      } else if (!editing && !botName.value.trim() && !profileLookup.name) {
        message = '暂时读不到原名称。可以手动填写，留空将使用「Grok BOT」。';
      } else if (!introField.edited && !botIntro.value.trim()) {
        message = '暂时读不到公开介绍，可以手动填写。';
      }
    }
    profileStatus.textContent = message;
  }

  function refreshProfile() {
    const template = currentTemplate();
    if (template && template === profileLookup?.template) return;
    clearProfileLookup();
    for (const field of profileFields) {
      if (field.prefilled && !field.edited) field.input.value = '';
      field.prefilled = false;
    }
    if (!template || !request || !needsTemplateProfile()) return;
    const lookup = profileLookup = {template, pending:true};
    showProfileStatus();
    lookup.timer = setTimeout(async () => {
      let result;
      try {
        result = await request('template-intro', {templateUrl:template});
      } catch {}
      if (lookup !== profileLookup) return;
      lookup.pending = false;
      lookup.name = typeof result?.name === 'string' ? result.name : '';
      for (const field of profileFields) {
        const value = result?.[field.key];
        if (field.edited || typeof value !== 'string' || !value) continue;
        field.input.value = value;
        field.prefilled = true;
      }
      showProfileStatus();
      if (appearance.read().sign === 'name') appearance.preview();
      updateSubmit();
    }, 320);
  }

  function showError(error) {
    let field;
    if (error.status === 403) {
      if (editing) endEditing();
      field = editing ? keyInput : uploadKey;
    } else if (error.status === 400) {
      if (error.message.includes('链接')) field = templateLink;
      else if (error.message.includes('Bot 名称')) field = botName;
      else if (error.message.includes('使用介绍')) field = botIntro;
    }
    setStatus(error.message, true, field);
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      field.select();
    }
  }

  function endEditing() {
    memberKey = '';
    next = undefined;
    activeBot = null;
    bots.clear();
    choice.replaceChildren();
    access.reset();
    access.hidden = false;
    tools.hidden = form.hidden = true;
    clearProfileLookup();
    for (const field of profileFields) setProfileField(field);
    setStatus('');
    updateSubmit();
  }

  function selectBot() {
    activeBot = bots.get(choice.value);
    form.hidden = !activeBot;
    if (activeBot) {
      clearProfileLookup();
      setProfileField(nameField, activeBot.name, true);
      templateLink.value = activeBot.templateUrl || '';
      templateLink.required = !activeBot.instructions;
      $('templateLabel').textContent = templateLink.required ? 'BOT 链接' : 'BOT 链接（选填）';
      const legacyJob = ['Grok 模板', 'Grok 助手'].includes(activeBot.job) ? '' : activeBot.job;
      setProfileField(introField, activeBot.introduction ?? legacyJob ?? '', activeBot.introduction !== undefined);
      refreshProfile();
      appearance.set(activeBot);
    }
    updateSubmit();
  }

  async function loadMine(key, append = false) {
    if (busy) return;
    busy = true;
    updateSubmit();
    setStatus('正在读取你的 BOT…');
    try {
      const page = await request('mine', {uploadKey:key, before:append ? next : undefined});
      memberKey = key;
      next = page.next;
      for (const bot of page.bots) {
        if (bots.has(bot.id)) continue;
        bots.set(bot.id, bot);
        choice.add(new Option(bot.name, bot.id));
      }
      tools.hidden = false;
      access.hidden = true;
      more.hidden = !next;
      setStatus(bots.size ? '' : '这把个人密钥还没有已上传的 BOT。');
      if (!append) selectBot();
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      updateSubmit();
    }
  }

  deleteButton.addEventListener('click',async()=>{
    if(busy||!memberKey||!activeBot)return;
    const bot=activeBot;
    if(!window.confirm('确定删除「'+bot.name+'」吗？删除后无法恢复。'))return;
    busy=true;updateSubmit();setStatus('正在删除 BOT…');
    try{
      const result=await request('bots/'+bot.id,{uploadKey:memberKey,revision:bot.revision},'DELETE');
      if(!result.deleted)throw new Error('没有收到删除确认，请重新载入。');
      bots.delete(bot.id);
      for(const option of [...choice.options])if(option.value===bot.id)option.remove();
      selectBot();setStatus('BOT 已删除。');
    }catch(error){showError(error);}finally{busy=false;updateSubmit();}
  });

  async function restoreDraft() {
    const encoded = new URLSearchParams(location.hash.slice(1)).get('post');
    if (!encoded) return;
    try {
      const value = await CabinBotPacket.decode(encoded, 18_000);
      const link = value?.templateUrl;
      if (value?.v !== 1 || typeof link !== 'string' || !link.trim() || link.length > 1000) throw new Error();
      if (!templateLink.value) templateLink.value = link;
      if (templateLink.value.trim() === link.trim()) {
        if (!nameField.edited && !botName.value && typeof value.name === 'string' && value.name.trim() &&
            value.name.length <= botName.maxLength) {
          setProfileField(nameField, value.name, true);
        }
        const introduction = value.introduction ?? value.job;
        if (!introField.edited && !botIntro.value && typeof introduction === 'string' &&
            introduction.length <= botIntro.maxLength) {
          setProfileField(introField, introduction, typeof value.introduction === 'string');
        }
      }
      refreshProfile();
      updateSubmit();
    } catch {
      if (!templateLink.value) setStatus('这条投稿链接没有带分享模板，请粘贴 Grok 的公开分享模板链接。', true);
    }
  }

  form.addEventListener('input', event => {
    event.target.removeAttribute('aria-invalid');
    if (status.hasAttribute('data-error')) setStatus('');
    if (event.target === templateLink) refreshProfile();
    const profileField = profileFields.find(field => field.input === event.target);
    if (profileField) {
      profileField.edited = true;
      showProfileStatus();
    }
    updateSubmit();
  });

  if (editing) {
    document.title = '我的 BOT · 大冰的小屋';
    $('uploadTitle').textContent = '我的 BOT';
    $('uploadSwitch').textContent = '上传 BOT';
    $('uploadSwitch').href = './upload.html';
    $('uploadKeyField').hidden = true;
    uploadKey.disabled = true;
    botName.required = true;
    $('uploadNote').hidden = true;
    submit.firstChild.textContent = '保存修改';
    endEditing();
    access.addEventListener('submit', event => {
      event.preventDefault();
      if (accessSubmit.disabled) return;
      const key = keyInput.value.trim();
      keyInput.value = '';
      keyInput.removeAttribute('aria-invalid');
      loadMine(key);
    });
    choice.addEventListener('change', () => {
      setStatus('');
      selectBot();
    });
    more.addEventListener('click', () => loadMine(memberKey, true));
    leave.addEventListener('click', () => {
      endEditing();
      keyInput.focus();
    });
  } else {
    form.hidden = false;
    refreshProfile();
    restoreDraft();
  }
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (editing) endEditing();
    else uploadKey.value = '';
    updateSubmit();
  });
  if (embedded) {
    const switchLink = $('uploadSwitch');
    const url = new URL(switchLink.href);
    url.searchParams.set('embed', '1');
    switchLink.href = url.href;
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !document.querySelector('.upload-visual-viewer')) notifyRoom({type:'cabin-submission-close'});
    });
  }
  updateSubmit();
  if (!request) setStatus('上传服务暂未启用。', true);

  function readPacket() {
    const templateUrl = templateLink.value.trim();
    return {
      v:1,
      name:botName.value.trim() || profileLookup?.name || '',
      job:activeBot?.job || (templateUrl ? 'Grok 模板' : 'Grok 助手'),
      introduction:botIntro.value.trim(),
      templateUrl,
      shape:botShape.value,
      color:form.elements.botColor.value,
      outfit:appearance.read(),
    };
  }

  function submission(packet) {
    const signature = JSON.stringify(packet);
    if (signature !== lastSubmission) {
      requestId = crypto.randomUUID().replace(/-/g, '');
      lastSubmission = signature;
    }
    return {
      uploadKey:uploadKey.value.trim(), publish:true,
      packet:{...packet, requestId},
    };
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    uploadKey.removeAttribute('aria-invalid');
    const packet = readPacket();
    const payload = editing ? {uploadKey:memberKey, revision:activeBot.revision, packet} : submission(packet);
    uploadKey.value = '';
    busy = true;
    setStatus(editing ? '正在保存修改…' : '正在上传 BOT…');
    updateSubmit();
    try {
      const result = editing
        ? await request('bots/' + activeBot.id, payload, 'PATCH')
        : await request('bots', payload);
      if (/^post-[a-f0-9]{32}$/.test(result.bot?.id)) {
        // Keep the returned server copy, including its saved appearance, so the
        // same visitor can find this Bot again after reopening the room.
        try {
          const key='folkhouse-my-shared-bots-v1', saved=JSON.parse(localStorage.getItem(key)||'[]');
          const list=Array.isArray(saved)?saved:[];
          localStorage.setItem(key,JSON.stringify([result.bot,...list.filter(item=>item?.id!==result.bot.id)]));
        } catch { /* The public post remains available through its link. */ }
        if (embedded) {
          if (editing) {
            activeBot = {...activeBot,...result.bot,outfit:result.bot.outfit};
            appearance.preview();
            bots.set(activeBot.id, activeBot);
            choice.selectedOptions[0].textContent = activeBot.name;
          }
          setStatus('已保存并公开，可以关闭侧栏继续逛小屋。');
          notifyRoom({type:'cabin-submission-saved', bot:result.bot});
        } else {
          memberKey = '';
          location.replace('./#bot=' + result.bot.id);
        }
      } else throw new Error('没有收到确认，请稍后重试。');
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      updateSubmit();
    }
  });
})();
