import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const STAGE_ORDER = [
  'architecture',
  'development',
  'testing',
  'deployment',
  'operations',
  'backlog',
  'notes',
];

export const STAGE_LABELS = {
  architecture: 'Architecture',
  development: 'Development',
  testing: 'Testing',
  deployment: 'Deployment',
  operations: 'Operations',
  backlog: 'Backlog',
  notes: 'Notes',
};

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  '.kilo',
  '.kilocode',
  'dist',
  'build',
  'out',
  'coverage',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.turbo',
  '.cache',
  'data',
  'vendor',
  'target',
  '__pycache__',
  '.venv',
  'venv',
  'public/vault_assets',
]);

const IGNORED_FILE_NAMES = new Set([
  'package-lock.json',
  'npm-shrinkwrap.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lock',
  'bun.lockb',
]);

const CODE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.py',
  '.rb',
  '.go',
  '.rs',
  '.java',
  '.kt',
  '.swift',
  '.php',
  '.cs',
  '.sql',
  '.css',
  '.scss',
  '.html',
  '.vue',
  '.svelte',
]);

const GENERIC_PACKAGE_NAMES = new Set([
  'app',
  'application',
  'backend',
  'example',
  'frontend',
  'my-app',
  'my-project',
  'node-app',
  'project',
  'react-app',
  'react-example',
  'starter',
  'template',
  'untitled',
  'vite-react',
  'web',
]);

