'use strict';
const assert = require('node:assert/strict');
const { liveStars } = require('./live-stars');

(async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.CURSEFORGE_API_KEY;
  try {
    process.env.CURSEFORGE_API_KEY = 'test-key';
    globalThis.fetch = async (url, options) => {
      assert.equal(options.headers['x-api-key'], 'test-key');
      const slug = new URL(url).searchParams.get('slug');
      return { ok: true, json: async () => ({ data: [
        { slug: 'wrong-project', thumbsUpCount: 999 },
        { slug, thumbsUpCount: 0 },
      ] }) };
    };
    const live = await liveStars();
    const project = live.entries['https://curseforge.com/minecraft/mc-mods/the-four-primitives-and-weapons'];
    assert.deepEqual(project, { count: 0, platform: 'CurseForge', metric: 'thumbsUpCount' });
    assert.ok(Object.values(live.entries).some(entry => entry.platform === 'GitHub'));

    delete process.env.CURSEFORGE_API_KEY;
    const noKey = await liveStars();
    assert.ok(Object.values(noKey.entries).every(entry => entry.platform === 'GitHub'));
    console.log('PASS: live high ratings, exact slug, zero and missing key');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.CURSEFORGE_API_KEY;
    else process.env.CURSEFORGE_API_KEY = originalKey;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
