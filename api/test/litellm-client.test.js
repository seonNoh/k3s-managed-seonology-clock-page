const assert = require('node:assert/strict');
const test = require('node:test');

const { createLiteLLMClient } = require('../chat/litellm-client');

function jsonResponse(body, init = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status || 200,
    headers: { 'content-type': 'application/json' },
  });
}

test('LiteLLM model discovery exposes only approved non-Gemini chat routes in priority order', async () => {
  let request;
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    baseUrl: 'http://litellm.test:4000/',
    fetchImpl: async (url, init) => {
      request = { url, init };
      return jsonResponse({
        data: [
          { id: 'openai-lite' },
          { id: 'gemini-flash' },
          { id: 'gemini-2.5-flash' },
          { id: 'text-embedding-3-small' },
          { id: 'claude-lite' },
          { id: 'openai-std' },
          { id: 'claude-std' },
          { id: 'claude-std' },
        ],
      });
    },
  });

  const models = await client.listModels();
  assert.equal(request.url, 'http://litellm.test:4000/v1/models');
  assert.equal(request.init.headers.authorization, 'Bearer sk-test-key');
  assert.deepEqual(models.map(model => ({ id: model.id, provider: model.provider })), [
    { id: 'claude-std', provider: 'litellm' },
    { id: 'claude-lite', provider: 'litellm' },
    { id: 'openai-std', provider: 'litellm' },
    { id: 'openai-lite', provider: 'litellm' },
  ]);
});

test('LiteLLM chat blocks Gemini models even when configured in allowedModels', async () => {
  let requestCount = 0;
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    allowedModels: ['gemini-flash', 'claude-std'],
    fetchImpl: async () => {
      requestCount += 1;
      return jsonResponse({});
    },
  });

  await assert.rejects(
    client.generate({
      model: 'gemini-flash',
      messages: [{ role: 'user', content: '테스트' }],
    }),
    error => error.code === 'LITELLM_MODEL_NOT_ALLOWED' && error.status === 422,
  );
  assert.equal(requestCount, 0);
});

test('LiteLLM chat rejects unapproved models before calling the proxy', async () => {
  let requestCount = 0;
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    fetchImpl: async () => {
      requestCount += 1;
      return jsonResponse({});
    },
  });

  await assert.rejects(
    client.generate({
      model: 'unknown-model',
      messages: [{ role: 'user', content: '테스트' }],
    }),
    error => error.code === 'LITELLM_MODEL_NOT_ALLOWED' && error.status === 422,
  );
  assert.equal(requestCount, 0);
});

test('LiteLLM chat sends OpenAI-compatible Chat Completions payload and returns usage', async () => {
  let request;
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    baseUrl: 'http://litellm.test:4000',
    fetchImpl: async (url, init) => {
      request = { url, init };
      return jsonResponse({
        model: 'claude-sonnet-5-5',
        choices: [{ message: { role: 'assistant', content: '후속 답변' } }],
        usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 },
      });
    },
  });

  const result = await client.generate({
    model: 'claude-std',
    messages: [
      { role: 'system', content: '간결하게 답하세요.' },
      { role: 'user', content: '첫 질문' },
      { role: 'assistant', content: '첫 답변' },
      { role: 'user', content: '후속 질문' },
    ],
  });

  assert.equal(request.url, 'http://litellm.test:4000/v1/chat/completions');
  assert.equal(request.init.headers.authorization, 'Bearer sk-test-key');
  assert.deepEqual(JSON.parse(request.init.body), {
    model: 'claude-std',
    messages: [
      { role: 'system', content: '간결하게 답하세요.' },
      { role: 'user', content: '첫 질문' },
      { role: 'assistant', content: '첫 답변' },
      { role: 'user', content: '후속 질문' },
    ],
  });
  assert.deepEqual(result, {
    content: '후속 답변',
    model: 'claude-sonnet-5-5',
    usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 },
  });
});

test('LiteLLM chat rejects invalid roles and empty message lists', async () => {
  const client = createLiteLLMClient({ apiKey: 'sk-test-key', fetchImpl: async () => jsonResponse({}) });
  await assert.rejects(
    client.generate({ model: 'claude-std', messages: [] }),
    error => error.code === 'CHAT_MESSAGES_REQUIRED' && error.status === 422,
  );
  await assert.rejects(
    client.generate({ model: 'claude-std', messages: [{ role: 'tool', content: 'x' }] }),
    error => error.code === 'CHAT_INVALID_ROLE' && error.status === 422,
  );
});

test('LiteLLM client fails closed when the API key is absent', async () => {
  const client = createLiteLLMClient({ apiKey: '' });
  await assert.rejects(
    client.listModels(),
    error => error.code === 'LITELLM_NOT_CONFIGURED' && error.status === 503,
  );
});
