import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkEnvironment,
  suggestBundleId,
  updateAppConfig,
  validateBundleId,
} from '../scripts/setup.mjs';

const SETUP_SCRIPT = path.resolve(process.cwd(), 'scripts/setup.mjs');

function makeTempDir(prefix = 'sociallite-setup-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeSampleAppJson(dir: string, bundleId = 'com.yourname.sociallite') {
  const appJsonPath = path.join(dir, 'app.json');
  const sample = {
    expo: {
      name: 'SocialLite',
      slug: 'sociallite',
      version: '1.0.0',
      ios: {
        supportsTablet: true,
        bundleIdentifier: bundleId,
      },
      android: {
        package: bundleId,
      },
    },
  };
  fs.writeFileSync(appJsonPath, `${JSON.stringify(sample, null, 2)}\n`, 'utf8');
  return appJsonPath;
}

test('validateBundleId accepts valid reverse-DNS identifiers', () => {
  for (const id of [
    'com.alex.sociallite',
    'org.jane99.sociallite',
    'dev.team1.mobile.sociallite',
    'io.alice.app',
  ]) {
    assert.deepEqual(validateBundleId(id), { valid: true }, id);
  }
});

test('validateBundleId rejects uppercase, hyphens, underscores, short, and malformed IDs', () => {
  for (const id of [
    '',
    '   ',
    ' com.alex.sociallite',
    'com.alex.sociallite ',
    'com.Alex.sociallite',
    'com.alex-dev.sociallite',
    'com.alex_dev.sociallite',
    'com.sociallite',
    'sociallite',
    'com.123.sociallite',
    '1com.alex.sociallite',
    'com..sociallite',
    'com.alex.sociallite.',
  ]) {
    const result = validateBundleId(id);
    assert.equal(result.valid, false, `Expected "${id}" to be rejected`);
    assert.ok(result.reason && result.reason.length > 0, `Expected failure reason for "${id}"`);
  }
});

test('validateBundleId rejects reserved and placeholder bundle IDs', () => {
  for (const id of [
    'com.yourname.sociallite',
    'com.example.sociallite',
    'com.sociallite.app',
    'com.arnavprabhu.sociallite',
  ]) {
    const result = validateBundleId(id);
    assert.equal(result.valid, false, `Expected placeholder "${id}" to be rejected`);
    assert.match(result.reason ?? '', /reserved|placeholder/i);
  }
});

test('suggestBundleId sanitizes names and always returns a valid bundle ID', () => {
  assert.equal(suggestBundleId({ rawName: 'Alex Rivera' }), 'com.alexrivera.sociallite');
  assert.equal(suggestBundleId({ rawName: 'Jane-Doe_99' }), 'com.janedoe99.sociallite');
  assert.equal(suggestBundleId({ rawName: '12345Sam' }), 'com.sam.sociallite');

  // Empty, numeric-only, or reserved names fall back cleanly to a valid suggestion
  for (const rawName of ['', '12345', '---', 'yourname', 'example', 'Arnav Prabhu']) {
    const suggested = suggestBundleId({ rawName });
    assert.equal(validateBundleId(suggested).valid, true, `Fallback for "${rawName}" should be valid: ${suggested}`);
  }
});

