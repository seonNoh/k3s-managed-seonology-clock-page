const DEFAULT_LITELLM_BASE_URL = 'http://litellm.agent-platform.svc.cluster.local:4000';
const MODEL_ID_PATTERN = /^[A-Za-z0-9._-]+$/;
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant']);
const MAX_MESSAGES = 80;

const MODEL_METADATA = Object.freeze({
  'claude-std': Object.freeze({ name: 'Claude Standard', order: 1, desc: 'LiteLLM · Claude 선불 크레딧' }),
  'claude-lite': Object.freeze({ name: 'Claude Lite', order: 2, desc: 'LiteLLM · Claude 선불 크레딧' }),
  'openai-std': Object.freeze({ name: 'OpenAI Standard', order: 3, desc: 'LiteLLM · OpenAI 선불 크레딧' }),
  'openai-lite': Object.freeze({ name: 'OpenAI Lite', order: 4, desc: 'LiteLLM · OpenAI 선불 크레딧' }),
  'claude-opus': Object.freeze({ name: 'Claude Opus', order: 5, desc: 'LiteLLM · Claude 선불 크레딧' }),
});

const DEFAULT_ALLOWED_MODEL_IDS = new Set(Object.keys(MODEL_METADATA));

class LiteLLMClientError extends Error {
  constructor(message, { code = 'LITELLM_ERROR', status = 502 } = {}) {
    super(message);
    this.name = 'LiteLLMClientError';
    this.code = code;
    this.status = status;
  }
}

function isGeminiModel(modelId) {
  return /(?:^|[-_./])gemini/i.test(String(modelId || ''));
}

function normalizeAllowedModels(allowedModels) {
  if (!Array.isArray(allowedModels) || allowedModels.length === 0) {
    return DEFAULT_ALLOWED_MODEL_IDS;
  }
  const filtered = allowedModels
    .map(item => String(item || '').trim())
    .filter(item => MODEL_ID_PATTERN.test(item) && !isGeminiModel(item));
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
  timeoutMs = 60000,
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

  return {
    async listModels() {
      const data = await request(`${apiBase}/v1/models`);
      const seen = new Set();
      return (Array.isArray(data.data) ? data.data : [])
        .map(model => String(model?.id || '').trim())
        .filter(id => MODEL_ID_PATTERN.test(id) && !isGeminiModel(id) && approvedModels.has(id))
        .filter(id => {
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .sort((left, right) => {
          const leftOrder = MODEL_METADATA[left]?.order ?? 99;
          const rightOrder = MODEL_METADATA[right]?.order ?? 99;
          return leftOrder - rightOrder || left.localeCompare(right);
        })
        .map(id => ({
          id,
          name: MODEL_METADATA[id]?.name || id,
          provider: 'litellm',
          desc: MODEL_METADATA[id]?.desc || 'LiteLLM · 선불 크레딧',
        }));
    },

    async generate({ model, messages, signal } = {}) {
      const modelId = String(model || '').trim();
      if (!MODEL_ID_PATTERN.test(modelId)) {
        throw new LiteLLMClientError('지원하지 않는 LiteLLM 모델 ID입니다.', {
          code: 'LITELLM_INVALID_MODEL',
          status: 422,
        });
      }
      if (isGeminiModel(modelId) || !approvedModels.has(modelId)) {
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
        body: JSON.stringify({ model: modelId, messages: normalizedMessages }),
        signal,
      });
      const content = extractMessageText(data.choices?.[0]?.message?.content);
      if (!content) {
        throw new LiteLLMClientError('LiteLLM이 텍스트 응답을 반환하지 않았습니다.');
      }
      return {
        content,
        model: typeof data.model === 'string' && data.model.trim() ? data.model.trim() : modelId,
        usage: data.usage || null,
      };
    },
  };
}

module.exports = {
  createLiteLLMClient,
  LiteLLMClientError,
  DEFAULT_LITELLM_BASE_URL,
};
