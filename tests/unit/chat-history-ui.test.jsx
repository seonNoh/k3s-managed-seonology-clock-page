// @vitest-environment jsdom
import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, test, vi } from 'vitest';

import ChatPanel from '../../src/components/ChatPanel.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.React = React;

describe('ChatPanel model groups, pricing display, and history restoration', () => {
  let root;
  let container;

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (root) await act(async () => root.unmount());
    root = undefined;
    container = undefined;
  });

  test('renders provider optgroups with token pricing and restores saved conversations', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('fetch', vi.fn(async url => {
      const pathname = new URL(url, 'https://clock.seonology.com').pathname;
      if (pathname === '/api/chat/models') {
        return new Response(JSON.stringify({
          models: [
            {
              id: 'gemini-helium',
              name: 'Gemini Helium',
              provider: 'litellm',
              vendor: 'google-free',
              pricing: { free: true, inputPerMillion: 0, outputPerMillion: 0, label: '무료 ($0)', detailLabel: '무료 (입력 $0 / 출력 $0 · 1M 토큰)' },
              optionLabel: '[Google 무료] Gemini Helium · 무료 ($0)',
            },
            {
              id: 'claude-sonnet-4-6',
              name: 'Claude Sonnet 4.6',
              provider: 'litellm',
              vendor: 'anthropic',
              pricing: { free: false, inputPerMillion: 3, outputPerMillion: 15, label: 'In $3 / Out $15', detailLabel: '입력 $3 / 출력 $15 (1M 토큰당)' },
              optionLabel: '[Claude API] Claude Sonnet 4.6 · In $3 / Out $15',
            },
            {
              id: 'gpt-6.3-astra',
              name: 'GPT-6.3 Astra',
              provider: 'litellm',
              vendor: 'openai',
              pricing: { free: false, inputPerMillion: 8, outputPerMillion: 40, label: 'In $8 / Out $40', detailLabel: '입력 $8 / 출력 $40 (1M 토큰당)' },
              optionLabel: '[OpenAI API] GPT-6.3 Astra · In $8 / Out $40',
            },
          ],
          providers: { litellm: { status: 'ok' } },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (pathname === '/api/chat/history') {
        return new Response(JSON.stringify({
          conversations: [{
            id: 'chat-1',
            title: '저장한 질문',
            model: 'claude-sonnet-4-6',
            provider: 'claude',
            updatedAt: '2026-08-27T00:00:00Z',
            messageCount: 2,
          }],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (pathname === '/api/chat/history/chat-1') {
        return new Response(JSON.stringify({
          id: 'chat-1',
          title: '저장한 질문',
          model: 'claude-sonnet-4-6',
          provider: 'claude',
          messages: [
            { role: 'user', content: '저장된 사용자 메시지' },
            { role: 'assistant', content: '저장된 답변' },
          ],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      throw new Error(`unexpected request: ${pathname}`);
    }));

    container = document.createElement('div');
    root = createRoot(container);
    await act(async () => {
      root.render(<ChatPanel isOpen onClose={() => {}} />);
    });
    await act(async () => {});

    const optgroups = Array.from(container.querySelectorAll('.chat-model-select optgroup'));
    expect(optgroups.map(group => group.label)).toEqual([
      'Google Gemini · 무료 API ($0 / 1M 토큰)',
      'Anthropic Claude · 정식 API (1M 토큰당)',
      'OpenAI · 정식 API (1M 토큰당)',
    ]);

    const options = Array.from(container.querySelectorAll('.chat-model-select option'));
    expect(options.map(option => option.textContent)).toEqual([
      '[Google 무료] Gemini Helium · 무료 ($0)',
      '[Claude API] Claude Sonnet 4.6 · In $3 / Out $15',
      '[OpenAI API] GPT-6.3 Astra · In $8 / Out $40',
    ]);

    const historyButton = container.querySelector('[aria-label="대화 기록"]');
    expect(historyButton).not.toBeNull();
    await act(async () => {
      historyButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const conversationButton = container.querySelector('[data-conversation-id="chat-1"]');
    expect(conversationButton).not.toBeNull();
    await act(async () => {
      conversationButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await act(async () => {});

    expect(container.textContent).toContain('저장된 사용자 메시지');
    expect(container.textContent).toContain('저장된 답변');
    expect(container.querySelector('.chat-model-select').value).toBe('litellm:claude-sonnet-4-6');

    const infoButton = container.querySelector('.chat-info-btn');
    await act(async () => {
      infoButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.textContent).toContain('Anthropic Claude (정식 API)');
    expect(container.textContent).toContain('입력 $3 / 출력 $15 (1M 토큰당)');
  });
});
