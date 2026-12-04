import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import winston from 'winston';
import { logger } from '../dist/index.js';

// The error file is opened relative to the working directory the first time the logger is used.
const workDir = mkdtempSync(join(tmpdir(), 'common-loggers-'));
process.chdir(workDir);

const ERROR_LOG = join(workDir, 'logs', 'error.log');
const TIMESTAMP = String.raw`\[\d{4}-\d{2}-\d{2}T[\d:.]+Z\]`;

function errorFile(): InstanceType<typeof winston.transports.File> {
  const file = logger.transports.find((transport) => transport instanceof winston.transports.File);
  assert.ok(file, 'the logger has no file transport');
  return file as InstanceType<typeof winston.transports.File>;
}

async function errorLogContaining(text: string): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const content = readFileSync(ERROR_LOG, 'utf8');
      if (content.includes(text)) {
        return content;
      }
    } catch {
      // The file is created on the first write.
    }
    await delay(20);
  }
  assert.fail(`logs/error.log never contained "${text}"`);
}

describe('logger error file', () => {
  it('writes logs/error.log for errors only', () => {
    const file = errorFile();

    assert.equal(file.dirname, 'logs');
    assert.equal(file.filename, 'error.log');
    assert.equal(file.level, 'error');
  });

  it('rotates at 20 MB and keeps 5 files, the newest always in error.log', () => {
    const file = errorFile();

    assert.equal(file.maxsize, 20 * 1024 * 1024);
    assert.equal(file.maxFiles, 5);
    assert.equal(file.tailable, true);
  });

  it('carries the fields passed with the message, as the console line does', async () => {
    logger.error('Charge failed', { orderId: 'order-1', attempt: 2 });

    const content = await errorLogContaining('Charge failed');

    assert.match(content, new RegExp(`^${TIMESTAMP}\\[ERROR\\] Charge failed: \\{"orderId":"order-1","attempt":2\\}$`, 'm'));
  });

  it('keeps the plain line for a message without fields', async () => {
    logger.error('Queue unreachable');

    const content = await errorLogContaining('Queue unreachable');

    assert.match(content, new RegExp(`^${TIMESTAMP}\\[ERROR\\] Queue unreachable$`, 'm'));
  });

  it('puts the stack under the line of a logged error', async () => {
    logger.error(new Error('Disk full'));

    const content = await errorLogContaining('Disk full');

    assert.match(content, new RegExp(`^${TIMESTAMP}\\[ERROR\\] Disk full\\nError: Disk full\\n    at `, 'm'));
  });

  it('puts the stack under the fields when both are given', async () => {
    logger.error('Refund failed', { refundId: 'refund-7', stack: 'Error: refund rejected\n    at refund' });

    const content = await errorLogContaining('Refund failed');

    assert.match(
      content,
      new RegExp(`^${TIMESTAMP}\\[ERROR\\] Refund failed: \\{"refundId":"refund-7"\\}\\nError: refund rejected\\n    at refund$`, 'm')
    );
  });

  it('leaves warnings out of the file', async () => {
    logger.warn('Slow response', { ms: 900 });
    logger.error('Marker after warning');

    const content = await errorLogContaining('Marker after warning');

    assert.doesNotMatch(content, /Slow response/);
  });
});
