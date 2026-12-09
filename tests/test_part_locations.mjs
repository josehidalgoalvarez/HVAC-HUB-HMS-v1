import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';

const partSearchPath = path.resolve('components/parts/PartSearchSection.tsx');
const src = fs.readFileSync(partSearchPath, 'utf8');

let passes = 0;
let failures = 0;

function check(name, fn) {
  try {
    fn();
    passes++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failures++;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

console.log('--- Part Locations Menu Tests ---');

check('1. getStockpileGroup is exported and maps verified live names to Mechanical rooms, Sea cans, and Storage depots', () => {
  const fnMatch = src.match(/export function getStockpileGroup\([^)]*\)[^{]*\{([\s\S]*?)\n\}/);
  assert.ok(fnMatch, 'PartSearchSection.tsx missing exported getStockpileGroup function');
  const getStockpileGroup = new Function('name', fnMatch[1]);

  assert.equal(getStockpileGroup('1721 Bath Mech Room'), 'Mechanical rooms');
  assert.equal(getStockpileGroup('1731/1733 Shared Mech Room'), 'Mechanical rooms');
  assert.equal(getStockpileGroup('Sea Can 6'), 'Sea cans');
  assert.equal(getStockpileGroup('698 McKay Sea Containers'), 'Sea cans');
  assert.equal(getStockpileGroup('698 McKay St Warehouse'), 'Storage depots');
  assert.equal(getStockpileGroup('810 Blackburn Mews'), 'Storage depots');
  assert.equal(getStockpileGroup('509 Days Rd Storage'), 'Storage depots');
  assert.equal(getStockpileGroup('265 Ontario, Basement'), 'Storage depots');
});

check('2. Three group headers render in order (Mechanical rooms, Storage depots, Sea cans) with type color/icon and All Locations chip above them', () => {
  const allLocIdx = src.indexOf('All Locations ({stockpiles.length})');
  const mechIdx = src.indexOf("'Mechanical rooms'");
  const depotIdx = src.indexOf("'Storage depots'");
  const seaIdx = src.indexOf("'Sea cans'");
  assert.ok(allLocIdx !== -1 && mechIdx !== -1 && depotIdx !== -1 && seaIdx !== -1, 'Missing group definitions or All Locations chip');
  assert.ok(mechIdx < depotIdx && depotIdx < seaIdx, 'Groups must be ordered Mechanical rooms, Storage depots, Sea cans');
  assert.ok(src.includes('thermostat') && src.includes('warehouse') && src.includes('local_shipping'), 'Missing verified Material Symbols icons for groups');
  assert.ok(src.includes('GROUP_ORDER.map') || src.includes('groups.map'), 'Missing group header rendering loop');
});

check('3. Chips use type colors (amber for mech rooms, primary blue for depots, green for sea cans) with solid selected and tinted+dot unselected', () => {
  assert.ok(src.includes('bg-amber-50') && src.includes('bg-amber-500'), 'Missing amber colors for Mechanical rooms');
  assert.ok(src.includes('bg-primary') && src.includes('border-primary'), 'Missing primary blue colors for Storage depots');
  assert.ok(src.includes('bg-green-50') && src.includes('bg-green-500'), 'Missing green colors for Sea cans');
  assert.ok(src.includes('rounded-full') && src.includes('dotClass'), 'Unselected chips must render a colored dot');
});

check('4. Each chip renders {abbr} · {n} parts from distinct_parts_count / total_units_count without inventing plant counts', () => {
  assert.ok(src.includes('distinct_parts_count') && src.includes('total_units_count'), 'Must read distinct_parts_count and total_units_count from stockpile record');
  assert.ok(src.includes('{abbrLabel} · {partsCount} parts'), 'Chip text must match {abbr} · {n} parts format');
});

check('5. Empty locations in Storage depots and Sea cans render dashed/muted; Mechanical rooms never render dashed', () => {
  assert.ok(src.includes('border-dashed') && src.includes('opacity-65'), 'Missing dashed/muted styling for empty depots/sea cans');
  assert.ok(
    src.includes("group !== 'Mechanical rooms'") || src.includes("groupId !== 'Mechanical rooms'"),
    'Must explicitly exclude Mechanical rooms from dashed empty treatment'
  );
});

check('6. Plain-language explainer sentence is rendered above the filter input', () => {
  const explainer = 'Pick a place to see what lives there. Mechanical rooms hold the equipment that feeds a building. Depots hold spare parts.';
  const expIdx = src.indexOf(explainer);
  const inputIdx = src.indexOf('placeholder="Filter locations…"');
  assert.ok(expIdx !== -1 && inputIdx !== -1 && expIdx < inputIdx, 'Explainer sentence must appear above Filter locations input');
});

check('7. Selected-location banner shows full name, location, counts, group name, and last-checked line', () => {
  const bannerStart = src.indexOf('data-testid="depot-inventory-banner"');
  const bannerEnd = src.indexOf('{/* Parts & Harvest Candidates List */}', bannerStart);
  const banner = src.slice(bannerStart, bannerEnd);
  assert.ok(banner.includes('activeSp.name') && banner.includes('activeSp.location'), 'Banner missing name or location');
  assert.ok(banner.includes('distinct_parts_count') && banner.includes('total_units_count'), 'Banner missing parts/units counts');
  assert.ok(banner.includes('getStockpileGroup(activeSp.name)'), 'Banner missing group name');
  assert.ok(banner.includes('formatLastChecked') && banner.includes('Not checked yet') && banner.includes('Stale'), 'Banner missing last-checked line');
});

check('8. Search filters across groups, hides empty groups, collapsed default shows first row per group, Show all expands all groups', () => {
  assert.ok(!src.includes('max-h-[84px]'), 'Old flat max-h-[84px] collapse must be removed');
  assert.ok(src.includes('max-h-[44px] overflow-hidden'), 'Collapsed default must cap each group to its first row');
  assert.ok(src.includes('groupItems.length === 0') || src.includes('if (groupStockpiles.length === 0) return null'), 'Empty groups must be hidden when filtering');
  assert.ok(src.includes('Show all ${stockpiles.length}') && src.includes('Show less'), 'Missing Show all / Show less toggle');
});

check('9. EmptyState block and filterItems calls in PartSearchSection.tsx remain intact', () => {
  assert.ok(src.includes('icon="inventory_2"') && src.includes('title="No matching parts or harvest units found"'), 'EmptyState block must remain intact');
  const filterCalls = src.match(/\bfilterItems\s*\(/g) || [];
  assert.ok(filterCalls.length >= 2, 'filterItems calls must remain intact');
});

console.log(`\nPartLocations Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
