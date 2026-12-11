import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { matches, parseTerms, pngMetadata } from './forbidden-lib.ts';

const root = process.cwd();
const local = join(root, '.forbidden-terms.local');
const source =
  process.env.FORBIDDEN_TERMS ??
  (existsSync(local) ? readFileSync(local, 'utf8') : '');
const excluded = new Set([
  '.git',
  'node_modules',
  'node_modules.pnpm-backup',
  '.pnpm-store',
  '.env',
  '.forbidden-terms.local',
]);
let checked = 0;
const failures: string[] = [];
const terms = parseTerms(source);

function scan(name: string, data: Buffer) {
  checked++;
  if (matches(name, terms))
    failures.push(`Nome de arquivo: entrada ${checked}`);
  if (name.toLowerCase().endsWith('.png')) {
    if (matches(pngMetadata(data), terms))
      failures.push(`Metadados PNG: entrada ${checked}`);
  } else if (!data.includes(0) && matches(data.toString('utf8'), terms)) {
    failures.push(`Conteúdo textual: entrada ${checked}`);
  }
}

function walk(directory: string) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const name = relative(root, path).replaceAll('\\', '/');
    if (
      excluded.has(entry.name) ||
      (entry.name.startsWith('.env.') && entry.name !== '.env.example') ||
      name.startsWith('.husky/_')
    )
      continue;
    if (matches(name, terms))
      failures.push(`Nome de caminho: entrada ${checked + 1}`);
    if (entry.isSymbolicLink() || lstatSync(path).isSymbolicLink())
      throw new Error(
        'Links simbólicos devem ser removidos antes da verificação.',
      );
    if (entry.isDirectory()) walk(path);
    else scan(name, readFileSync(path));
  }
}

try {
  walk(root);
  const git = (args: string[]) =>
    execFileSync('git', args, { cwd: root, maxBuffer: 256 * 1024 * 1024 });
  git(['rev-parse', '--git-dir']);
  if (
    spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: root })
      .status === 0
  ) {
    scan(
      'histórico de commits',
      git(['log', '--all', '--format=fuller', '--name-only']),
    );
    // Objetos históricos também são inspecionados: apagar um arquivo não apaga a violação.
    const objects = git(['rev-list', '--objects', '--all'])
      .toString('utf8')
      .trim()
      .split('\n');
    for (const line of objects) {
      const split = line.indexOf(' ');
      if (split < 0) continue;
      const oid = line.slice(0, split);
      const name = line.slice(split + 1);
      if (matches(name, terms)) failures.push('Nome de caminho histórico.');
      if (git(['cat-file', '-t', oid]).toString('utf8').trim() === 'blob')
        scan(name, git(['cat-file', 'blob', oid]));
    }
  }
  // Inspeciona o índice, inclusive conteúdo que difere da cópia de trabalho.
  for (const line of git(['ls-files', '--stage', '-z'])
    .toString('utf8')
    .split('\0')
    .filter(Boolean)) {
    const tab = line.indexOf('\t');
    const oid = line.slice(0, tab).split(' ')[1];
    if (oid) scan(line.slice(tab + 1), git(['cat-file', 'blob', oid]));
  }
  if (failures.length)
    throw new Error(
      `${failures.length} violações detectadas.\n${failures.join('\n')}`,
    );
  console.log(
    `Verificação aprovada: ${checked} arquivos/objetos; lista não divulgada.`,
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Falha na verificação.',
  );
  process.exitCode = 1;
}
