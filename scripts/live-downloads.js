'use strict';

// Local server helper: credentials stay in the process environment, never in JSON.
const fs = require('node:fs');
const path = require('node:path');
const { fetchCount } = require('./gen-downloads');

async function liveDownloads() {
  const root = path.join(__dirname, '..');
  const content = JSON.parse(fs.readFileSync(path.join(root, 'content.json'), 'utf8'));
  const previous = JSON.parse(fs.readFileSync(path.join(root, 'charts/downloads.json'), 'utf8'));
  const entries = { ...previous.entries };
  const urls = [...new Set((content.stats || []).flatMap(stat => stat.links || []))];
  await Promise.all(urls.map(async url => {
    try {
      const stats = await fetchCount(url, previous.entries[url]);
      if (stats) entries[url] = { ...stats, fetchedAt: Date.now() };
    } catch (_) { /* Keep the saved count when an upstream is unavailable. */ }
  }));
  return { generated: new Date().toISOString(), entries };
}

module.exports = { liveDownloads };

if (require.main === module) {
  // Bound the whole refresh, including fallback requests.
  const fetchUpstream = globalThis.fetch;
  const signal = AbortSignal.timeout(7000);
  globalThis.fetch = (url, options = {}) => fetchUpstream(url, { ...options, signal });
  liveDownloads().then(data => process.stdout.write(JSON.stringify(data))).catch(() => {
    process.exitCode = 1;
  });
}
