import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'https://restaurantbasic.vercel.app';
const MESAS = parseInt(process.env.MESAS || '10', 10);

const outDir = path.resolve('qrs');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

console.log(`Generando ${MESAS} QRs apuntando a ${BASE_URL}\n`);

for (let i = 1; i <= MESAS; i++) {
  const url = `${BASE_URL}/?mesa=${i}`;
  const file = path.join(outDir, `mesa-${i}.png`);
  await QRCode.toFile(file, url, { width: 800, margin: 2 });
  console.log(`✓ mesa-${i}.png  →  ${url}`);
}

console.log(`\nListo. Archivos en: ${outDir}`);