function readText(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function readJson(filePath) {
  const text = readText(filePath);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function exists(filePath) {
  try {
    fs.accessSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function isDirectory(filePath) {
  try {
    return fs.statSync(filePath).isDirectory();
  } catch {
    return false;
  }
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function uniqSorted(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function humanize(value) {
  return String(value || '')
    .replace(/^@[^/]+\//, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '') || 'untitled';
}

function isGenericPackageName(value) {
  const name = String(value || '').toLowerCase();
  if (!name) return true;
  if (GENERIC_PACKAGE_NAMES.has(name)) return true;
  return /^(my|react|vite|next|node|npm)-/.test(name);
}

function walkFiles(root, options = {}) {
  const {
    maxFiles = 5000,
    maxDepth = 10,
    includeExtensions = null,
    includeNames = null,
  } = options;
  const files = [];
  const stack = [{ dir: root, depth: 0 }];

  while (stack.length > 0 && files.length < maxFiles) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (files.length >= maxFiles) break;
      const absolute = path.join(current.dir, entry.name);
      const relative = path.relative(root, absolute).split(path.sep).join('/');

      if (entry.isDirectory()) {
        if (current.depth >= maxDepth) continue;
        if (IGNORED_DIRS.has(entry.name)) continue;
        if (relative === 'public/vault_assets') continue;
        if (entry.name.startsWith('.') && entry.name !== '.github') continue;
        stack.push({ dir: absolute, depth: current.depth + 1 });
        continue;
      }

      if (!entry.isFile()) continue;
      if (IGNORED_FILE_NAMES.has(entry.name)) continue;
      if (entry.name.startsWith('.') && !entry.name.startsWith('.env.') && entry.name !== '.nvmrc') continue;

      const extension = path.extname(entry.name).toLowerCase();
      if (includeExtensions && !includeExtensions.has(extension) && !(includeNames && includeNames.has(entry.name))) {
        continue;
      }
      if (!includeExtensions && includeNames && !includeNames.has(entry.name)) {
        continue;
      }
      files.push({ absolute, relative, extension, name: entry.name });
    }
  }

  return files;
}

function listTopLevel(root) {
  const entries = [];
  try {
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name) && entry.name !== 'data') continue;
      if (entry.name.startsWith('.') && entry.name !== '.github' && entry.name !== '.env.example') continue;
      if (entry.name === 'node_modules') continue;
      entries.push({
        name: entry.name,
        type: entry.isDirectory() ? 'directory' : 'file',
      });
    }
  } catch {
    return entries;
  }
  return entries.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function sanitizeRemote(remote) {
  if (!remote) return '';
  try {
    const url = new URL(remote);
    if (url.username || url.password) {
      url.username = '[redacted]';
      url.password = '';
    }
    return url.toString().replace(/\/$/, '');
  } catch {
    return String(remote).replace(/\/\/[^/@]+@/, '//[redacted]@');
  }
}

function readGit(root) {
  const run = (args) => {
    try {
      return execFileSync('git', ['-C', root, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 5000,
      }).trim();
    } catch {
      return '';
    }
  };

  const branch = run(['rev-parse', '--abbrev-ref', 'HEAD']);
  const commit = run(['rev-parse', '--short', 'HEAD']);
  const commitDate = run(['log', '-1', '--format=%cI']);
  const remote = sanitizeRemote(run(['remote', 'get-url', 'origin']));
  const status = run(['status', '--porcelain']);

  return {
    branch: branch || null,
    commit: commit || null,
    commitDate: commitDate || null,
    remote: remote || null,
    dirty: Boolean(status),
  };
}

function parseReadme(text) {
  if (!text) {
    return { title: '', intro: '', headings: [], mermaidBlocks: 0 };
  }
  const lines = text.split(/\r?\n/);
  const titleLine = lines.find((line) => /^#\s+\S/.test(line.trim()));
  const title = titleLine ? titleLine.trim().replace(/^#\s+/, '').trim() : '';
  const headings = lines
    .filter((line) => /^##\s+\S/.test(line.trim()))
    .map((line) => line.trim().replace(/^##\s+/, '').trim())
    .slice(0, 40);

  let intro = '';
  let seenTitle = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^#\s+/.test(trimmed)) {
      seenTitle = true;
      continue;
    }
    if (!seenTitle) continue;
    if (trimmed.startsWith('#') || trimmed.startsWith('---') || trimmed.startsWith('[![') || trimmed.startsWith('![')) continue;
    if (trimmed.startsWith('|') || trimmed.startsWith('```') || trimmed.startsWith('<!--')) continue;
    intro = trimmed
      .replace(/^>\s*/, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`]/g, '')
      .trim();
    if (intro) break;
  }

  const mermaidBlocks = (text.match(/```mermaid\b/g) || []).length;
  return { title, intro, headings, mermaidBlocks };
}

function parseRequirements(root) {
  const names = [];
  for (const fileName of ['requirements.txt', 'requirements-dev.txt', 'dev-requirements.txt']) {
    const text = readText(path.join(root, fileName));
    if (!text) continue;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('-')) continue;
      const name = trimmed.split(/[<>=!~[\] ;]/)[0].trim().toLowerCase();
      if (name) names.push(name);
    }
  }
  return uniqSorted(names);
}

function parsePyproject(root) {
  const text = readText(path.join(root, 'pyproject.toml'));
  if (!text) return [];
  const dependenciesBlock = text.match(/dependencies\s*=\s*\[([\s\S]*?)\]/);
  if (!dependenciesBlock) return [];
  const names = [];
  for (const match of dependenciesBlock[1].matchAll(/["']([A-Za-z0-9_.-]+)/g)) {
    names.push(match[1].toLowerCase());
  }
  return uniqSorted(names);
}

function detectStack(root, pkg, requirements, pyprojectDependencies, codeFiles) {
  const dependencies = {
    ...(pkg?.dependencies || {}),
    ...(pkg?.devDependencies || {}),
  };
  const dependencyNames = Object.keys(dependencies).map((name) => name.toLowerCase());
  const hasDependency = (name) => dependencyNames.includes(name);
  const hasAnyDependency = (names) => names.some(hasDependency);
  const pythonDependencies = new Set([...requirements, ...pyprojectDependencies]);

  const languages = [];
  const frameworks = [];
  const database = [];
  const platforms = [];
  const tooling = [];
  const testFrameworks = [];

  const extensions = new Set(codeFiles.map((file) => file.extension));
  if (extensions.has('.ts') || extensions.has('.tsx') || exists(path.join(root, 'tsconfig.json'))) languages.push('TypeScript');
  if (extensions.has('.js') || extensions.has('.jsx') || extensions.has('.mjs') || extensions.has('.cjs')) languages.push('JavaScript');
  if (extensions.has('.py') || pythonDependencies.size > 0) languages.push('Python');
  if (extensions.has('.sql')) languages.push('SQL');
  if (extensions.has('.css') || extensions.has('.scss')) languages.push('CSS');
  if (extensions.has('.html')) languages.push('HTML');
  if (extensions.has('.go')) languages.push('Go');
  if (extensions.has('.rs')) languages.push('Rust');
  if (extensions.has('.rb')) languages.push('Ruby');

  if (hasDependency('react') || hasDependency('react-dom')) frameworks.push('React');
  if (hasDependency('react-native') || hasDependency('expo')) platforms.push('React Native');
  if (hasDependency('next')) frameworks.push('Next.js');
  if (hasDependency('vue')) frameworks.push('Vue');
  if (hasDependency('svelte')) frameworks.push('Svelte');
  if (hasDependency('express')) frameworks.push('Express');
  if (hasDependency('fastify')) frameworks.push('Fastify');
  if (hasDependency('koa')) frameworks.push('Koa');
  if (hasDependency('@nestjs/core')) frameworks.push('NestJS');
  if (hasDependency('vite')) tooling.push('Vite');
  if (hasDependency('tailwindcss') || hasDependency('@tailwindcss/vite')) tooling.push('Tailwind CSS');
  if (hasDependency('esbuild')) tooling.push('esbuild');
  if (hasDependency('tsx')) tooling.push('tsx');
  if (hasDependency('typescript')) tooling.push('TypeScript compiler');
  if (hasDependency('@capacitor/core') || hasDependency('@capacitor/android')) platforms.push('Capacitor');
  if (exists(path.join(root, 'capacitor.config.json')) || exists(path.join(root, 'capacitor.config.ts'))) platforms.push('Capacitor');
  if (exists(path.join(root, 'android'))) platforms.push('Android');
  if (exists(path.join(root, 'ios'))) platforms.push('iOS');
  if (exists(path.join(root, 'Dockerfile')) || walkFiles(root, { maxFiles: 20, maxDepth: 2, includeNames: new Set(['Dockerfile']) }).length > 0) tooling.push('Docker');
  if (exists(path.join(root, '.github', 'workflows'))) tooling.push('GitHub Actions');

  if (hasDependency('better-sqlite3') || hasDependency('sqlite3') || extensions.has('.sql')) database.push('SQLite');
  if (hasDependency('pg') || hasDependency('postgres')) database.push('PostgreSQL');
  if (hasDependency('mysql') || hasDependency('mysql2')) database.push('MySQL');
  if (hasDependency('mongodb') || hasDependency('mongoose')) database.push('MongoDB');
  if (hasDependency('prisma') || hasDependency('@prisma/client')) database.push('Prisma');
  if (hasDependency('drizzle-orm')) database.push('Drizzle ORM');

  if (hasAnyDependency(['vitest', 'jest', 'mocha', 'ava'])) {
    if (hasDependency('vitest')) testFrameworks.push('Vitest');
    if (hasDependency('jest')) testFrameworks.push('Jest');
    if (hasDependency('mocha')) testFrameworks.push('Mocha');
    if (hasDependency('ava')) testFrameworks.push('AVA');
  }
  const testScript = String(pkg?.scripts?.test || '');
  if (/\bnode\s+--test\b|\btsx\s+--test\b|\bnode:test\b/.test(testScript)) testFrameworks.push('node:test');
  if (pythonDependencies.has('pytest') || exists(path.join(root, 'pytest.ini'))) testFrameworks.push('pytest');
  if (pythonDependencies.has('flask')) frameworks.push('Flask');
  if (pythonDependencies.has('django')) frameworks.push('Django');
  if (pythonDependencies.has('fastapi')) frameworks.push('FastAPI');
  if (pythonDependencies.has('sqlalchemy') || pythonDependencies.has('flask-sqlalchemy')) database.push('SQLAlchemy');
  if (pythonDependencies.has('pytest')) tooling.push('pytest');

  return {
    languages: uniqSorted(languages),
    frameworks: uniqSorted(frameworks),
    database: uniqSorted(database),
    platforms: uniqSorted(platforms),
    tooling: uniqSorted(tooling),
    testFrameworks: uniqSorted(testFrameworks),
    runtimeDependencies: uniqSorted(Object.keys(pkg?.dependencies || {})),
    devDependencies: uniqSorted(Object.keys(pkg?.devDependencies || {})),
  };
}

function detectRoutes(root, codeFiles) {
  const candidates = codeFiles.filter((file) => {
    const relative = file.relative.toLowerCase();
    return (
      /(^|\/)(server|app|main|routes?|controllers?|api)\.[a-z]+$/.test(relative) ||
      relative.includes('/routes/') ||
      relative.includes('/controllers/') ||
      relative.includes('/api/')
    );
  });

  const routes = [];
  const seen = new Set();
  for (const file of candidates.slice(0, 200)) {
    const text = readText(file.absolute);
    if (!text) continue;

    for (const match of text.matchAll(/(?:app|router|server)\.(get|post|put|patch|delete|all)\(\s*['"`]([^'"`]+)['"`]/g)) {
      const key = `${match[1].toUpperCase()} ${match[2]} ${file.relative}`;
      if (seen.has(key)) continue;
      seen.add(key);
      routes.push({ method: match[1].toUpperCase(), path: match[2], file: file.relative });
    }

    for (const match of text.matchAll(/@(?:app|router|bp)\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/g)) {
      const key = `${match[1].toUpperCase()} ${match[2]} ${file.relative}`;
      if (seen.has(key)) continue;
      seen.add(key);
      routes.push({ method: match[1].toUpperCase(), path: match[2], file: file.relative });
    }

    for (const match of text.matchAll(/@(?:app|bp)\.route\(\s*['"`]([^'"`]+)['"`](?:\s*,\s*methods\s*=\s*\[([^\]]+)\])?/g)) {
      const methods = (match[2] || 'GET').match(/[A-Z]+/gi) || ['GET'];
      for (const method of methods) {
        const key = `${method.toUpperCase()} ${match[1]} ${file.relative}`;
        if (seen.has(key)) continue;
        seen.add(key);
        routes.push({ method: method.toUpperCase(), path: match[1], file: file.relative });
      }
    }
  }

  return routes.slice(0, 100);
}

function detectEnv(root) {
  const names = ['.env.example', '.env.sample', '.env.template', '.env.dist'];
  const files = names.filter((name) => exists(path.join(root, name)));
  const keys = [];
  for (const fileName of files) {
    const text = readText(path.join(root, fileName));
    if (!text) continue;
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=/);
      if (match) keys.push(match[1]);
    }
  }
  return { files, keys: uniqSorted(keys) };
}

function detectCi(root) {
  const workflowDir = path.join(root, '.github', 'workflows');
  if (!isDirectory(workflowDir)) return [];
  const workflows = [];
  for (const entry of fs.readdirSync(workflowDir, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.ya?ml$/i.test(entry.name)) continue;
    const text = readText(path.join(workflowDir, entry.name)) || '';
    const runLines = [];
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:-\s*)?run:\s*(.+)$/);
      if (match) runLines.push(match[1].trim());
    }
    workflows.push({ name: entry.name, path: `.github/workflows/${entry.name}`, commands: runLines.slice(0, 20) });
  }
  return workflows;
}

function detectPackaging(root) {
  const files = walkFiles(root, { maxFiles: 200, maxDepth: 3 }).filter((file) => {
    const name = file.name.toLowerCase();
    return (
      name === 'dockerfile' ||
      name.startsWith('dockerfile.') ||
      name.startsWith('docker-compose') ||
      name.startsWith('compose.') ||
      name === 'makefile' ||
      name === 'procfile' ||
      name === 'netlify.toml' ||
      name === 'vercel.json' ||
      name === 'capacitor.config.json' ||
      name === 'capacitor.config.ts'
    );
  });
  return files.map((file) => file.relative).sort();
}

function detectTests(root, codeFiles, pkg) {
  const testFiles = codeFiles.filter((file) => {
    const relative = file.relative.toLowerCase();
    return (
      /(^|\/)(__tests__|tests?|specs?)\//.test(relative) ||
      /\.(test|spec)\.[a-z0-9]+$/.test(relative) ||
      /(^|\/)(test|spec)_[^/]+\.py$/.test(relative)
    );
  });
  return {
    command: String(pkg?.scripts?.test || ''),
    files: testFiles.map((file) => file.relative).sort().slice(0, 100),
    count: testFiles.length,
  };
}

function detectTodos(codeFiles) {
  const findings = [];
  const pattern = /(?:^|\s)(?:\/\/|#)\s*(TODO|FIXME|HACK)\b:?\s*(.*)$/i;
  for (const file of codeFiles) {
    if (findings.length >= 50) break;
    if (!['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs', '.rb', '.php', '.java', '.kt', '.cs'].includes(file.extension)) {
      continue;
    }
    let text;
    try {
      const stat = fs.statSync(file.absolute);
      if (stat.size > 256 * 1024) continue;
      text = fs.readFileSync(file.absolute, 'utf8');
    } catch {
      continue;
    }
    const lines = text.split(/\r?\n/);
    for (let index = 0; index < lines.length && findings.length < 50; index += 1) {
      const match = lines[index].match(pattern);
      if (!match) continue;
      const summary = match[2]
        .replace(/(secret|token|password|passwd|api[_-]?key)\s*[:=]\s*\S+/gi, '$1=[redacted]')
        .slice(0, 180)
        .trim();
      findings.push({
        kind: match[1].toUpperCase(),
        file: file.relative,
        line: index + 1,
        summary,
      });
    }
  }
  return findings;
}

function detectCommands(root, pkg) {
  const commands = {};
  if (pkg?.scripts && typeof pkg.scripts === 'object') {
    for (const [name, command] of Object.entries(pkg.scripts)) {
      if (typeof command === 'string') commands[name] = command;
    }
  }
  if (exists(path.join(root, 'Makefile'))) {
    const text = readText(path.join(root, 'Makefile')) || '';
    for (const match of text.matchAll(/^([A-Za-z0-9_.-]+):(?:\s|$)/gm)) {
      commands[`make ${match[1]}`] = `make ${match[1]}`;
    }
  }
  return commands;
}

function detectSourceRoots(root, codeFiles) {
  const roots = new Set();
  for (const file of codeFiles) {
    const first = file.relative.split('/')[0];
    if (first && first.includes('.')) continue;
    if (['tests', 'test', '__tests__', 'public', 'android', 'ios', 'scripts', 'migrations'].includes(first)) continue;
    roots.add(first);
  }
  return Array.from(roots).sort();
}

function detectProjectFiles(root) {
  return walkFiles(root, { maxFiles: 4000 }).map((file) => file.relative);
}

export function detectProject(root, overrides = {}) {
  const resolvedRoot = path.resolve(root);
  if (!isDirectory(resolvedRoot)) {
    throw new Error(`Project root does not exist or is not a directory: ${resolvedRoot}`);
  }
  const absoluteRoot = fs.realpathSync(resolvedRoot);

  const pkg = readJson(path.join(absoluteRoot, 'package.json'));
  const metadata = readJson(path.join(absoluteRoot, 'metadata.json'));
  const capacitor = readJson(path.join(absoluteRoot, 'capacitor.config.json'));
  const readmePath = path.join(absoluteRoot, 'README.md');
  const readme = parseReadme(readText(readmePath));
  const requirements = parseRequirements(absoluteRoot);
  const pyprojectDependencies = parsePyproject(absoluteRoot);
  const codeFiles = walkFiles(absoluteRoot, {
    maxFiles: 6000,
    includeExtensions: CODE_EXTENSIONS,
  });
  const projectFiles = detectProjectFiles(absoluteRoot);
  const git = readGit(absoluteRoot);
  const repoDirName = path.basename(absoluteRoot);
  const packageName = typeof pkg?.name === 'string' ? pkg.name : '';
  const genericPackageName = isGenericPackageName(packageName);

  const detectedName = firstNonEmpty(
    metadata?.name,
    capacitor?.appName,
    readme.title,
    genericPackageName ? '' : humanize(packageName),
    humanize(repoDirName)
  );
  const nameSource = firstNonEmpty(
    overrides.nameSource,
    metadata?.name ? 'metadata.json:name' : '',
    capacitor?.appName ? 'capacitor.config.json:appName' : '',
    readme.title ? 'README.md:H1' : '',
    !genericPackageName && packageName ? 'package.json:name' : '',
    'repository directory'
  );

  const detectedSlug = firstNonEmpty(
    !genericPackageName ? slugify(packageName) : '',
    slugify(repoDirName),
    slugify(detectedName)
  );
  const slugSource = firstNonEmpty(
    overrides.slugSource,
    !genericPackageName && packageName ? 'package.json:name' : '',
    'repository directory'
  );

  const description = firstNonEmpty(
    overrides.description,
    metadata?.description,
    pkg?.description,
    readme.intro
  );
  const descriptionSource = firstNonEmpty(
    overrides.description ? 'explicit override' : '',
    metadata?.description ? 'metadata.json:description' : '',
    pkg?.description ? 'package.json:description' : '',
    readme.intro ? 'README.md:introduction' : '',
    'not detected'
  );

  const stack = detectStack(absoluteRoot, pkg, requirements, pyprojectDependencies, codeFiles);
  const routes = detectRoutes(absoluteRoot, codeFiles);
  const env = detectEnv(absoluteRoot);
  const ci = detectCi(absoluteRoot);
  const packaging = detectPackaging(absoluteRoot);
  const tests = detectTests(absoluteRoot, codeFiles, pkg);
  const todos = detectTodos(codeFiles);
  const commands = detectCommands(absoluteRoot, pkg);
  const sourceRoots = detectSourceRoots(absoluteRoot, codeFiles);
  const structure = listTopLevel(absoluteRoot);
  const topLevelDirectories = structure.filter((entry) => entry.type === 'directory').map((entry) => entry.name);
  const sourceFileCount = codeFiles.length;
  const fileCounts = {};
  for (const file of projectFiles) {
    const extension = path.extname(file).toLowerCase() || '[no extension]';
    fileCounts[extension] = (fileCounts[extension] || 0) + 1;
  }

  const identity = {
    name: firstNonEmpty(overrides.name, detectedName, humanize(repoDirName)),
    slug: slugify(firstNonEmpty(overrides.slug, detectedSlug, detectedName, repoDirName)),
    description,
    category: firstNonEmpty(overrides.category, 'active').trim().toLowerCase(),
    version: firstNonEmpty(overrides.version, pkg?.version, metadata?.version, ''),
    appId: firstNonEmpty(capacitor?.appId, ''),
    webDir: firstNonEmpty(capacitor?.webDir, ''),
    nameSource: overrides.name ? 'explicit override' : nameSource,
    slugSource: overrides.slug ? 'explicit override' : slugSource,
    descriptionSource,
  };

  const evidence = {
    architecture: {
      readme: exists(readmePath) ? 'README.md' : null,
      readmeHeadings: readme.headings,
      mermaidBlocks: readme.mermaidBlocks,
      topLevelDirectories,
      sourceRoots,
    },
    development: {
      packageManifest: pkg ? 'package.json' : null,
      sourceRoots,
      sourceFileCount,
      routes: routes.length,
      envFiles: env.files,
      envKeys: env.keys,
    },
    testing: {
      command: tests.command,
      files: tests.files,
      count: tests.count,
      frameworks: stack.testFrameworks,
      ciWorkflows: ci.map((workflow) => workflow.path),
    },
    deployment: {
      buildCommand: commands.build || commands['build:apk'] || '',
      startCommand: commands.start || '',
      packaging,
      ciWorkflows: ci.map((workflow) => workflow.path),
      platforms: stack.platforms,
    },
    operations: {
      startCommand: commands.start || commands.dev || '',
      routes: routes.length,
      healthRoute: routes.some((route) => /health|ready|live/i.test(route.path)),
      envFiles: env.files,
      envKeys: env.keys,
      database: stack.database,
      dataDirectory: topLevelDirectories.includes('data'),
    },
    backlog: {
      todos,
      count: todos.length,
    },
  };

  return {
    schemaVersion: 1,
    root: absoluteRoot,
    repoDirName,
    identity,
    source: {
      packageName: packageName || null,
      packageVersion: pkg?.version || null,
      metadataName: metadata?.name || null,
      metadataDescription: metadata?.description || null,
      capacitorName: capacitor?.appName || null,
      readmeTitle: readme.title || null,
      readmeHeadings: readme.headings,
      git,
      projectFiles: projectFiles.slice(0, 500),
      fileCounts,
      topLevel: structure,
    },
    stack,
    commands,
    routes,
    env,
    ci,
    packaging,
    tests,
    todos,
    structure,
    sourceRoots,
    fileCounts,
    evidence,
  };
}
