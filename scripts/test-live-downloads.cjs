'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { liveDownloads } = require('./live-downloads');

(async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async url => ({
      ok: true,
      text: async () => '{"downloadCount":123456}',
      json: async () => ({ data: [{ downloadCount: 123456, id: 1 }], results: [] }),
    });
    const live = await liveDownloads();
    const url = 'https://curseforge.com/minecraft/mc-mods/the-four-primitives-and-weapons';
    assert.equal(live.entries[url].count, 123456);
    globalThis.fetch = async () => { throw new Error('offline'); };
    const offline = await liveDownloads();
    const saved = JSON.parse(fs.readFileSync('charts/downloads.json', 'utf8'));
    assert.deepEqual(offline.entries, saved.entries);

    // Exercise the real browser cache and refresh path with a controlled clock.
    const code = fs.readFileSync('src/js/content.js', 'utf8');
    let now = 100000, requests = 0;
    const upstreamCache = new Map();
    const context = vm.createContext({
      Date: { now: () => now }, URL, setTimeout, AbortSignal,
      localStorage: { getItem: () => null, setItem() {} },
      fetch: async endpoint => endpoint.startsWith('/charts/')
        ? { ok: true, json: async () => {
          requests++;
          return { entries: { [url]: { count: requests * 100, source: 'curseforge-api', projectId: 961882 } } };
        } }
        : { ok: true, json: async () => {
          assert.equal(new URL(endpoint).pathname, '/961882');
          // Model an upstream CDN that keeps each URL cached for an hour.
          if (!upstreamCache.has(endpoint)) upstreamCache.set(endpoint, now === 100000 ? 101 : 201);
          return { downloads: { total: upstreamCache.get(endpoint) } };
        } },
    });
    vm.runInContext(code.slice(code.indexOf('const DL_CACHE_TTL'), code.indexOf('// ニキシー管1本')), context);
    const read = () => vm.runInContext(`getDownloadStats(${JSON.stringify(url)})`, context);
    assert.equal((await read()).count, 101); // Official snapshot must not suppress live fetch.
    assert.equal((await read()).count, 101);
    assert.equal(requests, 1);
    now += 15001;
    assert.equal((await read()).count, 201); // Open pages read the next snapshot too.
    assert.equal(requests, 2);
    assert.equal(upstreamCache.size, 2);
    console.log('PASS: live retrieval, offline fallback, browser polling and cache expiry');
  } finally { globalThis.fetch = originalFetch; }
})().catch(error => { console.error(error); process.exitCode = 1; });
