const assert = require('node:assert/strict');
const test = require('node:test');

const { createLiteLLMClient, MODEL_CATALOG } = require('../chat/litellm-client');

function jsonResponse(body, init = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status || 200,
    headers: { 'content-type': 'application/json' },
  });
}

test('LiteLLM catalog defines 50 official models across Google Free (9), Anthropic (14), and OpenAI (27)', () => {
  const entries = Object.values(MODEL_CATALOG);
  assert.equal(entries.length, 50);
  assert.equal(entries.filter(item => item.vendor === 'google-free').length, 9);
  assert.equal(entries.filter(item => item.vendor === 'anthropic').length, 14);
  assert.equal(entries.filter(item => item.vendor === 'openai').length, 27);
});

test('LiteLLM model discovery exposes official API models in vendor priority order with token pricing and hides internal aliases', async () => {
  let request;
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    baseUrl: 'http://litellm.test:4000/',
    fetchImpl: async (url, init) => {
      request = { url, init };
      return jsonResponse({
        data: [
          { id: 'gpt-5.5-pro' },
          { id: 'gpt-6-luna' },
          { id: 'claude-std' },
          { id: 'openai-lite' },
          { id: 'gemini-flash' },
          { id: 'text-embedding-3-small' },
          { id: 'claude-sonnet-5-5' },
          { id: 'claude-haiku-5-5' },
          { id: 'gemini-helium' },
          { id: 'gemini-helium' },
        ],
      });
    },
  });

  const models = await client.listModels();
  assert.equal(request.url, 'http://litellm.test:4000/v1/models');
  assert.equal(request.init.headers.authorization, 'Bearer sk-test-key');
  assert.deepEqual(models.map(model => ({
    id: model.id,
    provider: model.provider,
    vendor: model.vendor,
    billing: model.billing,
    mode: model.mode,
    optionLabel: model.optionLabel,
  })), [
    {
      id: 'gemini-helium',
      provider: 'litellm',
      vendor: 'google-free',
      billing: 'free',
      mode: 'chat',
      optionLabel: '[Google 무료] Gemini Helium · 무료 ($0)',
    },
    {
      id: 'claude-sonnet-5-5',
      provider: 'litellm',
      vendor: 'anthropic',
      billing: 'paid',
      mode: 'chat',
      optionLabel: '[Claude API] Claude Sonnet 5.5 · In $2 / Out $10',
    },
    {
      id: 'claude-haiku-5-5',
      provider: 'litellm',
      vendor: 'anthropic',
      billing: 'paid',
      mode: 'chat',
      optionLabel: '[Claude API] Claude Haiku 5.5 · In $0.10 / Out $0.50',
    },
    {
      id: 'gpt-6-luna',
      provider: 'litellm',
      vendor: 'openai',
      billing: 'paid',
      mode: 'chat',
      optionLabel: '[OpenAI API] GPT-6 Luna · In $0.10 / Out $0.50',
    },
    {
      id: 'gpt-5.5-pro',
      provider: 'litellm',
      vendor: 'openai',
      billing: 'paid',
      mode: 'responses',
      optionLabel: '[OpenAI API] GPT-5.5 Pro (Responses) · In $30 / Out $180',
    },
  ]);
});

test('LiteLLM model discovery dynamically enriches newly approved models via /v1/model/info', async () => {
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    baseUrl: 'http://litellm.test:4000',
    allowedModels: ['claude-future-6'],
    fetchImpl: async url => {
      if (url.endsWith('/v1/models')) {
        return jsonResponse({ data: [{ id: 'claude-future-6' }] });
      }
      if (url.endsWith('/v1/model/info')) {
        return jsonResponse({
          data: [{
            model_name: 'claude-future-6',
            litellm_params: { model: 'anthropic/claude-future-6' },
            model_info: {
              mode: 'chat',
              input_cost_per_token: 0.000006,
              output_cost_per_token: 0.00003,
            },
          }],
        });
      }
      throw new Error(`unexpected url: ${url}`);
    },
  });

  const models = await client.listModels();
  assert.equal(models.length, 1);
  assert.equal(models[0].vendor, 'anthropic');
  assert.equal(models[0].optionLabel, '[Claude API] claude-future-6 · In $6 / Out $30');
});

test('LiteLLM chat blocks paid gemini-flash route even when configured in allowedModels', async () => {
  let requestCount = 0;
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    allowedModels: ['gemini-flash', 'claude-sonnet-5-5'],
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

test('LiteLLM chat sends OpenAI-compatible payload and transparently maps legacy tier aliases', async () => {
  const requests = [];
  const client = createLiteLLMClient({
    apiKey: 'sk-test-key',
    baseUrl: 'http://litellm.test:4000',
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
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

  assert.equal(requests[0].url, 'http://litellm.test:4000/v1/chat/completions');
  assert.equal(requests[0].init.headers.authorization, 'Bearer sk-test-key');
  assert.deepEqual(JSON.parse(requests[0].init.body), {
    model: 'claude-sonnet-5-5',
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
    client.generate({ model: 'claude-sonnet-5-5', messages: [] }),
    error => error.code === 'CHAT_MESSAGES_REQUIRED' && error.status === 422,
  );
  await assert.rejects(
    client.generate({ model: 'claude-sonnet-5-5', messages: [{ role: 'tool', content: 'x' }] }),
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
