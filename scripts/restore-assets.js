// Restores binary PNG assets from base64 (snapshot pushes are text-only).
const fs = require('fs');
const path = require('path');
const assets = JSON.parse(fs.readFileSync(path.join(__dirname, 'assets-base64.json'), 'utf8'));
const dir = path.join(__dirname, '..', 'assets');
fs.mkdirSync(dir, { recursive: true });
for (const [name, b64] of Object.entries(assets)) {
  fs.writeFileSync(path.join(dir, name), Buffer.from(b64, 'base64'));
}
console.log('assets restored:', Object.keys(assets).join(', '));
