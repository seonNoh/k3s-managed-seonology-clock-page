import { expect, test } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const config = fs.readFileSync(path.join(repoRoot, 'nginx.conf'), 'utf8');
const errorLocation = config.match(/location ~ \^\/errors\/[^{}]+\{[^{}]*\}/)?.[0] ?? '';

test('only internal error documents have a self-contained CSP and disable caching', () => {
  expect(errorLocation).toContain('internal;');
  expect(errorLocation).toContain('add_header Cache-Control "no-store" always;');
  expect(errorLocation).toContain('add_header X-Content-Type-Options "nosniff" always;');
  expect(errorLocation).toContain('add_header Referrer-Policy "no-referrer" always;');
  expect(errorLocation).toContain(`add_header Content-Security-Policy "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'" always;`);
  for (const name of ['404', '50x']) {
    const html = fs.readFileSync(path.join(repoRoot, 'public/errors', name + '.html'), 'utf8');
    expect(html).toContain('href="/"');
    expect(html).not.toMatch(/<script|<link|@font-face|url\(/i);
  }
});

test('nginx CSP blocks inline scripts and permits the configured Google font', () => {
  const policies = [...config.replace(errorLocation, '').matchAll(/Content-Security-Policy "([^"]+)"/g)].map(match => match[1]);

  expect(policies.length).toBeGreaterThanOrEqual(2);
  for (const policy of policies) {
    expect(policy).toMatch(/script-src 'self'(?:;|$)/);
    expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(policy).toMatch(/style-src[^;]*https:\/\/fonts\.googleapis\.com/);
    expect(policy).toMatch(/font-src[^;]*https:\/\/fonts\.gstatic\.com/);
    expect(policy).toMatch(/object-src 'none'/);
  }
});
