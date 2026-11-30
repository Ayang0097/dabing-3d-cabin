const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const source = name => readFileSync(path.join(__dirname, '..', name), 'utf8');
const green = '#27d875';

function openRoom(storage, hash = '', load, verifiedSubmitters) {
  const requests = [], shown = [];
  let scheduled;
  const localStorage = {
    get length() { return storage.size; },
    key: i => [...storage.keys()][i],
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const ctx = vm.createContext({
    localStorage, crypto: webcrypto, TextEncoder, URL, URLSearchParams, AbortSignal,
    location: { hash }, history: { replaceState() {} }, addEventListener() {},
    document: { hidden: false, addEventListener() {} },
    setTimeout: callback => { scheduled = callback; },
    clearTimeout: () => { scheduled = undefined; },
    fetch: async url => {
      requests.push(url);
      if (!load) throw new Error('offline');
      return { ok: true, json: async () => load(url) };
    },
    CabinPublication: { botsEndpoint: '/api/community/bots', verifiedSubmitters },
    CabinBotArt: { shapes: [{ value: 'orb', name: '圆球' }], colors: [{ value: green }] },
    CabinCharacters: { roles: [{ id: 'letter', job: '写信' }] },
    Cabin: { capacity: 100, bots: [], syncCommunityBots: records => shown.splice(0, shown.length, ...records), byId: id => shown.find(x=>x.id===id), showImportedBot() {}, toast() {} },
  });
  ctx.window = ctx;
  vm.runInContext(source('bot-outfit.js'), ctx);
  ctx.CabinBotAccessories = { normalize: ctx.CabinOutfit.normalize };
  vm.runInContext(source('bot-catalog.js'), ctx);
  vm.runInContext(source('community-bots.js'), ctx);
  ctx.CabinCommunity.init();
  return { catalog: ctx.CabinBotCatalog, community: ctx.CabinCommunity, requests, shown, refresh: () => scheduled?.() };
}

test('entry and placement work on an offline connection with a configured public catalogue', async () => {
  const storage = new Map();
  const first = openRoom(storage);
  const input = { shape: 'orb', color: green, skill: 'letter', outfit: { clothes: 'orbVelvet' } };
  const a = first.catalog.prepare(input), b = first.catalog.prepare(input);
  assert(a.ok && b.ok);
  assert.equal(a.record.name, '圆球 Bot');
  assert.notEqual(a.record.id, b.record.id);
  first.catalog.save(a.record);
  first.catalog.save(b.record);
  const imported = await first.catalog.prepareGrok({ v: 1, name: '原来的名字', sourceId: 'example', ...input });
  assert(imported.ok);
  first.catalog.save(imported.record);

  const reopened = openRoom(storage);
  const records = reopened.catalog.all();
  assert.equal(records.length, 3);
  assert.equal(records.find(bot => bot.id === a.record.id).outfit.clothes, 'orbVelvet');
  assert.equal(records.find(bot => bot.id === imported.record.id).name, '原来的名字');
  assert.deepEqual([...first.requests, ...reopened.requests], []);
  assert.equal(storage.has('folkhouse-plaza-identity-v1'), false);
});

test('old private and owned public Bots still open without contacting the live service', async () => {
  const data = { shape: 'orb', color: green, createdAt: 1, name: '旧伙伴' };
  const guest = { ...data, id: 'guest-' + 'a'.repeat(32), skill: 'letter' };
  const owned = { ...data, id: 'post-' + 'b'.repeat(32), v: 1, instructions: '陪我写信。' };
  const storage = new Map([
    ['folkhouse-custom-bot-v1:' + guest.id, JSON.stringify(guest)],
    ['folkhouse-my-shared-bots-v1', JSON.stringify([owned])],
    ['folkhouse-plaza-identity-v1', 'legacy identity'],
  ]);
  const room = openRoom(storage);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(room.catalog.all()[0].id, guest.id);
  assert.deepEqual(room.shown.map(bot => bot.id), [owned.id]);
  assert.deepEqual(room.requests, []);
  assert.equal(storage.get('folkhouse-plaza-identity-v1'), 'legacy identity');
  assert.deepEqual(openRoom(storage, '#bot=' + owned.id).requests, ['/api/community/bots/' + owned.id]);
});

test('the main page routes submissions to the public form and omits live client initialization', () => {
  assert.match(source('index.html'), /<nav class="dock"[^]*id="uploadBot"[^]*公开投稿/);
  assert.doesNotMatch(source('index.html'), /data-open="creator"|放入 Bot/);
  assert.doesNotMatch(source('index.html'), /src="multiplayer\.js"|id="plazaToggle"|id="multiplayerOpen"/);
  assert.doesNotMatch(source('main.js'), /CabinMultiplayer|syncOnlinePlayers|requestName\(/);
});


test('a just-submitted Bot remains discoverable and keeps its changed outfit after reopening', async () => {
  const storage=new Map(), room=openRoom(storage),id='post-'+'c'.repeat(32);
  const bot={v:1,id,createdAt:123,revision:1,name:'投稿伙伴',job:'Grok 模板',instructions:'陪我聊天',shape:'orb',color:green,outfit:{clothes:'orbVelvet'}};
  assert.equal(await room.community.submissionSaved(bot),true);
  assert.equal(room.shown.find(item=>item.id===id).outfit.clothes,'orbVelvet');
  const changed={...bot,revision:2,outfit:{clothes:'orbLeaf'}};
  assert.equal(await room.community.submissionSaved(changed),true);
  const reopened=openRoom(storage);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reopened.community.myBots().find(item=>item.id===id).outfit.clothes,'orbLeaf');
  assert.deepEqual(room.requests,[]);
});

test('verified submitters fill old profiles and defer to the published API', () => {
  const id = 'post-' + 'a'.repeat(32);
  const {catalog} = openRoom(new Map(), '', undefined, {[id]:'已核对姓名'});
  const bot = {v:1, id, createdAt:123, name:'投稿伙伴', shape:'orb', color:green, instructions:'陪我聊天'};
  assert.equal(catalog.fromCommunity(bot).submitterName,'已核对姓名');
  assert.equal(catalog.fromCommunity({...bot, submitterName:'当前姓名'}).submitterName,'当前姓名');
  assert.equal(catalog.fromCommunity({...bot, submitterName:''}).submitterName,'');
  assert.equal(catalog.fromCommunity({...bot, id:'post-'+'b'.repeat(32)}).submitterName,'');
});

test('entering the cabin brings in public submissions across multiple pages', async () => {
  const posts = Array.from({length: 27}, (_, n) => ({
    id: 'post-' + (n + 1).toString(16).padStart(32, '0'), v: 1, createdAt: n + 1,
    name: '投稿伙伴 ' + (n + 1), shape: 'orb', color: green, instructions: '陪我聊天',
  }));
  let blockLaterPages = false;
  const room = openRoom(new Map(), '', url => {
    const cursor = Number(new URL(url, 'https://example.test').searchParams.get('before'));
    if (cursor && blockLaterPages) throw new Error('temporary network failure');
    const end = cursor ? cursor - 1 : posts.length;
    const start = Math.max(0, end - 12);
    return { bots: posts.slice(start, end).reverse(), next: start ? start + 1 : null };
  });
  assert.equal(room.requests.length, 0);
  await room.community.enterRoom();
  assert.deepEqual(room.requests, ['/api/community/bots', '/api/community/bots?before=16', '/api/community/bots?before=4']);
  assert.deepEqual(room.shown.map(bot => bot.id), posts.slice().reverse().map(bot => bot.id));
  blockLaterPages = true;
  await room.refresh();
  assert.equal(room.shown.length, 27);
  blockLaterPages = false;
  const removed = posts.shift();
  posts.push({...removed, id: 'post-' + 'f'.repeat(32), createdAt: 28});
  await room.refresh();
  assert.equal(room.shown.length, 27);
  assert(!room.shown.some(bot => bot.id === removed.id));
  assert.equal(room.shown[0].id, posts.at(-1).id);
  room.community.leaveRoom();
  assert.equal(room.refresh(), undefined);
});
