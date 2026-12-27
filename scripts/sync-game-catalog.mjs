import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const catalogPath = path.join(root, 'games-catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
if (!Array.isArray(catalog.games) || catalog.games.length === 0) throw new Error('games-catalog.json must contain at least one game');
const slugs = new Set();
for (const game of catalog.games) {
  if (!game.slug || !/^[a-z0-9-]+$/.test(game.slug)) throw new Error('Invalid game slug: ' + game.slug);
  if (slugs.has(game.slug)) throw new Error('Duplicate game slug: ' + game.slug);
  slugs.add(game.slug);
  if (!game.title || !game.path || !/^[a-z0-9-]+\.html$/.test(game.path)) throw new Error('Invalid game entry: ' + JSON.stringify(game));
}
const start = '<!-- CONFIGKIT-GAME-CATALOG:START -->';
const end = '<!-- CONFIGKIT-GAME-CATALOG:END -->';
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const links = catalog.games.map(g => `<li><a href="${esc(g.path)}">${esc(g.icon || '🎮')} ${esc(g.title)}</a><span> — ${esc(g.description || 'ConfigKit browser game.')}</span></li>`).join('\n');
const htmlBlock = `<section class="configkit-auto-game-catalog" aria-labelledby="configkit-auto-game-title">
<h2 id="configkit-auto-game-title">🎮 ConfigKit game catalogue</h2>
<p>This directory is automatically generated from <code>games-catalog.json</code>. It currently lists ${catalog.games.length} browser games.</p>
<ul>${links}</ul>
<p><a href="${esc(catalog.team_multiplayer_url || 'team-multiplayer.html')}">Open Team Multiplayer</a> to create or join an account-based team and launch supported games.</p>
<p><small>Team game launch links do not, by themselves, synchronize gameplay, scores or progress across devices. Shared gameplay must be implemented and tested separately for each game.</small></p>
</section>`;
const mdBlock = `## 🎮 ConfigKit game catalogue\n\nAutomatically generated from \`games-catalog.json\` · ${catalog.games.length} browser games.\n\n${catalog.games.map(g => `- [${g.icon || '🎮'} ${g.title}](${g.path}) — ${g.description || 'ConfigKit browser game.'}`).join('\n')}\n\n[**Open Team Multiplayer**](${catalog.team_multiplayer_url || 'team-multiplayer.html'}) for account-based teams, invite codes, team chat and game launch links. A launch link does not itself synchronize gameplay, scores or progress across devices.\n`;
const targets = [
  'README.md','privacy.html','terms.html','wiki.html','docs/README.md',
  'cookies.html','downloads.html','roadmap.html','team-multiplayer.html',
  'docs/GAMES-AND-TEAM-MULTIPLAYER.md'
];
let changed = 0;
for (const relative of targets) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file)) throw new Error('Required documentation target missing: ' + relative);
  let content = fs.readFileSync(file, 'utf8');
  const isMarkdown = relative.endsWith('.md');
  const block = isMarkdown ? mdBlock : htmlBlock;
  const replacement = start + '\n' + block + '\n' + end;
  const pattern = new RegExp(start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?' + end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'm');
  if (pattern.test(content)) {
    content = content.replace(pattern, replacement);
  } else if (isMarkdown) {
    content = content.trimEnd() + '\n\n' + replacement + '\n';
  } else {
    const anchor = content.includes('</main>') ? '</main>' : (content.includes('</body>') ? '</body>' : null);
    if (!anchor) throw new Error('No insertion point found in ' + relative);
    content = content.replace(anchor, replacement + '\n' + anchor);
  }
  fs.writeFileSync(file, content);
  changed++;
  console.log('Updated ' + relative);
}
console.log(`Synchronized ${catalog.games.length} games across ${changed} documentation pages.`);
