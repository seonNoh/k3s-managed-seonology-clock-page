import { describe, expect, it } from 'vitest';

import {
  groupChatModels,
  modelSelectionKey,
  providerMetadata,
  resolveSavedModel,
} from '../../src/features/chat/model-groups.js';

describe('chat model groups', () => {
  it('orders supported providers without creating Gemini or GitHub Models groups', () => {
    const groups = groupChatModels([
      { id: 'gpt-5.6-sol', provider: 'codex', name: 'GPT-5.6 Sol' },
      { id: 'claude-std', provider: 'litellm', name: 'Claude Standard' },
      { id: 'gemini-2.5-flash', provider: 'gemini', name: 'Gemini 2.5 Flash' },
      { id: 'gemini-3.1-pro-high', provider: 'agy', name: 'Gemini 3.1 Pro High' },
      { id: 'claude-sonnet-4-6', provider: 'claude', name: 'Claude Sonnet 4.6' },
      { id: 'gpt-4o', provider: 'github', name: 'GPT-4o' },
    ]);

    expect(groups.map(group => group.provider)).toEqual(['litellm', 'claude', 'codex', 'agy']);
    expect(groups.map(group => group.label)).toEqual([
      'LiteLLM (API)',
      'Claude Code',
      'Codex CLI',
      'Antigravity',
    ]);
    expect(groups.flatMap(group => group.models).some(model => model.provider === 'github' || model.provider === 'gemini')).toBe(false);
  });

  it('uses the saved model only while that model remains available', () => {
    const models = [
      { id: 'claude-std', provider: 'litellm' },
      { id: 'claude-sonnet-4-6', provider: 'claude' },
    ];

    expect(resolveSavedModel('claude-sonnet-4-6', 'claude', models, 'litellm:claude-std')).toBe('claude:claude-sonnet-4-6');
    expect(resolveSavedModel('removed-model', 'claude', models, 'litellm:claude-std')).toBe('litellm:claude-std');
  });

  it('keeps duplicate model IDs distinct by provider', () => {
    const models = [
      { id: 'claude-std', provider: 'litellm' },
      { id: 'claude-std', provider: 'claude' },
    ];

    expect(modelSelectionKey(models[0])).toBe('litellm:claude-std');
    expect(modelSelectionKey(models[1])).toBe('claude:claude-std');
    expect(resolveSavedModel('claude-std', 'claude', models, '')).toBe('claude:claude-std');
  });

  it('provides explicit metadata for every supported provider', () => {
    expect(providerMetadata('litellm')).toMatchObject({ label: 'LiteLLM (API)' });
    expect(providerMetadata('claude')).toMatchObject({ label: 'Claude Code' });
    expect(providerMetadata('codex')).toMatchObject({ label: 'Codex CLI' });
    expect(providerMetadata('agy')).toMatchObject({ label: 'Antigravity' });
    expect(providerMetadata('gemini')).toBeNull();
    expect(providerMetadata('github')).toBeNull();
  });
});
