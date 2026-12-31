import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

import { toolsForSurface } from '../packages/toolkit-core/src/catalog.js';

const WEB_TOOL_IDS = toolsForSurface('web').map((tool) => tool.id);

const REPRESENTATIVE_TOOLS = [
  { id: 'json', surface: '.jf-modal' },
  { id: 'base64', surface: '.b64-modal' },
  { id: 'cron', surface: '.cron-modal' },
  { id: 'notes', surface: '.notes-panel' },
  { id: 'clipboard', surface: '.clip-modal' },
];

const TOOL_SURFACE = '.embed-tool-host > [class$="-overlay"] > :is([class$="-modal"], [class$="-panel"], [class$="-container"])';
const GUTTER = 16;
const VIEWPORT = { width: 1024, height: 720 };

if (process.env.EMBED_PREVIEW_PORT) {
  test.use({ baseURL: `http://127.0.0.1:${Number(process.env.EMBED_PREVIEW_PORT)}` });
}

// Keep the run hermetic: the dev server has no API backend, and tools must not reach the network.
async function isolateNetwork(page) {
  await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  await page.route('**/api/clipboard/images', (route) => route.fulfill({
    json: { images: [], totalBytes: 0, limits: { maxImageBytes: 26214400, maxTotalBytes: 268435456, maxItems: 100 } },
  }));
  // Match on the pathname: Vite also serves source modules under /src/api/.
  await page.route(
    (url) => url.pathname.startsWith('/api/') && url.pathname !== '/api/clipboard/images',
    (route) => route.fulfill({ status: 503, json: { error: 'unavailable in test' } }),
  );
}

async function expectNoDashboardChrome(page) {
  await expect(page.locator('.view-controls')).toHaveCount(0);
  await expect(page.locator('[data-dashboard-layout]')).toHaveCount(0);
  await expect(page.locator('.split-ops-zone')).toHaveCount(0);
  await expect(page.locator('.clock-time, .clock-digits')).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await isolateNetwork(page);
});

for (const { id, surface } of REPRESENTATIVE_TOOLS) {
  test(`embed mode renders only the ${id} tool across the frame`, async ({ page }) => {
    await page.goto(`/?embed=1&tool=${id}`);

    const tool = page.locator(`.embed-tool-host ${surface}`);
    await expect(tool).toBeVisible();
    await expect(page.locator('.embed-shell')).toHaveAttribute('data-embed-tool', id);
    await expectNoDashboardChrome(page);

    const box = await tool.boundingBox();
    expect(Math.round(box.x)).toBe(GUTTER);
    expect(Math.round(box.y)).toBe(GUTTER);
    expect(Math.round(box.width)).toBe(VIEWPORT.width - GUTTER * 2);
    expect(Math.round(box.height)).toBe(VIEWPORT.height - GUTTER * 2);
  });
}

test('embed mode reports an unknown tool id in one line', async ({ page }) => {
  await page.goto('/?embed=1&tool=does-not-exist');

  await expect(page.getByRole('alert')).toHaveText('도구를 찾을 수 없습니다: does-not-exist');
  await expect(page.getByRole('button', { name: '페이지 새로고침' })).toHaveCount(0);
  await expect(page.locator('.embed-tool-host')).toHaveCount(0);
  await expectNoDashboardChrome(page);
});

const jsonModule = /\/JsonFormatter(?:\.jsx|-[\w-]+\.js)(?:\?|$)/;

async function openWithMissingChunk(page) {
  const documents = [];
  const scripts = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) documents.push(request.url());
  });
  page.on('response', (response) => {
    // Exclude the production forward-auth probe, which fetches the same path.
    if (response.request().resourceType() === 'script' && jsonModule.test(response.url())) {
      scripts.push(response.status());
    }
  });
  await page.route(jsonModule, (route) => route.fulfill({ status: 404, body: 'Not found' }));
  await page.goto('/?embed=1&tool=json&uiTheme=hud');
  const alert = page.getByRole('alert');
  await expect(alert).toHaveText('도구를 불러오지 못했습니다.');
  expect(scripts).toEqual([404]);
  return { documents, scripts, alert, url: page.url() };
}

test('retry fetches the restored tool chunk without reloading the document', async ({ page }) => {
  const { documents, scripts, url } = await openWithMissingChunk(page);
  await page.unroute(jsonModule);
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.locator('.jf-modal')).toBeVisible();
  expect(scripts).toEqual([404, 200]);
  expect(documents).toEqual([url]);
});

