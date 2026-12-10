#!/usr/bin/env node
/* build.js — يبني dist/qmark-office.html: ملف واحد شغال من غير سيرفر ومن غير إنترنت.
   بيجمع: CSS (4 ملفات) + three.js + كل وحدات js في باندل واحد بـesbuild.
   السورس بيفضل ملفات منفصلة زي ما هو — ده بيبني نسخة للعرض/الإرسال بس.

   الاستخدام:  npm install --no-save esbuild  ثم  node build.js
   أو حدد مسار esbuild:  ESBUILD=/path/to/esbuild node build.js */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');
const entry = path.join(root, 'js', 'app.js');

function findEsbuild() {
  const tries = [
    process.env.ESBUILD,
    path.join(root, 'node_modules', '.bin', 'esbuild'),
    path.join(root, '..', 'node_modules', '.bin', 'esbuild'),
    '/tmp/esb/node_modules/.bin/esbuild'
  ].filter(Boolean);
  for (const p of tries) if (fs.existsSync(p)) return p;
  console.error('مش لاقي esbuild. شغّل:  npm install --no-save esbuild   أو  ESBUILD=/path/to/esbuild node build.js');
  process.exit(1);
}

fs.mkdirSync(dist, { recursive: true });

/* 1) الباندل */
const tmpBundle = path.join(dist, '_bundle.js');
execFileSync(findEsbuild(), [
  entry, '--bundle', '--format=iife', '--target=es2020',
  '--charset=utf8', '--outfile=' + tmpBundle
], { stdio: 'inherit' });
let bundle = fs.readFileSync(tmpBundle, 'utf8');
fs.unlinkSync(tmpBundle);
bundle = bundle.split('</script').join('<\\/script');

/* 2) HTML واحد */
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) =>
  '<style>/* ' + href + ' */\n' + fs.readFileSync(path.join(root, href), 'utf8').trim() + '\n</style>');

html = html.replace(/<script type="module" src="js\/app\.js"><\/script>/, () =>
  '<script>/* bundle: js/app.js + الوحدات */\n' + bundle.trim() + '\n</script>');

html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  let js = fs.readFileSync(path.join(root, src), 'utf8');
  if (js.indexOf('</script') !== -1) js = js.split('</script').join('<\\/script');
  return '<script>/* ' + src + ' */\n' + js.trim() + '\n</script>';
});

const out = path.join(dist, 'qmark-office.html');
fs.writeFileSync(out, html, 'utf8');
console.log('built', path.relative(root, out), (Buffer.byteLength(html) / 1024).toFixed(0) + ' KB');

