import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { discoverPages } from './discover.mjs';
import { runExtension } from './extension-runtime.mjs';
import { bundledSource, discoverExtensions, extensionId, installFiles, installZip, readManifest } from './extensions.mjs';

const { values } = parseArgs({ options: {
  project: { type: 'string', default: 'examples/next-host' },
  port: { type: 'string' },
  integrated: { type: 'boolean' },
  production: { type: 'boolean' },
}});
const project = resolve(values.project);
let port = Number(values.port ?? (values.integrated ? 3000 : 3100));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Choose a port from 1 to 65535.');
let host;
const dashboardPath = values.integrated ? '/reactive' : '';
let localHosts;
const stateDir = resolve('.reactive', 'dashboard');
const stateFile = join(stateDir, 'extensions.json');
const token = randomBytes(32).toString('hex');
const extensionRoot = resolve('extensions');
const bundled = readManifest(bundledSource);
const uploadScript = readFileSync(new URL('./upload.js', import.meta.url));

function loadState() {
  try {
    return JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

function updateExtension(id, action, source) {
  const state = loadState();
  const installed = state[project] ?? {};
  const discovered = discoverExtensions(extensionRoot);
  const extension = discovered.get(id);
  const current = Object.hasOwn(installed, id) ? installed[id] : extension && !source ? false : undefined;
  if (extension?.duplicate) throw new Error('Multiple folders claim this extension ID. Keep exactly one before changing its state.');
  if (action === 'activate') {
    if (!extension) throw new Error('The extension project is missing.');
    if (extension.hook === 'pages.filter' && Object.keys(installed).some(other =>
      other !== id && installed[other] === true && discovered.get(other)?.hook === 'pages.filter')) {
      throw new Error('Another extension already owns the Pages filter. Deactivate it first.');
    }
  }
  if (action === 'install' && (current === null || (current === 'deleted' && source) || (current === undefined && (source || id === bundled.id)))) {
    if (source) {
      installFiles(extensionRoot, source, readManifest(source));
    } else if (!extension && id === bundled.id) {
      installFiles(extensionRoot, bundledSource, bundled);
    }
    installed[id] = false;
  }
  else if (action === 'activate' && current === false) installed[id] = true;
  else if (action === 'deactivate' && current === true) installed[id] = false;
  else if (action === 'uninstall' && current === false) installed[id] = null;
  else if (action === 'delete' && (current === null || (current === undefined && id === bundled.id))) {
    if (id === bundled.id) installed[id] = 'deleted';
    else delete installed[id];
  }
  else return false;
  state[project] = installed;
  mkdirSync(stateDir, { recursive: true });
  const folder = extension?.directory ?? join(extensionRoot, id);
  const removeFolder = action === 'delete' && extension &&
    !Object.entries(state).some(([owner, entries]) => owner !== project && Object.hasOwn(entries, id) && entries[id] !== 'deleted');
  const removed = join(extensionRoot, '.removed-' + randomUUID());
  if (removeFolder) {
    if ([...discovered.values()].some(other => other.directory.startsWith(folder + sep))) {
      throw new Error('This folder contains another extension. Move the nested extension before deleting.');
    }
    renameSync(folder, removed);
  }
  const temporary = join(stateDir, randomUUID() + '.tmp');
  try {
    writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n');
    renameSync(temporary, stateFile);
  } catch (error) {
    if (removeFolder) renameSync(removed, folder);
    if (action === 'install' && source) rmSync(folder, { recursive: true, force: true });
    throw error;
  } finally {
    try { unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (removeFolder) rmSync(removed, { recursive: true, force: true });
  return true;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function shell(title, body) {
  return `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} | Reactive</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f5f6fa;color:#181c30;font:16px system-ui,sans-serif}
    .dashboard{display:grid;grid-template-columns:14rem minmax(0,1fr);min-height:100vh}
    .sidebar{background:#202442;color:white;padding:1.5rem 1rem}.sidebar strong{display:block;padding:0 .8rem;margin-bottom:1.5rem;font-size:1.25rem}
    nav{display:flex;flex-direction:column;gap:.4rem}nav a{color:white;text-decoration:none;padding:.55rem .8rem;border-radius:.4rem}
    nav a[aria-current]{background:#414978}main{width:100%;max-width:68rem;margin-inline:auto;padding:2rem 1.25rem}
    @media(max-width:40rem){.dashboard{grid-template-columns:8rem minmax(0,1fr)}.sidebar{padding:1rem .4rem}main{padding:1.25rem .75rem}}
    h1{margin:0 0 .5rem}h2{margin:.15rem 0 .4rem;font-size:1.15rem}p{line-height:1.5}
    .panel{background:white;border:1px solid #dce0ea;border-radius:.75rem;padding:1.25rem;margin:1rem 0}
    .table{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}
    th,td{padding:.8rem;border-bottom:1px solid #e3e5ed}button{background:#3042a0;color:white;border:0;border-radius:3px;padding:.35rem .6rem;font:inherit;font-size:.8125rem;cursor:pointer}
    .extension-list{background:white;border:1px solid #dce0ea;border-radius:.6rem}.extension-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:.75rem;padding:.65rem .85rem}.extension-row+.extension-row{border-top:1px solid #dce0ea}
    .extension-meta{display:flex;flex-wrap:wrap;gap:.2rem .8rem;color:#515772;font-size:.75rem;margin-top:.3rem}.extension-meta a{color:#3042a0}
    .extension-row h2{font-size:1rem;margin:0}.extension-row p{margin:.15rem 0 0;font-size:.85rem}.extension-row .status{font-size:.8rem}
    .install-form{margin:1.25rem 0 1rem;background:white;border:1px solid #dce0ea;border-radius:.6rem;overflow:hidden}
    .drop-zone{position:relative;display:flex;align-items:center;gap:.85rem;margin:.75rem;padding:1rem;border:1px dashed #a8b2d2;border-radius:3px;background:#f8f9fe;cursor:pointer;color:#26366e}
    .drop-zone:hover,.drop-zone:focus-within,.drop-zone[data-dragging]{border-color:#394ab0;background:#eef0ff}
    .drop-zone input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
    .upload-icon{display:grid;place-items:center;width:2rem;height:2rem;flex:none;border-radius:3px;background:#e9edff;font-size:1.2rem}
    .upload-copy{display:grid;gap:.2rem;min-width:0}.upload-copy strong{font-size:.9rem}.upload-copy small{color:#515772;overflow-wrap:anywhere}
    .upload-footer{display:flex;justify-content:flex-end;padding:0 .75rem .75rem}
    button:disabled{opacity:.5;cursor:default}
    @media(max-width:48rem){.extension-row{grid-template-columns:minmax(0,1fr)}}
    .route-filters{display:flex;align-items:end;flex-wrap:wrap;gap:.6rem}.route-filters label{display:grid;gap:.25rem;font-size:.85rem}.route-filters :is(input,select){font:inherit;border:1px solid #b9c0d4;border-radius:3px;padding:.35rem .5rem}.route-filters input{max-width:100%}.route-filters a{font-size:.85rem;color:#3042a0}
    .active-pill{justify-self:start;background:#e4f5ea;color:#176133;padding:.15rem .45rem;border-radius:999px;font-size:.75rem;font-weight:600}.install-form input[type=file]::file-selector-button{border-radius:3px}
    .actions{display:flex;flex-wrap:wrap;gap:.65rem}:is(.uninstall,.delete){background:white;color:#96283b;border:1px solid #dca7b0}
    a:focus-visible,button:focus-visible{outline:3px solid #8b80ff;outline-offset:3px}.status{color:#4d5674}
    </style><div class="dashboard"><header class="sidebar"><strong>Reactive</strong><nav aria-label="Dashboard">
    <a href="${dashboardPath}/pages" ${title === 'Pages' ? 'aria-current="page"' : ''}>Pages</a>
    <a href="${dashboardPath}/extensions" ${title === 'Extensions' ? 'aria-current="page"' : ''}>Extensions</a></nav></header>
    <main><h1>${title}</h1>${body}</main></div></html>`;
}

function extensionField(id, field) {
  if (!field || !/^[a-z][a-z0-9-]{0,31}$/.test(field.name) || typeof field.label !== 'string') return '';
  const name = escapeHtml(id + '.' + field.name);
  const label = escapeHtml(field.label);
  if (Array.isArray(field.options)) {
    const options = field.options.slice(0, 30).filter(option => option && typeof option.value === 'string' && typeof option.label === 'string');
    return `<label>${label}<select name="${name}">${options.map(option =>
      `<option value="${escapeHtml(option.value)}"${option.value === field.value ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}</select></label>`;
  }
  return `<label>${label}<input type="search" name="${name}" value="${escapeHtml(field.value ?? '')}" maxlength="120" placeholder="${escapeHtml(field.placeholder ?? '')}"></label>`;
}

async function pagesView(installed, params) {
  const pages = discoverPages(project);
  if (!pages.length) return '<p>No supported Next.js App Router pages found.</p>';
  const discovered = discoverExtensions(extensionRoot);
  let hasFilter = false;
  let visiblePages = pages;
  const panels = [];
  for (const id of Object.keys(installed).sort()) {
    const extension = discovered.get(id);
    if (!extension || extension.duplicate || installed[id] !== true) continue;
    const filter = extension.hook === 'pages.filter';
    if (filter && hasFilter) continue;
    if (filter) hasFilter = true;
    try {
      const query = Object.fromEntries([...params].filter(([key]) => key.startsWith(id + '.'))
        .map(([key, value]) => [key.slice(id.length + 1), value.slice(0, 120)]));
      const result = extension.hook ? await runExtension(extension, { pages, query }) : extension.contribution;
      if (!result || typeof result.text !== 'string') continue;
      if (filter && Array.isArray(result.rows)) {
        const selected = new Set(result.rows);
        visiblePages = pages.filter((_, index) => selected.has(index));
      }
      const fields = filter && Array.isArray(result.fields) ? result.fields.slice(0, 10)
        .map(field => extensionField(id, field)).join('') : '';
      const controls = fields ? `<form class="route-filters" action="${dashboardPath}/pages" method="get">
        ${fields}<button>Filter</button><a href="${dashboardPath}/pages">Clear filters</a></form>` : '';
      const detail = typeof result.detail === 'string' && result.detail ? `<p>${escapeHtml(result.detail)}</p>` : '';
      panels.push(`<aside class="panel"><strong>${escapeHtml(extension.name)}</strong><p>${escapeHtml(result.text)}</p>${controls}${detail}</aside>`);
    } catch (error) {
      console.error('Extension ' + id + ' failed:', error);
    }
  }
  const summary = panels.join('');
  const rows = visiblePages.map(page => `<tr><td><code>${escapeHtml(page.route)}</code></td>
    <td><code>${escapeHtml(page.source)}</code></td><td>${page.dynamic ? 'Dynamic pattern' : 'Static path'}</td><td>Read-only</td></tr>`).join('');
  return `${summary}<p>Reactive discovered these routes from your application files. Editing requires a supported content integration.</p>
    <div class="panel table"><table><thead><tr><th>Route</th><th>Source</th><th>Type</th><th>Editing</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No routes match these filters.</td></tr>'}</tbody></table></div>`;
}

function extensionsView(installed, error) {
  const discovered = discoverExtensions(extensionRoot);
  const cards = [...new Set([bundled.id, ...discovered.keys(), ...Object.keys(installed)])]
    .filter(id => installed[id] !== 'deleted').map(id => {
    const extension = discovered.get(id) ?? (id === bundled.id ? bundled : {
      name: id, description: 'Extension project folder or manifest unavailable.',
    });
    const active = installed[id] === true;
    const available = installed[id] === null || (id === bundled.id && !discovered.has(id) && !Object.hasOwn(installed, id));
    const actions = extension.duplicate ? [] : available ? ['install', 'delete'] : active ? ['deactivate'] :
      discovered.has(id) ? ['activate', 'uninstall'] : ['uninstall'];
    const forms = actions.map(action => `<form action="${dashboardPath}/extensions/${id}/${action}" method="post">
      <input type="hidden" name="token" value="${token}">
      <button class="${action}" aria-label="${action} ${escapeHtml(extension.name)}">${action[0].toUpperCase() + action.slice(1)}</button></form>`).join('');
    const { version, author, license, homepage, repository } = extension;
    const link = (href, label) => `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
    const metadata = [
      version && `<span>v${escapeHtml(version)}</span>`,
      author && `<span>By ${author.url ? link(author.url, author.name) : escapeHtml(author.name)}</span>`,
      license && `<span>${escapeHtml(license)}</span>`,
      homepage && link(homepage, 'Homepage'),
      repository && link(repository, 'Source'),
    ].filter(Boolean).join('');
    return `<article class="extension-row"><div><h2>${escapeHtml(extension.name)}</h2><p>${escapeHtml(extension.description)}</p>${metadata ? `<div class="extension-meta">${metadata}</div>` : ''}</div>
      <div>${extension.duplicate ? '<span class="status">Duplicate ID</span>' : active ? '<span class="active-pill">Active</span>' : ''}</div>
      <div class="actions">${forms}</div></article>`;
  }).join('');
  return `<script src="${dashboardPath}/extensions/upload.js" defer></script>
    <form class="install-form" action="${dashboardPath}/extensions/import" method="post" enctype="multipart/form-data">
    <input type="hidden" name="token" value="${token}">
    <label class="drop-zone" for="extension-zip">
      <span class="upload-icon" aria-hidden="true">&#8593;</span>
      <span class="upload-copy"><strong>Drop an extension ZIP here or browse</strong>
      <small id="upload-detail" aria-live="polite">ZIP files up to 50 MB</small></span>
      <input id="extension-zip" name="zip" type="file" accept=".zip,application/zip" aria-describedby="upload-detail" required>
    </label>
    <div class="upload-footer"><button>Install extension</button></div>
  </form>${error ? `<p role="alert">${escapeHtml(error)}</p>` : ''}<div class="extension-list">${cards}</div>`;
}

let handleNext;
let ready = false;
const server = createServer(async (request, response) => {
  if (!ready) return response.writeHead(503).end('Reactive is starting.');
  if (!localHosts.has(request.headers.host)) return response.writeHead(403).end('Use http://' + host);
  const pathname = request.url.split('?')[0];
  if (handleNext && pathname !== dashboardPath && !pathname.startsWith(dashboardPath + '/')) {
    try {
      await handleNext(request, response);
    } catch (error) {
      console.error(error);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    }
    return;
  }
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");

  try {
    const path = pathname.slice(dashboardPath.length) || '/';
    if (request.method === 'GET' && path === '/extensions/upload.js') {
      return response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(uploadScript);
    }
    if (request.method === 'GET' && path === '/') return response.writeHead(303, { Location: dashboardPath + '/pages' }).end();
    if (request.method === 'GET' && (path === '/pages' || path === '/extensions')) {
      const installed = loadState()[project] ?? {};
      const isPages = path === '/pages';
      const html = shell(isPages ? 'Pages' : 'Extensions', isPages ? await pagesView(installed, new URLSearchParams(request.url.split('?').slice(1).join('?'))) : extensionsView(installed));
      return response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    }
    const match = /^\/extensions\/([a-z][a-z0-9-]{0,62})\/(install|activate|deactivate|uninstall|delete)$/.exec(path);
    const importing = path === '/extensions/import';
    if (request.method === 'POST' && (importing || match)) {
      if (request.headers.origin !== 'http://' + request.headers.host) return response.writeHead(403).end('Invalid origin');
      const fileLimit = 50 * 1024 * 1024;
      const maxBytes = importing ? fileLimit + 8192 : 8192;
      const chunks = [];
      let size = 0;
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > maxBytes) {
          request.resume();
          return response.writeHead(413).end('Upload is too large.');
        }
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      try {
        const fields = importing
          ? await new Response(body, { headers: { 'Content-Type': request.headers['content-type'] ?? '' } }).formData()
          : new URLSearchParams(body.toString('utf8'));
        if (fields.get('token') !== token) return response.writeHead(403).end('Invalid form token');
        if (importing) {
          const file = fields.get('zip');
          if (!(file instanceof File) || !/\.zip$/i.test(file.name)) throw new Error('Choose a ZIP file.');
          if (file.size > fileLimit) throw new Error('Choose a ZIP no larger than 50 MB.');
          await installZip(extensionRoot, Buffer.from(await file.arrayBuffer()), (id, source) => {
            if (!updateExtension(id, 'install', source)) throw new Error('This extension is already installed.');
          });
          return response.writeHead(303, { Location: dashboardPath + '/extensions' }).end();
        }
        const installed = loadState()[project] ?? {};
        if (!extensionId.test(match[1]) || (match[1] !== bundled.id &&
            !Object.hasOwn(installed, match[1]) && !discoverExtensions(extensionRoot).has(match[1]))) {
          return response.writeHead(404).end('Extension not found');
        }
      } catch (error) {
        const message = error.code === 'ENOENT' ? 'The ZIP must contain a marked extension manifest and its entry file.' : error.message;
        return response.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(shell('Extensions', extensionsView(loadState()[project] ?? {}, message)));
      }
      try {
        if (!updateExtension(match[1], match[2])) return response.writeHead(409).end('Extension state changed. Reload Extensions.');
      } catch (error) {
        return response.writeHead(409, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(shell('Extensions', extensionsView(loadState()[project] ?? {}, error.message)));
      }
      return response.writeHead(303, { Location: dashboardPath + '/extensions' }).end();
    }
    response.writeHead(404).end('Not found');
  } catch (error) {
    console.error(error);
    response.writeHead(500).end('Reactive could not complete this request. Check the dashboard terminal.');
  }
});
if (values.integrated) {
  if (discoverPages(project).some(({ route }) => route === dashboardPath || route.startsWith(dashboardPath + '/'))) {
    throw new Error('The selected app already has pages under /reactive. Use the standalone dashboard for this project.');
  }

}

function listen(target) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(target, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
}

try {
  try {
    await listen(port);
  } catch (error) {
    if (values.port !== undefined || !['EACCES', 'EADDRINUSE'].includes(error.code)) throw error;
    console.log('Port ' + port + ' is unavailable. Selecting a free local port.');
    await listen(0);
    port = server.address().port;
  }
  host = '127.0.0.1:' + port;
  localHosts = new Set([host, 'localhost:' + port]);

  if (values.integrated) {
    const dev = !values.production;
    process.env.NODE_ENV ??= dev ? 'development' : 'production';
    const requireFromProject = createRequire(join(project, 'package.json'));
    const next = requireFromProject('next');
    const app = next({ dir: project, dev, hostname: '127.0.0.1', port, httpServer: server });
    await app.prepare();
    handleNext = app.getRequestHandler();
  }

  if (Object.values(loadState()).some(entries => typeof entries[bundled.id] === 'boolean') &&
      !existsSync(join(extensionRoot, bundled.id))) installFiles(extensionRoot, bundledSource, bundled);
  ready = true;
  if (handleNext) console.log('Next.js app at http://' + host);
  console.log('Reactive dashboard at http://' + host + dashboardPath);
} catch (error) {
  server.close();
  console.error('Reactive could not start: ' + error.message);
  process.exitCode = 1;
}
