import { cpSync, createWriteStream, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import yauzl from 'yauzl';

export const extensionId = /^[a-z][a-z0-9-]{0,62}$/;
const reserved = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/;
export const bundledSource = fileURLToPath(new URL('./catalog/route-summary/', import.meta.url));

function readJson(file) {
  const info = lstatSync(file);
  if (!info.isFile() || info.size > 16384) throw new Error('Use a regular JSON file up to 16 KB.');
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function markedManifest(file) {
  try {
    const json = readJson(file);
    return json?.type === 'reactive-extension' ? json : undefined;
  } catch {
    return undefined;
  }
}

export function readManifest(directory) {
  const candidates = readdirSync(directory, { withFileTypes: true })
    .filter(file => file.isFile() && /\.json$/i.test(file.name))
    .map(file => markedManifest(join(directory, file.name)))
    .filter(Boolean);
  if (candidates.length !== 1) throw new Error('Include exactly one top-level JSON manifest with type "reactive-extension".');
  const manifest = candidates[0];
  const { id, name, description, entry, hooks, manifestVersion, version, author, license, homepage, repository } = manifest;
  if (manifestVersion !== 1) throw new Error('This extension requires manifestVersion 1.');
  const parts = typeof entry === 'string' ? entry.split('/') : [];
  if (!parts.length || parts.length > 24 || !/\.(?:json|mjs)$/i.test(parts.at(-1)) ||
      parts.some(part => !/^[A-Za-z0-9_.-]+$/.test(part) || part === '.' || part === '..' ||
        /\.$/.test(part) || reserved.test(part.split('.')[0].toLowerCase()))) {
    throw new Error('Use a relative .json or .mjs entry file inside the extension.');
  }
  let target = directory;
  for (const part of parts.slice(0, -1)) {
    target = join(target, part);
    if (!lstatSync(target, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error('The extension entry directory is missing or invalid.');
    }
  }
  const entryPath = join(target, parts.at(-1));
  if (!lstatSync(entryPath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('The extension entry must be a regular file inside the extension.');
  }
  const executable = /\.mjs$/i.test(entry);
  if (executable && (!Array.isArray(hooks) || hooks.length !== 1 || !['pages.filter', 'pages.panel'].includes(hooks[0]))) {
    throw new Error('Declare one supported hook in hooks: pages.filter or pages.panel.');
  }
  const contribution = executable ? undefined : readJson(entryPath)?.contribution;
  const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  if (typeof id !== 'string' || !extensionId.test(id) || reserved.test(id) ||
      !isText(name, 80) || !isText(description, 300) ||
      (!executable && !(contribution?.type === 'pages-notice' && isText(contribution.text, 500)))) {
    throw new Error('Invalid extension manifest. Supply an id, name, description, and a supported contribution.');
  }
  if (version !== undefined && (!isText(version, 100) ||
      !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(version))) {
    throw new Error('Use a version such as 1.2.0 or 1.2.0-beta.1.');
  }
  if (author !== undefined && !isText(author, 100) && !isText(author?.name, 100)) {
    throw new Error('Use an author name or an author object with a name.');
  }
  if (license !== undefined && !isText(license, 100)) throw new Error('Use a license label such as Apache-2.0.');
  function optionalLink(value, field) {
    if (value === undefined) return undefined;
    if (isText(value, 2048)) {
      const url = URL.parse(value);
      if (url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    }
    throw new Error(field + ' must be an HTTP or HTTPS URL.');
  }
  return {
    id, name, description, contribution, entry, entryPath, hook: executable ? hooks[0] : undefined, manifestVersion, version, license,
    author: typeof author === 'string' ? { name: author } : author === undefined ? undefined :
      { name: author.name, url: optionalLink(author.url, 'Author link') },
    homepage: optionalLink(homepage, 'Homepage'),
    repository: optionalLink(repository, 'Repository'),
  };
}

export function installFiles(root, source, manifest) {
  mkdirSync(root, { recursive: true });
  if (lstatSync(root).isSymbolicLink()) throw new Error('The extensions directory must be a regular directory.');
  const destination = join(root, manifest.id);
  if (existsSync(destination)) throw new Error('An extension folder already exists for this ID.');
  const from = realpathSync(source);
  const relationship = relative(from, realpathSync(root));
  if (!relationship || (!isAbsolute(relationship) && !/^\.\.(?:[/\\]|$)/.test(relationship))) {
    throw new Error('Choose a extension folder outside the parent of the extensions directory.');
  }
  const staged = join(root, '.install-' + randomUUID());
  try {
    cpSync(from, staged, {
      recursive: true,
      filter(path) {
        const name = path.split(/[/\\]/).at(-1);
        if (['.git', 'node_modules', '.env'].includes(name.toLowerCase()) || name.toLowerCase().startsWith('.env.')) return false;
        const entry = lstatSync(path);
        if (!entry.isDirectory() && !entry.isFile()) throw new Error('Extension projects must contain regular files and directories only.');
        return true;
      },
    });
    if (readManifest(staged).id !== manifest.id) throw new Error('The extension ID changed during installation.');
    renameSync(staged, destination);
  } finally {
    rmSync(staged, { recursive: true, force: true });
  }
}

export function discoverExtensions(root) {
  const found = new Map();
  if (!existsSync(root)) return found;
  if (lstatSync(root).isSymbolicLink()) throw new Error('The extensions directory must be a regular directory.');
  function scan(parent, depth) {
    for (const entry of readdirSync(parent, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const directory = join(parent, entry.name);
      let manifest;
      try { manifest = readManifest(directory); } catch {}
      if (manifest) {
        const previous = found.get(manifest.id);
        found.set(manifest.id, previous ? { ...previous, duplicate: true } : { ...manifest, directory });
      }
      if (depth < 3) scan(directory, depth + 1);
    }
  }
  scan(root, 1);
  return found;
}

export async function installZip(root, bytes, register) {
  mkdirSync(root, { recursive: true });
  if (lstatSync(root).isSymbolicLink()) throw new Error('The extensions directory must be a regular directory.');
  const staged = join(root, '.upload-' + randomUUID());
  mkdirSync(staged);
  try {
    const zip = await new Promise((resolve, reject) => {
      yauzl.fromBuffer(bytes, { lazyEntries: true, strictFileNames: true, validateEntrySizes: true },
        (error, file) => error ? reject(error) : resolve(file));
    });
    try {
      await new Promise((resolve, reject) => {
        const seen = new Set();
        let total = 0;
        let manifests = 0;
        zip.on('error', reject);
        zip.on('end', resolve);
        zip.on('entry', async entry => {
          try {
            const directory = entry.fileName.endsWith('/');
            const parts = entry.fileName.replace(/\/$/, '').split('/');
            const kind = (entry.externalFileAttributes >>> 16) & 0o170000;
            if (parts.length > 24 || parts.some(part => !part || part === '.' || part === '..' ||
                /[<>:"|?*\\\x00-\x1f]|[. ]$/.test(part) || reserved.test(part.split('.')[0].toLowerCase())) ||
                (kind && kind !== 0o100000 && kind !== 0o040000)) throw new Error('Unsafe ZIP entry.');
            const key = parts.join('/').toLowerCase();
            total += entry.uncompressedSize;
            if (seen.has(key) || seen.size >= 500 || total > 100 * 1024 * 1024) throw new Error('ZIP exceeds extraction limits or contains duplicate paths.');
            seen.add(key);
            const target = join(staged, ...parts);
            if (directory) mkdirSync(target, { recursive: true });
            else {
              mkdirSync(dirname(target), { recursive: true });
              const stream = await new Promise((resolve, reject) => {
                zip.openReadStream(entry, (error, value) => error ? reject(error) : resolve(value));
              });
              await pipeline(stream, createWriteStream(target, { flags: 'wx' }));
              if (/\.json$/i.test(target) && markedManifest(target) && ++manifests > 1) {
                throw new Error('Upload one extension per ZIP.');
              }
            }
            zip.readEntry();
          } catch (error) { reject(error); }
        });
        zip.readEntry();
      });
    } finally { zip.close(); }
    const items = readdirSync(staged, { withFileTypes: true });
    const source = items.length === 1 && items[0].isDirectory() ? join(staged, items[0].name) : staged;
    const manifest = readManifest(source);
    if (discoverExtensions(root).has(manifest.id)) throw new Error('An extension with this ID already exists.');
    register(manifest.id, source);
  } finally { rmSync(staged, { recursive: true, force: true }); }
}
