const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
};

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);

  // NDBC proxy endpoint: /ndbc?station=42036&year=2024
  if (parsed.pathname === '/ndbc') {
    const station = parsed.query.station;
    const year = parsed.query.year;
    if (!station || !year) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Missing station or year param');
      return;
    }
    const ndbcUrl = `https://www.ndbc.noaa.gov/view_text_file.php?filename=${station}h${year}.txt.gz&dir=data/historical/stdmet/`;
    console.log(`[NDBC] Fetching ${station} ${year}...`);

    https.get(ndbcUrl, (ndbcRes) => {
      if (ndbcRes.statusCode >= 300 && ndbcRes.statusCode < 400 && ndbcRes.headers.location) {
        // Follow redirect
        https.get(ndbcRes.headers.location, (rRes) => {
          res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
          rRes.pipe(res);
        }).on('error', (e) => { res.writeHead(502); res.end('Redirect fetch error: ' + e.message); });
        return;
      }
      if (ndbcRes.statusCode !== 200) {
        res.writeHead(ndbcRes.statusCode, { 'Content-Type': 'text/plain' });
        res.end('NDBC returned ' + ndbcRes.statusCode);
        return;
      }
      let data = '';
      ndbcRes.on('data', chunk => data += chunk);
      ndbcRes.on('end', () => {
        console.log(`[NDBC] Got ${data.length} chars for ${station} ${year}`);
        res.writeHead(200, {
          'Content-Type': 'text/plain',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=86400',
        });
        res.end(data);
      });
    }).on('error', (e) => {
      console.error('[NDBC] Error:', e.message);
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('NDBC fetch error: ' + e.message);
    });
    return;
  }

  // Static file serving
  let filePath = parsed.pathname === '/' ? '/hurricane_sim.html' : parsed.pathname;
  filePath = path.join(__dirname, filePath);

  // Security: don't allow path traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403); res.end('Forbidden');
    return;
  }

  const ext = path.extname(filePath);
  const contentType = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') { res.writeHead(404); res.end('Not found: ' + parsed.pathname); }
      else { res.writeHead(500); res.end('Server error'); }
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`\n  digitalPSA server running at http://localhost:${PORT}\n`);
  console.log(`  NDBC proxy at http://localhost:${PORT}/ndbc?station=42036&year=2024\n`);
});
