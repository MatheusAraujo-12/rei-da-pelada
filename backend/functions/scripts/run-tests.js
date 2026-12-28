// Cross-platform test file discovery + runner for `npm test`.
// Node's own `node --test <dir>` recursive discovery is inconsistent across
// platforms/versions, so we walk `src` ourselves and hand explicit file paths
// to the built-in test runner (no extra dependency needed).
const path = require('node:path');
const fs = require('node:fs');
const { run } = require('node:test');
const { tap } = require('node:test/reporters');

const SRC_DIR = path.join(__dirname, '..', 'src');

const findTestFiles = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    return entries.flatMap((entry) => {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) return findTestFiles(fullPath);
        if (entry.isFile() && entry.name.endsWith('.test.js')) return [fullPath];
        return [];
    });
};

const testFiles = findTestFiles(SRC_DIR);

if (testFiles.length === 0) {
    console.error('No *.test.js files found under src/.');
    process.exit(1);
}

const stream = run({ files: testFiles });
let failed = false;

stream.on('test:fail', () => { failed = true; });
stream.compose(tap).pipe(process.stdout);
stream.on('end', () => process.exit(failed ? 1 : 0));
