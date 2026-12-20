const PROVIDERS = Object.freeze([
  Object.freeze({ id: 'litellm', label: 'LiteLLM 정식 API 프록시', description: 'Google 무료 · Claude · OpenAI 정식 API' }),
]);

const PROVIDERS_BY_ID = new Map(PROVIDERS.map(provider => [provider.id, provider]));

const VENDORS = Object.freeze([
  Object.freeze({
    id: 'google-free',
    badge: 'Google 무료',
    providerLabel: 'Google Gemini (무료 API)',
    groupLabel: 'Google Gemini · 무료 API ($0 / 1M 토큰)',
    billing: 'free',
  }),
  Object.freeze({
    id: 'anthropic',
    badge: 'Claude API',
    providerLabel: 'Anthropic Claude (정식 API)',
    groupLabel: 'Anthropic Claude · 정식 API (1M 토큰당)',
    billing: 'paid',
  }),
  Object.freeze({
    id: 'openai',
    badge: 'OpenAI API',
    providerLabel: 'OpenAI (정식 API)',
    groupLabel: 'OpenAI · 정식 API (1M 토큰당)',
    billing: 'paid',
  }),
]);

const VENDORS_BY_ID = new Map(VENDORS.map(vendor => [vendor.id, vendor]));

const LEGACY_SAVED_MODEL_MAP = Object.freeze({
  'claude-std': 'claude-sonnet-5-5',
  'claude-lite': 'claude-haiku-5-5',
  'claude-opus': 'claude-opus-5-5',
  'claude-top': 'claude-fable-5-2',
  'openai-std': 'gpt-6.2-sol',
  'openai-lite': 'gpt-6-luna',
  'openai-top': 'gpt-6.2-astra',
});

export function providerMetadata(provider) {
  return PROVIDERS_BY_ID.get(provider) || null;
}

export function inferModelVendor(model) {
  if (model?.vendor && VENDORS_BY_ID.has(model.vendor)) {
    return model.vendor;
  }
  const id = String(model?.id || '').toLowerCase();
  if (id.startsWith('gemini') || id.startsWith('gemma')) return 'google-free';
  if (id.startsWith('claude')) return 'anthropic';
  return 'openai';
}

export function vendorMetadata(vendorOrModel) {
  const vendorId = typeof vendorOrModel === 'string'
    ? vendorOrModel
    : inferModelVendor(vendorOrModel);
  return VENDORS_BY_ID.get(vendorId) || null;
}

export function formatUsdPrice(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return '$0';
  if (Number.isInteger(numeric)) return `$${numeric}`;
  if (Number.isInteger(Math.round(numeric * 100)) && Math.abs(numeric * 100 - Math.round(numeric * 100)) < 1e-6) {
    return `$${numeric.toFixed(2)}`;
  }
  return `$${Number(numeric.toFixed(4))}`;
}

export function formatModelPricing(model) {
  const pricing = model?.pricing;
  if (typeof pricing?.label === 'string' && pricing.label.trim()) {
    return pricing.label.trim();
  }
  if (pricing?.free || model?.billing === 'free') {
    return '무료 ($0)';
  }
  if (typeof pricing?.inputPerMillion === 'number' && typeof pricing?.outputPerMillion === 'number') {
    if (pricing.inputPerMillion === 0 && pricing.outputPerMillion === 0) {
      return '무료 ($0)';
    }
    return `In ${formatUsdPrice(pricing.inputPerMillion)} / Out ${formatUsdPrice(pricing.outputPerMillion)}`;
  }
  return '';
}

export function formatModelPricingDetail(model) {
  const pricing = model?.pricing;
  if (typeof pricing?.detailLabel === 'string' && pricing.detailLabel.trim()) {
    return pricing.detailLabel.trim();
  }
  if (pricing?.free || model?.billing === 'free') {
    return '무료 (입력 $0 / 출력 $0 · 1M 토큰)';
  }
  if (typeof pricing?.inputPerMillion === 'number' && typeof pricing?.outputPerMillion === 'number') {
    if (pricing.inputPerMillion === 0 && pricing.outputPerMillion === 0) {
      return '무료 (입력 $0 / 출력 $0 · 1M 토큰)';
    }
    return `입력 ${formatUsdPrice(pricing.inputPerMillion)} / 출력 ${formatUsdPrice(pricing.outputPerMillion)} (1M 토큰당)`;
  }
  return '단가 정보 없음';
}

export function formatModelOptionLabel(model) {
  if (!model) return '';
  if (typeof model.optionLabel === 'string' && model.optionLabel.trim()) {
    return model.optionLabel.trim();
  }
  const vendor = vendorMetadata(model);
  const name = model.name || model.id || '';
  const modeSuffix = model.mode === 'responses' ? ' (Responses)' : '';
  const priceText = formatModelPricing(model);
  const prefix = vendor ? `[${vendor.badge}] ` : '';
  return priceText ? `${prefix}${name}${modeSuffix} · ${priceText}` : `${prefix}${name}${modeSuffix}`;
}

export function modelSelectionKey(model) {
  if (!model?.provider || !model?.id) return '';
  return `${model.provider}:${model.id}`;
}

export function groupChatModels(models) {
  const supported = Array.isArray(models)
    ? models.filter(model => PROVIDERS_BY_ID.has(model?.provider))
    : [];
  return VENDORS.map(vendor => ({
    groupKey: vendor.id,
    vendor: vendor.id,
    provider: 'litellm',
    label: vendor.groupLabel,
    models: supported.filter(model => inferModelVendor(model) === vendor.id),
  })).filter(group => group.models.length > 0);
}

export function resolveSavedModel(savedModel, savedProvider, models, fallbackModel = '') {
  if (!Array.isArray(models) || models.length === 0) return fallbackModel;
  const exact = models.find(model => model.id === savedModel && model.provider === savedProvider);
  if (exact) return modelSelectionKey(exact);
  const sameId = models.find(model => model.id === savedModel);
  if (sameId) return modelSelectionKey(sameId);
  const mappedId = LEGACY_SAVED_MODEL_MAP[savedModel];
  if (mappedId) {
    const mapped = models.find(model => model.id === mappedId);
    if (mapped) return modelSelectionKey(mapped);
  }
  return fallbackModel;
}
