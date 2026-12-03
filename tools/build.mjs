// 단일 파일 빌드: app/ 의 CSS·JS·음성(mp3 → base64)을 dist/index.html 하나로 묶는다.
// 실행: node tools/build.mjs   (파일 하나만 있으면 인터넷 없이도 열리고, 카톡 등으로 보내기 쉽다)
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'app');
let html = await readFile(join(app, 'index.html'), 'utf8');
const css = await readFile(join(app, 'css', 'app.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="css/app.css">', `<style>\n${css}\n</style>`);
html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (m, p) => `__JS__${p}__`);
for (const m of [...html.matchAll(/__JS__(js\/[^_]+)__/g)]) {
  const src = await readFile(join(app, m[1]), 'utf8');
  html = html.replace(m[0], `<script>\n${src.replace(/<\/script/gi, '<\\/script')}\n</script>`);
}
const icon = await readFile(join(app, 'icon.svg'), 'utf8');
const iconUri = 'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64');
html = html.replace('<link rel="manifest" href="manifest.webmanifest">\n', '').replace('<link rel="apple-touch-icon" href="apple-touch-icon.png">\n', '').replace(/href="icon\.svg"/g, `href="${iconUri}"`);
html = html.replace(/<script>\nif \('serviceWorker'[\s\S]*?<\/script>\n/, '');
const files = (await readdir(join(app, 'audio'))).filter(f => f.endsWith('.mp3')).sort();
const audio = {};
for (const f of files) audio[f.replace(/\.mp3$/, '')] = (await readFile(join(app, 'audio', f))).toString('base64');
html = html.replace('<!--AUDIO-->', `<script>window.VP_AUDIO=${JSON.stringify(audio)};</script>`);
await mkdir(join(root, 'dist'), { recursive: true });
await writeFile(join(root, 'dist', 'index.html'), html);
console.log('dist/index.html', (html.length / 1048576).toFixed(2) + ' MB', files.length + ' audio');
