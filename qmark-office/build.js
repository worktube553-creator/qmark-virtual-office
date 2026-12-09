#!/usr/bin/env node
/* يبني ملف HTML واحد مكتفي بذاته من ملفات السورس */
const fs = require('fs');
const path = require('path');
const root = __dirname;

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => {
  const css = fs.readFileSync(path.join(root, href), 'utf8');
  return '<style>\n' + css + '\n</style>';
});

html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  if (/^https?:\/\//i.test(src)) return m;
  let js = fs.readFileSync(path.join(root, src), 'utf8');
  if (js.indexOf('</script') !== -1) js = js.split('</script').join('<\\/script');
  return '<script>\n' + js + '\n</script>';
});

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'qmark-office.html');
fs.writeFileSync(out, html, 'utf8');
console.log('built', out, (Buffer.byteLength(html) / 1024).toFixed(0) + ' KB');