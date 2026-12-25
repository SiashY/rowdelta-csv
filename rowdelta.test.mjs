import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { compare, parseCSV } from './rowdelta.mjs';

test('BOM, blank lines, multiline values, escaped quotes and trailing empty fields', () => {
  assert.deepEqual(parseCSV('\uFEFFx,y,z\r\n\r\n1,"a,\n""b""",\r\n'),
    [['x','y','z'], ['1','a,\n"b"','']]);
});
test('matches by exact key, preserving leading zeroes and ignoring order', () => {
  const diff = compare('id,v\n01,x\n1,y\n2,z', 'v,id\ny,1\nX,01\nq,3', 'id');
  assert.deepEqual(diff, {
    key: 'id', added: [{v:'q',id:'3'}], removed: [{id:'2',v:'z'}],
    changed: [{id:'01', edits:[{column:'v',before:'x',after:'X'}]}], unchanged:1
  });
});
test('ignored fields do not trigger changes', () => {
  assert.equal(compare('id,t\n1,a','id,t\n1,b','id',['t']).unchanged,1);
});
test('handles object property names as data', () => {
  assert.equal(compare('__proto__,v\nconstructor,a','__proto__,v\nconstructor,b','__proto__').changed.length,1);
});
for (const [input, pattern] of [
  ['id\n1\n1', /Duplicate key/], ['id\n""', /Blank key/], ['id,id', /Duplicate header/],
  ['id\n1,2', /field count/], ['id\n"x', /Unclosed/], ['id\n"x"y', /Unexpected/],
  ['other', /Missing key/], ['id,v', /Column names/], ['', /Missing header/]
]) test('rejects ' + pattern, () => assert.throws(() => compare('id',input,'id'),pattern));

const cli = (...args) => spawnSync(process.execPath, ['rowdelta.mjs','examples/before.csv',
  'examples/after.csv','--key','sku',...args], { cwd: import.meta.dirname, encoding:'utf8' });
test('CLI returns JSON and optional nonzero status for changes', () => {
  assert.equal(cli().status,0);
  const result = cli('--check','--json');
  assert.equal(result.status,1);
  assert.equal(JSON.parse(result.stdout).changed[0].id,'001');
});
test('invalid arguments fail separately', () => assert.equal(cli('--ignore','sku').status,2));

import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

test('offline page uses the CLI comparison logic and valid JavaScript', () => {
  const read = name => readFileSync(new URL(name, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const html = read('index.html');
  const script = html.split('<script>')[1].split('</script>')[0];
  new Script(script);
  const shared = script.split('// BEGIN SHARED CSV')[1].split('// END SHARED CSV')[0].trim();
  const source = read('rowdelta.mjs');
  assert.equal(shared, source.slice(source.indexOf('export function parseCSV'), source.indexOf('const usage')).replaceAll('export function', 'function').trim());
});

test('identical input has no differences', () => {
  const text = 'id,name\n01,小林\n02,Zoë';
  assert.deepEqual(compare(text,text,'id'), {key:'id',added:[],removed:[],changed:[],unchanged:2});
});

test('duplicate IDs in the after file report the source', () => {
  assert.throws(() => compare('id','id\n4\n4','id'), /After file: Duplicate key/);
});
