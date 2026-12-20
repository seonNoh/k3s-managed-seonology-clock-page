import { describe, expect, it } from 'vitest';

import {
  formatModelOptionLabel,
  formatModelPricing,
  formatModelPricingDetail,
  groupChatModels,
  modelSelectionKey,
  providerMetadata,
  resolveSavedModel,
  vendorMetadata,
} from '../../src/features/chat/model-groups.js';

describe('chat model groups', () => {
  it('groups official API models by vendor and filters out subscription CLI or legacy providers', () => {
    const groups = groupChatModels([
      {
        id: 'gpt-6.3-astra',
        provider: 'litellm',
        vendor: 'openai',
        name: 'GPT-6.3 Astra',
        pricing: { free: false, inputPerMillion: 8, outputPerMillion: 40 },
      },
      {
        id: 'claude-sonnet-5-5',
        provider: 'litellm',
        vendor: 'anthropic',
        name: 'Claude Sonnet 5.5',
        pricing: { free: false, inputPerMillion: 2, outputPerMillion: 10 },
      },
      {
        id: 'gemini-helium',
        provider: 'litellm',
        vendor: 'google-free',
        name: 'Gemini Helium',
        pricing: { free: true, inputPerMillion: 0, outputPerMillion: 0 },
      },
      { id: 'claude-sonnet-4-6', provider: 'claude', name: 'Claude Sonnet 4.6' },
      { id: 'gpt-5.3-codex', provider: 'codex', name: 'GPT-5.3 Codex' },
      { id: 'gemini-3.1-pro-high', provider: 'agy', name: 'Gemini 3.1 Pro High' },
      { id: 'gpt-4o', provider: 'github', name: 'GPT-4o' },
    ]);

    expect(groups.map(group => group.vendor)).toEqual(['google-free', 'anthropic', 'openai']);
    expect(groups.map(group => group.label)).toEqual([
      'Google Gemini · 무료 API ($0 / 1M 토큰)',
      'Anthropic Claude · 정식 API (1M 토큰당)',
      'OpenAI · 정식 API (1M 토큰당)',
    ]);
    expect(groups.flatMap(group => group.models).every(model => model.provider === 'litellm')).toBe(true);
  });

  it('formats option labels and token prices clearly across free, paid, and Responses-only models', () => {
    const freeModel = {
      id: 'gemini-helium',
      provider: 'litellm',
      vendor: 'google-free',
      name: 'Gemini Helium',
      pricing: { free: true, inputPerMillion: 0, outputPerMillion: 0 },
    };
    const claudeLite = {
      id: 'claude-haiku-5-5',
      provider: 'litellm',
      vendor: 'anthropic',
      name: 'Claude Haiku 5.5',
      pricing: { free: false, inputPerMillion: 0.1, outputPerMillion: 0.5 },
    };
    const openaiPro = {
      id: 'gpt-5.5-pro',
      provider: 'litellm',
      vendor: 'openai',
      mode: 'responses',
      name: 'GPT-5.5 Pro',
      pricing: { free: false, inputPerMillion: 30, outputPerMillion: 180 },
    };

    expect(formatModelPricing(freeModel)).toBe('무료 ($0)');
    expect(formatModelPricingDetail(freeModel)).toBe('무료 (입력 $0 / 출력 $0 · 1M 토큰)');
    expect(formatModelOptionLabel(freeModel)).toBe('[Google 무료] Gemini Helium · 무료 ($0)');

    expect(formatModelOptionLabel(claudeLite)).toBe('[Claude API] Claude Haiku 5.5 · In $0.10 / Out $0.50');
    expect(formatModelPricingDetail(claudeLite)).toBe('입력 $0.10 / 출력 $0.50 (1M 토큰당)');

    expect(formatModelOptionLabel(openaiPro)).toBe('[OpenAI API] GPT-5.5 Pro (Responses) · In $30 / Out $180');
  });

  it('resolves saved models including legacy tier aliases and migrated provider keys', () => {
    const models = [
      { id: 'gemini-helium', provider: 'litellm', vendor: 'google-free' },
      { id: 'claude-sonnet-5-5', provider: 'litellm', vendor: 'anthropic' },
      { id: 'claude-sonnet-4-6', provider: 'litellm', vendor: 'anthropic' },
      { id: 'gpt-6-luna', provider: 'litellm', vendor: 'openai' },
    ];

    expect(modelSelectionKey(models[0])).toBe('litellm:gemini-helium');
    expect(resolveSavedModel('claude-sonnet-4-6', 'claude', models, 'litellm:gemini-helium')).toBe('litellm:claude-sonnet-4-6');
    expect(resolveSavedModel('claude-std', 'litellm', models, 'litellm:gemini-helium')).toBe('litellm:claude-sonnet-5-5');
    expect(resolveSavedModel('openai-lite', 'litellm', models, 'litellm:gemini-helium')).toBe('litellm:gpt-6-luna');
    expect(resolveSavedModel('removed-model', 'claude', models, 'litellm:gemini-helium')).toBe('litellm:gemini-helium');
  });

  it('provides explicit metadata for official LiteLLM routing and the 3 API vendors', () => {
    expect(providerMetadata('litellm')).toMatchObject({ label: 'LiteLLM 정식 API 프록시' });
    expect(providerMetadata('claude')).toBeNull();
    expect(providerMetadata('codex')).toBeNull();
    expect(providerMetadata('agy')).toBeNull();

    expect(vendorMetadata('google-free')).toMatchObject({ badge: 'Google 무료' });
    expect(vendorMetadata('anthropic')).toMatchObject({ badge: 'Claude API' });
    expect(vendorMetadata('openai')).toMatchObject({ badge: 'OpenAI API' });
  });
});
