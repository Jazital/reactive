import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const pageFile = /^page\.(?:js|jsx|ts|tsx)$/;
const routeGroup = /^\([^()]+\)$/;

export function discoverPages(project) {
  const app = ['app', 'src/app'].map(path => join(project, path))
    .find(path => statSync(path, { throwIfNoEntry: false })?.isDirectory());
  if (!app) return [];

  const pages = [];
  function scan(directory, segments) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isFile() && pageFile.test(entry.name)) {
        pages.push({
          route: '/' + segments.join('/'),
          source: relative(project, path).split(sep).join('/'),
          dynamic: segments.some(segment => segment.startsWith('[')),
        });
      }
      if (entry.isDirectory() && !/^(?:_|@|\(\.|\(\.\.\))/.test(entry.name)) {
        const segment = entry.name.replace(/^%5f/i, '_');
        scan(path, routeGroup.test(segment) ? segments : [...segments, segment]);
      }
    }
  }
  scan(app, []);
  return pages.sort((a, b) => a.route.localeCompare(b.route) || a.source.localeCompare(b.source));
}
