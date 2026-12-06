const AGENT_PROVIDERS = new Set(['claude', 'codex', 'agy']);

function publicError(error) {
  return {
    status: Number.isInteger(error?.status) ? error.status : 502,
    body: {
      error: error?.message || 'AI 요청을 처리하지 못했습니다.',
      code: error?.code || 'CHAT_UPSTREAM_ERROR',
      ...(error?.runId ? { runId: error.runId } : {}),
    },
  };
}

function setupChatRoutes(app, { litellmClient, agentPlatformClient }) {
  app.get('/api/chat/models', async (_req, res) => {
    const [litellmResult, agentsResult] = await Promise.allSettled([
      litellmClient.listModels(),
      agentPlatformClient.listModels(),
    ]);
    const litellmModels = litellmResult.status === 'fulfilled' ? litellmResult.value : [];
    const agentModels = agentsResult.status === 'fulfilled' ? agentsResult.value : [];
    res.json({
      models: [...litellmModels, ...agentModels],
      providers: {
        litellm: { status: litellmResult.status === 'fulfilled' ? 'ok' : 'unavailable' },
        agents: { status: agentsResult.status === 'fulfilled' ? 'ok' : 'unavailable' },
      },
    });
  });

  app.post('/api/chat/litellm', async (req, res) => {
    try {
      const result = await litellmClient.generate(req.body || {});
      res.json(result);
    } catch (error) {
      const response = publicError(error);
      res.status(response.status).json(response.body);
    }
  });

  for (const provider of AGENT_PROVIDERS) {
    app.post(`/api/chat/${provider}`, async (req, res) => {
      try {
        const result = await agentPlatformClient.runChat({
          harness: provider,
          model: req.body?.model,
          messages: req.body?.messages,
        });
        res.json(result);
      } catch (error) {
        const response = publicError(error);
        res.status(response.status).json(response.body);
      }
    });
  }
}

module.exports = { setupChatRoutes };
