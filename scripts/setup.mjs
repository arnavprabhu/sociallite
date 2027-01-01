#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..');

export const MIN_NODE_MAJOR = 20;

export const BUNDLE_ID_PATTERN = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/;

export const RESERVED_BUNDLE_IDS = new Set([
  'com.yourname.sociallite',
  'com.example.sociallite',
  'com.sociallite.app',
  'com.arnavprabhu.sociallite',
]);

export const PLACEHOLDER_BUNDLE_IDS = new Set([
  'com.yourname.sociallite',
  'com.sociallite.app',
]);

/**
 * Validate a reverse-DNS bundle identifier / Android application ID.
 * Enforces lowercase alphanumeric dot-separated segments (at least 3 segments,
 * each starting with a lowercase letter) for cross-platform iOS + Android compatibility,
 * and rejects placeholder or reserved IDs.
 *
 * @param {string} id
 * @returns {{ valid: boolean; reason?: string }}
 */
export function validateBundleId(id) {
  if (typeof id !== 'string') {
    return { valid: false, reason: 'Bundle ID must be a string.' };
  }
  const trimmed = id.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Bundle ID cannot be empty.' };
  }
  if (trimmed !== id) {
    return { valid: false, reason: 'Bundle ID cannot have leading or trailing whitespace.' };
  }
  if (RESERVED_BUNDLE_IDS.has(trimmed)) {
    return {
      valid: false,
      reason: `"${trimmed}" is a reserved placeholder bundle ID. Choose a unique personal identifier (for example, com.alex.sociallite).`,
    };
  }
  if (/[A-Z]/.test(trimmed)) {
    return {
      valid: false,
      reason: 'Bundle ID must be lowercase (no uppercase letters).',
    };
  }
  if (trimmed.includes('-') || trimmed.includes('_')) {
    return {
      valid: false,
      reason: 'Bundle ID cannot contain hyphens or underscores (for iOS and Android compatibility).',
    };
  }
  const segments = trimmed.split('.');
  if (segments.length < 3) {
    return {
      valid: false,
      reason: 'Bundle ID must use reverse-DNS format with at least 3 dot-separated segments (for example, com.alex.sociallite).',
    };
  }
  if (!BUNDLE_ID_PATTERN.test(trimmed)) {
    return {
      valid: false,
      reason: 'Each segment must start with a lowercase letter and contain only lowercase letters and numbers.',
    };
  }
  return { valid: true };
}

/**
 * Sanitize an arbitrary username/name into a valid middle bundle-ID segment.
 *
 * @param {string | undefined | null} raw
 * @returns {string}
 */
function sanitizeSegment(raw) {
  if (!raw || typeof raw !== 'string') {
    return '';
  }
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^[0-9]+/, '');
  return cleaned;
}

/**
 * Read a candidate user name from git config or OS environment.
 *
 * @param {string} [cwd]
 * @returns {string[]}
 */
