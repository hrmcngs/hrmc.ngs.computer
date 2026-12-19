'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { fetchStars } = require('./gen-stars');

const root = path.join(__dirname, '..');

async function liveStars() {
  const content = JSON.parse(fs.readFileSync(path.join(root, 'content.json'), 'utf8'));
  const saved = JSON.parse(fs.readFileSync(path.join(root, 'charts/stars.json'), 'utf8'));
  const entries = Object.fromEntries(Object.entries(saved.entries || {})
    .filter(([, entry]) => entry.platform === 'GitHub' || entry.metric === 'favorites'));

  const items = [...(content.works || []), ...(content.stats || []), ...(content.terminal?.build || [])];
  const urls = [...new Set(items.flatMap(item => [item.url, ...(item.links || [])]).filter(Boolean)
    .map(link => {
      try {
        const u = new URL(link);
        if (u.hostname.replace(/^www\./, '') !== 'curseforge.com') return null;
        const parts = u.pathname.split('/').filter(Boolean);
        return parts.length >= 3 ? `https://curseforge.com/${parts.slice(0, 3).join('/')}` : null;
      } catch (_) { return null; }
    }).filter(Boolean))];
  await Promise.all(urls.map(async url => {
    try {
      entries[url] = await fetchStars(url);
    } catch (_) { /* An unavailable project stays unavailable. */ }
  }));
  return { generated: new Date().toISOString(), entries };
}

module.exports = { liveStars };

if (require.main === module) {
  liveStars().then(data => process.stdout.write(JSON.stringify(data)))
    .catch(error => { console.error(error); process.exitCode = 1; });
}
