// Explicit opt-in online session; the host must provide the /api/live service.
window.CabinOutfitModelsReady.then(()=>{
  const H=window.Cabin;if(!H)return;
  const identityKey='folkhouse-plaza-identity-v1';
  let identity;try{identity=JSON.parse(localStorage.getItem(identityKey)||'null');}catch{}
  if(!identity||!/^[a-f0-9]{64}$/.test(identity.secret||''))identity={secret:Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''),name:''};
  try{localStorage.setItem(identityKey,JSON.stringify(identity));}catch{}
  let token=null,id=null,name=typeof identity.name==='string'?identity.name.trim().slice(0,20):'',timer=null,clockOffset=0,onlineRevision=0,pollBusy=false,pollFailures=0;
  let pendingEntry=null,connectBusy=false,autoConnect=false,connectTimer=null,connectFailures=0;
  const ownIds=new Set();
  if(crypto.subtle)crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity.secret)).then(bytes=>{
    const own='live-'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('').slice(0,24);ownIds.add(own);
    const list=document.getElementById('plazaLog');if(list)for(const row of list.children)if(row.dataset.sender===own&&!row.querySelector('strong').textContent.endsWith('（我）'))row.querySelector('strong').textContent+='（我）';
  }).catch(()=>{});
  const seen=new Map();
  const button=document.getElementById('multiplayerOpen');
  const dialog=document.createElement('dialog');dialog.className='live-dialog';
  dialog.innerHTML='<form method="dialog"><h2>给你的 Bot 起个名字</h2><p>名字会显示在 Bot 头顶，也会用于广场发言。进入小屋后，在线玩家可以看到彼此。</p><label>你的名字 <input name="nickname" maxlength="20" required placeholder="给自己起个名字"></label><div class="live-actions"><button value="cancel" type="button" class="quiet" data-close>取消</button><button type="submit" class="act">保存名字</button></div><p class="live-error" role="status"></p></form>';
  document.body.append(dialog);const form=dialog.querySelector('form'),error=dialog.querySelector('.live-error');
  const localPage=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const endpoint=window.CabinPublication?.liveEndpoint||(location.protocol==='file:'?'http://127.0.0.1:8878/api/live':new URL('/api/live',location.href).href);
  const request=async payload=>{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});let result;try{result=await response.json();}catch{throw Object.assign(Error('当前地址没有多人服务，请从多人小屋入口打开。'),{unavailable:true});}if(!response.ok)throw Object.assign(Error(result.error||'连接失败'),{status:response.status});return result};
  const byId=id=>document.getElementById(id);
  const toggle=byId('plazaToggle'),panel=byId('plazaPanel'),log=byId('plazaLog'),empty=byId('plazaEmpty');
  const join=byId('plazaJoin'),local=byId('plazaLocal'),composer=byId('plazaForm'),input=composer.elements.message;
  const send=composer.querySelector('button'),status=byId('plazaStatus'),unreadBadge=byId('plazaUnread');
  let cursor=0,unread=0,draftRequest=null,chatReady=false,latestPeers=[];
  let messageTimer=null,messageBusy=false,messageAgain=false,messageFailures=0,messagesReady=false,suspended=false;
  const connection=document.createElement('small');connection.id='plazaConnection';connection.setAttribute('role','status');status.before(connection);
  const historyButton=document.createElement('button');historyButton.type='button';historyButton.className='plaza-history-button';historyButton.textContent='查看更早消息';log.before(historyButton);
  const historyDialog=document.createElement('dialog');historyDialog.className='live-dialog plaza-history';
  historyDialog.innerHTML='<h2>更早的广场消息</h2><p class="history-hint" role="status"></p><ol class="history-list"></ol><div class="live-actions"><button type="button" class="quiet history-older">更早一页</button><button type="button" class="quiet history-close">关闭</button></div>';
  document.body.append(historyDialog);
  const historyList=historyDialog.querySelector('.history-list'),historyHint=historyDialog.querySelector('.history-hint'),historyOlder=historyDialog.querySelector('.history-older');
  let historyBefore=0,historyBusy=false;
  async function loadOlder(){
    if(historyBusy||historyBefore<=0)return;historyBusy=true;historyOlder.disabled=true;historyHint.textContent='正在读取…';
    try{
      const result=await request({action:'messages',beforeMessage:historyBefore});
      if(!Array.isArray(result.messages)||result.messages.some(m=>m.id>=historyBefore))throw Error('消息服务需要更新后才能查看更早记录。');
      historyList.replaceChildren();
      for(const m of result.messages){const item=document.createElement('li'),author=document.createElement('strong'),time=document.createElement('time'),body=document.createElement('p');author.textContent=m.name+(ownIds.has(m.sender)?'（我）':'');time.textContent=timeFormat.format(m.time);body.textContent=m.text;item.append(author,time,body);historyList.append(item);}
      if(result.messages.length){historyBefore=result.messages[0].id;historyHint.textContent='每页最多 50 条';historyOlder.disabled=result.messages.length<50;}
      else{historyHint.textContent='没有更早的消息了';historyOlder.disabled=true;}
    }catch(e){historyHint.textContent=e.message||'读取失败，请稍后重试';historyOlder.disabled=false;}
    finally{historyBusy=false;}
  }
  historyButton.onclick=()=>{const first=log.firstElementChild?.dataset.messageId;historyBefore=Number(first)||cursor+1;historyList.replaceChildren();historyDialog.showModal();loadOlder();};
  historyOlder.onclick=loadOlder;historyDialog.querySelector('.history-close').onclick=()=>historyDialog.close();
  const timeFormat=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit'});
  function updateUnread(){
    unreadBadge.hidden=!unread;unreadBadge.textContent=unread>99?'99+':String(unread);
    toggle.setAttribute('aria-label',unread?'广场喇叭，'+unread+' 条未读消息':'展开广场喇叭');
  }
  function unfold(open){
    panel.hidden=!open;toggle.hidden=open;toggle.setAttribute('aria-expanded',String(open));
    if(open){unread=0;updateUnread();log.scrollTop=log.scrollHeight;
      (token&&chatReady?input:!join.hidden?join:byId('plazaFold')).focus();}
    else toggle.focus({preventScroll:true});
  }
  toggle.onclick=()=>unfold(true);byId('plazaFold').onclick=()=>unfold(false);
  panel.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();unfold(false);}
    e.stopPropagation();
  });
  function syncChat(){
    join.textContent='用昵称加入并发言';
    composer.hidden=!token||!chatReady;join.hidden=!!token;
    local.hidden=!!token||!localPage;
    empty.hidden=log.childElementCount>0;
    empty.textContent=token?(chatReady?'还没有消息，来打个招呼吧。':'当前多人服务需要更新才能使用广场喇叭。'):
      messagesReady?'还没有消息，用昵称加入后可以发言。':'正在连接广场消息…';
  }
  function receive(messages,history=false){
    if(!messages?.length)return;
    const atBottom=log.scrollHeight-log.clientHeight-log.scrollTop<24;
    for(const m of messages){
      if(m.id<=cursor)continue;
      const row=document.createElement('li'),author=document.createElement('strong'),when=document.createElement('time'),body=document.createElement('p');row.dataset.sender=m.sender;row.dataset.messageId=m.id;
      author.textContent=m.name+(ownIds.has(m.sender)?'（我）':'');when.dateTime=new Date(m.time).toISOString();
      when.textContent=timeFormat.format(m.time);body.textContent=m.text;row.append(author,when,body);log.append(row);
      if((panel.hidden||document.hidden)&&!history&&!ownIds.has(m.sender))unread++;
      cursor=m.id;
      while(log.childElementCount>200)log.firstElementChild.remove();
    }
    empty.hidden=true;updateUnread();
    if(atBottom&&!panel.hidden)log.scrollTop=log.scrollHeight;
  }
  // A separate read-only channel keeps every visitor listening, even without joining.
  async function listenMessages(){
    if(suspended||token)return;
    if(messageBusy){messageAgain=true;return;}
    clearTimeout(messageTimer);messageBusy=true;
    try{
      const result=await request({action:'messages',afterMessage:cursor,recent:!messagesReady&&cursor===0});
      if(suspended||token)return;
      if(!Array.isArray(result.messages))throw Error('消息服务暂不可用');
      if(result.reset){cursor=0;unread=0;log.replaceChildren();updateUnread();}
      receive(result.messages,!messagesReady);messagesReady=true;messageFailures=0;
      connection.textContent='广场消息已连接';syncChat();
    }catch(e){
      if(!suspended&&!token){messageFailures++;connection.textContent='消息连接中断，正在自动重试…';}
    }finally{
      messageBusy=false;
      if(!suspended){
        const delay=messageAgain?0:messageFailures?Math.min(2000*2**Math.min(messageFailures,4),30000):document.hidden?15000:3000;
        messageAgain=false;if(!token)messageTimer=setTimeout(listenMessages,delay);
      }
    }
  }
  function wake(){
    if(suspended)return;
    listenMessages();
    if(token&&!pollBusy){clearTimeout(timer);poll();}
  }
  composer.onsubmit=async e=>{
    e.preventDefault();
    const text=input.value.trim(),session=token,revision=onlineRevision;
    if(!session||!text||send.disabled)return;
    if(draftRequest?.text!==text)draftRequest={text,requestId:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')};
    send.disabled=true;status.textContent='正在发送…';
    try{await request({action:'chat',token:session,...draftRequest});if(session!==token)return;
      if(input.value.trim()===text)input.value='';
      draftRequest=null;status.textContent='已发送';listenMessages();}
    catch(e){if(session===token)status.textContent=e instanceof TypeError?'发送失败，可再试一次':e.message;}
    finally{if(revision===onlineRevision){send.disabled=false;if(!panel.hidden)input.focus();}}
  };
  function end(){
    autoConnect=false;clearTimeout(connectTimer);
    onlineRevision++;clearTimeout(timer);timer=null;token=null;id=null;current=null;prompt.hidden=true;seen.clear();
    draftRequest=null;input.value='';send.disabled=false;chatReady=false;pollFailures=0;
    status.textContent='';updateUnread();syncChat();H.syncOnlinePlayers([]);button.innerHTML='<span>◎</span>在线互动';
    listenMessages();
  }
  function openJoin(){
    error.textContent='';form.elements.nickname.value=name;if(!dialog.open)dialog.showModal();
  }
  function requestName(callback){pendingEntry=callback||null;openJoin();}
  async function connect(){
    autoConnect=true;if(!name||token||connectBusy||suspended)return;
    connectBusy=true;clearTimeout(connectTimer);button.innerHTML='<span>◌</span>正在连接';
    const revision=onlineRevision;
    try{
      const joined=await request({action:'join',name,identitySecret:identity.secret});
      if(!autoConnect||suspended||revision!==onlineRevision){request({action:'leave',token:joined.token}).catch(()=>{});return;}
      onlineRevision++;token=joined.token;clearTimeout(messageTimer);id=joined.id;ownIds.add(id);pollFailures=0;const here=H.position();
      for(const row of log.children)if(row.dataset.sender===id&&!row.querySelector('strong').textContent.endsWith('（我）'))row.querySelector('strong').textContent+='（我）';
      if(Math.hypot(here.x-.45,here.z-3.58)<.15){here.x+=joined.spawnOffsetX||0;here.z+=joined.spawnOffsetZ||0;}
      chatReady=Array.isArray(joined.messages);receive(joined.messages,true);syncChat();
      clockOffset=joined.serverTime-Date.now();button.innerHTML='<span>●</span>在线中';connectFailures=0;
      if(!panel.hidden&&chatReady){log.scrollTop=log.scrollHeight;input.focus();}
      H.toast('已加入在线小屋');poll();
    }catch(e){
      connectFailures++;button.innerHTML='<span>◌</span>正在重连';connection.textContent='多人服务暂未连接，正在自动重试…';
      if(autoConnect&&!suspended)connectTimer=setTimeout(connect,Math.min(2000*2**Math.min(connectFailures,4),30000));
    }finally{connectBusy=false;}
  };
  join.onclick=()=>name?connect():requestName();
  button.onclick=()=>{if(token){if(confirm('退出在线互动？')){request({action:'leave',token}).catch(()=>{});end();}return;}name?connect():requestName();};
  dialog.querySelector('[data-close]').onclick=()=>{pendingEntry=null;dialog.close();};
  form.onsubmit=e=>{
    e.preventDefault();const value=form.elements.nickname.value.trim();if(!value||value.length>20){error.textContent='请输入 1 到 20 字的名字。';return;}
    name=value;identity.name=name;try{localStorage.setItem(identityKey,JSON.stringify(identity));}catch{}
    dialog.close();const next=pendingEntry;pendingEntry=null;if(next)next();else connect();
  };
  syncChat();
  const prompt=document.createElement('div');prompt.className='live-invite';prompt.hidden=true;prompt.innerHTML='<span></span><button type="button" class="act" data-accept>接受</button><button type="button" class="quiet" data-decline>拒绝</button>';document.body.append(prompt);
  let current=null;
  async function respond(accept){if(!current)return;const invitation=current;current=null;prompt.hidden=true;try{await request({action:'respond',token,id:invitation.id,accept});}catch(e){H.toast(e.message);}}
  prompt.querySelector('[data-accept]').onclick=()=>respond(true);prompt.querySelector('[data-decline]').onclick=()=>respond(false);
  async function poll(){
    const session=token,revision=onlineRevision;if(!session||pollBusy||suspended)return;pollBusy=true;
    try{
      const p=H.player,position=p.root.position;
      const result=await request({action:'poll',token:session,afterMessage:cursor,state:{name,shape:p.shape,color:p.color,outfit:p.outfit,x:position.x,y:position.y,z:position.z,yaw:p.root.rotation.y}});
      if(token!==session)return;
      receive(result.messages);pollFailures=0;messagesReady=true;connection.textContent='广场消息已连接';button.innerHTML='<span>●</span>在线中';
      clockOffset=result.serverTime-Date.now();
      // Keep heartbeats running while a newly arrived player's clothes download.
      const peers=latestPeers=result.players;
      Promise.resolve(window.CabinModelLoader?.outfits(peers)).then(()=>{
        if(token===session&&latestPeers===peers)H.syncOnlinePlayers(peers);
      }).catch(()=>{});
      if(current&&!result.events.some(ev=>ev.id===current.id&&ev.status==='pending')){current=null;prompt.hidden=true;}
      for(const ev of result.events){
        if(ev.status==='pending'&&ev.to===id&&!seen.has(ev.id)&&!current){current=ev;prompt.querySelector('span').textContent=ev.fromName+'邀请你碰杯';prompt.hidden=false;}
        if(ev.status==='accepted'&&seen.get(ev.id)!=='accepted'){seen.set(ev.id,'accepted');if(current?.id===ev.id){current=null;prompt.hidden=true;}H.startSharedToast(ev.from===id?ev.to:ev.from,ev.start-clockOffset);}
        if(ev.status==='declined'&&seen.get(ev.id)!=='declined'){seen.set(ev.id,'declined');if(ev.from===id)H.toast('对方暂时不方便碰杯');}
      }
    }catch(e){
      if(token===session){
        pollFailures++;button.innerHTML='<span>◌</span>正在重连';
        connection.textContent='连接暂时中断，正在自动重试…';
        // Only renew an expired opted-in session; transient network errors retain it.
        if(e.status===400&&e.message.includes('会话已结束')){
          try{
            const joined=await request({action:'join',name,identitySecret:identity.secret});
            if(onlineRevision!==revision||suspended){request({action:'leave',token:joined.token}).catch(()=>{});return;}
            token=joined.token;id=joined.id;ownIds.add(id);chatReady=Array.isArray(joined.messages);
            receive(joined.messages);syncChat();pollFailures=0;
          }catch{}
        }
      }
    }finally{
      pollBusy=false;
      if(token&&!suspended)timer=setTimeout(poll,pollFailures?Math.min(1000*2**Math.min(pollFailures,4),10000):700);
    }
  }
  async function invite(to){try{await request({action:'invite',token,to});H.toast('碰杯邀请已发送，等待对方回应');}catch(e){H.toast(e.message||'邀请发送失败');}}
  window.addEventListener('online',()=>{wake();if(autoConnect&&!token)connect();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake();});
  window.addEventListener('pageshow',()=>{suspended=false;wake();if(autoConnect&&!token)connect();});
  window.addEventListener('pagehide',()=>{suspended=true;clearTimeout(timer);clearTimeout(messageTimer);clearTimeout(connectTimer);if(token)navigator.sendBeacon(endpoint,JSON.stringify({action:'leave',token}));});
  listenMessages();
  window.CabinMultiplayer={connected:()=>!!token,invite,hasName:()=>Boolean(name),userName:()=>name,requestName,connect};
});