function detectUserCandidates(cwd = DEFAULT_REPO_ROOT) {
  /** @type {string[]} */
  const candidates = [];
  try {
    const gitName = execFileSync('git', ['config', 'user.name'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (gitName) {
      candidates.push(gitName);
    }
  } catch {
    // Ignore when git is unavailable or user.name is unset.
  }

  try {
    const osUser = os.userInfo().username;
    if (osUser) {
      candidates.push(osUser);
    }
  } catch {
    // Ignore if OS user info is unavailable.
  }

  const envUser = process.env.USER || process.env.USERNAME;
  if (envUser) {
    candidates.push(envUser);
  }

  return candidates;
}

/**
 * Suggest a valid reverse-DNS bundle ID such as `com.<user>.sociallite`.
 *
 * @param {{ rawName?: string; cwd?: string }} [options]
 * @returns {string}
 */
export function suggestBundleId(options = {}) {
  const candidates = options.rawName !== undefined
    ? [options.rawName]
    : detectUserCandidates(options.cwd);

  for (const candidate of candidates) {
    const segment = sanitizeSegment(candidate);
    if (!segment) {
      continue;
    }
    const proposed = `com.${segment}.sociallite`;
    if (validateBundleId(proposed).valid) {
      return proposed;
    }
  }

  return 'com.mydevice.sociallite';
}

/**
 * Update `expo.ios.bundleIdentifier` and `expo.android.package` in `app.json`,
 * preserving 2-space formatting and a trailing newline.
 *
 * @param {string} bundleId
 * @param {{ appJsonPath?: string }} [options]
 * @returns {{ appJsonPath: string; bundleId: string; previousIosBundleId?: string; previousAndroidPackage?: string }}
 */
export function updateAppConfig(bundleId, options = {}) {
  const validation = validateBundleId(bundleId);
  if (!validation.valid) {
    throw new Error(validation.reason || `Invalid bundle ID: ${bundleId}`);
  }

  const appJsonPath = path.resolve(options.appJsonPath || path.join(DEFAULT_REPO_ROOT, 'app.json'));
  const raw = fs.readFileSync(appJsonPath, 'utf8');
  /** @type {any} */
  const config = JSON.parse(raw);

  if (!config || typeof config !== 'object' || !config.expo || typeof config.expo !== 'object') {
    throw new Error(`Invalid app.json at ${appJsonPath}: missing top-level "expo" object.`);
  }

  if (!config.expo.ios || typeof config.expo.ios !== 'object') {
    config.expo.ios = {};
  }
  if (!config.expo.android || typeof config.expo.android !== 'object') {
    config.expo.android = {};
  }

  const previousIosBundleId = config.expo.ios.bundleIdentifier;
  const previousAndroidPackage = config.expo.android.package;

  config.expo.ios.bundleIdentifier = bundleId;
  config.expo.android.package = bundleId;

  fs.writeFileSync(appJsonPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  return {
    appJsonPath,
    bundleId,
    previousIosBundleId,
    previousAndroidPackage,
  };
}

/**
 * Check whether an executable is available on PATH.
 *
 * @param {string} command
 * @returns {boolean}
 */
function commandExists(command) {
  const locator = process.platform === 'win32' ? 'where' : 'which';
  try {
    execFileSync(locator, [command], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Parse the major version number from a Node version string (e.g., "v22.4.0" or "20.11.1").
 *
 * @param {string} versionString
 * @returns {number}
 */
function parseMajorVersion(versionString) {
  const match = String(versionString || '').replace(/^v/, '').match(/^(\d+)/);
  return match ? Number(match[1]) : 0;
}

/**
 * Run non-destructive environment and project readiness checks.
 *
 * @param {{
 *   repoRoot?: string;
 *   appJsonPath?: string;
 *   nodeVersion?: string;
 *   commandChecker?: (cmd: string) => boolean;
 * }} [options]
 */
export function checkEnvironment(options = {}) {
  const repoRoot = path.resolve(options.repoRoot || DEFAULT_REPO_ROOT);
  const appJsonPath = path.resolve(options.appJsonPath || path.join(repoRoot, 'app.json'));
  const nodeVersion = options.nodeVersion || process.versions.node;
  const checkCmd = options.commandChecker || commandExists;

  const nodeMajor = parseMajorVersion(nodeVersion);
  const nodeOk = nodeMajor >= MIN_NODE_MAJOR;

  /** @type {string | null} */
  let iosBundleId = null;
  /** @type {string | null} */
  let androidPackage = null;
  let bundleIdOk = false;
  let bundleIdIsPlaceholder = false;
  let bundleIdMessage = '';

  if (!fs.existsSync(appJsonPath)) {
    bundleIdMessage = `app.json not found at ${appJsonPath}`;
  } else {
    try {
      const config = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
      iosBundleId = config?.expo?.ios?.bundleIdentifier ?? null;
      androidPackage = config?.expo?.android?.package ?? null;

      if (!iosBundleId || !androidPackage) {
        bundleIdMessage = 'Missing expo.ios.bundleIdentifier or expo.android.package in app.json.';
      } else if (
        PLACEHOLDER_BUNDLE_IDS.has(iosBundleId) ||
        PLACEHOLDER_BUNDLE_IDS.has(androidPackage) ||
        RESERVED_BUNDLE_IDS.has(iosBundleId) ||
        RESERVED_BUNDLE_IDS.has(androidPackage)
      ) {
        bundleIdIsPlaceholder = true;
        bundleIdMessage = `Placeholder bundle ID detected (${iosBundleId}). Run "npm run setup" to set your own.`;
      } else {
        const iosCheck = validateBundleId(iosBundleId);
        const androidCheck = validateBundleId(androidPackage);
        if (!iosCheck.valid) {
          bundleIdMessage = `Invalid iOS bundleIdentifier "${iosBundleId}": ${iosCheck.reason}`;
        } else if (!androidCheck.valid) {
          bundleIdMessage = `Invalid Android package "${androidPackage}": ${androidCheck.reason}`;
        } else if (iosBundleId !== androidPackage) {
          bundleIdOk = true;
          bundleIdMessage = `Configured (iOS: ${iosBundleId}, Android: ${androidPackage} — note: they differ).`;
        } else {
          bundleIdOk = true;
          bundleIdMessage = `Configured (${iosBundleId}).`;
        }
      }
    } catch (error) {
      bundleIdMessage = `Failed to parse app.json: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  const nodeModulesPath = path.join(repoRoot, 'node_modules');
  const nodeModulesExists = fs.existsSync(nodeModulesPath);

  const webViewImplPath = path.join(
    nodeModulesPath,
    'react-native-webview',
    'apple',
    'RNCWebViewImpl.m',
  );
  const webViewImplExists = fs.existsSync(webViewImplPath);
  let webViewPatched = false;
  if (webViewImplExists) {
    try {
      const content = fs.readFileSync(webViewImplPath, 'utf8');
      webViewPatched = content.includes('sociallitePopupWebView');
    } catch {
      webViewPatched = false;
    }
  }

  const tools = {
    brew: checkCmd('brew'),
    pod: checkCmd('pod'),
    xcodebuild: checkCmd('xcodebuild'),
    adb: checkCmd('adb'),
  };

  const ok = nodeOk && bundleIdOk;

  return {
    ok,
    node: {
      ok: nodeOk,
      version: nodeVersion,
      requiredMajor: MIN_NODE_MAJOR,
    },
    bundleId: {
      ok: bundleIdOk,
      isPlaceholder: bundleIdIsPlaceholder,
      ios: iosBundleId,
      android: androidPackage,
      message: bundleIdMessage,
    },
    dependencies: {
      nodeModulesExists,
      webViewImplExists,
      webViewPatched,
    },
    tools,
  };
}

/**
 * Configure `git config commit.template .gitmessage` if `.gitmessage` exists.
 * Ignores errors cleanly when not in a git repository or git is unavailable.
 *
 * @param {string} [repoRoot]
 * @returns {boolean}
 */
export function configureGitCommitTemplate(repoRoot = DEFAULT_REPO_ROOT) {
  const templatePath = path.join(repoRoot, '.gitmessage');
  if (!fs.existsSync(templatePath)) {
    return false;
  }
  try {
    execFileSync('git', ['config', 'commit.template', '.gitmessage'], {
      cwd: repoRoot,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Parse CLI arguments.
 *
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  /** @type {{ help: boolean; check: boolean; skipGit: boolean; bundleId?: string; appJsonPath?: string; unknown: string[] }} */
  const result = {
    help: false,
    check: false,
    skipGit: false,
    unknown: [],
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg === '--check') {
      result.check = true;
    } else if (arg === '--skip-git') {
      result.skipGit = true;
    } else if (arg === '--bundle-id') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --bundle-id');
      }
      result.bundleId = next;
      i += 1;
    } else if (arg.startsWith('--bundle-id=')) {
      result.bundleId = arg.slice('--bundle-id='.length);
    } else if (arg === '--app-json') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --app-json');
      }
      result.appJsonPath = next;
      i += 1;
    } else if (arg.startsWith('--app-json=')) {
      result.appJsonPath = arg.slice('--app-json='.length);
    } else {
      result.unknown.push(arg);
    }
  }

  return result;
}

/**
 * Optional ANSI color helper respecting NO_COLOR and non-TTY streams.
 */
function createStyler() {
  const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
  /** @param {string} code @param {string} text */
  const wrap = (code, text) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);
  return {
    bold: (/** @type {string} */ s) => wrap('1', s),
    green: (/** @type {string} */ s) => wrap('32', s),
    yellow: (/** @type {string} */ s) => wrap('33', s),
    red: (/** @type {string} */ s) => wrap('31', s),
    cyan: (/** @type {string} */ s) => wrap('36', s),
    dim: (/** @type {string} */ s) => wrap('2', s),
  };
}

export function formatHelp() {
  return [
    'SocialLite Setup CLI',
    '',
    'Usage:',
    '  node scripts/setup.mjs [options]',
    '  npm run setup',
    '  npm run check',
    '',
    'Options:',
    '  --bundle-id <id>   Set reverse-DNS bundle ID non-interactively (e.g. com.alex.sociallite)',
    '  --app-json <path>  Path to app.json (defaults to ./app.json)',
    '  --skip-git         Skip configuring git commit.template',
    '  --check            Run non-destructive environment & readiness checks',
    '  -h, --help         Show this help message',
    '',
    'Examples:',
    '  node scripts/setup.mjs',
    '  node scripts/setup.mjs --bundle-id com.alex.sociallite',
    '  node scripts/setup.mjs --check',
  ].join('\n');
}

/**
 * Format post-setup next steps for iOS, Android, and Expo Go.
 *
 * @param {string} bundleId
 * @param {ReturnType<typeof createStyler>} [style]
 */
export function formatNextSteps(bundleId, style = createStyler()) {
  return [
    '',
    style.bold('Next steps:'),
    `  1. ${style.cyan('iOS standalone Release (recommended for daily use):')}`,
    '     npx expo prebuild --platform ios --clean && npx expo run:ios --device --configuration Release',
    `  2. ${style.cyan('Android Release build:')}`,
    '     npx expo run:android --variant release',
    `  3. ${style.cyan('Quick preview with Expo Go:')}`,
    '     npx expo start',
    '',
    style.dim(`Configured bundle ID / Android package: ${bundleId}`),
  ].join('\n');
}

/**
 * Print environment check results in a clear, human-readable format.
 *
 * @param {ReturnType<typeof checkEnvironment>} report
 */
function printCheckReport(report) {
  const style = createStyler();
  const pass = style.green('PASS');
  const fail = style.red('FAIL');
  const warn = style.yellow('WARN');
  const info = style.cyan('INFO');

  console.log(style.bold('SocialLite Readiness Check'));
  console.log('');

  console.log(
    `[${report.node.ok ? pass : fail}] Node.js: v${report.node.version} (requires >= ${report.node.requiredMajor})`,
  );
  console.log(
    `[${report.bundleId.ok ? pass : fail}] Bundle ID: ${report.bundleId.message}`,
  );
  console.log(
    `[${report.dependencies.nodeModulesExists ? pass : warn}] node_modules: ${
      report.dependencies.nodeModulesExists ? 'installed' : 'missing (run "npm install")'
    }`,
  );

  if (report.dependencies.webViewPatched) {
    console.log(`[${pass}] iOS OAuth WebView patch (RNCWebViewImpl.m): applied`);
  } else if (report.dependencies.webViewImplExists) {
    console.log(`[${warn}] iOS OAuth WebView patch (RNCWebViewImpl.m): not applied (run "npm run postinstall")`);
  } else {
    console.log(`[${warn}] iOS OAuth WebView patch (RNCWebViewImpl.m): file not found (run "npm install")`);
  }

  console.log('');
  console.log(style.bold('Native Build Tooling:'));
  const toolNotes = [
    ['brew', 'Homebrew (macOS package manager)'],
    ['pod', 'CocoaPods (iOS native dependencies)'],
    ['xcodebuild', 'Xcode CLI (iOS device builds)'],
    ['adb', 'Android Debug Bridge (Android device builds)'],
  ];
  for (const [cmd, label] of toolNotes) {
    const available = report.tools[/** @type {keyof typeof report.tools} */ (cmd)];
    console.log(
      `[${available ? pass : info}] ${cmd}: ${available ? 'available' : 'not found'} — ${label}`,
    );
  }

  console.log('');
  if (report.ok) {
    console.log(style.green('All required checks passed. Ready to build!'));
  } else {
    console.log(style.red('Some required checks failed. Fix the items marked FAIL above.'));
  }
}

/**
 * Interactive bundle ID prompt using node:readline/promises.
 *
 * @param {string} suggested
 * @param {string | undefined} currentBundleId
 */
async function promptForBundleId(suggested, currentBundleId) {
  const style = createStyler();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log(style.bold('SocialLite Interactive Setup'));
    console.log('');
    console.log('Choose a unique reverse-DNS bundle ID for iOS and Android.');
    console.log('Format: lowercase letters/numbers only, at least 3 dot-separated segments (e.g. com.alex.sociallite).');
    if (currentBundleId) {
      console.log(style.dim(`Current bundle ID in app.json: ${currentBundleId}`));
    }
    console.log('');

    while (true) {
      const answer = await rl.question(`Bundle ID [${suggested}]: `);
      const chosen = answer.trim() || suggested;
      const result = validateBundleId(chosen);
      if (result.valid) {
        return chosen;
      }
      console.log(style.red(`Invalid bundle ID: ${result.reason}`));
    }
  } finally {
    rl.close();
  }
}

/**
 * Main CLI entrypoint.
 *
 * @param {string[]} [argv]
 */
export async function main(argv = process.argv.slice(2)) {
  const style = createStyler();
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(style.red(`Error: ${error instanceof Error ? error.message : String(error)}`));
    console.error('Run with --help for usage information.');
    process.exitCode = 1;
    return;
  }

  if (args.unknown.length > 0) {
    console.error(style.red(`Unknown argument(s): ${args.unknown.join(', ')}`));
    console.error('Run with --help for usage information.');
    process.exitCode = 1;
    return;
  }

  if (args.help) {
    console.log(formatHelp());
    return;
  }

  if (args.check) {
    const report = checkEnvironment({ appJsonPath: args.appJsonPath });
    printCheckReport(report);
    process.exitCode = report.ok ? 0 : 1;
    return;
  }

  const appJsonPath = path.resolve(args.appJsonPath || path.join(DEFAULT_REPO_ROOT, 'app.json'));

  let bundleId = args.bundleId;
  if (bundleId !== undefined) {
    const validation = validateBundleId(bundleId);
    if (!validation.valid) {
      console.error(style.red(`Invalid bundle ID "${bundleId}": ${validation.reason}`));
      process.exitCode = 1;
      return;
    }
  } else {
    let currentBundleId;
    try {
      const existing = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
      currentBundleId = existing?.expo?.ios?.bundleIdentifier;
    } catch {
      currentBundleId = undefined;
    }
    const suggested = suggestBundleId();
    bundleId = await promptForBundleId(suggested, currentBundleId);
  }

  const updated = updateAppConfig(bundleId, { appJsonPath });
  console.log(style.green(`Updated ${path.relative(DEFAULT_REPO_ROOT, updated.appJsonPath) || updated.appJsonPath}`));
  console.log(`  ios.bundleIdentifier -> ${updated.bundleId}`);
  console.log(`  android.package      -> ${updated.bundleId}`);

  if (!args.skipGit) {
    const gitConfigured = configureGitCommitTemplate(DEFAULT_REPO_ROOT);
    if (gitConfigured) {
      console.log(style.green('Configured git commit.template -> .gitmessage'));
    }
  }

  console.log(formatNextSteps(updated.bundleId, style));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
