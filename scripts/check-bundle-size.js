#!/usr/bin/env node

import { readFileSync, readdirSync } from 'fs';
import { gzipSync } from 'zlib';
import { join } from 'path';

const MAX_GZIPPED_SIZE_KB = 25; // Alert if gzipped source exceeds this (unminified)
const MAX_INDIVIDUAL_MODULE_KB = 6; // Alert if any module exceeds this (unminified)

console.log('📦 Bundle Size Check\n');

// Read all source files
const srcDir = 'src';
const files = readdirSync(srcDir).filter(f => f.endsWith('.js'));

let totalSize = 0;
let totalGzipped = 0;
const moduleSizes = [];

// Calculate size for each module
files.forEach(file => {
  const content = readFileSync(join(srcDir, file), 'utf8');
  const size = Buffer.byteLength(content);
  const gzipped = gzipSync(content).length;
  const gzippedKB = (gzipped / 1024).toFixed(2);

  totalSize += size;
  totalGzipped += gzipped;
  moduleSizes.push({ file, size, gzipped, gzippedKB });

  const status = gzipped > (MAX_INDIVIDUAL_MODULE_KB * 1024) ? '⚠️ ' : '✅';
  console.log(`${status} ${file.padEnd(30)} ${gzippedKB.padStart(6)} KB (gzipped)`);
});

console.log('─'.repeat(50));

const totalKB = (totalSize / 1024).toFixed(2);
const totalGzippedKB = (totalGzipped / 1024).toFixed(2);

console.log(`Total Size:                     ${totalKB.padStart(6)} KB`);
console.log(`Total Gzipped:                  ${totalGzippedKB.padStart(6)} KB`);

// Check thresholds
console.log('');
if (totalGzipped / 1024 > MAX_GZIPPED_SIZE_KB) {
  console.error(`❌ FAILED: Bundle size (${totalGzippedKB} KB) exceeds maximum (${MAX_GZIPPED_SIZE_KB} KB)`);
  process.exit(1);
}

const oversizedModules = moduleSizes.filter(m => m.gzipped > MAX_INDIVIDUAL_MODULE_KB * 1024);
if (oversizedModules.length > 0) {
  console.warn(`⚠️  WARNING: ${oversizedModules.length} module(s) exceed ${MAX_INDIVIDUAL_MODULE_KB} KB:`);
  oversizedModules.forEach(m => {
    console.warn(`   - ${m.file}: ${m.gzippedKB} KB`);
  });
}

console.log(`✅ Bundle size check passed!`);
console.log(`   Total: ${totalGzippedKB} KB gzipped (limit: ${MAX_GZIPPED_SIZE_KB} KB)\n`);
