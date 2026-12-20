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

function setupChatRoutes(app, { litellmClient }) {
  app.get('/api/chat/models', async (_req, res) => {
    try {
      const models = await litellmClient.listModels();
      res.json({
        models,
        providers: {
          litellm: { status: 'ok' },
        },
      });
    } catch {
      res.json({
        models: [],
        providers: {
          litellm: { status: 'unavailable' },
        },
      });
    }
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
}

module.exports = { setupChatRoutes };
