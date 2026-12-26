// Builds mockup/index.html: the whole demo site in one file that opens without a server.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const { output } = [await build({
  mode: 'mockup', logLevel: 'warn',
  build: { write: false, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, rolldownOptions: { output: { codeSplitting: false } } },
})].flat()[0];
const scripts = output.filter((f) => f.type === 'chunk');
if (scripts.length !== 1) throw new Error(`expected one script, got ${scripts.length}`);
const inline = (file) => `data:image/svg+xml;base64,${readFileSync(`public/${file}`).toString('base64')}`;
const icon = inline('favicon.svg');
const css = output.filter((f) => f.fileName.endsWith('.css')).map((f) => String(f.source)).join('')
  .replace(/,\s*url\("?data:font\/woff;[^)]*\)\s*format\("?woff"?\)/g, ''); // every browser here reads woff2
const js = scripts[0].code.replaceAll('/favicon.svg', icon).replaceAll('/campus.svg', inline('campus.svg')).replaceAll('/logo.svg', inline('logo.svg')).replaceAll('</script', '<\\/script');
const html = readFileSync('index.html', 'utf8')
  .replace('/favicon.svg', icon)
  .replace(/\s*<script type="module"[^>]*><\/script>/, () => `\n<script type="module">${js}</script>`)
  .replace('</head>', () => `<style>${css}</style></head>`);
mkdirSync('mockup', { recursive: true });
writeFileSync('mockup/index.html', html);
console.log(`mockup/index.html ${(html.length / 1024).toFixed(0)} KB`);
