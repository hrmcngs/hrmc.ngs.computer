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
    let now = 100000, requests = 0, liveCount = 101, failLive = false;
    const upstreamCache = new Map();
    const storage = new Map([[`dl:${url}`, JSON.stringify({ n: 999999, t: 0 })]]);
    const context = vm.createContext({
      Date: { now: () => now }, URL, setTimeout, AbortSignal,
      localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
      fetch: async endpoint => endpoint.startsWith('/charts/')
        ? { ok: true, json: async () => {
          requests++;
          return { entries: { [url]: { count: requests * 100, source: 'curseforge-api', projectId: 961882 } } };
        } }
        : { ok: true, json: async () => {
          if (failLive) throw new Error('offline');
          assert.equal(new URL(endpoint).pathname, '/961882');
          // Model an upstream CDN that keeps each URL cached for an hour.
          if (!upstreamCache.has(endpoint)) upstreamCache.set(endpoint, liveCount);
          return { downloads: { total: upstreamCache.get(endpoint) } };
        } },
    });
    vm.runInContext(code.slice(code.indexOf('const DL_CACHE_TTL'), code.indexOf('// ニキシー管1本')), context);
    const read = () => vm.runInContext(`getDownloadStats(${JSON.stringify(url)})`, context);
    assert.equal((await read()).count, 101); // Official snapshot must not suppress live fetch.
    assert.equal((await read()).count, 101);
    assert.equal(requests, 1);
    now += 15001;
    liveCount = 201;
    assert.equal((await read()).count, 201); // Open pages read the next snapshot too.
    assert.equal(requests, 2);
    assert.equal(upstreamCache.size, 2);
    now += 15001;
    liveCount = 50;
    assert.equal((await read()).count, 50); // Latest web value wins over larger saved counts.
    now += 15001;
    failLive = true;
    assert.equal((await read()).count, 400); // Fall back only when live retrieval fails.
    assert.equal(JSON.parse(storage.get(`dl:${url}`)).n, 50); // Failure must not refresh the live cache.
    context.fetch = async endpoint => {
      assert.ok(endpoint.startsWith('/charts/'), 'A server live response must not trigger another browser upstream fetch');
      return { ok: true, json: async () => ({ entries: { [url]: { count: 42, fetchedAt: now } } }) };
    };
    vm.runInContext('generatedDownloads = null', context);
    assert.equal((await read()).count, 42);
    console.log('PASS: live retrieval, offline fallback, browser polling and cache expiry');
  } finally { globalThis.fetch = originalFetch; }
})().catch(error => { console.error(error); process.exitCode = 1; });
