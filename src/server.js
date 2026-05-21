import app from './app.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`QuadraFast API v1 rodando em http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
