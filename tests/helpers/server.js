// A local HTTP server for tests. It serves files from tests/fixtures/server on 127.0.0.1,
// replacing {{BASE}} with the server's own origin, so no test touches the public network.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FIXTURES = fileURLToPath(new URL('../fixtures/server/', import.meta.url));

export async function startFixtureServer() {
  let base = '';
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, base).pathname;
    if (pathname === '/page-redirect') {
      res.writeHead(301, { location: `${base}/page-ok` });
      return res.end();
    }
    if (pathname === '/page-head-not-allowed') {
      if (req.method === 'HEAD') {
        res.writeHead(405, { allow: 'GET' });
        return res.end();
      }
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end('<!DOCTYPE html><title>ok</title>');
    }
    if (pathname === '/noindex-header') {
      res.writeHead(200, { 'content-type': 'text/html', 'x-robots-tag': 'noindex' });
      return res.end('<!DOCTYPE html><html lang="en"><title>Header noindex page</title><h1>Hi</h1></html>');
    }
    if (pathname === '/old-page') {
      res.writeHead(301, { location: `${base}/page-ok` });
      return res.end();
    }
    const file = pathname === '/page-ok' ? 'page-ok.html' : path.basename(pathname);
    try {
      const body = (await readFile(path.join(FIXTURES, file), 'utf8')).replaceAll('{{BASE}}', base);
      const type = file.endsWith('.xml') ? 'application/xml' : 'text/html; charset=utf-8';
      res.writeHead(200, { 'content-type': type });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    close: () => new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(resolve);
    }),
  };
}
