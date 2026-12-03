#!/usr/bin/env node
/**
 * Rebuild lib/xlsx.full.min.js from base64 parts (for CI / offline).
 */
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, 'xlsx-parts');
if (!fs.existsSync(dir)) {
  console.error('Missing lib/xlsx-parts');
  process.exit(1);
}
const files = fs.readdirSync(dir).filter(f => f.endsWith('.b64')).sort();
const b64 = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('');
const buf = Buffer.from(b64, 'base64');
const out = path.join(__dirname, 'xlsx.full.min.js');
fs.writeFileSync(out, buf);
console.log('Rebuilt', out, '(' + buf.length + ' bytes from ' + files.length + ' parts)');