test('a persistent tool chunk 404 can be recovered by reloading the document', async ({ page }) => {
  const { documents, scripts, alert, url } = await openWithMissingChunk(page);
  for (let attempt = 0; attempt < 2; attempt++) {
    const previousAlert = await alert.elementHandle();
    await page.getByRole('button', { name: '다시 시도' }).click();
    await previousAlert.waitForElementState('hidden');
    await expect(alert).toHaveText('도구를 불러오지 못했습니다.');
  }
  expect(scripts).toEqual([404, 404, 404]);
  expect(documents).toEqual([url]);

  await page.unroute(jsonModule);
  await expect(page.getByRole('button', { name: '페이지 새로고침' })).toBeVisible();
  await page.getByRole('button', { name: '페이지 새로고침' }).click();
  await expect(page.locator('.jf-modal')).toBeVisible();
  expect(scripts).toEqual([404, 404, 404, 200]);
  expect(documents).toEqual([url, url]);
});

test('a tool render error offers a retry without a document reload', async ({ page }) => {
  await page.route(jsonModule, (route) => route.fulfill({
    contentType: 'text/javascript',
    body: 'export default function BrokenTool() { throw new Error("render failed"); }',
  }));
  await page.goto('/?embed=1&tool=json');
  await expect(page.getByRole('alert')).toHaveText('도구 실행 중 오류가 발생했습니다.');
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
  await expect(page.getByRole('button', { name: '페이지 새로고침' })).toHaveCount(0);
});

test('HUD loads P08 proportional and mono faces from the same font', async ({ page }) => {
  await page.goto('/?embed=1&tool=json&uiTheme=hud&hudSpectrum=vector&locale=ko');
  await expect(page.locator('.jf-modal')).toBeVisible();
  await expect(page.locator('.jf-modal')).toHaveCSS('font-family', /Seonology Hangul P08/);
  await expect(page.locator('.jf-textarea')).toHaveCSS('font-family', /Seonology Hangul Mono P08/);
  const result = await page.evaluate(async () => {
    const fonts = await Promise.all(['Seonology Hangul P08', 'Seonology Hangul Mono P08'].map(
      (family) => document.fonts.load(`530 16px "${family}"`, '한글'),
    ));
    const resources = performance.getEntriesByType('resource').filter((entry) =>
      new URL(entry.name).pathname.endsWith('/seonology-hangul.woff2'));
    return { loaded: fonts.map(([face]) => face?.status), files: resources.length };
  });
  expect(result).toEqual({ loaded: ['loaded', 'loaded'], files: 1 });
});

test('embed background follows prefers-color-scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/?embed=1&tool=json');
  await expect(page.locator('.jf-modal')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
  await expect(page.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(30, 30, 30)');
  await expect(page.locator('.jf-modal')).toHaveCSS('background-color', 'rgb(30, 30, 30)');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'light');
  await expect(page.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.jf-modal')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('embed mode does not start dashboard-wide effects', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.addInitScript(() => {
    window.__embedProbe = { geolocation: 0, notification: 0, eventSources: [] };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition = () => { window.__embedProbe.geolocation += 1; };
    }
    if ('Notification' in window) {
      Notification.requestPermission = () => { window.__embedProbe.notification += 1; return Promise.resolve('default'); };
    }
    const NativeEventSource = window.EventSource;
    window.EventSource = class extends NativeEventSource {
      constructor(url, init) {
        super(url, init);
        window.__embedProbe.eventSources.push(String(url));
      }
    };
  });

  await page.goto('/?embed=1&tool=json');
  await expect(page.locator('.jf-modal')).toBeVisible();
  await page.waitForTimeout(500);

  const probe = await page.evaluate(() => window.__embedProbe);
  expect(probe).toEqual({ geolocation: 0, notification: 0, eventSources: [] });
  expect(requests.filter((path) => path.startsWith('/api/'))).toEqual([]);
});

test('every web surface tool opens in embed mode', async ({ page }) => {
  const results = [];
  for (const id of WEB_TOOL_IDS) {
    const errors = [];
    const onError = (error) => errors.push(error.message);
    page.on('pageerror', onError);
    await page.goto(`/?embed=1&tool=${id}`);
    const surface = page.locator(TOOL_SURFACE);
    await expect(surface, `${id} surface`).toBeVisible();
    await expect(page.locator('.embed-shell')).toHaveAttribute('data-embed-tool', id);
    await expect(page.locator('.view-controls')).toHaveCount(0);
    page.off('pageerror', onError);
    results.push({ id, errors });
  }
  expect(results.filter((result) => result.errors.length)).toEqual([]);
  expect(results.map((result) => result.id)).toEqual(WEB_TOOL_IDS);
});

