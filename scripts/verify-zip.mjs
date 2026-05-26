import fs from 'node:fs';
import path from 'node:path';

const zipPath = path.resolve('../../Obsidion-source.zip');
const buf = fs.readFileSync(zipPath);
let offset = 0;
const entries = [];
while (offset < buf.length - 4) {
  const sig = buf.readUInt32LE(offset);
  if (sig !== 0x04034b50) break;
  const comp = buf.readUInt16LE(offset + 8);
  const nameLen = buf.readUInt16LE(offset + 26);
  const extraLen = buf.readUInt16LE(offset + 28);
  const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString('utf8');
  const dataLen = buf.readUInt32LE(offset + 18);
  entries.push(name);
  offset = offset + 30 + nameLen + extraLen + dataLen;
}
console.log('entries:', entries.length);
console.log('sample:', entries.slice(0, 15).join('\n'));
const bad = entries.filter((n) => n.includes('node_modules') || n.startsWith('apps/desktop/out/'));
console.log('node_modules/out hits:', bad.length);
if (bad.length) console.log(bad.slice(0, 5).join('\n'));
console.log('size MB:', (buf.length / 1024 / 1024).toFixed(2));
