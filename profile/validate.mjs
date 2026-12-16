import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');

async function main() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (files.length === 0) {
    throw new Error('No SVG files found in profile/cards/');
  }

  let failures = 0;

  for (const file of files) {
    const filePath = path.join(CARDS_DIR, file);
    const svg = await fs.readFile(filePath, 'utf8');
    const issues = [];

    if (!svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
      issues.push('missing XML declaration');
    }
    if (!/<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) {
      issues.push('missing SVG namespace');
    }
    if (/<script\b/i.test(svg)) {
      issues.push('contains <script>');
    }
    if (/on\w+\s*=/i.test(svg)) {
      issues.push('contains inline event handler');
    }
    if (/https?:\/\/(?!www\.w3\.org)/i.test(svg)) {
      issues.push('contains external HTTP(S) reference');
    }
    if (!svg.includes('data:font/woff2;base64,')) {
      issues.push('missing embedded base64 woff2 font');
    }
    if (!svg.includes('@media (prefers-reduced-motion: reduce)')) {
      issues.push('missing prefers-reduced-motion rule');
    }

    // Rasterize with sharp/librsvg to verify strict XML/SVG parsing and valid dimensions.
    try {
      const meta = await sharp(Buffer.from(svg)).metadata();
      if (!meta.width || !meta.height) {
        issues.push('invalid rasterized dimensions');
      }
    } catch (err) {
      issues.push(`SVG parse/raster error: ${err.message}`);
    }

    if (issues.length > 0) {
      failures += 1;
      console.error(`FAIL ${file}: ${issues.join('; ')}`);
    } else {
      console.log(`OK   ${file}`);
    }
  }

  if (failures > 0) {
    throw new Error(`Validation failed for ${failures} SVG file(s).`);
  }
  console.log(`All ${files.length} SVG cards passed validation.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
