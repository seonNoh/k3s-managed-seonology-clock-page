import React, { act, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import EmbeddedTool from '../../src/features/embed/EmbeddedTool.jsx';
import { getLoadedWebToolComponent, getWebTool } from '../../src/features/tool-launcher/toolRegistry.web.js';

vi.mock('../../src/features/tool-launcher/toolRegistry.web.js', () => ({
  getWebTool: vi.fn(),
  getLoadedWebToolComponent: vi.fn(),
}));

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('React', React);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  root = createRoot(container, { onCaughtError: vi.fn() });
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

test.each(['import', 'render'])('a failed %s keeps the shell and retries only on request', async (failure) => {
  const Broken = () => { throw new Error('internal detail'); };
  const load = vi.fn().mockResolvedValue({ default: () => <div>Recovered</div> });
  if (failure === 'import') {
    load.mockRejectedValueOnce(new Error('internal detail'));
    getLoadedWebToolComponent.mockReturnValue(null);
  } else {
    load.mockResolvedValueOnce({ default: Broken });
    getLoadedWebToolComponent.mockReturnValue(Broken);
  }
  getWebTool.mockReturnValue({ id: 'json', name: 'JSON', component: lazy(load), load });

  await act(async () => root.render(<EmbeddedTool toolId="json" />));
  const shell = container.firstElementChild;
  expect(shell.querySelector('[role="alert"]').textContent).toContain(failure === 'import' ? '불러오지' : '실행 중');
  expect(shell.textContent).not.toContain('internal detail');
  await act(async () => shell.querySelector('button:last-child').click());
  expect(shell.querySelector('[role="alert"]')).toBeNull();
  await act(async () => shell.querySelector('.embed-error-reopen').click());
  expect(load).toHaveBeenCalledTimes(1);
  await act(async () => shell.querySelector('button').click());
  expect(load).toHaveBeenCalledTimes(2);
  expect(container.firstElementChild).toBe(shell);
  expect(shell.textContent).toBe('Recovered');
});

test('unknown IDs are text and never load a tool', async () => {
  getWebTool.mockReturnValue(null);
  await act(async () => root.render(<EmbeddedTool toolId="<img>" />));
  expect(container.querySelector('.embed-tool-missing[role="alert"]').textContent).toContain('<img>');
  expect(container.querySelector('img, .embed-tool-host')).toBeNull();
  expect(container.querySelectorAll('button')).toHaveLength(1);
});
