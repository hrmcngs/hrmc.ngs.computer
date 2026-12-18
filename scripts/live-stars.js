'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const validCount = n => Number.isSafeInteger(n) && n >= 0;

async function liveStars() {
  const content = JSON.parse(fs.readFileSync(path.join(root, 'content.json'), 'utf8'));
  const saved = JSON.parse(fs.readFileSync(path.join(root, 'charts/stars.json'), 'utf8'));
  const entries = Object.fromEntries(Object.entries(saved.entries || {})
    .filter(([, entry]) => entry.platform === 'GitHub'));
  const key = process.env.CURSEFORGE_API_KEY;
  if (!key) return { generated: new Date().toISOString(), entries };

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
      const slug = new URL(url).pathname.split('/').filter(Boolean)[2];
      const response = await fetch(`https://api.curseforge.com/v1/mods/search?gameId=432&slug=${encodeURIComponent(slug)}&pageSize=1`, {
        headers: { Accept: 'application/json', 'x-api-key': key },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return;
      const data = await response.json();
      const project = data?.data?.find(mod => mod.slug === slug);
      if (validCount(project?.thumbsUpCount)) {
        entries[url] = { count: project.thumbsUpCount, platform: 'CurseForge', metric: 'thumbsUpCount' };
      }
    } catch (_) { /* An unavailable project stays unavailable. */ }
  }));
  return { generated: new Date().toISOString(), entries };
}

module.exports = { liveStars };

if (require.main === module) {
  liveStars().then(data => process.stdout.write(JSON.stringify(data)))
    .catch(error => { console.error(error); process.exitCode = 1; });
}
