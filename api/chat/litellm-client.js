const DEFAULT_LITELLM_BASE_URL = 'http://litellm.agent-platform.svc.cluster.local:4000';
const MODEL_ID_PATTERN = /^[A-Za-z0-9._-]+$/;
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant']);
const MAX_MESSAGES = 80;

// Paid Gemini route reserved for legacy workloads; never expose or invoke in Clock chat.
const BLOCKED_MODEL_IDS = new Set(['gemini-flash']);

const LEGACY_MODEL_ALIASES = Object.freeze({
  'claude-std': 'claude-sonnet-5-5',
  'claude-lite': 'claude-haiku-5-5',
  'claude-opus': 'claude-opus-5-5',
  'claude-top': 'claude-fable-5-2',
  'openai-std': 'gpt-6.2-sol',
  'openai-lite': 'gpt-6-luna',
  'openai-top': 'gpt-6.2-astra',
});

const VENDOR_PROFILES = Object.freeze({
  'google-free': Object.freeze({
    id: 'google-free',
    badge: 'Google 무료',
    providerLabel: 'Google Gemini (무료 API)',
    groupLabel: 'Google Gemini · 무료 API ($0 / 1M 토큰)',
    billing: 'free',
    orderBase: 100,
  }),
  anthropic: Object.freeze({
    id: 'anthropic',
    badge: 'Claude API',
    providerLabel: 'Anthropic Claude (정식 API)',
    groupLabel: 'Anthropic Claude · 정식 API (1M 토큰당)',
    billing: 'paid',
    orderBase: 200,
  }),
  openai: Object.freeze({
    id: 'openai',
    badge: 'OpenAI API',
    providerLabel: 'OpenAI (정식 API)',
    groupLabel: 'OpenAI · 정식 API (1M 토큰당)',
    billing: 'paid',
    orderBase: 300,
  }),
});

function formatUsdAmount(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return '$0';
  if (Number.isInteger(numeric)) return `$${numeric}`;
  if (Number.isInteger(Math.round(numeric * 100)) && Math.abs(numeric * 100 - Math.round(numeric * 100)) < 1e-6) {
    return `$${numeric.toFixed(2)}`;
  }
  return `$${Number(numeric.toFixed(4))}`;
}

function buildPricingMetadata({ free = false, inputPerMillion = 0, outputPerMillion = 0 } = {}) {
  if (free || (inputPerMillion === 0 && outputPerMillion === 0)) {
    return Object.freeze({
      free: true,
      inputPerMillion: 0,
      outputPerMillion: 0,
      unit: '1M tokens',
      label: '무료 ($0)',
      detailLabel: '무료 (입력 $0 / 출력 $0 · 1M 토큰)',
    });
  }
  const inText = formatUsdAmount(inputPerMillion);
  const outText = formatUsdAmount(outputPerMillion);
  return Object.freeze({
    free: false,
    inputPerMillion,
    outputPerMillion,
    unit: '1M tokens',
    label: `In ${inText} / Out ${outText}`,
    detailLabel: `입력 ${inText} / 출력 ${outText} (1M 토큰당)`,
  });
}

function buildCatalogEntry(vendorId, index, { id, name, input = 0, output = 0, free = false, mode = 'chat' }) {
  const vendor = VENDOR_PROFILES[vendorId];
  const pricing = buildPricingMetadata({ free, inputPerMillion: input, outputPerMillion: output });
  const modeSuffix = mode === 'responses' ? ' (Responses)' : '';
  const desc = `${vendor.providerLabel}${modeSuffix} · ${pricing.detailLabel}`;
  const optionLabel = `[${vendor.badge}] ${name}${modeSuffix} · ${pricing.label}`;
  return [
    id,
    Object.freeze({
      id,
      name,
      vendor: vendor.id,
      billing: vendor.billing,
      mode,
      order: vendor.orderBase + index,
      pricing,
      desc,
      optionLabel,
    }),
  ];
}

