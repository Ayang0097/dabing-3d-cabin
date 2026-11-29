window.CabinBotPacket = (() => {
  async function unpack(value, displayName = '', maxBytes = 120_000) {
    value = value.trim().replace(/^\uFEFF/, '');
    if (!value || value.length > maxBytes) throw new Error('请填写完整的 Bot 链接或 JSON。');
    if (value.startsWith('{')) {
      try { return JSON.parse(value); } catch { throw new Error('Bot JSON 格式不正确。'); }
    }
    let sourceId = '', templateUrl = '';
    try {
      const url = new URL(value);
      if (url.username || url.password) throw new Error();
      const template = /^\/bot\/([A-Za-z0-9_-]{16,120})\/?$/.exec(url.pathname);
      if (template && ['https://x.ai','https://www.x.ai'].includes(url.origin)) templateUrl = 'https://x.ai/bot/' + template[1];
      const app = ['grokbot:','sand:'].includes(url.protocol) && url.host === 'app';
      const web = ['https://cursor.com','https://www.cursor.com'].includes(url.origin) && url.pathname.startsWith('/grok-bot/link/');
      const path = web ? url.pathname.slice('/grok-bot/link'.length) : url.pathname;
      const route = /^\/v1\/(?:agent|prompt)(?:\/([a-zA-Z0-9_-]+))?\/?$/.exec(path);
      if ((app || web) && route) sourceId = url.searchParams.get('id') || route[1] || '';
      if (sourceId && !/^[a-zA-Z0-9_-]{1,120}$/.test(sourceId)) sourceId = '';
      if (sourceId || templateUrl) return {v:1,name:displayName.trim() || 'Grok Bot',sourceId,templateUrl};
      if (url.origin === 'http://127.0.0.1:18767' && /^\/join\/[\w-]{32}$/.test(url.pathname)) value = new URLSearchParams(url.hash.slice(1)).get('bot') || '';
      else throw new Error();
    } catch {
      if (/^(?:https?|grokbot|sand):/i.test(value)) throw new Error('请粘贴完整的 Grok Bot 会话链接或分享模板链接。');
    }
    return decode(value, maxBytes);
  }
  async function decode(encoded, maxBytes = 120_000) {
    if (!/^[A-Za-z0-9_-]+$/.test(encoded) || encoded.length > 32000)
      throw new Error('无法读取入屋资料。请使用完整入屋链接或 Bot JSON。');
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        const {done, value:chunk} = await stream.read();
        if (done) break;
        size += chunk.length;
        if (size > maxBytes) throw new Error('这份入屋资料太长。');
        chunks.push(chunk);
      }
    } finally { await stream.cancel().catch(() => {}); }
    return JSON.parse(await new Blob(chunks).text());
  }

  function promptLink(message, id = '') {
    const line = message.replace(/[\r\n]+/g, ' ');
    if (!line || line.length > 1000) return '';
    const params = new URLSearchParams();
    if (id) params.set('id', id);
    params.set('text', line);
    return 'grokbot://app/v1/prompt?' + params.toString().replace(/\+/g, '%20');
  }

  return {decode, unpack, promptLink};
})();
