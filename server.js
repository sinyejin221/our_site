import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import submitHandler from './api/submit.js';
import authHandler from './api/auth.js';
import resultsHandler from './api/results.js';
import adminHandler from './api/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = process.env.PORT || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
  };
  res.send = (body) => {
    res.end(body);
  };
  return res;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  req.query = Object.fromEntries(url.searchParams.entries());
  enhanceRes(res);

  if (url.pathname.startsWith('/api/')) {
    req.body = req.method === 'POST' ? await readBody(req) : {};
    if (url.pathname === '/api/submit') return submitHandler(req, res);
    if (url.pathname === '/api/auth') return authHandler(req, res);
    if (url.pathname === '/api/results') return resultsHandler(req, res);
    if (url.pathname === '/api/admin') return adminHandler(req, res);
    return res.status(404).json({ error: 'API 경로를 찾을 수 없습니다.' });
  }

  let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
  try {
    const content = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.status(200).end(content);
  } catch {
    res.status(404).end('Not Found');
  }
});

server.listen(PORT, () => {
  console.log(`로컬 테스트 서버 실행 중: http://localhost:${PORT}`);
});