const CATALOG_ENTRIES = [
  // Google Gemini Free Tier API (9 models, $0)
  ...[
    { id: 'gemini-helium', name: 'Gemini Helium', free: true },
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', free: true },
    { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', free: true },
    { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash', free: true },
    { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash', free: true },
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', free: true },
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite', free: true },
    { id: 'gemma-4-31b-it', name: 'Gemma 4 31B IT', free: true },
    { id: 'gemma-4-26b-a4b-it', name: 'Gemma 4 26B A4B IT', free: true },
  ].map((entry, idx) => buildCatalogEntry('google-free', idx + 1, entry)),

  // Anthropic Claude Official API (14 models)
  ...[
    { id: 'claude-fable-5-2', name: 'Claude Fable 5.2', input: 8, output: 40 },
    { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', input: 4, output: 20 },
    { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', input: 2, output: 10 },
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', input: 0.1, output: 0.5 },
    { id: 'claude-fable-5-1', name: 'Claude Fable 5.1', input: 10, output: 50 },
    { id: 'claude-opus-5', name: 'Claude Opus 5', input: 5, output: 25 },
    { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', input: 2, output: 10 },
    { id: 'claude-fable-5', name: 'Claude Fable 5', input: 10, output: 50 },
    { id: 'claude-opus-4-8', name: 'Claude Opus 4.8', input: 5, output: 25 },
    { id: 'claude-opus-4-7', name: 'Claude Opus 4.7', input: 5, output: 25 },
    { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', input: 3, output: 15 },
    { id: 'claude-opus-4-6', name: 'Claude Opus 4.6', input: 5, output: 25 },
    { id: 'claude-opus-4-5-20251101', name: 'Claude Opus 4.5', input: 5, output: 25 },
    { id: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5', input: 1, output: 5 },
  ].map((entry, idx) => buildCatalogEntry('anthropic', idx + 1, entry)),

  // OpenAI Official API Representative Text Chat & Reasoning Models (27 models)
  ...[
    { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra', input: 8, output: 40 },
    { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra', input: 8, output: 40 },
    { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', input: 2, output: 10 },
    { id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol', input: 2, output: 10 },
    { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', input: 1, output: 5 },
    { id: 'gpt-6-astra', name: 'GPT-6 Astra', input: 10, output: 50 },
    { id: 'gpt-6-sol', name: 'GPT-6 Sol', input: 2, output: 10 },
    { id: 'gpt-6-luna', name: 'GPT-6 Luna', input: 0.1, output: 0.5 },
    { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol', input: 5, output: 30 },
    { id: 'gpt-5.6-terra', name: 'GPT-5.6 Terra', input: 2, output: 12 },
    { id: 'gpt-5.6-luna', name: 'GPT-5.6 Luna', input: 0.2, output: 1.2 },
    { id: 'gpt-5.5-pro', name: 'GPT-5.5 Pro', input: 30, output: 180, mode: 'responses' },
    { id: 'gpt-5.5', name: 'GPT-5.5', input: 5, output: 30 },
    { id: 'gpt-5.4-pro', name: 'GPT-5.4 Pro', input: 30, output: 180, mode: 'responses' },
    { id: 'gpt-5.4', name: 'GPT-5.4', input: 2.5, output: 15 },
    { id: 'gpt-5.4-mini', name: 'GPT-5.4 Mini', input: 0.75, output: 4.5 },
    { id: 'gpt-5.4-nano', name: 'GPT-5.4 Nano', input: 0.2, output: 1.25 },
    { id: 'gpt-5.3-codex', name: 'GPT-5.3 Codex', input: 1.75, output: 14, mode: 'responses' },
    { id: 'gpt-5.2-pro', name: 'GPT-5.2 Pro', input: 21, output: 168, mode: 'responses' },
    { id: 'gpt-5.2', name: 'GPT-5.2', input: 1.75, output: 14 },
    { id: 'gpt-5.1', name: 'GPT-5.1', input: 1.25, output: 10 },
    { id: 'gpt-5-search-api', name: 'GPT-5 Search', input: 1.25, output: 10 },
    { id: 'chat-latest', name: 'ChatGPT Latest', input: 5, output: 30 },
    { id: 'gpt-4.1', name: 'GPT-4.1', input: 2, output: 8 },
    { id: 'gpt-4.1-mini', name: 'GPT-4.1 Mini', input: 0.4, output: 1.6 },
    { id: 'gpt-4o', name: 'GPT-4o', input: 2.5, output: 10 },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', input: 0.15, output: 0.6 },
  ].map((entry, idx) => buildCatalogEntry('openai', idx + 1, entry)),
];

const MODEL_CATALOG = Object.freeze(Object.fromEntries(CATALOG_ENTRIES));
const DEFAULT_ALLOWED_MODEL_IDS = new Set(Object.keys(MODEL_CATALOG));

class LiteLLMClientError extends Error {
  constructor(message, { code = 'LITELLM_ERROR', status = 502 } = {}) {
    super(message);
    this.name = 'LiteLLMClientError';
    this.code = code;
    this.status = status;
  }
}

function isBlockedModel(modelId) {
  return BLOCKED_MODEL_IDS.has(String(modelId || '').trim().toLowerCase());
}

function inferVendorFromId(modelId, upstreamModel = '') {
  const combined = `${upstreamModel} ${modelId}`.toLowerCase();
  if (combined.includes('anthropic') || combined.includes('claude')) return 'anthropic';
  if (combined.includes('gemini') || combined.includes('gemma') || combined.includes('google')) return 'google-free';
  return 'openai';
}

function buildDynamicEntry(id, dynamicInfo) {
  const upstreamModel = String(dynamicInfo?.litellm_params?.model || '');
  const vendorId = inferVendorFromId(id, upstreamModel);
  const vendor = VENDOR_PROFILES[vendorId] || VENDOR_PROFILES.openai;
  const info = dynamicInfo?.model_info || {};
  const hasCost = typeof info.input_cost_per_token === 'number' || typeof info.output_cost_per_token === 'number';
  const inputPerMillion = hasCost ? Number(((info.input_cost_per_token || 0) * 1e6).toFixed(4)) : null;
  const outputPerMillion = hasCost ? Number(((info.output_cost_per_token || 0) * 1e6).toFixed(4)) : null;
  const mode = info.mode === 'responses' ? 'responses' : 'chat';
  const modeSuffix = mode === 'responses' ? ' (Responses)' : '';

  let pricing;
  if (hasCost) {
    pricing = buildPricingMetadata({
      free: vendorId === 'google-free' && inputPerMillion === 0 && outputPerMillion === 0,
      inputPerMillion,
      outputPerMillion,
    });
  } else if (vendorId === 'google-free') {
    pricing = buildPricingMetadata({ free: true });
  } else {
    pricing = Object.freeze({
      free: false,
      inputPerMillion: null,
      outputPerMillion: null,
      unit: '1M tokens',
      label: '단가 미등록',
      detailLabel: '단가 정보 없음',
    });
  }

  return {
    id,
    name: id,
    provider: 'litellm',
    vendor: vendor.id,
    billing: vendor.billing,
    mode,
    pricing,
    desc: `${vendor.providerLabel}${modeSuffix} · ${pricing.detailLabel}`,
    optionLabel: `[${vendor.badge}] ${id}${modeSuffix} · ${pricing.label}`,
    order: vendor.orderBase + 90,
  };
}

function normalizeAllowedModels(allowedModels) {
  if (!Array.isArray(allowedModels) || allowedModels.length === 0) {
    return DEFAULT_ALLOWED_MODEL_IDS;
  }
  const filtered = allowedModels
    .map(item => String(item || '').trim())
    .filter(item => MODEL_ID_PATTERN.test(item) && !isBlockedModel(item));
  return filtered.length > 0 ? new Set(filtered) : DEFAULT_ALLOWED_MODEL_IDS;
}

function extractMessageText(content) {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map(part => (part && typeof part === 'object' && typeof part.text === 'string' ? part.text : ''))
      .join('');
  }
  return '';
}

function createLiteLLMClient({
  apiKey,
  baseUrl = DEFAULT_LITELLM_BASE_URL,
  allowedModels,
  fetchImpl = global.fetch,
  timeoutMs = 120000,
} = {}) {
  const key = String(apiKey || '').trim();
  const apiBase = String(baseUrl || DEFAULT_LITELLM_BASE_URL).trim().replace(/\/+$/, '') || DEFAULT_LITELLM_BASE_URL;
  const approvedModels = normalizeAllowedModels(allowedModels);

  function ensureConfigured() {
    if (!key) {
      throw new LiteLLMClientError('LiteLLM API가 구성되지 않았습니다.', {
        code: 'LITELLM_NOT_CONFIGURED',
        status: 503,
      });
    }
    if (typeof fetchImpl !== 'function') {
      throw new LiteLLMClientError('LiteLLM HTTP 클라이언트를 사용할 수 없습니다.');
    }
  }

  async function request(url, init = {}) {
    ensureConfigured();
    let response;
    try {
      response = await fetchImpl(url, {
        ...init,
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${key}`,
          ...(init.headers || {}),
        },
        signal: init.signal || AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      throw new LiteLLMClientError(
        timeout ? 'LiteLLM 응답 시간이 초과되었습니다.' : 'LiteLLM API에 연결하지 못했습니다.',
        { code: timeout ? 'LITELLM_TIMEOUT' : 'LITELLM_UNREACHABLE', status: timeout ? 504 : 502 },
      );
    }
    if (!response.ok) {
      const status = response.status === 401 || response.status === 403
        ? 503
        : response.status === 429 ? 429 : 502;
      throw new LiteLLMClientError('LiteLLM API 요청이 실패했습니다.', {
        code: `LITELLM_UPSTREAM_${response.status}`,
        status,
      });
    }
    try {
      return await response.json();
    } catch {
      throw new LiteLLMClientError('LiteLLM API 응답을 해석하지 못했습니다.');
    }
  }

  function resolveApprovedModelId(rawModelId) {
    if (isBlockedModel(rawModelId)) return null;
    if (approvedModels.has(rawModelId)) return rawModelId;
    const mapped = LEGACY_MODEL_ALIASES[rawModelId];
    if (mapped && approvedModels.has(mapped)) return mapped;
    return null;
  }

  return {
    async listModels() {
      const data = await request(`${apiBase}/v1/models`);
      const seen = new Set();
      const matchedIds = (Array.isArray(data.data) ? data.data : [])
        .map(model => String(model?.id || '').trim())
        .filter(id => (
          MODEL_ID_PATTERN.test(id)
          && !isBlockedModel(id)
          && !Object.hasOwn(LEGACY_MODEL_ALIASES, id)
          && approvedModels.has(id)
        ))
        .filter(id => {
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });

      const hasUncataloguedModel = matchedIds.some(id => !MODEL_CATALOG[id]);
      const dynamicInfoById = new Map();
      if (hasUncataloguedModel) {
        try {
          const infoPayload = await request(`${apiBase}/v1/model/info`);
          for (const item of Array.isArray(infoPayload?.data) ? infoPayload.data : []) {
            const name = String(item?.model_name || '').trim();
            if (name && !dynamicInfoById.has(name)) {
              dynamicInfoById.set(name, item);
            }
          }
        } catch {
          // Best-effort metadata lookup for newly added models outside static catalog.
        }
      }

      return matchedIds
        .map(id => {
          const catalogued = MODEL_CATALOG[id];
          if (catalogued) {
            return {
              id: catalogued.id,
              name: catalogued.name,
              provider: 'litellm',
              vendor: catalogued.vendor,
              billing: catalogued.billing,
              mode: catalogued.mode,
              pricing: catalogued.pricing,
              desc: catalogued.desc,
              optionLabel: catalogued.optionLabel,
              _order: catalogued.order,
            };
          }
          const dynamicEntry = buildDynamicEntry(id, dynamicInfoById.get(id));
          return {
            id: dynamicEntry.id,
            name: dynamicEntry.name,
            provider: 'litellm',
            vendor: dynamicEntry.vendor,
            billing: dynamicEntry.billing,
            mode: dynamicEntry.mode,
            pricing: dynamicEntry.pricing,
            desc: dynamicEntry.desc,
            optionLabel: dynamicEntry.optionLabel,
            _order: dynamicEntry.order,
          };
        })
        .sort((left, right) => left._order - right._order || left.id.localeCompare(right.id))
        .map(({ _order, ...publicModel }) => publicModel);
    },

    async generate({ model, messages, signal } = {}) {
      const requestedId = String(model || '').trim();
      if (!MODEL_ID_PATTERN.test(requestedId)) {
        throw new LiteLLMClientError('지원하지 않는 LiteLLM 모델 ID입니다.', {
          code: 'LITELLM_INVALID_MODEL',
          status: 422,
        });
      }
      const targetModelId = resolveApprovedModelId(requestedId);
      if (!targetModelId) {
        throw new LiteLLMClientError('허용된 LiteLLM 모델이 아닙니다.', {
          code: 'LITELLM_MODEL_NOT_ALLOWED',
          status: 422,
        });
      }
      if (!Array.isArray(messages) || messages.length === 0) {
        throw new LiteLLMClientError('메시지가 비어 있습니다.', {
          code: 'CHAT_MESSAGES_REQUIRED',
          status: 422,
        });
      }
      if (messages.length > MAX_MESSAGES) {
        throw new LiteLLMClientError('대화 메시지 수가 제한을 초과했습니다.', {
          code: 'CHAT_TOO_MANY_MESSAGES',
          status: 413,
        });
      }
      const normalizedMessages = messages.map(message => {
        const role = message?.role;
        if (!ALLOWED_ROLES.has(role)) {
          throw new LiteLLMClientError('지원하지 않는 메시지 역할입니다.', {
            code: 'CHAT_INVALID_ROLE',
            status: 422,
          });
        }
        return { role, content: String(message.content || '') };
      });

      const data = await request(`${apiBase}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: targetModelId, messages: normalizedMessages }),
        signal,
      });
      const content = extractMessageText(data.choices?.[0]?.message?.content);
      if (!content) {
        throw new LiteLLMClientError('LiteLLM이 텍스트 응답을 반환하지 않았습니다.');
      }
      return {
        content,
        model: typeof data.model === 'string' && data.model.trim() ? data.model.trim() : targetModelId,
        usage: data.usage || null,
      };
    },
  };
}

module.exports = {
  createLiteLLMClient,
  LiteLLMClientError,
  DEFAULT_LITELLM_BASE_URL,
  MODEL_CATALOG,
  LEGACY_MODEL_ALIASES,
  formatUsdAmount,
  buildPricingMetadata,
};
