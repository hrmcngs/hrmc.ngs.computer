'use strict';
const assert = require('node:assert/strict');
const { liveStars } = require('./live-stars');

(async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(new URL(url).hostname, 'www.curseforge.com');
      assert.equal(options.headers.Accept, 'text/html');
      return { ok: true, text: async () => '<button title="Favorite (34)">34</button>' };
    };
    const live = await liveStars();
    const project = live.entries['https://curseforge.com/minecraft/mc-mods/the-four-primitives-and-weapons'];
    assert.deepEqual(project, { count: 34, platform: 'CurseForge', metric: 'favorites' });
    assert.ok(Object.values(live.entries).some(entry => entry.platform === 'GitHub'));

    globalThis.fetch = async () => { throw new Error('offline'); };
    const offline = await liveStars();
    assert.equal(offline.entries['https://curseforge.com/minecraft/mc-mods/the-four-primitives-and-weapons'].count, 34);
    assert.ok(Object.values(offline.entries).filter(entry => entry.platform === 'CurseForge')
      .every(entry => entry.metric === 'favorites'));
    console.log('PASS: live favorites and offline fallback');
  } finally {
    globalThis.fetch = originalFetch;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
