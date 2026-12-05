import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const androidWwwDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'www');
const MAX_WASM_BYTES = 10 * 1024 * 1024;

if (!fs.existsSync(distDir)) {
  console.error('[android:sync] dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

fs.rmSync(androidWwwDir, { recursive: true, force: true });
fs.mkdirSync(androidWwwDir, { recursive: true });

let fileCount = 0;
function copyFiltered(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyFiltered(srcPath, destPath);
    } else if (entry.isFile()) {
      const stat = fs.statSync(srcPath);
      if (entry.name.toLowerCase().endsWith('.wasm') && stat.size > MAX_WASM_BYTES) {
        continue;
      }
      fs.copyFileSync(srcPath, destPath);
      fileCount += 1;
    }
  }
}

copyFiltered(distDir, androidWwwDir);
console.log(`[android:sync] Synced ${fileCount} lean built web assets to android/app/src/main/assets/www/`);
