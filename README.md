# RowDelta CSV

Compare two CSV snapshots by a unique column. Find stock changes, new members or missing records even when a spreadsheet has been sorted or its columns rearranged.

Runs offline in your browser or with Node.js 22 or newer. No package installation, accounts or uploads.

## Try it in your browser

**[Download the comparison tool](https://github.com/SiashY/rowdelta-csv/releases/latest/download/index.html)** and open `index.html` in your browser. The sample runs immediately. No Node.js required. You can also [download the ZIP](https://github.com/SiashY/rowdelta-csv/archive/refs/heads/main.zip), extract it and open the same file.

1. Choose your before and after CSVs. Both stay on your computer.
2. Pick a unique column under **Match by**. Ignore fields like export timestamps, then click **Compare rows**.
3. Filter by ID to inspect a record. The table shows up to 200 matching differences. **Download JSON** saves the entire report, including unfiltered rows and all fields of added or removed records.

[Report a problem or suggest an improvement](https://github.com/SiashY/rowdelta-csv/issues/new). What were you comparing, which column identified a record, and what result did you expect? Use fictional examples and keep private files out of public issues.

## Try the CLI

Download and extract the repository, open a terminal in the extracted folder and run:

```sh
node rowdelta.mjs examples/before.csv examples/after.csv --key sku
```

```text
1 added, 1 removed, 1 changed, 1 unchanged
+ "004"
- "002"
~ "001" "stock" "12" -> "9"
```

The notebook lost three units. The eraser moved to the first row and still counts as unchanged.

## Compare your own files

```sh
node rowdelta.mjs monday.csv friday.csv --key "Order ID" --ignore updated_at
node rowdelta.mjs monday.csv friday.csv --key "Order ID" --json > changes.json
node rowdelta.mjs expected.csv actual.csv --key sku --check
```

- `--key` names a required, unique, nonblank column in each file.
- Repeat `--ignore` to skip volatile fields when checking for edits. Added and removed JSON records still include all fields.
- `--json` returns the key name, added and removed records, changed IDs with cell edits, and an unchanged count. Reports can contain sensitive values. Review them before sharing.
- `--check` exits with 1 when differences exist. Successful runs otherwise return 0. Invalid inputs or arguments return 2 and print errors to stderr.

## Input rules

Use UTF-8, comma-separated files with the same set of unique, nonblank headers. Quoted commas, doubled quotes, multiline fields and a leading UTF-8 BOM are supported. Completely empty lines are skipped. Keys and values are exact text, so `001` differs from `1` and spaces matter. Both files must fit in memory. Export Excel sheets as CSV before comparing.

## Contributing

Keep the shared CSV functions in `index.html` and `rowdelta.mjs` identical, dropping the module exports in HTML. Run `node --test` from the project folder. For a bug report, include two small synthetic CSVs, the command, your Node version and the expected result. Please keep personal data out of issues and pull requests. For changes, add a regression test and update the examples if output changes.

Potential contributions include tab-separated files and keys spanning multiple columns. Open an issue to discuss the command syntax first.

## License

[MIT](LICENSE)
