import bcrypt from 'bcryptjs';
import fs from 'fs';
const lines = fs.readFileSync(0, 'utf8').trim().split(/\r?\n/);
for (const line of lines) {
if (!line) continue;
const [u, h] = line.split('|');
console.log(u, 'cliente:', await bcrypt.compare('cliente', h), 'cafe123:', await bcrypt.compare('cafe123', h));
}