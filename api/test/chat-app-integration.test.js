const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { createApp } = require('../app');
const { loadConfig } = require('../config');

test('the application mounts official LiteLLM chat routes and disables subscription CLI routes', async t => {
  const dataDirectory = mkdtempSync(path.join(os.tmpdir(), 'clock-chat-app-'));
  const config = loadConfig({ BOOKMARKS_DIR: dataDirectory });
  assert.equal(config.litellm.timeoutMs, 120000);

  const app = createApp({
    config,
    litellmClient: {
      listModels: async () => [
        { id: 'gemini-helium', name: 'Gemini Helium', provider: 'litellm', vendor: 'google-free' },
        { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', provider: 'litellm', vendor: 'anthropic' },
        { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra', provider: 'litellm', vendor: 'openai' },
      ],
      generate: async () => ({ content: 'litellm', model: 'claude-sonnet-5-5', usage: null }),
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await once(server, 'close');
  });
  const origin = `http://127.0.0.1:${server.address().port}`;

  const modelsResponse = await fetch(`${origin}/api/chat/models`);
  assert.equal(modelsResponse.status, 200);
  assert.deepEqual(
    (await modelsResponse.json()).models.map(model => `${model.provider}:${model.vendor}`),
    ['litellm:google-free', 'litellm:anthropic', 'litellm:openai'],
  );

  for (const disabledProvider of ['claude', 'codex', 'agy', 'gemini', 'github']) {
    const response = await fetch(`${origin}/api/chat/${disabledProvider}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: '질문' }] }),
    });
    assert.equal(response.status, 404);
  }
});
