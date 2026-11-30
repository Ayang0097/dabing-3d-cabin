const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const source = name => readFileSync(path.join(__dirname, '..', name), 'utf8');
const green = '#27d875';

function openRoom(storage, hash = '') {
  const requests = [], shown = [];
  const localStorage = {
    get length() { return storage.size; },
    key: i => [...storage.keys()][i],
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const ctx = vm.createContext({
    localStorage, crypto: webcrypto, TextEncoder, URL, URLSearchParams, AbortSignal,
    location: { hash }, history: { replaceState() {} }, addEventListener() {},
    fetch: async url => { requests.push(url); throw new Error('offline'); },
    CabinPublication: { botsEndpoint: '/api/community/bots' },
    CabinBotArt: { shapes: [{ value: 'orb', name: '圆球' }], colors: [{ value: green }] },
    CabinCharacters: { roles: [{ id: 'letter', job: '写信' }] },
    Cabin: { capacity: 100, bots: [], syncCommunityBots: records => shown.push(...records), byId: id => shown.find(x=>x.id===id), showImportedBot() {}, toast() {} },
  });
  ctx.window = ctx;
  vm.runInContext(source('bot-outfit.js'), ctx);
  ctx.CabinBotAccessories = { normalize: ctx.CabinOutfit.normalize };
  vm.runInContext(source('bot-catalog.js'), ctx);
  vm.runInContext(source('community-bots.js'), ctx);
  ctx.CabinCommunity.init();
  return { catalog: ctx.CabinBotCatalog, community: ctx.CabinCommunity, requests, shown };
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
