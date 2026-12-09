import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const sopViewPath = path.resolve('components/sops/SOPListView.tsx');
const ticketViewPath = path.resolve('components/tickets/TicketListView.tsx');
const sopRunsViewPath = path.resolve('components/tickets/detail/TicketSopRunsSection.tsx');
const propDetailViewPath = path.resolve('components/properties/PropertyDetailView.tsx');
const appliancePartsPath = path.resolve('components/appliances/detail/components/AppliancePartsSection.tsx');
const watchesViewPath = path.resolve('components/watches/WatchesView.tsx');
const shoppingListPath = path.resolve('components/parts/ShoppingListSection.tsx');
const insightsViewPath = path.resolve('components/insights/InsightsView.tsx');
const partsViewPath = path.resolve('components/parts/PartsView.tsx');
const ticketDetailPath = path.resolve('components/tickets/TicketDetailView.tsx');
const sopRunViewPath = path.resolve('components/sops/SOPRunView.tsx');
const dayPlanViewPath = path.resolve('components/runsheets/DayPlanView.tsx');
const stockpileInvPath = path.resolve('components/parts/StockpileInventoryView.tsx');
const batchBuilderPath = path.resolve('components/runsheets/BatchBuilderModal.tsx');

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
const sopRunsSrc = fs.readFileSync(sopRunsViewPath, 'utf8');
const propDetailSrc = fs.readFileSync(propDetailViewPath, 'utf8');
const appliancePartsSrc = fs.readFileSync(appliancePartsPath, 'utf8');
const watchesSrc = fs.readFileSync(watchesViewPath, 'utf8');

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

// Direct apiClient. count is 40: UsersAdminView.tsx added in c208382 calls the user-admin API methods directly, including write-path calls; the file is counted regardless of how its reads are written.
check('8. useSWRData adoption count across components/ is at least 2 (TicketListView + SOPListView) while direct apiClient. count stays 40 (fetchers still call apiClient)', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 2, `Expected at least 2 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

check('9. Regression guard: TicketListView.tsx still imports and calls useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(ticketSrc),
    'TicketListView.tsx missing useSWRData import'
  );
  assert.ok(/useSWRData</.test(ticketSrc), 'TicketListView.tsx missing useSWRData call');
});

check('10. TicketSopRunsSection.tsx imports useSWRData from src/offline/useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(sopRunsSrc),
    'Missing useSWRData import from src/offline/useSWRData'
  );
});

check('11. TicketSopRunsSection.tsx calls useSWRData<SOPRun[]> with a per-ticket key containing ticketId (not bare sop-runs)', () => {
  assert.ok(
    /useSWRData<SOPRun\[\]>\(\s*`sop-runs-\$\{ticketId\}`/.test(sopRunsSrc),
    'Expected useSWRData<SOPRun[]>(`sop-runs-${ticketId}`, ...)'
  );
  assert.ok(!/useSWRData<SOPRun\[\]>\(\s*'sop-runs'/.test(sopRunsSrc), 'Must not use bare sop-runs key');
});

check('12. apiClient.getSopRuns appears exactly once in TicketSopRunsSection.tsx inside a useCallback fetcher with { ticket_id: ticketId }', () => {
  const matches = sopRunsSrc.match(/apiClient\.getSopRuns/g) || [];
  assert.equal(matches.length, 1, `Expected 1 apiClient.getSopRuns, found ${matches.length}`);
  assert.ok(
    /useCallback\s*\([\s\S]*?apiClient\.getSopRuns\(\{\s*ticket_id:\s*ticketId\s*\}\)/.test(sopRunsSrc),
    'apiClient.getSopRuns({ ticket_id: ticketId }) must be inside a useCallback fetcher'
  );
});

check('13. TicketSopRunsSection.tsx has zero useEffect( calls', () => {
  const matches = sopRunsSrc.match(/\buseEffect\s*\(/g) || [];
  assert.equal(matches.length, 0, `Expected 0 useEffect( calls, found ${matches.length}`);
});

check('14. TicketSopRunsSection.tsx error banner uses sopRunsError and Retry button calls useSWRData refreshSopRuns', () => {
  assert.ok(/error:\s*sopRunsError/.test(sopRunsSrc), 'Expected error: sopRunsError from useSWRData');
  assert.ok(/refresh:\s*refreshSopRuns/.test(sopRunsSrc), 'Expected refresh: refreshSopRuns from useSWRData');
  assert.ok(/role="alert"[\s\S]*?\{sopRunsError\}/.test(sopRunsSrc), 'Expected role="alert" banner rendering {sopRunsError}');
  assert.ok(/onClick=\{refreshSopRuns\}[\s\S]*?>\s*Retry\s*<\/button>/.test(sopRunsSrc), 'Expected Retry button onClick={refreshSopRuns}');
});

check('15. useSWRData< consumers across components/ is at least 3 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 3, `Expected at least 3 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

check('16. PropertyDetailView.tsx imports useSWRData from src/offline/useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(propDetailSrc),
    'Missing useSWRData import from src/offline/useSWRData'
  );
});

check("17. PropertyDetailView.tsx calls useSWRData<Stockpile[]> with shared key 'stockpiles' and NO initialData", () => {
  assert.ok(
    /useSWRData<Stockpile\[\]>\(\s*'stockpiles'\s*,\s*\w+\s*\)/.test(propDetailSrc),
    "Expected useSWRData<Stockpile[]>('stockpiles', fetcher) with no initialData"
  );
  assert.ok(!/useSWRData<Stockpile\[\]>[\s\S]*?initialData/.test(propDetailSrc), 'PropertyDetailView must not pass initialData');
});

