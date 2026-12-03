const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;

const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
  '/_redirects',
]);

app.use((req, res, next) => {
  const normalizedPath = req.path.toLowerCase();
  if (
    BLOCKED_FILES.has(normalizedPath) ||
    normalizedPath.startsWith('/node_modules') ||
    normalizedPath.startsWith('/.')
  ) {
    return res.status(404).end();
  }
  next();
});

// Return 404 JSON for unconfigured backend routes so frontend mock fallback works cleanly
app.all(['/health', '/api', '/api/*'], (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Backend API is not connected in this static preview.',
  });
});

app.use(express.static(ROOT_DIR, { extensions: ['html'] }));

// Fallback matching _redirects (/* /index.html 200)
app.get('*', (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`MedSmart AI Engine server listening on http://0.0.0.0:${PORT}`);
});