test('notes and representative tools apply HUD cobalt/phosphor themes, Seonology fonts, and full height', async ({ page }) => {
  await page.goto('/?embed=1&tool=notes&uiTheme=hud&hudSpectrum=cobalt&uiScale=1.15');
  const panel = page.locator('.notes-panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-ui-theme', 'hud');
  await expect(page.locator('html')).toHaveAttribute('data-hud-spectrum', 'cobalt');
  await expect(page.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(4, 19, 38)');
  await expect(panel).toHaveCSS('background-color', 'rgb(4, 19, 38)');
  await expect(panel).toHaveCSS('font-family', /Seonology Sans/);

  // Create/open note area or verify textarea style if visible
  const textarea = page.locator('.notes-textarea');
  if (await textarea.count()) {
    await expect(textarea).toHaveCSS('font-family', /Seonology Sans/);
    await expect(textarea).toHaveCSS('max-height', 'none');
  }

  // Switch to phosphor spectrum via URL
  await page.goto('/?embed=1&tool=notes&uiTheme=hud&hudSpectrum=phosphor&uiScale=1.15');
  await expect(page.locator('.notes-panel')).toBeVisible();
  await expect(page.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(4, 25, 12)');
  await expect(page.locator('.notes-panel')).toHaveCSS('background-color', 'rgb(4, 25, 12)');
});

test('embed mode updates theme and spectrum live via postMessage without reloading', async ({ page }) => {
  // Mount an iframe inside a same-origin host page (127.0.0.1 is allowed by isAllowedParentOrigin)
  await page.goto('/?embed=1&tool=json');
  await page.setContent(`<!doctype html><iframe id="f" src="/?embed=1&tool=notes&uiTheme=hud&hudSpectrum=cobalt" style="width:1024px;height:720px;border:0"></iframe>`);
  const frameEl = page.locator('#f');
  const frame = page.frameLocator('#f');
  await expect(frame.locator('.notes-panel')).toBeVisible();
  await expect(frame.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(4, 19, 38)');

  // Stamp a marker on the iframe window to prove zero reload across theme switches
  await frameEl.evaluate((el) => {
    el.contentWindow.__noReloadMarker = 'keep-alive';
    el.contentWindow.postMessage({
      type: 'seonology:embed-theme',
      uiTheme: 'hud',
      appearance: 'dark',
      hudSpectrum: 'phosphor',
      uiScale: 1.15,
      hudMotion: 'on',
      hudGlass: 'on',
      locale: 'ko',
    }, window.location.origin);
  });
  await expect(frame.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(4, 25, 12)');
  expect(await frameEl.evaluate((el) => el.contentWindow.__noReloadMarker)).toBe('keep-alive');

  // Switch live to macOS light
  await frameEl.evaluate((el) => {
    el.contentWindow.postMessage({
      type: 'seonology:embed-theme',
      uiTheme: 'mac',
      appearance: 'light',
      hudSpectrum: 'cobalt',
      uiScale: 1,
      hudMotion: 'on',
      hudGlass: 'on',
      locale: 'ko',
    }, window.location.origin);
  });
  await expect(frame.locator('.embed-shell')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  expect(await frameEl.evaluate((el) => el.contentWindow.__noReloadMarker)).toBe('keep-alive');
});

test('every web surface tool renders themed (non-white) in HUD cobalt with Seonology fonts', async ({ page }) => {
  const shotIds = new Set(['notes', 'chat', 'markdown', 'json', 'ip', 'password', 'cron', 'subnet', 'slo', 'cicd', 'terraform', 'gl2gh', 'mermaid', 'repos', 'nas', 'clipboard']);
  const shotDir = process.env.SAVE_VERIFY_SHOTS;
  if (shotDir) await mkdir(shotDir, { recursive: true });

  const violations = [];
  for (const id of WEB_TOOL_IDS) {
    const errors = [];
    const onError = (error) => errors.push(error.message);
    page.on('pageerror', onError);
    await page.goto(`/?embed=1&tool=${id}&uiTheme=hud&hudSpectrum=cobalt&uiScale=1.15`);
    const surface = page.locator(TOOL_SURFACE);
    await expect(surface, `${id} HUD surface`).toBeVisible();

    const style = await surface.evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, font: s.fontFamily };
    });
    if (errors.length) violations.push({ id, reason: 'pageerror', detail: errors });
    if (style.bg === 'rgb(255, 255, 255)' || style.bg === 'rgb(248, 250, 255)') {
      violations.push({ id, reason: 'white-surface-in-hud', detail: style.bg });
    }
    if (!/Seonology Sans|Seonology Mono/.test(style.font)) {
      violations.push({ id, reason: 'legacy-font-in-hud', detail: style.font });
    }
    if (shotDir && shotIds.has(id)) {
      await page.screenshot({ path: `${shotDir}/tool-${id}-hud-cobalt.png` });
    }
    page.off('pageerror', onError);
  }
  expect(violations).toEqual([]);
});
