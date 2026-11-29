#!/usr/bin/env python3
"""Serve the built cabin and its shared, in-memory multiplayer room."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from collections import deque
from itertools import count
from threading import RLock
from pathlib import Path
import argparse, json, secrets, time

ROOT = Path(__file__).resolve().parent
lock = RLock()
players, invitations = {}, {}
messages = deque(maxlen=100)
message_ids = count(1)
SHAPES = {'orb','tile','cloud','pebble','drop','badge','bloom','star'}

def now(): return int(time.time()*1000)
def clean():
    cutoff=now()-15000
    for key in list(players):
        if players[key]['seen']<cutoff: del players[key]
    for key in list(invitations):
        if invitations[key]['created']<now()-60000: del invitations[key]

def public(p): return {k:p[k] for k in ('id','name','shape','color','outfit','x','y','z','yaw')}

def execute(data):
    with lock:
        clean(); action=data.get('action')
        if action=='join':
            if len(players)>=50: raise ValueError('小屋在线人数已满')
            token=secrets.token_urlsafe(32); pid='live-'+secrets.token_hex(12)
            used={p['slot'] for p in players.values()};slot=next(i for i in range(50) if i not in used)
            players[token]={'id':pid,'slot':slot,'name':'访客','shape':'orb','color':'#151515','outfit':{},'x':0,'y':0,'z':0,'yaw':0,'seen':now()}
            column=slot%7
            players[token]['name'] = str(data.get('name','访客')).strip()[:20] or '访客'
            return {'token':token,'id':pid,'messages':list(messages),'spawnOffsetX':(0 if column==0 else ((column+1)//2)*.38*(1 if column%2 else -1)),'spawnOffsetZ':-(slot//7)*.38,'serverTime':now()}
        token=data.get('token'); me=players.get(token)
        if not me: raise ValueError('在线会话已结束，请重新加入')
        me['seen']=now()
        if action=='leave': del players[token]; return {'ok':True}
        if action=='chat':
            text=data.get('text')
            if not isinstance(text,str) or not text.strip() or len(text.strip())>200:
                raise ValueError('请输入 1 到 200 个字')
            nonce=data.get('requestId')
            if not isinstance(nonce,str) or not 1<=len(nonce)<=80:
                raise ValueError('消息编号无效')
            # A retry after a lost acknowledgement must not broadcast twice.
            if nonce==me.get('lastChatRequest'): return {'ok':True}
            stamp=now()
            if stamp-me.get('lastChatTime',0)<800: raise ValueError('发得太快了，请稍等一下')
            messages.append({'id':next(message_ids),'sender':me['id'],'name':me['name'],
                             'text':text.strip(),'time':stamp})
            me.update(lastChatRequest=nonce,lastChatTime=stamp)
            return {'ok':True}
        if action=='poll':
            state=data.get('state') or {}; name=str(state.get('name','访客')).strip()[:20] or '访客'
            me['name']=name;me['shape']=state.get('shape') if state.get('shape') in SHAPES else 'orb'
            color=state.get('color');me['color']=color if isinstance(color,str) and len(color)==7 and color[0]=='#' and all(c in '0123456789abcdefABCDEF' for c in color[1:]) else '#151515'
            me['outfit']=state.get('outfit') if isinstance(state.get('outfit'),dict) else {}
            for k,limit in [('x',7),('z',6),('y',5),('yaw',100)]:
                try: v=float(state.get(k,0)); me[k]=max(-limit,min(limit,v)) if v==v else 0
                except (ValueError,TypeError): me[k]=0
            events=[i.copy() for i in invitations.values() if me['id'] in (i['from'],i['to'])]
            result={'players':[public(p) for p in players.values() if p['id']!=me['id']], 'events':events,'serverTime':now()}
            cursor=data.get('afterMessage')
            if isinstance(cursor,int): result['messages']=[m for m in messages if m['id']>cursor]
            return result
        if action=='invite':
            other=next((p for p in players.values() if p['id']==data.get('to')),None)
            if not other or other is me: raise ValueError('对方已离线')
            if (me['x']-other['x'])**2+(me['z']-other['z'])**2>1.2**2: raise ValueError('请先走近对方再邀请碰杯')
            if any(i['status']=='pending' and {i['from'],i['to']}=={me['id'],other['id']} for i in invitations.values()): raise ValueError('已有等待回应的碰杯邀请')
            iid=secrets.token_hex(12); invitations[iid]={'id':iid,'from':me['id'],'to':other['id'],'fromName':me['name'],'toName':other['name'],'status':'pending','created':now()}
            return {'ok':True,'id':iid}
        if action=='respond':
            invite=invitations.get(data.get('id'))
            if not invite or invite['to']!=me['id'] or invite['status']!='pending': raise ValueError('邀请已失效')
            if not any(p['id']==invite['from'] for p in players.values()): raise ValueError('对方已离线')
            if data.get('accept') is True: invite.update(status='accepted',start=now()+1600)
            else: invite['status']='declined'
            return {'ok':True}
        raise ValueError('未知操作')

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT / '_site'),**kwargs)
    def cors(self):
        origin=self.headers.get('Origin','')
        if origin=='https://ayang0097.github.io':
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Vary','Origin')
    def do_OPTIONS(self):
        if self.path!='/api/live': self.send_error(404); return
        self.send_response(204);self.cors()
        self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers','Content-Type')
        self.send_header('Access-Control-Max-Age','600');self.end_headers()
    def do_POST(self):
        if self.path!='/api/live': self.send_error(404); return
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=16000: raise ValueError('请求格式错误')
            data=json.loads(self.rfile.read(size)); result=execute(data);code=200
        except (ValueError,TypeError,json.JSONDecodeError) as e: result={'error':str(e)};code=400
        content=json.dumps(result,ensure_ascii=False).encode();self.send_response(code);self.cors();self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(content)));self.end_headers();self.wfile.write(content)
    def log_message(self,format,*args): pass

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--host',default='127.0.0.1');parser.add_argument('--port',type=int,default=8878);args=parser.parse_args()
    print(f'小屋多人服务启动，监听 {args.host}:{args.port}',flush=True)
    ThreadingHTTPServer((args.host,args.port),Handler).serve_forever()
