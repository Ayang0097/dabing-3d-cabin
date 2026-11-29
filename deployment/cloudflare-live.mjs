// One Durable Object serializes all room operations and stores short-lived state.
const origin='https://ayang0097.github.io';
const shapes=new Set(['orb','tile','cloud','pebble','drop','badge','bloom','star']);
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':origin,'Vary':'Origin'};
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
const name=x=>String(x||'访客').trim().slice(0,20)||'访客';
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export default {async fetch(req,env){
  const url=new URL(req.url);
  if(url.pathname!=='/api/live')return reply({error:'未找到服务'},404);
  if(req.headers.get('Origin')&&req.headers.get('Origin')!==origin)return reply({error:'来源不允许'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
  if(req.method!=='POST')return reply({error:'请求方法不支持'},405);
  return env.ROOM.get(env.ROOM.idFromName('cabin')).fetch(req);
}};
export class CabinRoom {
  constructor(state){this.state=state;}
  async fetch(req){
    try {
      const raw=await req.text(); if(!raw||raw.length>16000)throw Error('请求格式错误');
      const data=JSON.parse(raw); if(!data||typeof data!=='object'||Array.isArray(data))throw Error('请求格式错误');
      return await this.state.blockConcurrencyWhile(async()=>{
        const room=await this.state.storage.get('room')||{players:{},invitations:{},messages:[],next:1};
        const now=Date.now();
        for(const [k,p] of Object.entries(room.players))if(p.seen<now-15000)delete room.players[k];
        for(const [k,i] of Object.entries(room.invitations))if(i.created<now-60000)delete room.invitations[k];
        const players=room.players, invitations=room.invitations;
        let result;
        if(data.action==='join'){
          if(Object.keys(players).length>=50)throw Error('小屋在线人数已满');
          const used=new Set(Object.values(players).map(p=>p.slot)); let slot=0;while(used.has(slot))slot++;
          const token=random(),id='live-'+random().slice(0,24),column=slot%7;
          players[token]={id,slot,name:name(data.name),shape:'orb',color:'#151515',outfit:{},x:0,y:0,z:0,yaw:0,seen:now};
          result={token,id,messages:room.messages,spawnOffsetX:column===0?0:Math.floor((column+1)/2)*.38*(column%2?1:-1),spawnOffsetZ:-Math.floor(slot/7)*.38,serverTime:now};
        } else {
          const me=typeof data.token==='string' && /^[a-f0-9]{48}$/.test(data.token) && Object.hasOwn(players,data.token) ? players[data.token] : null;if(!me)throw Error('在线会话已结束，请重新加入');me.seen=now;
          if(data.action==='leave'){delete players[data.token];result={ok:true};}
          else if(data.action==='chat'){
            const text=data.text;if(typeof text!=='string'||!text.trim()||text.trim().length>200)throw Error('请输入 1 到 200 个字');
            const nonce=data.requestId;if(typeof nonce!=='string'||nonce.length<1||nonce.length>80)throw Error('消息编号无效');
            if(nonce!==me.lastChatRequest){if(now-(me.lastChatTime||0)<800)throw Error('发得太快了，请稍等一下');room.messages.push({id:room.next++,sender:me.id,name:me.name,text:text.trim(),time:now});room.messages=room.messages.slice(-100);me.lastChatRequest=nonce;me.lastChatTime=now;}
            result={ok:true};
          } else if(data.action==='poll'){
            const s=data.state&&typeof data.state==='object'?data.state:{};me.name=name(s.name);me.shape=shapes.has(s.shape)?s.shape:'orb';me.color=typeof s.color==='string'&&/^#[0-9a-f]{6}$/i.test(s.color)?s.color:'#151515';me.outfit=s.outfit&&typeof s.outfit==='object'&&!Array.isArray(s.outfit)?s.outfit:{};
            for(const [k,limit] of Object.entries({x:7,z:6,y:5,yaw:100})){let v=Number(s[k]||0);me[k]=Number.isFinite(v)?Math.max(-limit,Math.min(limit,v)):0;}
            result={players:Object.values(players).filter(p=>p.id!==me.id).map(({id,name,shape,color,outfit,x,y,z,yaw})=>({id,name,shape,color,outfit,x,y,z,yaw})),events:Object.values(invitations).filter(i=>i.from===me.id||i.to===me.id),serverTime:now};
            if(Number.isInteger(data.afterMessage))result.messages=room.messages.filter(m=>m.id>data.afterMessage);
          } else if(data.action==='invite'){
            const other=Object.values(players).find(p=>p.id===data.to);if(!other||other===me)throw Error('对方已离线');if((me.x-other.x)**2+(me.z-other.z)**2>1.2**2)throw Error('请先走近对方再邀请碰杯');
            if(Object.values(invitations).some(i=>i.status==='pending'&&((i.from===me.id&&i.to===other.id)||(i.to===me.id&&i.from===other.id))))throw Error('已有等待回应的碰杯邀请');
            const id=random().slice(0,24);invitations[id]={id,from:me.id,to:other.id,fromName:me.name,toName:other.name,status:'pending',created:now};result={ok:true,id};
          } else if(data.action==='respond'){
            const invite=invitations[data.id];if(!invite||invite.to!==me.id||invite.status!=='pending')throw Error('邀请已失效');if(!Object.values(players).some(p=>p.id===invite.from))throw Error('对方已离线');
            if(data.accept===true){invite.status='accepted';invite.start=now+1600;}else invite.status='declined';result={ok:true};
          } else throw Error('未知操作');
        }
        await this.state.storage.put('room',room);return reply(result);
      });
    }catch(e){return reply({error:e instanceof SyntaxError?'请求格式错误':e.message||'服务暂不可用'},400);}
  }
}
