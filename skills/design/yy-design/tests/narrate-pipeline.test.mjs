import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveTtsScript, withTempWorkspace } from '../scripts/narrate-pipeline.mjs';

const SCRIPT_PATH = fileURLToPath(new URL('../scripts/narrate-pipeline.mjs', import.meta.url));

describe('resolveTtsScript', () => {
  it('resolves allowed providers to their local scripts', () => {
    assert.equal(
      resolveTtsScript('minimax', '/tmp/scripts'),
      path.join('/tmp/scripts', 'tts-minimax.mjs'),
    );
    assert.equal(
      resolveTtsScript('doubao', '/tmp/scripts'),
      path.join('/tmp/scripts', 'tts-doubao.mjs'),
    );
  });

  it('rejects unknown or traversal provider values', () => {
    assert.throws(() => resolveTtsScript('openai', '/tmp/scripts'), /TTS_PROVIDER/);
    assert.throws(() => resolveTtsScript('../evil', '/tmp/scripts'), /TTS_PROVIDER/);
    assert.throws(() => resolveTtsScript('', '/tmp/scripts'), /TTS_PROVIDER/);
  });
});

describe('withTempWorkspace', () => {
  it('creates an isolated temp dir under os.tmpdir and removes it after completion', async () => {
    let seenTmpDir = null;
    const result = await withTempWorkspace(async (tmpDir) => {
      seenTmpDir = tmpDir;
      assert.ok(fs.existsSync(tmpDir));
      assert.equal(path.dirname(fs.realpathSync(tmpDir)), fs.realpathSync(os.tmpdir()));
      assert.ok(path.basename(tmpDir).startsWith('yy-narrate-'));
      fs.writeFileSync(path.join(tmpDir, 'chunk.mp3'), 'dummy');
      return 'done';
    });

    assert.equal(result, 'done');
    assert.ok(seenTmpDir);
    assert.equal(fs.existsSync(seenTmpDir), false);
  });

  it('cleans up temp dir even when callback throws without touching user directories', async () => {
    const fakeOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'narrate-user-out-'));
    const existingDotTmp = path.join(fakeOutDir, '.tmp');
    fs.mkdirSync(existingDotTmp, { recursive: true });
    const sentinel = path.join(existingDotTmp, 'keep.txt');
    fs.writeFileSync(sentinel, 'preserve-me');

    let seenTmpDir = null;
    try {
      await assert.rejects(
        () =>
          withTempWorkspace(async (tmpDir) => {
            seenTmpDir = tmpDir;
            assert.notEqual(tmpDir, existingDotTmp);
            throw new Error('simulated ffmpeg failure');
          }),
        /simulated ffmpeg failure/,
      );
      assert.equal(fs.existsSync(seenTmpDir), false);
      assert.equal(fs.readFileSync(sentinel, 'utf8'), 'preserve-me');
    } finally {
      fs.rmSync(fakeOutDir, { recursive: true, force: true });
    }
  });
});

describe('narrate-pipeline CLI', () => {
  it('blocks cloud execution with exit code 2 without --yes or YY_CLOUD_OK', () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'narrate-cli-'));
    try {
      const mdPath = path.join(workDir, 'demo.md');
      fs.writeFileSync(mdPath, '## intro\nHello\n');
      const env = { ...process.env };
      delete env.YY_CLOUD_OK;

      const res = spawnSync(process.execPath, [SCRIPT_PATH, '--script', mdPath, '--out-dir', path.join(workDir, 'out')], {
        encoding: 'utf8',
        env,
      });

      assert.equal(res.status, 2);
      assert.match(res.stderr, /云能力确认/);
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  });

  it('rejects invalid TTS_PROVIDER explicitly', () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'narrate-cli-'));
    try {
      const mdPath = path.join(workDir, 'demo.md');
      fs.writeFileSync(mdPath, '## intro\nHello\n');

      const res = spawnSync(
        process.execPath,
        [SCRIPT_PATH, '--script', mdPath, '--out-dir', path.join(workDir, 'out'), '--yes'],
        {
          encoding: 'utf8',
          env: { ...process.env, TTS_PROVIDER: '../evil' },
        },
      );

      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /TTS_PROVIDER/);
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  });

  it('never creates or removes .tmp inside user --out-dir', () => {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'narrate-cli-'));
    try {
      const mdPath = path.join(workDir, 'empty.md');
      const outDir = path.join(workDir, 'out');
      fs.writeFileSync(mdPath, 'no headings here\n');

      const res = spawnSync(
        process.execPath,
        [SCRIPT_PATH, '--script', mdPath, '--out-dir', outDir, '--yes'],
        { encoding: 'utf8' },
      );

      assert.equal(res.status, 1);
      assert.equal(fs.existsSync(path.join(outDir, '.tmp')), false);
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  });
});
