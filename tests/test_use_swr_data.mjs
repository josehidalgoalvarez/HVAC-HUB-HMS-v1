import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const sopViewPath = path.resolve('components/sops/SOPListView.tsx');
const ticketViewPath = path.resolve('components/tickets/TicketListView.tsx');

let passes = 0;
let failures = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passes++;
  } catch (err) {
    console.log(`  [FAIL] ${name}: ${err.message}`);
    failures++;
  }
}

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      out.push(full);
    }
  }
  return out;
}

console.log('--- useSWRData Adoption Tests ---');

const sopSrc = fs.readFileSync(sopViewPath, 'utf8');
const ticketSrc = fs.readFileSync(ticketViewPath, 'utf8');

check('1. SOPListView.tsx imports useSWRData from src/offline/useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(sopSrc),
    'Missing useSWRData import from src/offline/useSWRData'
  );
});

check("2. SOPListView.tsx calls useSWRData<SOP[]> with key 'sops' and initialData: SEED_SOPS", () => {
  assert.ok(
    /useSWRData<SOP\[\]>\(\s*'sops'\s*,\s*\w+\s*,\s*\{\s*initialData:\s*SEED_SOPS\s*\}\s*\)/.test(sopSrc),
    "Expected useSWRData<SOP[]>('sops', ..., { initialData: SEED_SOPS })"
  );
});

check('3. apiClient.getSops appears exactly once in SOPListView.tsx inside a useCallback fetcher', () => {
  const matches = sopSrc.match(/apiClient\.getSops/g) || [];
  assert.equal(matches.length, 1, `Expected 1 apiClient.getSops, found ${matches.length}`);
  assert.ok(
    /useCallback\s*\([\s\S]*?apiClient\.getSops\(\)/.test(sopSrc),
    'apiClient.getSops() must be inside a useCallback fetcher'
  );
});

check('4. SOPListView.tsx has zero appCache references', () => {
  const matches = sopSrc.match(/\bappCache\b/g) || [];
  assert.equal(matches.length, 0, `Expected 0 appCache references, found ${matches.length}`);
});

check('5. SOPListView.tsx has zero useEffect( calls', () => {
  const matches = sopSrc.match(/\buseEffect\s*\(/g) || [];
  assert.equal(matches.length, 0, `Expected 0 useEffect( calls, found ${matches.length}`);
});

check('6. PullToRefresh onRefresh is wired to the useSWRData refresh function', () => {
  const destructure = sopSrc.match(/refresh:\s*(\w+)/);
  assert.ok(destructure, 'Expected destructured refresh: <name> from useSWRData');
  const refreshVar = destructure[1];
  assert.ok(
    new RegExp(`<PullToRefresh\\s+onRefresh=\\{${refreshVar}\\}>`).test(sopSrc),
    `Expected <PullToRefresh onRefresh={${refreshVar}}>`
  );
});

check('7. SOPListView.tsx preserves useFilteredList import and zero hand-rolled toLowerCase().includes(', () => {
  assert.ok(
    /import\s*\{[^}]*\buseFilteredList\b[^}]*\}\s*from\s*['"][^'"]*useFilteredList['"]/.test(sopSrc),
    'Missing useFilteredList import'
  );
  const handRolled = sopSrc.match(/toLowerCase\(\)\.includes\(/g) || [];
  assert.equal(handRolled.length, 0, `Expected 0 toLowerCase().includes( calls, found ${handRolled.length}`);
});

check('8. useSWRData adoption count across components/ is 2 (TicketListView + SOPListView) while direct apiClient. count stays 38 (fetchers still call apiClient)', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.equal(swrConsumers.length, 2, `Expected 2 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 38, `Expected 38 direct apiClient. files, found ${apiCallers.length}`);
});

check('9. Regression guard: TicketListView.tsx still imports and calls useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(ticketSrc),
    'TicketListView.tsx missing useSWRData import'
  );
  assert.ok(/useSWRData</.test(ticketSrc), 'TicketListView.tsx missing useSWRData call');
});

console.log(`\nuseSWRData Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