check('18. apiClient.getStockpiles appears exactly once in PropertyDetailView.tsx inside a useCallback fetcher', () => {
  const matches = propDetailSrc.match(/apiClient\.getStockpiles/g) || [];
  assert.equal(matches.length, 1, `Expected 1 apiClient.getStockpiles, found ${matches.length}`);
  assert.ok(
    /useCallback\s*\([\s\S]*?apiClient\.getStockpiles\(\)/.test(propDetailSrc),
    'apiClient.getStockpiles() must be inside a useCallback fetcher'
  );
});

check('19. PropertyDetailView.tsx has zero useEffect( occurrences (including React.useEffect)', () => {
  const matches = propDetailSrc.match(/\buseEffect\s*\(/g) || [];
  assert.equal(matches.length, 0, `Expected 0 useEffect( occurrences, found ${matches.length}`);
});

check('20. useSWRData< consumers across components/ is at least 4 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 4, `Expected at least 4 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

check('21. AppliancePartsSection.tsx imports useSWRData from src/offline/useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(appliancePartsSrc),
    'Missing useSWRData import from src/offline/useSWRData'
  );
});

check("22. AppliancePartsSection.tsx calls useSWRData<Part[]> with key 'parts' and initialData: SEED_PARTS", () => {
  assert.ok(
    /useSWRData<Part\[\]>\(\s*'parts'\s*,\s*\w+\s*,\s*\{\s*initialData:\s*SEED_PARTS\b/.test(appliancePartsSrc),
    "Expected useSWRData<Part[]>('parts', ..., { initialData: SEED_PARTS ... })"
  );
});

check('23. apiClient.getParts appears exactly once in AppliancePartsSection.tsx inside a useCallback fetcher with non-empty guard', () => {
  const matches = appliancePartsSrc.match(/apiClient\.getParts/g) || [];
  assert.equal(matches.length, 1, `Expected 1 apiClient.getParts, found ${matches.length}`);
  assert.ok(
    /useCallback\s*\([\s\S]*?apiClient\.getParts\(\)[\s\S]*?SEED_PARTS/.test(appliancePartsSrc),
    'apiClient.getParts() must be inside a useCallback fetcher with SEED_PARTS fallback'
  );
});

check('24. AppliancePartsSection.tsx has zero useEffect( calls and zero appCache references', () => {
  const effects = appliancePartsSrc.match(/\buseEffect\s*\(/g) || [];
  assert.equal(effects.length, 0, `Expected 0 useEffect( calls, found ${effects.length}`);
  const caches = appliancePartsSrc.match(/\bappCache\b/g) || [];
  assert.equal(caches.length, 0, `Expected 0 appCache references, found ${caches.length}`);
});

check('25. Write stays: apiClient.createManualBuyItem appears exactly once inside handleAddToBuyList with part_name/quantity/notes', () => {
  const matches = appliancePartsSrc.match(/apiClient\.createManualBuyItem/g) || [];
  assert.equal(matches.length, 1, `Expected 1 apiClient.createManualBuyItem, found ${matches.length}`);
  assert.ok(
    /handleAddToBuyList[\s\S]*?apiClient\.createManualBuyItem\(\{[\s\S]*?part_name:\s*partName[\s\S]*?quantity:\s*1[\s\S]*?notes:\s*notes/.test(appliancePartsSrc),
    'Expected unchanged createManualBuyItem call shape inside handleAddToBuyList'
  );
});

check('26. useSWRData< consumers across components/ is at least 5 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 5, `Expected at least 5 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

check('27. WatchesView.tsx imports useSWRData from src/offline/useSWRData', () => {
  assert.ok(
    /import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(watchesSrc),
    'Missing useSWRData import from src/offline/useSWRData'
  );
});

check("28. WatchesView.tsx calls useSWRData<WatchRecord[]>('watches') and useSWRData<WatchDigestResponse>('watch_digest')", () => {
  assert.ok(
    /useSWRData<WatchRecord\[\]>\(\s*'watches'\s*,\s*\w+\s*\)/.test(watchesSrc),
    "Expected useSWRData<WatchRecord[]>('watches', fetcher)"
  );
  assert.ok(
    /useSWRData<WatchDigestResponse>\(\s*'watch_digest'\s*,\s*\w+\s*\)/.test(watchesSrc),
    "Expected useSWRData<WatchDigestResponse>('watch_digest', fetcher)"
  );
});

check('29. apiClient.getWatches and apiClient.getWatchDigest each appear once inside dedicated useCallback fetchers wired to useSWRData', () => {
  const wMatches = watchesSrc.match(/apiClient\.getWatches/g) || [];
  const dMatches = watchesSrc.match(/apiClient\.getWatchDigest/g) || [];
  assert.equal(wMatches.length, 1, `Expected 1 apiClient.getWatches, found ${wMatches.length}`);
  assert.equal(dMatches.length, 1, `Expected 1 apiClient.getWatchDigest, found ${dMatches.length}`);
  assert.ok(
    /const\s+fetchWatches\s*=\s*useCallback\(\(\)\s*=>\s*apiClient\.getWatches\(\)/.test(watchesSrc)
    && /useSWRData<WatchRecord\[\]>\(\s*'watches'\s*,\s*fetchWatches\s*\)/.test(watchesSrc),
    'fetchWatches useCallback must wrap apiClient.getWatches() and be passed to useSWRData<WatchRecord[]>(\'watches\', fetchWatches)'
  );
  assert.ok(
    /const\s+fetchDigest\s*=\s*useCallback\(\(\)\s*=>\s*apiClient\.getWatchDigest\(\)/.test(watchesSrc)
    && /useSWRData<WatchDigestResponse>\(\s*'watch_digest'\s*,\s*fetchDigest\s*\)/.test(watchesSrc),
    'fetchDigest useCallback must wrap apiClient.getWatchDigest() and be passed to useSWRData<WatchDigestResponse>(\'watch_digest\', fetchDigest)'
  );
});

check('30. WatchesView.tsx has zero useEffect( calls, zero appCache references, and zero manual hvachome:refresh listener', () => {
  assert.equal((watchesSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((watchesSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(!watchesSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must be deleted');
});

check('31. WatchesView.tsx combines both hooks isLoading values with && (not ||)', () => {
  assert.ok(/const\s+isLoading\s*=\s*watchesLoading\s*&&\s*digestLoading\b/.test(watchesSrc), 'Expected isLoading = watchesLoading && digestLoading');
  assert.ok(!/watchesLoading\s*\|\|\s*digestLoading/.test(watchesSrc), 'Must NOT combine loading flags with ||');
});

check('32. Writes stay and loader is gone: zero loadData refs, all 6 writes intact, and both onRefresh props use combined refresh', () => {
  assert.equal((watchesSrc.match(/\bloadData\b/g) || []).length, 0, 'Expected 0 loadData references');
  for (const fn of ['evaluateWatches', 'snoozeWatch', 'acknowledgeWatch', 'resolveWatch', 'reactivateWatch', 'createWatch']) {
    assert.ok(watchesSrc.includes(`apiClient.${fn}`), `Missing write call apiClient.${fn}`);
  }
  assert.ok(/<PullToRefresh\s+onRefresh=\{refreshAll\}>/.test(watchesSrc), 'PullToRefresh onRefresh must call refreshAll');
  assert.ok(/<DigestSection[\s\S]*?onRefresh=\{refreshAll\}/.test(watchesSrc), 'DigestSection onRefresh must call refreshAll');
});

check('33. useSWRData< consumers across components/ at least 6 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 6, `Expected at least 6 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const shoppingListSrc = fs.readFileSync(shoppingListPath, 'utf8');

check("34. ShoppingListSection.tsx calls useSWRData<Ticket[]>('tickets-open', fetchOpenTickets) and useSWRData<ShoppingListResponse | null>('shopping-list', fetchShoppingList)", () => {
  assert.ok(
    /useSWRData<Ticket\[\]>\(\s*'tickets-open'\s*,\s*fetchOpenTickets\b/.test(shoppingListSrc),
    "Expected useSWRData<Ticket[]>('tickets-open', fetchOpenTickets, ...)"
  );
  assert.ok(
    /useSWRData<ShoppingListResponse\s*\|\s*null>\(\s*'shopping-list'\s*,\s*fetchShoppingList\s*\)/.test(shoppingListSrc),
    "Expected useSWRData<ShoppingListResponse | null>('shopping-list', fetchShoppingList)"
  );
});

check('35. fetchOpenTickets and fetchShoppingList useCallback fetchers wrap bare getTickets()+open filter and empty-guarded buildShoppingList once each', () => {
  const getTicketsMatches = shoppingListSrc.match(/apiClient\.getTickets\b/g) || [];
  const buildMatches = shoppingListSrc.match(/apiClient\.buildShoppingList\b/g) || [];
  assert.equal(getTicketsMatches.length, 1, `Expected 1 apiClient.getTickets, found ${getTicketsMatches.length}`);
  assert.equal(buildMatches.length, 1, `Expected 1 apiClient.buildShoppingList, found ${buildMatches.length}`);
  assert.ok(
    /const\s+fetchOpenTickets\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTickets\(\)\.then\(all\s*=>\s*\(all\s*\|\|\s*\[\]\)\.filter\(t\s*=>\s*t\.status\s*!==\s*'done'\s*&&\s*t\.status\s*!==\s*'closed'\)\)\s*,\s*\[\]\s*\)/.test(shoppingListSrc),
    'fetchOpenTickets must be a useCallback wrapping bare apiClient.getTickets() with open filter'
  );
  assert.ok(
    /const\s+fetchShoppingList\s*=\s*useCallback\(\(\)\s*=>\s*\{[\s\S]*?if\s*\(\s*selectedTicketIds\.length\s*===\s*0\s*\)\s*return\s+Promise\.resolve\(null\);[\s\S]*?return\s+apiClient\.buildShoppingList\(selectedTicketIds\);[\s\S]*?\},\s*\[selectedTicketIds\]\)/.test(shoppingListSrc),
    'fetchShoppingList must be a useCallback returning Promise.resolve(null) when selectedTicketIds.length === 0 and calling apiClient.buildShoppingList(selectedTicketIds) otherwise'
  );
});

check('36. ShoppingListSection.tsx has exactly 1 useEffect( (selectedTicketIds trigger), zero appCache, zero hvachome:refresh, zero mount loader', () => {
  const effects = shoppingListSrc.match(/\buseEffect\s*\(/g) || [];
  assert.equal(effects.length, 1, `Expected 1 useEffect( call, found ${effects.length}`);
  assert.equal((shoppingListSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(!shoppingListSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must not be present');
  assert.ok(!/useEffect\s*\([\s\S]*?fetchOpenTickets/.test(shoppingListSrc), 'Mount loader useEffect defining/calling fetchOpenTickets must be deleted');
});

check('37. Tickets hook has ref-guarded onSuccess pre-selecting first 5 open tickets and removes misleading switch/parts comment', () => {
  assert.ok(/useRef\(false\)/.test(shoppingListSrc), 'Expected useRef(false) guard for initial pre-select');
  assert.ok(
    /useSWRData<Ticket\[\]>\(\s*'tickets-open'\s*,\s*fetchOpenTickets\s*,\s*\{[\s\S]*?onSuccess\s*:\s*\([^)]*\)\s*=>\s*\{[\s\S]*?if\s*\(\s*!\s*didInit\.current\b[\s\S]*?didInit\.current\s*=\s*true[\s\S]*?\.slice\(\s*0\s*,\s*5\s*\)[\s\S]*?\}\s*,?\s*\}\s*\)/.test(shoppingListSrc),
    'Tickets useSWRData must carry ref-guarded onSuccess pre-selecting first 5 open tickets'
  );
  assert.ok(
    !shoppingListSrc.includes('switch or parts in title/description'),
    'Misleading "switch or parts in title/description" comment must be removed'
  );
});

check('38. clearAll uses hook setData(null), handleGenerate keeps empty guard via refreshList, and selection effect keeps length > 0 guard', () => {
  assert.ok(
    /useSWRData<ShoppingListResponse\s*\|\s*null>\(\s*'shopping-list'\s*,\s*fetchShoppingList\s*\)/.test(shoppingListSrc)
    && /setData\s*:\s*setShoppingList\b/.test(shoppingListSrc),
    "Expected setData: setShoppingList destructured from 'shopping-list' useSWRData hook"
  );
  assert.ok(
    /const\s+clearAll\s*=\s*\(\)\s*=>\s*\{\s*setSelectedTicketIds\(\[\]\);\s*setShoppingList\(null\);\s*\}/.test(shoppingListSrc),
    'clearAll must clear selectedTicketIds and call setShoppingList(null)'
  );
  assert.ok(
    /const\s+handleGenerate\s*=\s*async\s*\(\s*ticketIds:\s*number\[\]\s*\)\s*=>\s*\{\s*if\s*\(\s*ticketIds\.length\s*===\s*0\s*\)\s*\{\s*setShoppingList\(null\);\s*return;\s*\}\s*await\s+refreshList\(\);\s*\}/.test(shoppingListSrc),
    'handleGenerate must keep empty guard and call await refreshList()'
  );
  assert.ok(
    /useEffect\(\(\)\s*=>\s*\{\s*if\s*\(\s*selectedTicketIds\.length\s*>\s*0\s*\)\s*\{\s*handleGenerate\(selectedTicketIds\);\s*\}\s*\},\s*\[selectedTicketIds\]\)/.test(shoppingListSrc),
    'Selection useEffect must keep selectedTicketIds.length > 0 guard verbatim'
  );
});

check('39. useSWRData< consumers across components/ at least 7 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 7, `Expected at least 7 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const insightsSrc = fs.readFileSync(insightsViewPath, 'utf8');

check("40. InsightsView.tsx calls useSWRData<InsightSet>('insights', fetchInsights)", () => {
  assert.ok(
    /useSWRData<InsightSet>\(\s*'insights'\s*,\s*fetchInsights\s*\)/.test(insightsSrc),
    "Expected useSWRData<InsightSet>('insights', fetchInsights)"
  );
});

check('41. fetchInsights useCallback runs composite Promise.all + per-ticket getTicketVisits + returns computeInsights once each', () => {
  for (const fn of ['getTickets', 'getWatches', 'getTicketVisits']) {
    const matches = insightsSrc.match(new RegExp(`apiClient\\.${fn}\\b`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected 1 apiClient.${fn}, found ${matches.length}`);
  }
  assert.ok(
    /const\s+fetchInsights\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{[\s\S]*?Promise\.all\(\[\s*apiClient\.getTickets\(\)\s*,\s*apiClient\.getWatches\(\{\s*watch_type:\s*'part_wait'\s*\}\)\.catch\(\(\):\s*WatchRecord\[\]\s*=>\s*\[\]\)/.test(insightsSrc),
    'fetchInsights must be a useCallback running Promise.all([apiClient.getTickets(), apiClient.getWatches({ watch_type: \'part_wait\' }).catch(...)])'
  );
  assert.ok(
    /tickets\.map\(\(t\)\s*=>[\s\S]*?apiClient\s*\.?\s*getTicketVisits\(t\.id\)[\s\S]*?\.catch\(\(\)\s*=>\s*\(\{\s*id:\s*String\(t\.id\),\s*visits:\s*\[\]\s*as\s*TicketVisit\[\],\s*ok:\s*false\s*\}\)\)/.test(insightsSrc),
    'fetchInsights must map per-ticket apiClient.getTicketVisits(t.id) with { visits: [], ok: false } catch'
  );
  assert.ok(
    /return\s+computeInsights\(\{\s*tickets,\s*visitsByTicket,\s*visitHistoryMissingFor:\s*missing,\s*partWaitWatches:\s*watches,\s*now:\s*Date\.now\(\)\s*,?\s*\}\)/.test(insightsSrc),
    'fetchInsights must return computeInsights({ tickets, visitsByTicket, visitHistoryMissingFor: missing, partWaitWatches: watches, now: Date.now() })'
  );
});

check('42. InsightsView.tsx has zero useEffect(, zero appCache, zero hvachome:refresh, zero load( calls, and Retry uses refreshInsights', () => {
  assert.equal((insightsSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((insightsSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(!insightsSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must not be present');
  assert.equal((insightsSrc.match(/\bload\s*\(/g) || []).length, 0, 'Expected 0 load( references');
  assert.ok(/onClick=\{refreshInsights\}/.test(insightsSrc), 'Retry button must call onClick={refreshInsights}');
});

check('43. InsightsView.tsx preserves loading line, role="alert" error banner with refreshInsights, and VERIFY_LINE', () => {
  assert.ok(
    insightsSrc.includes('{loading && !data && <EmptyLine text="Computing patterns from ticket history..." />}'),
    'Loading EmptyLine must be preserved verbatim'
  );
  assert.ok(
    /role="alert"[\s\S]*?Could not load ticket history:\s*\{error\}[\s\S]*?onClick=\{refreshInsights\}/.test(insightsSrc),
    'Error banner must preserve role="alert", Could not load ticket history: {error}, and Retry onClick={refreshInsights}'
  );
  assert.ok(
    insightsSrc.includes("const VERIFY_LINE = 'Computed from ticket history — verify before acting.';"),
    'VERIFY_LINE must remain unchanged'
  );
});

check('44. InsightsView.tsx drops data/loading/error useState (keeps expandedKey) and destructures all 4 fields from useSWRData', () => {
  assert.ok(!/useState<InsightSet\s*\|\s*null>/.test(insightsSrc), 'data useState must be removed');
  assert.ok(!/const\s+\[loading,\s*setLoading\]\s*=\s*useState/.test(insightsSrc), 'loading useState must be removed');
  assert.ok(!/const\s+\[error,\s*setError\]\s*=\s*useState/.test(insightsSrc), 'error useState must be removed');
  assert.ok(/const\s+\[expandedKey,\s*setExpandedKey\]\s*=\s*useState<string\s*\|\s*null>\(null\)/.test(insightsSrc), 'expandedKey useState must stay');
  assert.ok(
    /const\s+\{\s*data,\s*isLoading:\s*loading,\s*error,\s*refresh:\s*refreshInsights\s*,?\s*\}\s*=\s*useSWRData<InsightSet>\(\s*'insights'\s*,\s*fetchInsights\s*\)/.test(insightsSrc),
    'Must destructure data, isLoading: loading, error, refresh: refreshInsights from useSWRData'
  );
});

check('45. useSWRData< consumers across components/ at least 8 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 8, `Expected at least 8 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const partsViewSrc = fs.readFileSync(partsViewPath, 'utf8');

check("46. PartsView.tsx calls four useSWRData hooks ('parts', 'stockpiles', 'suppliers' with initialData; 'harvestCandidates' without)", () => {
  assert.ok(
    /useSWRData<PartRecord\[\]>\(\s*'parts'\s*,\s*fetchParts\s*,\s*\{\s*initialData:\s*SEED_PARTS\s*\}\s*\)/.test(partsViewSrc),
    "Expected useSWRData<PartRecord[]>('parts', fetchParts, { initialData: SEED_PARTS })"
  );
  assert.ok(
    /useSWRData<Stockpile\[\]>\(\s*'stockpiles'\s*,\s*fetchStockpiles\s*,\s*\{\s*initialData:\s*SEED_STOCKPILES\s*\}\s*\)/.test(partsViewSrc),
    "Expected useSWRData<Stockpile[]>('stockpiles', fetchStockpiles, { initialData: SEED_STOCKPILES })"
  );
  assert.ok(
    /useSWRData<SupplierRecord\[\]>\(\s*'suppliers'\s*,\s*fetchSuppliers\s*,\s*\{\s*initialData:\s*SEED_SUPPLIERS\s*\}\s*\)/.test(partsViewSrc),
    "Expected useSWRData<SupplierRecord[]>('suppliers', fetchSuppliers, { initialData: SEED_SUPPLIERS })"
  );
  assert.ok(
    /useSWRData<HarvestCandidate\[\]>\(\s*'harvestCandidates'\s*,\s*fetchHarvestCandidates\s*\)/.test(partsViewSrc),
    "Expected useSWRData<HarvestCandidate[]>('harvestCandidates', fetchHarvestCandidates) with NO initialData"
  );
});

check('47. PartsView.tsx defines 3 guarded SEED_* useCallback fetchers + unguarded fetchHarvestCandidates, each apiClient call once', () => {
  for (const fn of ['getParts', 'getStockpiles', 'getSuppliers', 'getHarvestCandidates']) {
    const matches = partsViewSrc.match(new RegExp(`apiClient\\.${fn}\\b`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected 1 apiClient.${fn}, found ${matches.length}`);
  }
  assert.ok(
    /const\s+fetchParts\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{[\s\S]*?apiClient\.getParts\(\)[\s\S]*?res\s*&&\s*res\.length\s*>\s*0\s*\?\s*res\s*:\s*SEED_PARTS/.test(partsViewSrc),
    'fetchParts must wrap apiClient.getParts() with non-empty guard returning SEED_PARTS'
  );
  assert.ok(
    /const\s+fetchStockpiles\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{[\s\S]*?apiClient\.getStockpiles\(\)[\s\S]*?res\s*&&\s*res\.length\s*>\s*0\s*\?\s*res\s*:\s*SEED_STOCKPILES/.test(partsViewSrc),
    'fetchStockpiles must wrap apiClient.getStockpiles() with non-empty guard returning SEED_STOCKPILES'
  );
  assert.ok(
    /const\s+fetchSuppliers\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{[\s\S]*?apiClient\.getSuppliers\(\)[\s\S]*?res\s*&&\s*res\.length\s*>\s*0\s*\?\s*res\s*:\s*SEED_SUPPLIERS/.test(partsViewSrc),
    'fetchSuppliers must wrap apiClient.getSuppliers() with non-empty guard returning SEED_SUPPLIERS'
  );
  assert.ok(
    /const\s+fetchHarvestCandidates\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getHarvestCandidates\(\)\s*,\s*\[\]\s*\)/.test(partsViewSrc),
    'fetchHarvestCandidates must wrap bare apiClient.getHarvestCandidates() with NO guard'
  );
});

check('48. PartsView.tsx has zero useEffect(, zero appCache, zero hvachome:refresh, zero loadPartsData, refreshAll wired, 8-way OR loading', () => {
  assert.equal((partsViewSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((partsViewSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(!partsViewSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must be deleted');
  assert.equal((partsViewSrc.match(/\bloadPartsData\b/g) || []).length, 0, 'Expected 0 loadPartsData references');
  assert.ok(/<PullToRefresh\s+onRefresh=\{refreshAll\}>/.test(partsViewSrc), 'PullToRefresh onRefresh must call refreshAll');
  assert.ok(/onClick=\{refreshAll\}/.test(partsViewSrc), 'Refresh button onClick must call refreshAll');
  assert.ok(
    /const\s+loading\s*=\s*partsLoading\s*\|\|\s*stockpilesLoading\s*\|\|\s*suppliersLoading\s*\|\|\s*harvestLoading\s*\|\|\s*partsRevalidating\s*\|\|\s*stockpilesRevalidating\s*\|\|\s*suppliersRevalidating\s*\|\|\s*harvestRevalidating\s*;/.test(partsViewSrc),
    'loading must be the 8-way OR of all 4 isLoading and all 4 isRevalidating flags'
  );
});

check("49. PartsView.tsx writes stay (updatePart/usePart/handleAddPartSuccess) with optimistic setParts + await refreshParts(), zero appCache.set('parts', alert( preserved", () => {
  assert.equal((partsViewSrc.match(/apiClient\.updatePart\b/g) || []).length, 1, 'Expected 1 apiClient.updatePart');
  assert.equal((partsViewSrc.match(/apiClient\.usePart\b/g) || []).length, 1, 'Expected 1 apiClient.usePart');
  assert.equal((partsViewSrc.match(/appCache\.set\(\s*'parts'/g) || []).length, 0, "Expected 0 appCache.set('parts' lines");
  assert.ok(
    /handleUsePartSuccess[\s\S]*?apiClient\.updatePart[\s\S]*?setParts\(prev\s*=>[\s\S]*?await\s+refreshParts\(\);[\s\S]*?apiClient\.usePart[\s\S]*?setParts\(prev\s*=>[\s\S]*?await\s+refreshParts\(\);/.test(partsViewSrc),
    'Both branches of handleUsePartSuccess must keep optimistic setParts(prev => ...) followed by await refreshParts()'
  );
  assert.ok(
    partsViewSrc.includes("alert(err.message || 'Failed to update part in stash');"),
    'alert( in handleUsePartSuccess catch must stay verbatim'
  );
  assert.ok(
    /handleAddPartSuccess[\s\S]*?setParts\(prev\s*=>\s*\[newPart,\s*\.\.\.prev\]\);[\s\S]*?addPartModal\.close\(\);[\s\S]*?await\s+refreshParts\(\);/.test(partsViewSrc),
    'handleAddPartSuccess must keep optimistic prepend, addPartModal.close(), and await refreshParts()'
  );
});

check('50. PartsView.tsx StockTransferModal and HarvestTransferModal onSuccess call refreshAll() and keep flash messages verbatim', () => {
  assert.ok(
    /<StockTransferModal[\s\S]*?onSuccess=\{\(result\)\s*=>\s*\{\s*refreshAll\(\);[\s\S]*?between stockpiles! Provenance audit logged\./.test(partsViewSrc),
    'StockTransferModal onSuccess must call refreshAll() and preserve flash message'
  );
  assert.ok(
    /<HarvestTransferModal[\s\S]*?onSuccess=\{\(result\)\s*=>\s*\{\s*refreshAll\(\);[\s\S]*?from vacant unit! Stock transfer and append-only correction logged\./.test(partsViewSrc),
    'HarvestTransferModal onSuccess must call refreshAll() and preserve flash message'
  );
});

check('51. useSWRData< consumers across components/ at least 9 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 9, `Expected at least 9 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const ticketDetailSrc = fs.readFileSync(ticketDetailPath, 'utf8');

check('52. TicketDetailView.tsx calls five useSWRData hooks with per-ticket keys', () => {
  assert.ok(/useSWRData<Ticket\s*\|\s*null>\(\s*`ticket-\$\{ticketId\}`\s*,\s*fetchTicket\s*\)/.test(ticketDetailSrc), 'Missing ticket-${ticketId} useSWRData hook');
  assert.ok(/useSWRData<Correction\[\]>\(\s*`ticket-corrections-\$\{ticketId\}`\s*,\s*fetchCorrections\s*\)/.test(ticketDetailSrc), 'Missing ticket-corrections-${ticketId} useSWRData hook');
  assert.ok(/useSWRData<TicketTimelineEvent\[\]>\(\s*`ticket-timeline-\$\{ticketId\}`\s*,\s*fetchTimeline\s*\)/.test(ticketDetailSrc), 'Missing ticket-timeline-${ticketId} useSWRData hook');
  assert.ok(/useSWRData<TicketVisit\[\]>\(\s*`ticket-visits-\$\{ticketId\}`\s*,\s*fetchVisits\s*\)/.test(ticketDetailSrc), 'Missing ticket-visits-${ticketId} useSWRData hook');
  assert.ok(/useSWRData<TicketPart\[\]>\(\s*`ticket-parts-\$\{ticketId\}`\s*,\s*fetchParts\s*\)/.test(ticketDetailSrc), 'Missing ticket-parts-${ticketId} useSWRData hook');
});

check('53. TicketDetailView.tsx defines 5 [ticketId] useCallback fetchers (.catch(()=>[]) on timeline/visits/parts only, no catch on ticket/corrections)', () => {
  for (const fn of ['getTicket', 'getTicketCorrections', 'getTicketTimeline', 'getTicketVisits', 'getTicketParts']) {
    const matches = ticketDetailSrc.match(new RegExp(`apiClient\\.${fn}\\b`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected 1 apiClient.${fn}, found ${matches.length}`);
  }
  assert.ok(/const\s+fetchTicket\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTicket\(ticketId\)\s*,\s*\[ticketId\]\s*\)/.test(ticketDetailSrc), 'fetchTicket must be useCallback with [ticketId] and NO catch');
  assert.ok(/const\s+fetchCorrections\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTicketCorrections\(ticketId\)\s*,\s*\[ticketId\]\s*\)/.test(ticketDetailSrc), 'fetchCorrections must be useCallback with [ticketId] and NO catch');
  assert.ok(/const\s+fetchTimeline\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTicketTimeline\(ticketId\)\.catch\(\(\)\s*=>\s*\[\]\)\s*,\s*\[ticketId\]\s*\)/.test(ticketDetailSrc), 'fetchTimeline must be useCallback with [ticketId] and .catch(() => [])');
  assert.ok(/const\s+fetchVisits\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTicketVisits\(ticketId\)\.catch\(\(\)\s*=>\s*\[\]\)\s*,\s*\[ticketId\]\s*\)/.test(ticketDetailSrc), 'fetchVisits must be useCallback with [ticketId] and .catch(() => [])');
  assert.ok(/const\s+fetchParts\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTicketParts\(ticketId\)\.catch\(\(\)\s*=>\s*\[\]\)\s*,\s*\[ticketId\]\s*\)/.test(ticketDetailSrc), 'fetchParts must be useCallback with [ticketId] and .catch(() => [])');
});

check('54. TicketDetailView.tsx has zero useEffect(, zero appCache, zero hvachome:refresh, zero loadTicketData, and refreshAll at all 8 call sites', () => {
  assert.equal((ticketDetailSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((ticketDetailSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(!ticketDetailSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must not be present');
  assert.equal((ticketDetailSrc.match(/\bloadTicketData\b/g) || []).length, 0, 'Expected 0 loadTicketData references');
  assert.ok(
    /const\s+refreshAll\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{\s*await\s+Promise\.all\(\[\s*refreshTicket\(\)\s*,\s*refreshCorrections\(\)\s*,\s*refreshTimeline\(\)\s*,\s*refreshVisits\(\)\s*,\s*refreshParts\(\)\s*,?\s*\]\);\s*await\s+refreshRunSheets\(\);\s*\}/.test(ticketDetailSrc),
    'refreshAll must Promise.all the 5 core hook refresh functions plus refreshRunSheets'
  );
  for (const prop of ['onPruned={refreshAll}', 'onChildCreated={refreshAll}', 'onSaved={refreshAll}']) {
    assert.ok(ticketDetailSrc.includes(prop), `Expected ${prop} wired to refreshAll`);
  }
  const onSavedCount = (ticketDetailSrc.match(/onSaved=\{refreshAll\}/g) || []).length;
  assert.equal(onSavedCount, 4, `Expected 4 modal onSaved={refreshAll} props, found ${onSavedCount}`);
});

check('55. TicketDetailView.tsx enforces isStale guard on spinner, 5-way OR isLoading (no isRevalidating), and first non-null error', () => {
  assert.ok(/const\s+isStale\s*=\s*ticket\s*!==\s*null\s*&&\s*String\(ticket\.id\)\s*!==\s*String\(ticketId\)\s*;/.test(ticketDetailSrc), 'Missing isStale guard comparing String(ticket.id) !== String(ticketId)');
  assert.ok(/if\s*\(\s*loading\s*\|\|\s*isStale\s*\)/.test(ticketDetailSrc), 'Spinner early return must be if (loading || isStale)');
  assert.ok(/const\s+loading\s*=\s*ticketLoading\s*\|\|\s*correctionsLoading\s*\|\|\s*timelineLoading\s*\|\|\s*visitsLoading\s*\|\|\s*partsLoading\s*;/.test(ticketDetailSrc), 'loading must be 5-way OR of isLoading flags');
  assert.ok(!/\bisRevalidating\b/.test(ticketDetailSrc), 'TicketDetailView must NOT wire isRevalidating into loading');
  assert.ok(/const\s+error\s*=\s*ticketError\s*\|\|\s*correctionsError\s*\|\|\s*timelineError\s*\|\|\s*visitsError\s*\|\|\s*partsError\s*;/.test(ticketDetailSrc), 'error must be first non-null hook error');
});

check('56. TicketDetailView.tsx writes stay (markTicketPartArrived/unmarkTicketPartArrived + confirm + alert() + await refreshAll() + setTicket onTicketChange)', () => {
  assert.equal((ticketDetailSrc.match(/apiClient\.markTicketPartArrived\b/g) || []).length, 1, 'Expected 1 apiClient.markTicketPartArrived');
  assert.equal((ticketDetailSrc.match(/apiClient\.unmarkTicketPartArrived\b/g) || []).length, 1, 'Expected 1 apiClient.unmarkTicketPartArrived');
  assert.ok(
    /handleMarkPartArrived[\s\S]*?window\.confirm\([\s\S]*?await\s+apiClient\.markTicketPartArrived\(part\.id\);\s*await\s+refreshAll\(\);[\s\S]*?alert\(err\s+instanceof\s+Error\s*\?\s*err\.message\s*:\s*'Failed to mark part arrived'\);/.test(ticketDetailSrc),
    'handleMarkPartArrived must preserve window.confirm, markTicketPartArrived, await refreshAll(), and alert('
  );
  assert.ok(
    /handleUndoPartArrived[\s\S]*?await\s+apiClient\.unmarkTicketPartArrived\(part\.id\);\s*await\s+refreshAll\(\);[\s\S]*?alert\(err\s+instanceof\s+Error\s*\?\s*err\.message\s*:\s*`Failed to undo arrival for \$\{partName\}`\);/.test(ticketDetailSrc),
    'handleUndoPartArrived must preserve unmarkTicketPartArrived, await refreshAll(), and alert('
  );
  assert.ok(/setData:\s*setTicket\b/.test(ticketDetailSrc) && /onTicketChange=\{\(next\)\s*=>\s*setTicket\(next\)\}/.test(ticketDetailSrc), 'Ticket hook setData: setTicket must stay wired to onTicketChange');
});

check('57. useSWRData< consumers across components/ at least 10 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 10, `Expected at least 10 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const sopRunSrc = fs.readFileSync(sopRunViewPath, 'utf8');

check('58. SOPRunView.tsx calls three useSWRData hooks (sop-${sopId} with initialData, ticket-${ticketId ?? none}, rain-expected-...)', () => {
  assert.ok(
    /useSWRData<SOP\s*\|\s*null>\(\s*`sop-\$\{sopId\}`\s*,\s*fetchSop\s*,\s*\{\s*initialData:\s*SEED_SOPS\.find\(\(s\)\s*=>\s*s\.id\s*===\s*sopId\)\s*\?\?\s*null\s*,?\s*\}\s*\)/.test(sopRunSrc),
    'Missing sop-${sopId} useSWRData hook with SEED_SOPS initialData'
  );
  assert.ok(
    /useSWRData<Ticket\s*\|\s*null>\(\s*`ticket-\$\{ticketId\s*\?\?\s*'none'\}`\s*,\s*fetchTicket\s*\)/.test(sopRunSrc),
    "Missing ticket-${ticketId ?? 'none'} useSWRData hook"
  );
  assert.ok(
    /useSWRData<boolean>\(\s*`rain-expected-\$\{ticketId\s*\?\?\s*'none'\}-\$\{ticketExposure\}-\$\{sopExposure\}`\s*,\s*fetchRainExpected\s*\)/.test(sopRunSrc),
    'Missing exposure-keyed rain-expected useSWRData hook'
  );
});

check('59. SOPRunView.tsx defines fetchSop, fetchTicket, fetchRainExpected useCallbacks and calls each of 4 apiClient methods once', () => {
  for (const fn of ['getSop', 'getTicket', 'checkRainExpected', 'recordSopRun']) {
    const matches = sopRunSrc.match(new RegExp(`apiClient\\.${fn}\\b`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected 1 apiClient.${fn}, found ${matches.length}`);
  }
  assert.ok(
    /const\s+fetchSop\s*=\s*useCallback\(\s*async\s*\(\):\s*Promise<SOP\s*\|\s*null>\s*=>\s*\{[\s\S]*?apiClient\.getSop\(sopId\)[\s\S]*?appCache\.get<SOP\[\]>\('sops'\)[\s\S]*?if\s*\(!foundSop\)\s*\{\s*foundSop\s*=\s*SEED_SOPS\.find\(\(s\)\s*=>\s*s\.id\s*===\s*sopId\)\s*\|\|\s*null;\s*\}[\s\S]*?return\s+foundSop;\s*\},\s*\[sopId\]\s*\)/.test(sopRunSrc),
    'fetchSop must carry API -> appCache.get(\'sops\') -> SEED_SOPS chain + if (!foundSop) fallback'
  );
  assert.ok(
    /const\s+fetchTicket\s*=\s*useCallback\(\s*async\s*\(\):\s*Promise<Ticket\s*\|\s*null>\s*=>\s*\{\s*if\s*\(!ticketId\)\s*return\s+null;[\s\S]*?apiClient\.getTicket\(Number\(ticketId\)\)[\s\S]*?catch\s*\{\s*return\s+null;\s*\}\s*\},\s*\[ticketId\]\s*\)/.test(sopRunSrc),
    'fetchTicket must return null when !ticketId and catch to null'
  );
  assert.ok(
    /const\s+fetchRainExpected\s*=\s*useCallback\(\s*async\s*\(\):\s*Promise<boolean>\s*=>\s*\{\s*if\s*\(!ticketId\s*\|\|\s*!currentTicket\)\s*return\s+false;[\s\S]*?if\s*\(tExp\s*===\s*'indoor'\s*&&\s*\(!sExp\s*\|\|\s*sExp\s*===\s*'indoor'\)\)\s*return\s+false;[\s\S]*?apiClient\.checkRainExpected\(\)[\s\S]*?catch\s*\{\s*return\s+false;\s*\}\s*\},\s*\[ticketId,\s*currentTicket,\s*sop\]\s*\)/.test(sopRunSrc),
    'fetchRainExpected must guard !ticketId || !currentTicket and indoor/indoor, and catch to false'
  );
});

check('60. SOPRunView.tsx keeps 2 useEffect( calls, zero loadData, zero hvachome:refresh, appCache only in import+fetchSop, and weatherWarnings useMemo', () => {
  assert.equal((sopRunSrc.match(/\buseEffect\s*\(/g) || []).length, 2, 'Expected exactly 2 useEffect( calls');
  assert.equal((sopRunSrc.match(/\bloadData\b/g) || []).length, 0, 'Expected 0 loadData references');
  assert.ok(!sopRunSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must not be present');
  assert.equal((sopRunSrc.match(/\bappCache\b/g) || []).length, 2, 'appCache must appear only in import and inside fetchSop');
  assert.ok(
    /const\s+weatherWarnings\s*=\s*useMemo\(\(\)\s*=>\s*\{[\s\S]*?Ticket is classified as '\$\{ticketExposure\}', but this SOP involves '\$\{sopExposure\.replace\('_', ' '\)\}'\. Ensure site safety\.[\s\S]*?Rain is forecast for today\. Exterior work or ladder usage may present electrical or slip hazards\.[\s\S]*?\},\s*\[ticketId,\s*currentTicket,\s*sop,\s*rainExpected\]\s*\)/.test(sopRunSrc),
    'weatherWarnings must be a useMemo over (ticketId, currentTicket, sop, rainExpected) with both warning strings verbatim'
  );
});

check('61. SOPRunView.tsx enforces sopStale/ticketStale/currentTicket guards, 3-way OR isLoading (no isRevalidating), and currentTicket chip', () => {
  assert.ok(/const\s+sopStale\s*=\s*sop\s*!==\s*null\s*&&\s*sop\.id\s*!==\s*sopId\s*;/.test(sopRunSrc), 'Missing sopStale guard');
  assert.ok(/const\s+ticketStale\s*=\s*ticketId\s*!=\s*null\s*&&\s*ticket\s*!==\s*null\s*&&\s*String\(ticket\.id\)\s*!==\s*String\(ticketId\)\s*;/.test(sopRunSrc), 'Missing ticketStale guard');
  assert.ok(/const\s+currentTicket\s*=\s*ticketId\s*!=\s*null\s*&&\s*ticket\s*!==\s*null\s*&&\s*String\(ticket\.id\)\s*===\s*String\(ticketId\)\s*\?\s*ticket\s*:\s*null\s*;/.test(sopRunSrc), 'Missing currentTicket derivation');
  assert.ok(/if\s*\(\s*loading\s*\|\|\s*!sop\s*\|\|\s*sopStale\s*\|\|\s*ticketStale\s*\)/.test(sopRunSrc), 'Loading gate must be if (loading || !sop || sopStale || ticketStale)');
  assert.ok(/const\s+loading\s*=\s*sopLoading\s*\|\|\s*ticketLoading\s*\|\|\s*rainLoading\s*;/.test(sopRunSrc), 'loading must be 3-way OR of isLoading flags');
  assert.ok(!/\bisRevalidating\b/.test(sopRunSrc), 'SOPRunView must NOT wire isRevalidating into loading');
  assert.ok(sopRunSrc.includes('{currentTicket && (') && sopRunSrc.includes('Ticket #{currentTicket.id}') && !sopRunSrc.includes('Ticket #{ticket.id}'), 'Ticket # chip must render from currentTicket (not raw ticket)');
});

check('62. SOPRunView.tsx write stays: recordSopRun inside handleSubmitRun -> onRunFinished(result) with weatherWarnings memo and useSWRData import', () => {
  assert.ok(/import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(sopRunSrc), 'Missing useSWRData import');
  assert.equal((sopRunSrc.match(/apiClient\.recordSopRun\b/g) || []).length, 1, 'Expected 1 apiClient.recordSopRun');
  assert.ok(
    /handleSubmitRun[\s\S]*?weather_warnings:\s*weatherWarnings[\s\S]*?const\s+result\s*=\s*await\s+apiClient\.recordSopRun\(payload\);\s*onRunFinished\(result\);[\s\S]*?setSubmissionError[\s\S]*?finally\s*\{\s*setIsSubmitting\(false\);/.test(sopRunSrc),
    'handleSubmitRun must preserve payload, recordSopRun, onRunFinished(result), isSubmitting, and submissionError'
  );
});

check('63. useSWRData< consumers across components/ at least 11 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 11, `Expected at least 11 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const dayPlanSrc = fs.readFileSync(dayPlanViewPath, 'utf8');

check('64. DayPlanView.tsx calls ONE useSWRData<RunSheet | null> hook with runsheet_${currentDate} and NO initialData', () => {
  const hookCalls = dayPlanSrc.match(/\buseSWRData\s*</g) || [];
  assert.equal(hookCalls.length, 1, `Expected 1 useSWRData< call, found ${hookCalls.length}`);
  assert.ok(
    /useSWRData<RunSheet\s*\|\s*null>\(\s*`runsheet_\$\{currentDate\}`\s*,\s*fetchDayPlan\s*\)/.test(dayPlanSrc),
    'Expected useSWRData<RunSheet | null>(`runsheet_${currentDate}`, fetchDayPlan) with NO initialData'
  );
});

check('65. DayPlanView.tsx defines fetchDayPlan useCallback([currentDate]) and keeps getRunSheets(2: current-day + Past days), getRunSheet(1), deleteRunSheetBlock(2), deleteRunSheet(1)', () => {
  assert.equal((dayPlanSrc.match(/apiClient\.getRunSheets\b/g) || []).length, 2, 'Expected 2 apiClient.getRunSheets');
  assert.equal((dayPlanSrc.match(/apiClient\.getRunSheet\b/g) || []).length, 1, 'Expected 1 apiClient.getRunSheet');
  assert.equal((dayPlanSrc.match(/apiClient\.deleteRunSheetBlock\b/g) || []).length, 2, 'Expected 2 apiClient.deleteRunSheetBlock');
  assert.equal((dayPlanSrc.match(/apiClient\.deleteRunSheet\b/g) || []).length, 1, 'Expected 1 apiClient.deleteRunSheet');
  assert.ok(
    /const\s+fetchDayPlan\s*=\s*useCallback\(\s*async\s*\(\):\s*Promise<RunSheet\s*\|\s*null>\s*=>\s*\{\s*const\s+sheets\s*=\s*await\s+apiClient\.getRunSheets\(\{\s*run_date:\s*currentDate\s*\}\);\s*if\s*\(sheets\s*&&\s*sheets\.length\s*>\s*0\)\s*\{\s*return\s+await\s+apiClient\.getRunSheet\(sheets\[0\]\.id\);\s*\}\s*return\s+null;\s*\},\s*\[currentDate\]\s*\)/.test(dayPlanSrc),
    'fetchDayPlan must be a useCallback([currentDate]) calling getRunSheets then getRunSheet or returning null'
  );
});

check('66. DayPlanView.tsx has 0 useEffect(, 0 loadDayPlan, 0 hvachome:refresh, 0 setLoading(, 0 setIsUpdated(, hook-owned isUpdated/loading/error, PullToRefresh refreshSheet, appCache only in import+deleteShell', () => {
  assert.equal((dayPlanSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((dayPlanSrc.match(/\bloadDayPlan\b/g) || []).length, 0, 'Expected 0 loadDayPlan references');
  assert.ok(!dayPlanSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must be deleted');
  assert.equal((dayPlanSrc.match(/\bsetLoading\s*\(/g) || []).length, 0, 'Expected 0 setLoading( calls');
  assert.equal((dayPlanSrc.match(/\bsetIsUpdated\s*\(/g) || []).length, 0, 'Expected 0 setIsUpdated( calls');
  assert.equal((dayPlanSrc.match(/\bappCache\b/g) || []).length, 2, 'appCache must appear only in import and handleConfirmDeleteShell');
  assert.ok(/<PullToRefresh\s+onRefresh=\{refreshSheet\}>/.test(dayPlanSrc), 'PullToRefresh onRefresh must call refreshSheet');
  assert.ok(
    /const\s+\{\s*data:\s*activeRunSheet,\s*setData:\s*setActiveRunSheet,\s*isLoading:\s*loading,\s*isUpdated,\s*error,\s*refresh:\s*refreshSheet\s*,?\s*\}\s*=\s*useSWRData<RunSheet\s*\|\s*null>/.test(dayPlanSrc),
    'Must destructure activeRunSheet, setActiveRunSheet, loading, isUpdated, error, refreshSheet from useSWRData'
  );
});

check('67. DayPlanView.tsx delete handlers: deleteShell nulls cache, remove+clear await refreshSheet() without getRunSheet/appCache.set, local updates intact', () => {
  assert.ok(
    /handleConfirmDeleteShell[\s\S]*?const\s+cacheKey\s*=\s*`runsheet_\$\{currentDate\}`;\s*await\s+appCache\.set\(cacheKey,\s*null\);\s*setActiveRunSheet\(null\);/.test(dayPlanSrc),
    'handleConfirmDeleteShell must keep appCache.set(cacheKey, null) and setActiveRunSheet(null)'
  );
  assert.ok(
    /handleConfirmRemoveBlock[\s\S]*?await\s+apiClient\.deleteRunSheetBlock\(activeRunSheet\.id,\s*targetBlock\.id\);\s*await\s+refreshSheet\(\);[\s\S]*?setRemovingBlock\(null\);/.test(dayPlanSrc),
    'handleConfirmRemoveBlock must call await refreshSheet()'
  );
  assert.ok(
    /handleConfirmClearPlan[\s\S]*?await\s+refreshSheet\(\);\s*setShowClearPlanModal\(false\);/.test(dayPlanSrc),
    'handleConfirmClearPlan must call await refreshSheet()'
  );
  assert.ok(
    /handleBlockUpdated[\s\S]*?setActiveRunSheet\(\(prev\)\s*=>/.test(dayPlanSrc)
    && /<BatchBuilderModal[\s\S]*?setActiveRunSheet\(sheet\);\s*if\s*\(sheet\.run_date\)\s*\{\s*setCurrentDate\(sheet\.run_date\);/.test(dayPlanSrc),
    'handleBlockUpdated and BatchBuilderModal onSuccess must keep setActiveRunSheet updates intact'
  );
});

check('68. DayPlanView.tsx renders error || actionError banner with setActionError(null) dismiss, 3 setActionError(msg) catches, and preserves isUpdated/LoadingState/EmptyState', () => {
  assert.ok(
    dayPlanSrc.includes('{(error || actionError) && (')
    && dayPlanSrc.includes('<span>{error || actionError}</span>')
    && dayPlanSrc.includes('onClick={() => setActionError(null)}'),
    'Error banner must render (error || actionError) and dismiss via setActionError(null)'
  );
  assert.equal((dayPlanSrc.match(/\bsetActionError\(msg\)/g) || []).length, 3, 'Expected 3 setActionError(msg) calls in delete catches');
  assert.equal((dayPlanSrc.match(/\bsetError\(/g) || []).length, 0, 'Expected 0 setError( calls');
  assert.ok(dayPlanSrc.includes('{isUpdated && (') && dayPlanSrc.includes('<span>Day Plan updated</span>'), 'isUpdated toast render must stay verbatim');
  assert.ok(dayPlanSrc.includes('{loading && !activeRunSheet ? (') && dayPlanSrc.includes('<LoadingState message="Loading day-plan route blocks..." tone="muted" />'), 'LoadingState branch must stay verbatim');
  assert.ok(dayPlanSrc.includes('No day plan scheduled for {currentDate}'), 'EmptyState branch must stay verbatim');
});

check('69. useSWRData< consumers across components/ at least 12 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 12, `Expected at least 12 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const stockpileInvSrc = fs.readFileSync(stockpileInvPath, 'utf8');

check('70. StockpileInventoryView.tsx calls SIX useSWRData hooks with the specced keys/types and NO initialData', () => {
  const hookCalls = stockpileInvSrc.match(/\buseSWRData\s*</g) || [];
  assert.equal(hookCalls.length, 6, `Expected 6 useSWRData< calls, found ${hookCalls.length}`);
  assert.ok(/useSWRData<Stockpile\[\]>\(\s*'stockpiles'\s*,\s*fetchStockpiles\s*\)/.test(stockpileInvSrc), 'Missing stockpiles hook');
  assert.ok(/useSWRData<PartRecord\[\]>\(\s*'parts'\s*,\s*fetchParts\s*\)/.test(stockpileInvSrc), 'Missing parts hook');
  assert.ok(/useSWRData<StockpilePartItem\[\]>\(\s*cacheKey\s*,\s*fetchItems\s*\)/.test(stockpileInvSrc), 'Missing cacheKey items hook');
  assert.ok(/useSWRData<any\[\]>\(\s*appCacheKey\s*,\s*fetchAppliances\s*\)/.test(stockpileInvSrc), 'Missing appCacheKey appliances hook');
  assert.ok(/useSWRData<EquipmentItem\[\]>\(\s*eqCacheKey\s*,\s*fetchEquipment\s*\)/.test(stockpileInvSrc), 'Missing eqCacheKey equipment hook');
  assert.ok(/useSWRData<any\[\]>\(\s*historyCacheKey\s*,\s*fetchHistory\s*\)/.test(stockpileInvSrc), 'Missing historyCacheKey history hook');
  assert.ok(!/\binitialData\b/.test(stockpileInvSrc), 'StockpileInventoryView must pass NO initialData');
});

check('71. StockpileInventoryView.tsx defines 6 useCallback fetchers (bare stockpiles/parts; [stockpileId] + Array.isArray guards on 3)', () => {
  for (const fn of ['getStockpiles', 'getParts', 'getStockpileParts', 'getStockpileAppliances', 'getStockpileEquipment', 'getStockpileCountHistory']) {
    const matches = stockpileInvSrc.match(new RegExp(`apiClient\\.${fn}\\b`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected 1 apiClient.${fn}, found ${matches.length}`);
  }
  assert.ok(/const\s+fetchStockpiles\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getStockpiles\(\)\s*,\s*\[\]\s*\)/.test(stockpileInvSrc), 'fetchStockpiles must be bare useCallback([])');
  assert.ok(/const\s+fetchParts\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getParts\(\)\s*,\s*\[\]\s*\)/.test(stockpileInvSrc), 'fetchParts must be bare useCallback([])');
  assert.ok(/const\s+fetchItems\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getStockpileParts\(stockpileId\)\s*,\s*\[stockpileId\]\s*\)/.test(stockpileInvSrc), 'fetchItems must be useCallback([stockpileId])');
  assert.ok(/const\s+fetchAppliances\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{\s*const\s+res\s*=\s*await\s+apiClient\.getStockpileAppliances\(stockpileId\);\s*return\s+Array\.isArray\(res\)\s*\?\s*res\s*:\s*null;\s*\}\s*,\s*\[stockpileId\]\s*\)/.test(stockpileInvSrc), 'fetchAppliances must guard Array.isArray(res) ? res : null');
  assert.ok(/const\s+fetchEquipment\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{\s*const\s+res\s*=\s*await\s+apiClient\.getStockpileEquipment\(stockpileId\);\s*return\s+Array\.isArray\(res\)\s*\?\s*res\s*:\s*null;\s*\}\s*,\s*\[stockpileId\]\s*\)/.test(stockpileInvSrc), 'fetchEquipment must guard Array.isArray(res) ? res : null');
  assert.ok(/const\s+fetchHistory\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{\s*const\s+res\s*=\s*await\s+apiClient\.getStockpileCountHistory\(stockpileId\);\s*return\s+Array\.isArray\(res\)\s*\?\s*res\s*:\s*null;\s*\}\s*,\s*\[stockpileId\]\s*\)/.test(stockpileInvSrc), 'fetchHistory must guard Array.isArray(res) ? res : null');
});

check('72. StockpileInventoryView.tsx has 0 useEffect(, 0 loadData, 0 hvachome:refresh, 0 appCache, stockpile memo, 12-way OR loading, refreshAll button+PullToRefresh', () => {
  assert.equal((stockpileInvSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((stockpileInvSrc.match(/\bloadData\b/g) || []).length, 0, 'Expected 0 loadData references');
  assert.ok(!stockpileInvSrc.includes("window.addEventListener('hvachome:refresh'"), 'Manual hvachome:refresh listener must be deleted');
  assert.equal((stockpileInvSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(/const\s+stockpile\s*=\s*useMemo\(\s*\(\)\s*=>\s*allStockpiles\??\.find\(s\s*=>\s*String\(s\.id\)\s*===\s*String\(stockpileId\)\)\s*\?\?\s*null\s*,\s*\[allStockpiles,\s*stockpileId\]\s*\)/.test(stockpileInvSrc), 'stockpile must be a useMemo over allStockpiles');
  assert.ok(
    /const\s+loading\s*=\s*stockpilesLoading\s*\|\|\s*stockpilesRevalidating\s*\|\|\s*partsLoading\s*\|\|\s*partsRevalidating\s*\|\|\s*itemsLoading\s*\|\|\s*itemsRevalidating\s*\|\|\s*appliancesLoading\s*\|\|\s*appliancesRevalidating\s*\|\|\s*equipmentLoading\s*\|\|\s*equipmentRevalidating\s*\|\|\s*historyLoading\s*\|\|\s*historyRevalidating\s*;/.test(stockpileInvSrc),
    'loading must be the 12-way OR of all 6 isLoading + all 6 isRevalidating'
  );
  assert.ok(/onClick=\{refreshAll\}[\s\S]*?disabled=\{loading\}/.test(stockpileInvSrc), 'Refresh button must call refreshAll and disable on loading');
  assert.ok(/<PullToRefresh\s+onRefresh=\{refreshAll\}>/.test(stockpileInvSrc), 'PullToRefresh onRefresh must call refreshAll');
});

check('73. StockpileInventoryView.tsx defines refreshAll over all 6 refreshes and calls await refreshAll() at all 10 handler sites', () => {
  assert.ok(
    /const\s+refreshAll\s*=\s*useCallback\(\s*async\s*\(\)\s*=>\s*\{\s*await\s+Promise\.all\(\[\s*refreshStockpiles\(\)\s*,\s*refreshParts\(\)\s*,\s*refreshItems\(\)\s*,\s*refreshAppliances\(\)\s*,\s*refreshEquipment\(\)\s*,\s*refreshHistory\(\)\s*,?\s*\]\);\s*\}/.test(stockpileInvSrc),
    'refreshAll must Promise.all all 6 hook refresh functions'
  );
  const awaitRefreshCount = (stockpileInvSrc.match(/await\s+refreshAll\(\);/g) || []).length;
  assert.equal(awaitRefreshCount, 10, `Expected 10 await refreshAll(); calls in handlers, found ${awaitRefreshCount}`);
});

check('74. StockpileInventoryView.tsx keeps all 8 writes once each with alert( catches and await refreshAll()', () => {
  for (const fn of ['submitCountAudit', 'moveAppliance', 'createStoredAppliance', 'createEquipment', 'updateEquipment', 'deleteEquipment', 'updatePart', 'usePart']) {
    const matches = stockpileInvSrc.match(new RegExp(`apiClient\\.${fn}\\b`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected 1 apiClient.${fn}, found ${matches.length}`);
  }
  assert.ok(/handleUsePartSuccess[\s\S]*?apiClient\.updatePart[\s\S]*?await\s+refreshAll\(\);[\s\S]*?apiClient\.usePart[\s\S]*?await\s+refreshAll\(\);/.test(stockpileInvSrc), 'handleUsePartSuccess restock and consume branches must await refreshAll()');
  for (const msg of ['Failed to record count audit', 'Failed to update appliance disposition', 'Failed to update equipment status', 'Failed to delete equipment', 'Failed to update part stock']) {
    assert.ok(stockpileInvSrc.includes(msg), `Missing alert error message: ${msg}`);
  }
});

check('75. StockpileInventoryView.tsx preserves 2 EmptyStates, metrics, useFilteredList, modal props, and useSWRData import', () => {
  assert.ok(/import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(stockpileInvSrc), 'Missing useSWRData import');
  assert.equal((stockpileInvSrc.match(/<EmptyState\b/g) || []).length, 2, 'Expected 2 <EmptyState> blocks');
  for (const sym of ['totalPartsCount', 'totalQuantityUnits', 'lowStockCount', 'tbdCount', 'auditedAllocationIds', 'neverCountedCount', 'lastCountDate', 'isCentralNode', 'useFilteredList']) {
    assert.ok(stockpileInvSrc.includes(sym), `Missing preserved symbol: ${sym}`);
  }
  assert.ok(stockpileInvSrc.includes('allParts={allParts}') && stockpileInvSrc.includes('allStockpiles={allStockpiles}') && stockpileInvSrc.includes('auditEvents={auditHistory}'), 'Missing parent modal props');
  const sharedModalsSrc = fs.readFileSync(path.resolve('components/parts/StockpileSharedModals.tsx'), 'utf8');
  assert.ok(sharedModalsSrc.includes('parts={allParts}') && sharedModalsSrc.includes('stockpiles={allStockpiles}'), 'Missing child modal props in StockpileSharedModals.tsx');
});

check('76. useSWRData< consumers across components/ at least 13 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.ok(swrConsumers.length >= 13, `Expected at least 13 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const batchBuilderSrc = fs.readFileSync(batchBuilderPath, 'utf8');

check('77. BatchBuilderModal.tsx calls ONE useSWRData<Ticket[]>(\'tickets\', fetchTickets) with NO initialData and bare useCallback([]) getTickets fetcher', () => {
  const hookCalls = batchBuilderSrc.match(/\buseSWRData\s*</g) || [];
  assert.equal(hookCalls.length, 1, `Expected 1 useSWRData< call, found ${hookCalls.length}`);
  assert.ok(/useSWRData<Ticket\[\]>\(\s*'tickets'\s*,\s*fetchTickets\s*,/.test(batchBuilderSrc), 'Missing useSWRData<Ticket[]>(\'tickets\', fetchTickets, ...)');
  assert.ok(!/\binitialData\b/.test(batchBuilderSrc), 'BatchBuilderModal must pass NO initialData');
  assert.ok(/const\s+fetchTickets\s*=\s*useCallback\(\s*\(\)\s*=>\s*apiClient\.getTickets\(\)\s*,\s*\[\]\s*\)/.test(batchBuilderSrc), 'fetchTickets must be bare useCallback([]) wrapping apiClient.getTickets()');
});

check('78. BatchBuilderModal.tsx filters actionable tickets in a useMemo over hook data and pre-selects in onSuccess behind didInit useRef guard', () => {
  assert.ok(/const\s+filterActionable\s*=\s*\(list:\s*Ticket\[\]\)\s*=>/.test(batchBuilderSrc), 'Missing filterActionable helper');
  assert.ok(/const\s+tickets\s*=\s*useMemo\(\s*\(\)\s*=>\s*filterActionable\(ticketsData\s*\?\?\s*\[\]\)\s*,\s*\[ticketsData\]\s*\)/.test(batchBuilderSrc), 'tickets must be useMemo over filterActionable(ticketsData ?? [])');
  assert.ok(/const\s+didInit\s*=\s*useRef\(false\);/.test(batchBuilderSrc), 'Missing didInit useRef(false)');
  assert.ok(/onSuccess:\s*\(fresh\)\s*=>\s*\{\s*if\s*\(didInit\.current\)\s*return;\s*didInit\.current\s*=\s*true;\s*setSelectedTicketIds\(filterActionable\(fresh\s*\?\?\s*\[\]\)\.map\(\(t\)\s*=>\s*String\(t\.id\)\)\);\s*\}/.test(batchBuilderSrc), 'onSuccess must guard pre-select-all with didInit ref');
});

check('79. BatchBuilderModal.tsx has 0 useEffect(, 0 loadOpenTickets, 0 appCache, no loadingTickets useState, and isLoading-only loadingTickets', () => {
  assert.equal((batchBuilderSrc.match(/\buseEffect\s*\(/g) || []).length, 0, 'Expected 0 useEffect( calls');
  assert.equal((batchBuilderSrc.match(/\bloadOpenTickets\b/g) || []).length, 0, 'Expected 0 loadOpenTickets references');
  assert.equal((batchBuilderSrc.match(/\bappCache\b/g) || []).length, 0, 'Expected 0 appCache references');
  assert.ok(!batchBuilderSrc.includes('const [loadingTickets, setLoadingTickets]'), 'loadingTickets useState must be deleted');
  assert.ok(/isLoading:\s*loadingTickets/.test(batchBuilderSrc), 'loadingTickets must be destructured from useSWRData isLoading');
  assert.ok(!/\bisRevalidating\b/.test(batchBuilderSrc), 'BatchBuilderModal must not use isRevalidating in loading flag');
  assert.ok(batchBuilderSrc.includes('<LoadingState\n              message="Loading open tickets..."'), '<LoadingState> render must stay verbatim');
});

check('80. BatchBuilderModal.tsx renders <ModalError message={modalState.error || ticketsError} /> and deletes loader modalState.setError(null)', () => {
  assert.ok(/error:\s*ticketsError/.test(batchBuilderSrc), 'Missing error: ticketsError destructure from useSWRData');
  assert.ok(batchBuilderSrc.includes('<ModalError message={modalState.error || ticketsError} />'), 'Missing combined <ModalError message={modalState.error || ticketsError} />');
  assert.ok(!batchBuilderSrc.includes('modalState.setError(null);'), 'Loader modalState.setError(null) must be deleted');
});

check('81. BatchBuilderModal.tsx keeps both writes verbatim inside modalState.submit with NO refreshAll', () => {
  assert.equal((batchBuilderSrc.match(/\buseSWRData\s*</g) || []).length, 1, 'Expected migrated 1 useSWRData< hook');
  assert.equal((batchBuilderSrc.match(/\brefreshAll\b/g) || []).length, 0, 'Expected 0 refreshAll references');
  assert.ok(batchBuilderSrc.includes("modalState.setError('Please select at least 1 ticket to batch.');"), 'Missing empty-selection error');
  assert.ok(batchBuilderSrc.includes('await apiClient.suggestRunSheetBatch({\n        ticket_ids: selectedTicketIds,\n        start_time: startTime,\n      });'), 'Missing suggestRunSheetBatch payload');
  assert.ok(batchBuilderSrc.includes('if (reorderedBlocks.length === 0) return;'), 'Missing empty-blocks guard');
  assert.ok(batchBuilderSrc.includes('const newSheet = await apiClient.createRunSheet({\n        run_date: runDate,\n        status: \'active\',\n        notes: `Batch scheduled with ${reorderedBlocks.length} travel-clustered blocks`,\n        blocks: reorderedBlocks,\n      });'), 'Missing createRunSheet payload');
});

check('82. BatchBuilderModal.tsx preserves useSWRData import and pick/review render, selection, reorder, LoadingState, EmptyState, metrics, notice pills, carry alert', () => {
  assert.ok(/import\s*\{[^}]*\buseSWRData\b[^}]*\}\s*from\s*['"][^'"]*src\/offline\/useSWRData['"]/.test(batchBuilderSrc), 'Missing useSWRData import');
  for (const sym of [
    "step === 'pick'",
    "step === 'review'",
    'toggleTicket',
    'selectAll',
    'deselectAll',
    'moveBlock',
    'sort_order: idx + 1',
    '<LoadingState',
    '<EmptyState',
    'total_tickets',
    'total_sites',
    'estimated_work_minutes',
    'estimated_travel_minutes',
    'notice_gate_status',
    'exceeds_carry_capacity',
  ]) {
    assert.ok(batchBuilderSrc.includes(sym), `Missing preserved symbol: ${sym}`);
  }
});

check('83. useSWRData< consumers across components/ number 14 while direct apiClient. files stay 40', () => {
  const roots = ['components', 'context', 'hooks', 'utils', 'src'].map((d) => path.resolve(d));
  const files = roots.flatMap((r) => collectFiles(r));
  const swrConsumers = files.filter((f) => !f.endsWith('useSWRData.ts') && /\buseSWRData\s*</.test(fs.readFileSync(f, 'utf8')));
  assert.equal(swrConsumers.length, 14, `Expected 14 useSWRData< consumers, found ${swrConsumers.length}`);
  const apiCallers = files.filter((f) => fs.readFileSync(f, 'utf8').includes('apiClient.'));
  assert.equal(apiCallers.length, 40, `Expected 40 direct apiClient. files, found ${apiCallers.length}`);
});

const swrHookPath = path.resolve('src/offline/useSWRData.ts');

check('84. useSWRData.ts revalidate clears state with setData(null) when fresh === null', () => {
  const src = fs.readFileSync(swrHookPath, 'utf8');
  assert.ok(/if\s*\(\s*fresh\s*===\s*null\s*\)[\s\S]*?setData\(null\)/.test(src), 'Expected fresh === null branch calling setData(null)');
});

check('85. useSWRData.ts revalidate calls appCache.invalidate(key) on fresh === null and never appCache.set(key, null)', () => {
  const src = fs.readFileSync(swrHookPath, 'utf8');
  const nullBranch = src.match(/if\s*\(\s*fresh\s*===\s*null\s*\)\s*\{([\s\S]*?)\}/);
  assert.ok(nullBranch, 'Missing fresh === null block');
  assert.ok(nullBranch[1].includes('appCache.invalidate(key)'), 'Expected appCache.invalidate(key) in fresh === null branch');
  assert.ok(!nullBranch[1].includes('appCache.set'), 'Must not call appCache.set in fresh === null branch');
});

check('86. useSWRData.ts revalidate does not call setIsUpdated on the fresh === null path', () => {
  const src = fs.readFileSync(swrHookPath, 'utf8');
  const nullBranch = src.match(/if\s*\(\s*fresh\s*===\s*null\s*\)\s*\{([\s\S]*?)\}/);
  assert.ok(nullBranch, 'Missing fresh === null block');
  assert.ok(!nullBranch[1].includes('setIsUpdated'), 'Must not call setIsUpdated in fresh === null branch');
});

check('87. useSWRData.ts revalidate leaves data untouched when fresh === undefined', () => {
  const src = fs.readFileSync(swrHookPath, 'utf8');
  assert.ok(/else\s+if\s*\(\s*fresh\s*!==\s*undefined\s*\)/.test(src), 'Expected else if (fresh !== undefined) so undefined leaves data untouched');
});

check('88. useSWRData.ts revalidate preserves non-null path (setData diff, appCache.set, onSuccessRef)', () => {
  const src = fs.readFileSync(swrHookPath, 'utf8');
  const nonNullBranch = src.match(/else\s+if\s*\(\s*fresh\s*!==\s*undefined\s*\)\s*\{([\s\S]*?)\n\s{8}\}/);
  assert.ok(nonNullBranch, 'Missing else if (fresh !== undefined) block');
  assert.ok(nonNullBranch[1].includes('JSON.stringify(prev) !== JSON.stringify(fresh)'), 'Missing diff check');
  assert.ok(nonNullBranch[1].includes('await appCache.set(key, fresh)'), 'Missing appCache.set(key, fresh)');
  assert.ok(nonNullBranch[1].includes('onSuccessRef.current?.(fresh)'), 'Missing onSuccessRef.current?.(fresh)');
});

console.log(`\nuseSWRData Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
