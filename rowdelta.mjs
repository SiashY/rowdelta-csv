#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function parseCSV(input) {
  const text = input.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], value = '', quoted = false, closed = false;

  function endField() {
    row.push(value);
    value = '';
    closed = false;
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ',') {
      endField();
    } else if (c === '\r' || c === '\n') {
      if (row.length || value || closed) {
        endField();
        rows.push(row);
        row = [];
      }
      if (c === '\r' && text[i + 1] === '\n') i++;
    } else if (closed || (c === '"' && value)) {
      throw new Error('Unexpected character at position ' + (i + 1));
    } else if (c === '"') quoted = true;
    else value += c;
  }
  if (quoted) throw new Error('Unclosed quoted field');
  if (row.length || value || closed) {
    endField();
    rows.push(row);
  }
  return rows;
}

function indexCSV(text, key) {
  const [headers, ...rows] = parseCSV(text);
  if (!headers || headers.some(h => !h.trim())) throw new Error('Missing header');
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate header');
  if (!headers.includes(key)) throw new Error('Missing key column ' + JSON.stringify(key));
  const records = new Map();
  for (const [i, cells] of rows.entries()) {
    if (cells.length !== headers.length) throw new Error('Wrong field count in data row ' + (i + 1));
    const record = Object.fromEntries(headers.map((h, j) => [h, cells[j]]));
    const id = record[key];
    if (!id.trim()) throw new Error('Blank key in data row ' + (i + 1));
    if (records.has(id)) throw new Error('Duplicate key ' + JSON.stringify(id));
    records.set(id, record);
  }
  return { headers, records };
}

export function compare(before, after, key, ignore = []) {
  const [old, current] = [before, after].map((data, i) => {
    try { return indexCSV(data, key); }
    catch (error) { throw new Error((i ? 'After' : 'Before') + ' file: ' + error.message); }
  });
  if (old.headers.length !== current.headers.length ||
      old.headers.some(h => !current.headers.includes(h))) {
    throw new Error('Column names differ between files');
  }
  for (const h of ignore) {
    if (h === key || !old.headers.includes(h)) throw new Error('Cannot ignore ' + JSON.stringify(h));
  }
  const fields = old.headers.filter(h => h !== key && !ignore.includes(h));
  const result = { key, added: [], removed: [], changed: [], unchanged: 0 };
  for (const [id, row] of old.records) {
    const next = current.records.get(id);
    if (!next) { result.removed.push(row); continue; }
    const edits = fields.filter(h => row[h] !== next[h])
      .map(column => ({ column, before: row[column], after: next[column] }));
    if (edits.length) result.changed.push({ id, edits });
    else result.unchanged++;
  }
  for (const [id, row] of current.records) {
    if (!old.records.has(id)) result.added.push(row);
  }
  return result;
}

const usage = 'node rowdelta.mjs BEFORE.csv AFTER.csv --key COLUMN [--ignore COLUMN] [--json] [--check]';

function run(args) {
  if (args.includes('--help')) return console.log(usage);
  const [before, after, ...flags] = args;
  let key, json = false, check = false;
  const ignore = [];
  while (flags.length) {
    const flag = flags.shift();
    if (flag === '--json') json = true;
    else if (flag === '--check') check = true;
    else if (flag === '--key' && !key) key = flags.shift();
    else if (flag === '--ignore' && flags.length) ignore.push(flags.shift());
    else throw new Error(usage);
  }
  if (!key) throw new Error(usage);
  const read = path => new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
  const report = compare(read(before), read(after), key, ignore);
  const { added, removed, changed, unchanged } = report;
  const quote = JSON.stringify;
  if (json) console.log(quote(report, null, 2));
  else {
    console.log('%d added, %d removed, %d changed, %d unchanged',
      added.length, removed.length, changed.length, unchanged);
    for (const row of added) console.log('+', quote(row[key]));
    for (const row of removed) console.log('-', quote(row[key]));
    for (const { id, edits } of changed) {
      for (const edit of edits) console.log('~', quote(id), quote(edit.column),
        quote(edit.before), '->', quote(edit.after));
    }
  }
  if (check && added.length + removed.length + changed.length) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { run(process.argv.slice(2)); }
  catch (error) { console.error('rowdelta:', error.message); process.exitCode = 2; }
}
