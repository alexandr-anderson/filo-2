import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { build, type Plugin } from 'esbuild';
import { defaultSettings, demoCategories, demoProducts } from '../src/lib/db/demo';

const project = realpathSync(resolve(import.meta.dirname, '..'));
const dist = join(project, 'dist');
const output = join(dist, 'timeweb');
const web = join(output, 'public_html');
const shims = join(project, 'scripts', 'timeweb-shims.tsx');
const browser: Plugin = {
  name: 'timeweb',
  setup(builder) {
    builder.onResolve({ filter: /^(next\/(link|image|navigation)|@\/lib\/db)$/ }, ({ path }) => ({
      path, namespace: 'browser',
    }));
    builder.onLoad({ filter: /.*/, namespace: 'browser' }, ({ path }) => {
      const symbol = path === 'next/image' ? 'Image as default' : path === 'next/link'
        ? 'Link as default' : path === 'next/navigation' ? 'usePathname' : 'getCatalog';
      return { contents: `export { ${symbol} } from ${JSON.stringify(shims)}`, resolveDir: project };
    });
    // esbuild exports individual class names. Next's components use a default CSS module object.
    builder.onResolve({ filter: /\.module\.css$/ }, ({ path, resolveDir, namespace }) =>
      namespace === 'classes' ? undefined : { path: resolve(resolveDir, path), namespace: 'classes' });
    builder.onLoad({ filter: /.*/, namespace: 'classes' }, ({ path }) => ({
      contents: `import * as names from ${JSON.stringify(path)}; export default names;`,
      resolveDir: project,
    }));
    builder.onResolve({ filter: /^\/(fonts|images|media)\// }, ({ path }) => ({ path, external: true }));
  },
};

const result = await build({
  absWorkingDir: project,
  entryPoints: ['scripts/preview.tsx'],
  outdir: web,
  entryNames: 'shop-[hash]',
  plugins: [browser],
  loader: { '.module.css': 'local-css' },
  jsx: 'automatic',
  platform: 'browser',
  target: 'es2020',
  bundle: true,
  minify: true,
  treeShaking: true,
  charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' },
  write: false,
});
const outputName = (ext: string) => {
  const file = result.outputFiles.find(f => f.path.endsWith(ext));
  if (!file) throw new Error('Missing shop bundle ' + ext);
  return basename(file.path);
};
const js = outputName('.js');
const css = outputName('.css');

mkdirSync(dist, { recursive: true });
if (realpathSync(dist) !== dist || (existsSync(output) && realpathSync(output) !== output)) {
  throw new Error('Refusing to overwrite a linked directory');
}
rmSync(output, { recursive: true, force: true });
for (const part of ['private', 'public_html/fonts', 'public_html/images', 'public_html/media']) {
  mkdirSync(join(output, part), { recursive: true });
}
for (const file of result.outputFiles) writeFileSync(join(web, basename(file.path)), file.contents);

function copy(from: string, into: string, pattern: RegExp) {
  const dir = join(project, from);
  for (const file of readdirSync(dir, { withFileTypes: true })) {
    if (file.isFile() && pattern.test(file.name)) copyFileSync(join(dir, file.name), join(web, into, file.name));
  }
}
copy('public/fonts', 'fonts', /\.(woff2|txt)$/i);
const samples = [
  ...demoProducts.flatMap(p => p.images.map(src => basename(src))),
  ...demoCategories.map(category => 'cat-' + category.id + '.webp'),
];
for (const image of new Set(samples)) {
  const source = join(project, 'storage/images', image);
  if (existsSync(source)) copyFileSync(source, join(web, 'images', image));
  else console.warn('Demo photo not provided:', image);
}
copy('timeweb', '', /^(?:api|admin|index|catalog-store|catalog-editor|filo-admin)\.(js|css|php)$/);
copyFileSync(join(project, 'design-system/tokens.css'), join(web, 'admin-tokens.css'));
const admin = join(web, 'admin.php');
writeFileSync(admin, readFileSync(admin, 'utf8').replace(/"(\/[\w-]+\.(?:css|js))"/g, (_, url) => {
  const hash = createHash('sha256').update(readFileSync(join(web, url))).digest('hex').slice(0, 12);
  return `"${url}?v=${hash}"`;
}));

writeFileSync(join(output, 'private/seed.json'), JSON.stringify({
  products: demoProducts, categories: demoCategories, settings: defaultSettings(true),
}));
const shell = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <!--metadata-->
  <link rel="stylesheet" href="/${css}">
  <script defer src="/${js}"></script>
</head>
<body><div id="root"></div><!--catalog--></body>
</html>
`;
writeFileSync(join(output, 'private/shell.html'), shell);
// Preview and local bundle fallback when the web server serves static files directly.
writeFileSync(join(web, 'index.html'), shell
  .replace('<!--metadata-->', '<meta name="robots" content="noindex,nofollow"><title>Filó Professional | Косметика для волос оптом и в розницу</title>')
  .replace('<!--catalog-->', '<noscript>Для просмотра каталога включите JavaScript.</noscript>'));
writeFileSync(join(web, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
writeFileSync(join(web, '.htaccess'), `Options -Indexes -MultiViews
DirectoryIndex index.php index.html
<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
</IfModule>
RewriteEngine On
RewriteRule ^media/(?![a-z0-9_-]+\\.webp$) - [F,NC,L]
RewriteRule ^(?:index\\.html?|robots\\.txt|sitemap\\.xml)?$ index.php [L]
RewriteRule ^admin/?$ admin.php [L]
RewriteRule ^api/catalog/?$ api.php [L]
RewriteRule ^(?:private/|catalog-(?:store|editor)\\.php) - [F,L]
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]
RewriteRule ^(?:api|images|media|fonts)/ - [R=404,L]
RewriteRule ^ index.php [L]
`);

// Package only the newly built directory. The private config and live catalog stay on the host.
execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', `
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED
with ZipFile('../filo2.zip', 'w', compression=ZIP_DEFLATED) as archive:
    for file in sorted(Path('.').rglob('*')):
        info = ZipInfo.from_file(file, file.as_posix())
        info.create_system = 3
        info.external_attr = (0o40700 << 16 | 0x10) if file.is_dir() else (0o100600 << 16)
        if file.is_dir():
            archive.writestr(info, b'', compress_type=ZIP_STORED)
        else:
            archive.writestr(info, file.read_bytes(), compress_type=ZIP_DEFLATED)
`], { cwd: output });
console.log('Preview package: dist/filo2.zip', js, css);
