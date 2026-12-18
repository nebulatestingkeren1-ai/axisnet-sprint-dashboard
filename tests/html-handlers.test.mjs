import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const REPO_DIR = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(REPO_DIR, 'public');

function collectJsSources() {
  const files = [
    path.join(PUBLIC_DIR, 'app.js'),
    path.join(PUBLIC_DIR, 'ui-studio.js'),
    path.join(PUBLIC_DIR, 'brand-doodle.js')
  ];
  const jsDir = path.join(PUBLIC_DIR, 'js');
  for (const name of fs.readdirSync(jsDir)) {
    if (name.endsWith('.js')) files.push(path.join(jsDir, name));
  }
  return files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
}

test('1. Every inline event handler in public/index.html maps to a window.* export', () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const combinedJs = collectJsSources();

  const exportedWindowFns = new Set(
    [...combinedJs.matchAll(/window\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g)].map((m) => m[1])
  );

  const handlerMatches = [...html.matchAll(/\b(?:onclick|onchange|oninput|onsubmit)=["']([^"']+)["']/g)];
  assert.ok(handlerMatches.length > 0, 'Expected inline DOM event handlers in public/index.html');

  const missing = [];
  for (const match of handlerMatches) {
    let expr = match[1].trim();
    if (/^if\s*\([^)]*\)\s*/.test(expr)) {
      expr = expr.replace(/^if\s*\([^)]*\)\s*/, '').trim();
    }
    const fnCall = expr.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/);
    if (!fnCall) continue;
    const fnName = fnCall[1];
    if (['event', 'this', 'document', 'window'].includes(fnName)) continue;
    if (!exportedWindowFns.has(fnName)) {
      missing.push(fnName);
    }
  }

  assert.deepEqual([...new Set(missing)], [], `Missing window.* handler exports: ${missing.join(', ')}`);
});

test('2. public/index.html uses compiled ./tailwind.css instead of runtime Play CDN', () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  assert.ok(
    /<link\s+rel=["']stylesheet["']\s+href=["']\.\/tailwind\.css["']\s*\/?>/i.test(html),
    'index.html must link ./tailwind.css'
  );
  assert.ok(!html.includes('cdn.tailwindcss.com'), 'index.html must not load runtime cdn.tailwindcss.com');

  const cssPath = path.join(PUBLIC_DIR, 'tailwind.css');
  assert.ok(fs.existsSync(cssPath), 'public/tailwind.css must exist');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.ok(css.length > 1000, 'Compiled public/tailwind.css should not be empty');
  assert.ok(css.includes('.bg-axis-600'), 'Compiled public/tailwind.css must contain custom axis colors');
});
