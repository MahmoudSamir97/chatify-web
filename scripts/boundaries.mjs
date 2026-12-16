import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import ts from 'typescript';

const layers = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const root = resolve('src');
const parts = (file) => relative(root, file).split('/');
const slice = (file) =>
  parts(file)
    .slice(0, parts(file)[0] === 'app' ? 1 : 2)
    .join('/');
function target(file, name) {
  const base = name.startsWith('@/')
    ? resolve(root, name.slice(2))
    : resolve(dirname(file), name);
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
    .map((ext) => base + ext)
    .find((f) => existsSync(f) && /\.[cm]?[jt]sx?$/.test(f));
}
const edges = new Map();
function reachable(file, goal, seen = new Set()) {
  if (file === goal) return true;
  if (!file || seen.has(file)) return false;
  seen.add(file);
  if (!edges.has(file)) {
    const imports = ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles;
    edges.set(file, imports.map((item) => target(file, item.fileName)).filter(Boolean));
  }
  return edges.get(file).some((next) => reachable(next, goal, seen));
}
export const boundaries = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const file = context.filename;
    function inspect(node) {
      const name = node.source?.value;
      if (typeof name !== 'string' || (!name.startsWith('.') && !name.startsWith('@/'))) return;
      const dest = target(file, name);
      if (!dest) return;
      const error = (message) => context.report({ node, message });
      const sourceLayer = layers.indexOf(parts(file)[0]);
      const destLayer = layers.indexOf(parts(dest)[0]);
      if (sourceLayer < 0 || destLayer < 0) error('Unknown layer');
      else if (slice(file) === slice(dest)) {
        if (!name.startsWith('.')) error('Use relative imports inside a slice');
        if (parts(dest).length === 3 && /\/index\.tsx?$/.test(dest) && sourceLayer !== 0)
          error('Do not import your own barrel');
      } else {
        if (destLayer <= sourceLayer) error('Upward and peer slice imports are forbidden');
        if (name !== '@/' + slice(dest)) error('Use the absolute public slice entry point');
      }
      if (reachable(dest, file)) error('Circular dependency');
    }
    return {
      ImportDeclaration: inspect,
      ExportNamedDeclaration: inspect,
      ExportAllDeclaration: inspect,
      ImportExpression: inspect,
    };
  },
};