test('updateAppConfig updates both iOS and Android IDs with 2-space formatting and trailing newline', () => {
  const tmpDir = makeTempDir();
  try {
    const appJsonPath = writeSampleAppJson(tmpDir);
    const result = updateAppConfig('com.alex.sociallite', { appJsonPath });

    assert.equal(result.bundleId, 'com.alex.sociallite');
    assert.equal(result.previousIosBundleId, 'com.yourname.sociallite');
    assert.equal(result.previousAndroidPackage, 'com.yourname.sociallite');

    const raw = fs.readFileSync(appJsonPath, 'utf8');
    assert.ok(raw.endsWith('\n'), 'app.json should end with a trailing newline');
    assert.ok(raw.includes('  "expo": {\n'), 'app.json should preserve 2-space indentation');

    const parsed = JSON.parse(raw);
    assert.equal(parsed.expo.ios.bundleIdentifier, 'com.alex.sociallite');
    assert.equal(parsed.expo.android.package, 'com.alex.sociallite');
    assert.equal(parsed.expo.ios.supportsTablet, true);
    assert.equal(parsed.expo.name, 'SocialLite');

    // Invalid bundle ID throws without mutating the file
    assert.throws(() => updateAppConfig('com.yourname.sociallite', { appJsonPath }));
    const unchanged = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    assert.equal(unchanged.expo.ios.bundleIdentifier, 'com.alex.sociallite');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('checkEnvironment reports pass/fail accurately for placeholder IDs, configured IDs, and Node versions', () => {
  const tmpDir = makeTempDir();
  try {
    const placeholderPath = writeSampleAppJson(tmpDir, 'com.yourname.sociallite');
    const failReport = checkEnvironment({
      repoRoot: tmpDir,
      appJsonPath: placeholderPath,
      nodeVersion: '22.0.0',
      commandChecker: () => false,
    });
    assert.equal(failReport.ok, false);
    assert.equal(failReport.node.ok, true);
    assert.equal(failReport.bundleId.ok, false);
    assert.equal(failReport.bundleId.isPlaceholder, true);

    const oldNodeReport = checkEnvironment({
      repoRoot: tmpDir,
      appJsonPath: writeSampleAppJson(tmpDir, 'com.alex.sociallite'),
      nodeVersion: '18.19.0',
      commandChecker: () => true,
    });
    assert.equal(oldNodeReport.ok, false);
    assert.equal(oldNodeReport.node.ok, false);
    assert.equal(oldNodeReport.bundleId.ok, true);

    const passReport = checkEnvironment({
      repoRoot: tmpDir,
      appJsonPath: writeSampleAppJson(tmpDir, 'com.alex.sociallite'),
      nodeVersion: '22.1.0',
      commandChecker: (cmd) => cmd === 'brew' || cmd === 'adb',
    });
    assert.equal(passReport.ok, true);
    assert.equal(passReport.node.ok, true);
    assert.equal(passReport.bundleId.ok, true);
    assert.equal(passReport.tools.brew, true);
    assert.equal(passReport.tools.adb, true);
    assert.equal(passReport.tools.pod, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI --help prints usage and exits 0', () => {
  const output = execFileSync(process.execPath, [SETUP_SCRIPT, '--help'], {
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
  assert.match(output, /SocialLite Setup CLI/);
  assert.match(output, /--bundle-id/);
  assert.match(output, /--check/);
});

test('CLI --bundle-id updates target app.json non-interactively and prints next steps', () => {
  const tmpDir = makeTempDir();
  try {
    const appJsonPath = writeSampleAppJson(tmpDir);
    const output = execFileSync(
      process.execPath,
      [SETUP_SCRIPT, '--bundle-id', 'com.alex.sociallite', '--app-json', appJsonPath, '--skip-git'],
      {
        encoding: 'utf8',
        env: { ...process.env, NO_COLOR: '1' },
      },
    );

    assert.match(output, /com\.alex\.sociallite/);
    assert.match(output, /npx expo prebuild --platform ios --clean && npx expo run:ios --device --configuration Release/);
    assert.match(output, /npx expo run:android --variant release/);
    assert.match(output, /npx expo start/);

    const updated = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    assert.equal(updated.expo.ios.bundleIdentifier, 'com.alex.sociallite');
    assert.equal(updated.expo.android.package, 'com.alex.sociallite');

    // --check against updated app.json exits 0
    const checkOut = execFileSync(
      process.execPath,
      [SETUP_SCRIPT, '--check', '--app-json', appJsonPath],
      {
        encoding: 'utf8',
        env: { ...process.env, NO_COLOR: '1' },
      },
    );
    assert.match(checkOut, /All required checks passed/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI --bundle-id rejects placeholder bundle ID with non-zero exit code', () => {
  const tmpDir = makeTempDir();
  try {
    const appJsonPath = writeSampleAppJson(tmpDir);
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [SETUP_SCRIPT, '--bundle-id', 'com.yourname.sociallite', '--app-json', appJsonPath, '--skip-git'],
          {
            encoding: 'utf8',
            stdio: 'pipe',
            env: { ...process.env, NO_COLOR: '1' },
          },
        ),
      (error: any) => error.status === 1 && /reserved|placeholder/i.test(String(error.stderr)),
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
