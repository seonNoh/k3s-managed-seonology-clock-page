const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const express = require('express');

const { setupChatRoutes } = require('../chat/chat-routes');

async function listen(dependencies) {
  const app = express();
  app.use(express.json());
  setupChatRoutes(app, dependencies);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() {
      server.close();
      await once(server, 'close');
    },
  };
}

test('chat models expose only official API models through LiteLLM and omit subscription CLI harnesses', async t => {
  const runtime = await listen({
    litellmClient: {
      listModels: async () => [
        {
          id: 'gemini-helium',
          name: 'Gemini Helium',
          provider: 'litellm',
          vendor: 'google-free',
          optionLabel: '[Google 무료] Gemini Helium · 무료 ($0)',
        },
        {
          id: 'claude-sonnet-5-5',
          name: 'Claude Sonnet 5.5',
          provider: 'litellm',
          vendor: 'anthropic',
          optionLabel: '[Claude API] Claude Sonnet 5.5 · In $2 / Out $10',
        },
      ],
    },
  });
  t.after(() => runtime.close());

  const response = await fetch(`${runtime.origin}/api/chat/models`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    models: [
      {
        id: 'gemini-helium',
        name: 'Gemini Helium',
        provider: 'litellm',
        vendor: 'google-free',
        optionLabel: '[Google 무료] Gemini Helium · 무료 ($0)',
      },
      {
        id: 'claude-sonnet-5-5',
        name: 'Claude Sonnet 5.5',
        provider: 'litellm',
        vendor: 'anthropic',
        optionLabel: '[Claude API] Claude Sonnet 5.5 · In $2 / Out $10',
      },
    ],
    providers: {
      litellm: { status: 'ok' },
    },
  });
});

test('litellm provider route returns direct chat response', async t => {
  const runtime = await listen({
    litellmClient: {
      listModels: async () => [],
      generate: async request => ({
        content: `litellm:${request.messages.at(-1).content}`,
        model: request.model,
        usage: { total_tokens: 7 },
      }),
    },
  });
  t.after(() => runtime.close());

  const response = await fetch(`${runtime.origin}/api/chat/litellm`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-5-5',
      messages: [{ role: 'user', content: '안녕' }],
    }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    content: 'litellm:안녕',
    model: 'claude-sonnet-5-5',
    usage: { total_tokens: 7 },
  });
});

test('subscription CLI harnesses and legacy Gemini/GitHub routes return not found', async t => {
  const runtime = await listen({
    litellmClient: { listModels: async () => [] },
  });
  t.after(() => runtime.close());

  for (const removed of ['claude', 'codex', 'agy', 'gemini', 'github']) {
    const response = await fetch(`${runtime.origin}/api/chat/${removed}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: '질문' }] }),
    });
    assert.equal(response.status, 404);
  }
});
