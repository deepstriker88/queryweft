import assert from 'node:assert/strict';
import test from 'node:test';

import { review } from '../review.mjs';
const array = (name, format) => ({
  name, in: 'query', type: 'array', items: { type: 'string' },
  ...(format === undefined ? {} : { collectionFormat: format }),
});
const operation = parameters => ({ parameters, responses: { 200: { description: 'OK' } } });
const document = paths => ({ swagger: '2.0', info: { title: 'Review', version: '1' }, paths });

test('same-input workflow comparison against a hand-reviewed standards table', () => {
  const input = document({ '/lookup': { get: operation([
    array('author'), array('genre', 'multi'), array('tag', 'ssv'),
    array('branch', 'pipes'), array('label', 'tsv'),
  ]) } });
  const base = '/paths/~1lookup/get/parameters/';
  assert.deepEqual(review(input), {
    target: '3.0.4', reviewRequired: true,
    findings: [
      { pointer: base + '0', status: 'mapped', format: 'csv', defaulted: true, openapi30: { style: 'form', explode: false } },
      { pointer: base + '1', status: 'mapped', format: 'multi', defaulted: false, openapi30: { style: 'form', explode: true } },
      { pointer: base + '2', status: 'mapped', format: 'ssv', defaulted: false, openapi30: { style: 'spaceDelimited', explode: false } },
      { pointer: base + '3', status: 'mapped', format: 'pipes', defaulted: false, openapi30: { style: 'pipeDelimited', explode: false } },
      { pointer: base + '4', status: 'review', reason: 'tab-delimited' },
    ],
  });
});

test('reports escaped declaration locations and references without resolving them', () => {
  const input = document({ '/a~b': {
    $ref: 'unread.json',
    parameters: [{ $ref: '#/parameters/a~1b' }],
    post: operation([{ in: 'header', type: 'array' }, array('inner', null)]),
  } });
  input.parameters = { 'a/b': array('outer', 'csv') };
  const { findings } = review(input);
  assert.deepEqual(findings.map(({ pointer, reason }) => [pointer, reason]), [
    ['/parameters/a~1b', undefined],
    ['/paths/~1a~0b', 'path-reference'],
    ['/paths/~1a~0b/parameters/0', 'parameter-reference'],
    ['/paths/~1a~0b/post/parameters/1', 'unknown-format'],
  ]);
  assert.equal(findings[0].defaulted, false);
});

test('reports zero in-scope findings as a successful scan', () => {
  assert.deepEqual(review(document({ 'x-extra': 'ignored' })), {
    target: '3.0.4', reviewRequired: false, findings: [],
  });
});

test('rejects malformed structures in scope', () => {
  assert.throws(() => review({ openapi: '3.0.4', paths: {} }), /Expected a Swagger/);
  assert.throws(() => review(document({ '/a': { get: operation(null) } })), /parameters array/);
});

test('bounds finding count and report locations', () => {
  const repeated = Array.from({ length: 2001 }, (_, index) => array('p' + index));
  assert.throws(() => review(document({ '/a': { get: operation(repeated) } })), /2,000 findings/);
  assert.throws(() => review(document({ ['/' + 'a'.repeat(512)]: {} })), /512 characters/);
});
