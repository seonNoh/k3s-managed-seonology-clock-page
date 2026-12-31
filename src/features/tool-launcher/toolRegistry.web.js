import { lazy } from 'react';
import { createToolRegistry, toolsForSurface } from '@seonology/toolkit-core/catalog';

import { protectedAssetImport } from '../../api/forwardAuth.js';

let retrySequence = 0;

// Only accept this tool's same-origin entry, never a dependency or an arbitrary error URL.
function failedEntryUrl(name, error) {
  if (!(error instanceof TypeError)) return null;
  const match = error.message.match(
    /^(?:Failed to fetch dynamically imported module|error loading dynamically imported module): (https?:\/\/\S+)$/i,
  );
  if (!match?.[1].startsWith(`${window.location.origin}/`)) return null;
  const url = new URL(match[1]);
  const entry = import.meta.env.PROD
    ? new RegExp(`^/assets/${name}-[\\w-]+\\.js$`)
    : new RegExp(`^/src/(?:components|features/clipboard)/${name}\\.jsx$`);
  return entry.test(url.pathname) ? url.href : null;
}

// Keep the literal imports below so Vite still emits each tool and preloads its CSS.
function toolLoader(name, load) {
  let retryUrl;
  return () => {
    if (retryUrl) {
      // Each attempt, including a forward-auth recovery, needs a fresh module map key.
      return protectedAssetImport(() => {
        const url = new URL(retryUrl);
        url.searchParams.set('tool-retry', String(++retrySequence));
        return import(/* @vite-ignore */ url.href);
      }, retryUrl);
    }

    return load().catch((error) => {
      retryUrl = failedEntryUrl(name, error);
      throw error;
    });
  };
}

const WEB_TOOL_LOADERS = {
  notes: toolLoader('NotesPanel', () => import('../../components/NotesPanel.jsx')),
  chat: toolLoader('ChatPanel', () => import('../../components/ChatPanel.jsx')),
  markdown: toolLoader('MarkdownPreview', () => import('../../components/MarkdownPreview.jsx')),
  unit: toolLoader('UnitConverter', () => import('../../components/UnitConverter.jsx')),
  base64: toolLoader('Base64Tool', () => import('../../components/Base64Tool.jsx')),
  json: toolLoader('JsonFormatter', () => import('../../components/JsonFormatter.jsx')),
  ip: toolLoader('IpLookup', () => import('../../components/IpLookup.jsx')),
  password: toolLoader('PasswordGenerator', () => import('../../components/PasswordGenerator.jsx')),
  color: toolLoader('ColorPicker', () => import('../../components/ColorPicker.jsx')),
  cron: toolLoader('CronEditor', () => import('../../components/CronEditor.jsx')),
  subnet: toolLoader('SubnetVisualizer', () => import('../../components/SubnetVisualizer.jsx')),
  slo: toolLoader('SloCalculator', () => import('../../components/SloCalculator.jsx')),
  cicd: toolLoader('CiCdVisualizer', () => import('../../components/CiCdVisualizer.jsx')),
  excel: toolLoader('ExcelToMarkdown', () => import('../../components/ExcelToMarkdown.jsx')),
  rbac: toolLoader('RbacVisualizer', () => import('../../components/RbacVisualizer.jsx')),
  terraform: toolLoader('TerraformParser', () => import('../../components/TerraformParser.jsx')),
  gl2gh: toolLoader('GitlabToGithub', () => import('../../components/GitlabToGithub.jsx')),
  archicon: toolLoader('ArchIconSearch', () => import('../../components/ArchIconSearch.jsx')),
  speedtest: toolLoader('SpeedTest', () => import('../../components/SpeedTest.jsx')),
  regex: toolLoader('RegexTester', () => import('../../components/RegexTester.jsx')),
  epoch: toolLoader('EpochConverter', () => import('../../components/EpochConverter.jsx')),
  textcounter: toolLoader('TextCounter', () => import('../../components/TextCounter.jsx')),
  dns: toolLoader('DnsLookup', () => import('../../components/DnsLookup.jsx')),
  mermaid: toolLoader('MermaidEditor', () => import('../../components/MermaidEditor.jsx')),
  infra: toolLoader('InfraDashboard', () => import('../../components/InfraDashboard.jsx')),
  repos: toolLoader('RepoCatalog', () => import('../../components/RepoCatalog.jsx')),
  nas: toolLoader('NasBrowser', () => import('../../components/NasBrowser.jsx')),
  gdrive: toolLoader('CloudBrowser', () => import('../../components/CloudBrowser.jsx')),
  onedrive: toolLoader('CloudBrowser', () => import('../../components/CloudBrowser.jsx')),
  clipboard: toolLoader('ClipboardImagesPanel', () => import('../clipboard/ClipboardImagesPanel.jsx')),
};

const WEB_TOOL_MODULES = new Map();
const WEB_TOOL_PROMISES = new Map();

function loadWebToolModule(id) {
  const loader = WEB_TOOL_LOADERS[id];
  if (!loader) return Promise.reject(new Error(`Unknown web tool: ${id}`));
  if (WEB_TOOL_MODULES.has(id)) return Promise.resolve(WEB_TOOL_MODULES.get(id));
  if (WEB_TOOL_PROMISES.has(id)) return WEB_TOOL_PROMISES.get(id);

  const promise = loader()
    .then((module) => {
      WEB_TOOL_MODULES.set(id, module);
      return module;
    })
    .catch((error) => {
      WEB_TOOL_PROMISES.delete(id);
      throw error;
    });
  WEB_TOOL_PROMISES.set(id, promise);
  return promise;
}

const CACHED_WEB_TOOL_LOADERS = Object.freeze(Object.fromEntries(
  Object.keys(WEB_TOOL_LOADERS).map((id) => [id, () => loadWebToolModule(id)]),
));

export const WEB_TOOL_REGISTRY = Object.freeze(createToolRegistry({
  catalog: toolsForSurface('web'),
  loaders: CACHED_WEB_TOOL_LOADERS,
}).map((tool) => Object.freeze({ ...tool, component: lazy(tool.load) })));

export const WEB_TOOL_CATALOG = WEB_TOOL_REGISTRY;

const WEB_TOOLS_BY_ID = new Map(WEB_TOOL_REGISTRY.map((tool) => [tool.id, tool]));

export function getWebTool(id) {
  return WEB_TOOLS_BY_ID.get(id) || null;
}

export function preloadWebTool(id) {
  return loadWebToolModule(id);
}

export function getLoadedWebToolComponent(id) {
  return WEB_TOOL_MODULES.get(id)?.default ?? null;
}
