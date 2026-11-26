#!/usr/bin/env node
import { review } from './review.mjs';
import { compare } from './compare.mjs';

const usage = 'Usage: queryweft [--compare] < input.json';
const limit = 1024 * 1024;

async function readDocument() {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of process.stdin) {
    bytes += chunk.length;
    if (bytes > limit) throw new Error('Input exceeds 1 MiB.');
    chunks.push(chunk);
  }
  try {
    const input = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    return JSON.parse(input);
  } catch {
    throw new Error('Expected UTF-8 JSON on standard input.');
  }
}

const args = process.argv.slice(2);
try {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
  } else {
    const comparison = args.length === 1 && args[0] === '--compare';
    if (args.length && !comparison) throw new Error(usage);
    const input = await readDocument();
    const report = comparison ? compare(input?.before,input?.after) : review(input);
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.reviewRequired ? 1 : 0;
  }
} catch (error) {
  console.error(`queryweft: ${error.message}`);
  process.exitCode = 2;
}
