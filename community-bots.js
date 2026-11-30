window.CabinCommunity = (() => {
  const publication = window.CabinPublication;
  const endpoint = publication ? publication.botsEndpoint : '/api/community/bots';
  const enabled = publication ? Boolean(endpoint) : document.body.hasAttribute('data-community');
  const publicId = /^post-[a-f0-9]{32}$/;
  const ownKey='folkhouse-my-shared-bots-v1';
  const ownerPrefix='folkhouse-shared-owner-v1:';
  let newest = [], featured = null;
  let roomOpen = false, polling = false, pollTimer, rosterLoaded = false, rosterRevision = 0;

  function savedSubmissions(){
    try{
      const saved=JSON.parse(localStorage.getItem(ownKey)||'[]');
      return Array.isArray(saved)?saved.filter(item=>item&&publicId.test(item.id)):[];
    }catch{return [];}
  }

  function myBots(){
    return savedSubmissions().map(CabinBotCatalog.fromCommunity).filter(Boolean);
  }

  function rememberOwn(bot){
    try{
      const saved=JSON.parse(localStorage.getItem(ownKey)||'[]');
      const list=Array.isArray(saved)?saved:[];
      localStorage.setItem(ownKey,JSON.stringify([bot,...list.filter(item=>item.id!==bot.id)]));
    }catch{}
  }

  function updatePublished(bot) {
    rosterRevision++;
    newest = [bot, ...newest.filter(item => item.id !== bot.id)];
    if (featured?.id === bot.id) featured = bot;
  }

  async function request(path) {
    const response = await fetch(endpoint + path, {
      cache:'no-cache', signal:AbortSignal.timeout(6_000),
    });
    if (!response.ok) throw new Error('小屋暂时读不到投稿，可以再试一次。');
    return response.json();
  }

  async function write(path, payload, method) {
    if(!enabled)throw new Error('共享服务未连接，当前只能在本机使用。');
    let response, result;
    try {
      response=await fetch(endpoint+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12_000)});
      result=await response.json();
    } catch { throw new Error('连接共享服务失败，请稍后重试。'); }
    if(!response.ok)throw new Error(result?.error||'未能保存，请稍后重试。');
    const bot=result.bot;
    if(!CabinBotCatalog.fromCommunity(bot))throw new Error('共享服务返回的 Bot 资料无效。');
    updatePublished(bot);
    await sync();
    return bot;
  }

  async function createShared(packet,requestId){
    const key=ownerPrefix+'post-'+requestId;
    let ownerKey=localStorage.getItem(key);
    if(!ownerKey){ownerKey='owner_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem(key,ownerKey);}
    const bot=await write('',{shared:true,ownerKey,packet:{...packet,v:1,requestId}},'POST');
    rememberOwn(bot);return bot;
  }

  function owns(id){try{return /^owner_[a-f0-9]{64}$/.test(localStorage.getItem(ownerPrefix+id)||'');}catch{return false;}}

  async function editShared(bot,packet){
    const ownerKey=localStorage.getItem(ownerPrefix+bot.id);
    if(!ownerKey)throw new Error('这位 Bot 没有可用的创建者凭据。');
    const updated=await write('/'+bot.id,{shared:true,ownerKey,revision:bot.revision,packet:{...packet,v:1}},'PATCH');
    if(myBots().some(item=>item.id===updated.id))rememberOwn(updated);
    return updated;
  }

  async function deleteShared(bot){
    const ownerKey=localStorage.getItem(ownerPrefix+bot.id);
    if(!ownerKey)throw new Error('这位 Bot 没有可用的创建者凭据。');
    const response=await fetch(endpoint+'/'+bot.id,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({shared:true,ownerKey,revision:bot.revision}),signal:AbortSignal.timeout(12_000)});
    const result=await response.json();if(!response.ok||!result.deleted)throw new Error(result.error||'删除失败，请重试。');
    rosterRevision++;
    newest=newest.filter(item=>item.id!==bot.id);if(featured?.id===bot.id)featured=null;
    const saved=JSON.parse(localStorage.getItem(ownKey)||'[]');localStorage.setItem(ownKey,JSON.stringify((Array.isArray(saved)?saved:[]).filter(item=>item.id!==bot.id)));
    localStorage.removeItem(ownerPrefix+bot.id);sync();return true;
  }

  let syncRevision=0, latestSync;
  function sync() {
    const revision=++syncRevision;
    const free=Cabin.capacity-Cabin.bots.filter(bot=>!bot.community).length;
    const ordered=featured?[featured,...newest.filter(bot=>bot.id!==featured.id)]:newest;
    const records=ordered.slice(0,Math.max(free,featured?1:0));
    const featuredId=featured?.id;
    latestSync=(async()=>{
      await window.CabinModelLoader?.outfits(records);
      if(revision!==syncRevision)return latestSync;
      Cabin.syncCommunityBots(records,featuredId,newest);
    })();
    return latestSync;
  }

  function applyRoster(profiles, partial, featuredAtStart) {
    const ordered = [...profiles.values()];
    if (partial) ordered.push(...newest.filter(bot => !profiles.has(bot.id)));
    newest = ordered.slice(0, Cabin.capacity);
    if (featured) {
      const current = profiles.get(featured.id);
      if (current && (current.revision ?? 0) >= (featured.revision ?? 0)) featured = current;
      else if (!current && !partial && featured === featuredAtStart) featured = null;
    }
    return sync();
  }

  async function poll() {
    clearTimeout(pollTimer);
    if (!roomOpen || document.hidden || polling) return;
    polling = true;
    const revision = rosterRevision, featuredAtStart = featured, profiles = new Map();
    let delay = 5_000;
    try {
      let cursor = null;
      try {
        do {
          const page = await request(cursor === null ? '' : '?before=' + cursor);
          if (!roomOpen || document.hidden || revision !== rosterRevision) return;
          if (!Array.isArray(page.bots)) throw new Error('投稿名册格式无效。');
          for (const profile of page.bots) {
            if (!CabinBotCatalog.fromCommunity(profile)) continue;
            const previous = profiles.get(profile.id);
            if (!previous || (profile.revision ?? 0) > (previous.revision ?? 0)) profiles.set(profile.id, profile);
          }
          if (!publication?.sharedAudience && !rosterLoaded && cursor === null && profiles.size && page.next) {
            // The first page can enter while the older pages are still loading.
            applyRoster(profiles, true).catch(() => {});
          }
          const next = page.next == null ? null : Number(page.next);
          if (next !== null && (!Number.isSafeInteger(next) || next < 1 || (cursor !== null && next >= cursor))) {
            throw new Error('投稿名册分页无效。');
          }
          cursor = next;
        } while (cursor !== null && profiles.size < Cabin.capacity);
      } catch {
        if (roomOpen && !document.hidden && revision === rosterRevision && profiles.size && !publication?.sharedAudience) await applyRoster(profiles, true);
        return;
      }
      await applyRoster(profiles, cursor !== null, featuredAtStart);
      rosterLoaded = true;
      delay = publication ? 45_000 : 5_000;
    } catch {
      // A failed sync is retried on the next poll while the current scene stays available.
    } finally {
      polling = false;
      if (roomOpen && !document.hidden) pollTimer = setTimeout(poll, delay);
    }
  }

  function enterRoom() {
    if (!enabled || roomOpen) return;
    roomOpen = true;
    return poll();
  }

  function leaveRoom() {
    if(publication?.sharedAudience)return;
    roomOpen = false;
    clearTimeout(pollTimer);
  }

  async function visit(profile) {
    if (!CabinBotCatalog.fromCommunity(profile)) return;
    const latest = newest.find(bot => bot.id === profile.id);
    if (latest && (latest.revision ?? 0) > (profile.revision ?? 0)) profile = latest;
    if (featured?.id === profile.id && (featured.revision ?? 0) > (profile.revision ?? 0)) profile = featured;
    featured = profile;
    await sync();
    if (featured?.id !== profile.id) return;
    if (!Cabin.byId(profile.id)) {
      Cabin.toast(profile.name + '已在投稿名册里，过道空出来后可以再来见它。');
      return;
    }
    history.replaceState(null, '', '#bot=' + profile.id);
    Cabin.showImportedBot(profile.id);
  }

  async function submissionSaved(bot) {
    if(!CabinBotCatalog.fromCommunity(bot))return false;
    rememberOwn(bot);
    updatePublished(bot);
    await visit(bot);
    return Boolean(Cabin.byId(bot.id));
  }

  async function openPermalink() {
    const id = new URLSearchParams(location.hash.slice(1)).get('bot');
    if (!publicId.test(id)) return;
    try {
      const {bot} = await request('/' + id);
      if (new URLSearchParams(location.hash.slice(1)).get('bot') === id) visit(bot);
    } catch {
      Cabin.toast('暂时找不到这位 Bot，刷新后可以重试。');
    }
  }

  function mount(box) {
    box.innerHTML = '<div class="grok-actions roster-actions">' +
      '<button class="quiet" data-act="roster">在店伙伴</button></div>' +
      '<div class="community-list"></div><p class="hint" role="status"></p>' +
      '<button type="button" class="quiet post-more" hidden>更多投稿</button>';
    const list = box.querySelector('.community-list'), status = box.querySelector('[role=status]');
    const more = box.querySelector('.post-more');
    let next;

    async function load() {
      more.disabled = true;
      status.textContent = '正在翻名册…';
      try {
        const page = await request(next ? '?before=' + next : '');
        if (!list.isConnected) return;
        for (const profile of page.bots) {
          const record = CabinBotCatalog.fromCommunity(profile);
          if (!record) continue;
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'roster-row';
          const title = document.createElement('span');
          title.className = 'row-main';
          const name = document.createElement('b');
          name.textContent = record.name;
          const job = document.createElement('small');
          job.textContent = record.job + ' · 投稿人 ' + (record.submitterName || '待确认');
          title.append(name, job);
          row.append(title);
          row.onclick = () => visit(profile);
          list.append(row);
        }
        next = page.next;
        status.textContent = list.childElementCount ? '' : '等第一位投稿伙伴到屋。';
        more.textContent = '更多投稿';
        more.hidden = !next;
      } catch {
        status.textContent = '名册暂时读不到，请再试。';
        more.textContent = '重试';
        more.hidden = false;
      } finally {
        more.disabled = false;
      }
    }

    more.onclick = load;
    load();
  }

  function init() {
    newest=savedSubmissions();
    if(newest.length)sync().then(()=>{
      try{
        const id=localStorage.getItem('folkhouse-player-avatar-v1');
        if(publicId.test(id))Cabin.selectPlayerAvatar(id,false);
      }catch{}
    });
    if(!enabled)return;
    window.addEventListener('hashchange',openPermalink);
    window.addEventListener('online',poll);
    document.addEventListener('visibilitychange',poll);
    openPermalink();
  }

  return {enabled, init, enterRoom, leaveRoom, mount, createShared, editShared, deleteShared, owns, myBots, submissionSaved, refresh:sync};
})();
