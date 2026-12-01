import { copyFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDirectory = path.join(projectRoot, 'www');
const webFileExtensions = new Set([
  '.css',
  '.html',
  '.ico',
  '.jpeg',
  '.jpg',
  '.js',
  '.json',
  '.png',
  '.svg',
  '.webp',
]);

await mkdir(webDirectory, { recursive: true });

const entries = await readdir(projectRoot, { withFileTypes: true });
const sourceFiles = entries.filter((entry) => (
  entry.isFile() && webFileExtensions.has(path.extname(entry.name).toLowerCase())
));

await Promise.all(sourceFiles.map((entry) => (
  copyFile(path.join(projectRoot, entry.name), path.join(webDirectory, entry.name))
)));

console.log(`Copied ${sourceFiles.length} web assets to ${path.relative(projectRoot, webDirectory)}.`);
