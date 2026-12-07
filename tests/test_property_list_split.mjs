import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/properties/PropertyListView.tsx');
const rootLevelPath = path.resolve('components/properties/PropertyRootLevel.tsx');
const complexLevelPath = path.resolve('components/properties/PropertyComplexLevel.tsx');
const headerPath = path.resolve('components/properties/PropertyHeader.tsx');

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

console.log('--- PropertyListView Split Tests (Rank 10 Run 1: LEVEL 0) ---');

check('1. components/properties/PropertyRootLevel.tsx exists and exports a PropertyRootLevel component', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const src = fs.readFileSync(rootLevelPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyRootLevel\b/.test(src), 'PropertyRootLevel.tsx must export PropertyRootLevel');
});

check('2. PropertyRootLevel.tsx contains moved LEVEL 0 markers verbatim', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const src = fs.readFileSync(rootLevelPath, 'utf8');
  for (const marker of [
    'Portfolio (',
    'Total Buildings)',
    'Default Sets',
    'complexCards.map',
    '511 Days Rd: Central Storage Building',
    '18 Elm base units 101–414',
    'Ungrouped',
    'Add New Property to Portfolio',
  ]) {
    assert.ok(src.includes(marker), `Missing LEVEL 0 marker: ${marker}`);
  }
});

check('3. PropertyRootLevel.tsx defines all 8 props and uses callback props with zero handleNavComplex / handleNavDefaults / properties.length', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const src = fs.readFileSync(rootLevelPath, 'utf8');
  for (const prop of [
    'propertiesCount',
    'complexCards',
    'ungroupedProperties',
    'units',
    'isEditMode',
    'onAddProperty',
    'onNavComplex',
    'onNavDefaults',
  ]) {
    assert.ok(new RegExp(`\\b${prop}\\b`).test(src), `Missing prop: ${prop}`);
  }
  assert.ok(src.includes('onNavComplex('), 'Must call onNavComplex(');
  assert.ok(src.includes('onNavDefaults('), 'Must call onNavDefaults(');
  assert.ok(!src.includes('handleNavComplex'), 'Must have zero handleNavComplex references');
  assert.ok(!src.includes('handleNavDefaults'), 'Must have zero handleNavDefaults references');
  assert.ok(!src.includes('properties.length'), 'Must have zero properties.length references');
});

check('4. PropertyListView.tsx imports PropertyRootLevel from ./PropertyRootLevel and renders <PropertyRootLevel with all 8 props inside navLevel === root', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyRootLevel\s*\}\s*from\s*['"]\.\/PropertyRootLevel['"]/.test(src),
    'Missing import { PropertyRootLevel } from ./PropertyRootLevel'
  );
  const rootMatch = src.match(/\{navLevel === 'root' && \([\s\S]*?<PropertyRootLevel[\s\S]*?\/>\s*\)\}/);
  assert.ok(rootMatch, 'Missing {navLevel === \'root\' && (<PropertyRootLevel ... />)} branch');
  const block = rootMatch[0];
  for (const prop of [
    'propertiesCount={properties.length}',
    'complexCards={complexCards}',
    'ungroupedProperties={ungroupedProperties}',
    'units={units}',
    'isEditMode={isEditMode}',
    'onAddProperty={onAddProperty}',
    'onNavComplex={handleNavComplex}',
    'onNavDefaults={handleNavDefaults}',
  ]) {
    assert.ok(block.includes(prop), `Missing prop binding in <PropertyRootLevel>: ${prop}`);
  }
});

check('5. PropertyListView.tsx no longer contains LEVEL 0 comment, complexCards.map, or Add New Property to Portfolio', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('LEVEL 0: ROOT FOLDER VIEW'), 'Parent still contains LEVEL 0: ROOT FOLDER VIEW');
  assert.ok(!src.includes('complexCards.map'), 'Parent still contains complexCards.map');
  assert.ok(!src.includes('Add New Property to Portfolio'), 'Parent still contains Add New Property to Portfolio');
});

check('6. PropertyListView.tsx keeps complexCards / ungroupedProperties memo, handleNavComplex, and handleNavDefaults alongside PropertyRootLevel', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('const { complexCards, ungroupedProperties } = useMemo('), 'Missing complexCards/ungroupedProperties memo');
  assert.ok(src.includes('const handleNavComplex = (cId: string) =>'), 'Missing handleNavComplex');
  assert.ok(src.includes('const handleNavDefaults = (cId?: string) =>'), 'Missing handleNavDefaults');
});

check('7. Line-count arithmetic: parent shrank by at least 120 lines from 3,626 and PropertyRootLevel.tsx is 130-170 lines', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(rootLevelPath, 'utf8').split('\n').length - 1;
  const shrunk = 3626 - parentLines;
  assert.ok(shrunk >= 120, `Expected parent to shrink by at least 120 lines from 3,626, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 130 && newLines <= 170, `Expected PropertyRootLevel.tsx to be 130-170 lines, got ${newLines}`);
});

check('8. Moved JSX in PropertyRootLevel.tsx is byte-identical to e441585 lines 981-1117 after the four prop/wrapper renames', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const oldFile = execFileSync('git', ['show', 'e441585:components/properties/PropertyListView.tsx'], { encoding: 'utf8' });
  const oldLines = oldFile.split('\n').slice(980, 1117); // lines 981..1117 (1-based)
  // Extract inner JSX (<div className="space-y-6"> ... </div>) from old lines (983..1115)
  const oldInner = oldLines
    .slice(2, -2) // strip comment + "{navLevel === 'root' && (" at start, and ")}" at end
    .map((l) => l.replace(/^ {14}/, ''))
    .join('\n')
    .replaceAll('properties.length', 'propertiesCount')
    .replaceAll('handleNavComplex', 'onNavComplex')
    .replaceAll('handleNavDefaults', 'onNavDefaults');

  const newSrc = fs.readFileSync(rootLevelPath, 'utf8');
  const startIdx = newSrc.indexOf('<div className="space-y-6">');
  assert.ok(startIdx !== -1, 'Could not find <div className="space-y-6"> in PropertyRootLevel.tsx');
  const endIdx = newSrc.lastIndexOf('</div>');
  assert.ok(endIdx !== -1, 'Could not find closing </div> in PropertyRootLevel.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '</div>'.length)
    .split('\n')
    .map((l) => l.replace(/^ {4}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match e441585 lines 983-1115 after prop renames');
});

check('9. components/properties/PropertyComplexLevel.tsx exists and exports a PropertyComplexLevel component', () => {
  assert.ok(fs.existsSync(complexLevelPath), 'PropertyComplexLevel.tsx does not exist');
  const src = fs.readFileSync(complexLevelPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyComplexLevel\b/.test(src), 'PropertyComplexLevel.tsx must export PropertyComplexLevel');
});

check('10. PropertyComplexLevel.tsx contains moved LEVEL 1 markers verbatim', () => {
  assert.ok(fs.existsSync(complexLevelPath), 'PropertyComplexLevel.tsx does not exist');
  const src = fs.readFileSync(complexLevelPath, 'utf8');
  for (const marker of [
    'Buildings in Complex',
    'No buildings in this complex yet.',
    '563 + 565 + 567',
    '565 Princess St (Merged Trio)',
    'Stock Menu',
    'building-list-stock-menu-button',
    'Why here?',
  ]) {
    assert.ok(src.includes(marker), `Missing LEVEL 1 marker: ${marker}`);
  }
});

check('11. PropertyComplexLevel.tsx defines all 12 props and uses callback props with zero handleNav* / setMoveSheet* / setShowMcKayMenu', () => {
  assert.ok(fs.existsSync(complexLevelPath), 'PropertyComplexLevel.tsx does not exist');
  const src = fs.readFileSync(complexLevelPath, 'utf8');
  for (const prop of [
    'activeComplex',
    'activeComplexProperties',
    'units',
    'stockpilesList',
    'onOpenStockpileInventory',
    'onNavRoot',
    'onNavComplex',
    'onNavBuilding',
    'onNavDefaults',
    'onOpenMoveSheet',
    'onShowMcKayMenu',
    'isPrincessTrioBuildingId',
  ]) {
    assert.ok(new RegExp(`\\b${prop}\\b`).test(src), `Missing prop: ${prop}`);
  }
  for (const forbidden of [
    'handleNavRoot',
    'handleNavComplex',
    'handleNavBuilding',
    'handleNavDefaults',
    'setMoveSheetEntries',
    'setIsMoveSheetOpen',
    'setShowMcKayMenu',
  ]) {
    assert.ok(!src.includes(forbidden), `PropertyComplexLevel.tsx must not reference ${forbidden}`);
  }
});

check('12. PropertyListView.tsx imports PropertyComplexLevel from ./PropertyComplexLevel and renders <PropertyComplexLevel with all 12 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyComplexLevel\s*\}\s*from\s*['"]\.\/PropertyComplexLevel['"]/.test(src),
    'Missing import { PropertyComplexLevel } from ./PropertyComplexLevel'
  );
  const complexMatch = src.match(/\{navLevel === 'complex' && activeComplex && \([\s\S]*?<PropertyComplexLevel[\s\S]*?\/>\s*\)\}/);
  assert.ok(complexMatch, "Missing {navLevel === 'complex' && activeComplex && (<PropertyComplexLevel ... />)} branch");
  const block = complexMatch[0];
  for (const prop of [
    'activeComplex={activeComplex}',
    'activeComplexProperties={activeComplexProperties}',
    'units={units}',
    'stockpilesList={stockpilesList}',
    'onOpenStockpileInventory={onOpenStockpileInventory}',
    'onNavRoot={handleNavRoot}',
    'onNavComplex={handleNavComplex}',
    'onNavBuilding={handleNavBuilding}',
    'onNavDefaults={handleNavDefaults}',
    'onOpenMoveSheet={handleOpenMoveSheet}',
    'onShowMcKayMenu={handleShowMcKayMenu}',
    'isPrincessTrioBuildingId={isPrincessTrioBuildingId}',
  ]) {
    assert.ok(block.includes(prop), `Missing prop binding in <PropertyComplexLevel>: ${prop}`);
  }
});

check('13. PropertyListView.tsx no longer contains LEVEL 1 comment, Buildings in Complex, or building-list-stock-menu-button', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('LEVEL 1: COMPLEX LEVEL'), 'Parent still contains LEVEL 1: COMPLEX LEVEL');
  assert.ok(!src.includes('Buildings in Complex'), 'Parent still contains Buildings in Complex');
  assert.ok(!src.includes('building-list-stock-menu-button'), 'Parent still contains building-list-stock-menu-button');
});

check('14. PropertyListView.tsx keeps memos, nav handlers, isPrincessTrioBuildingId, move-sheet state, and showMcKayMenu state alongside PropertyComplexLevel', () => {
  assert.ok(fs.existsSync(complexLevelPath), 'PropertyComplexLevel.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const activeComplex = useMemo(',
    'const activeComplexProperties = useMemo(',
    'const handleNavRoot =',
    'const handleNavComplex =',
    'const handleNavBuilding =',
    'const handleNavDefaults =',
    'const isPrincessTrioBuildingId =',
    'isMoveSheetOpen',
    'moveSheetEntries',
    'showMcKayMenu',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('15. Line-count arithmetic: parent shrank by at least 165 lines from 3,503 and PropertyComplexLevel.tsx is 195-235 lines', () => {
  assert.ok(fs.existsSync(complexLevelPath), 'PropertyComplexLevel.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(complexLevelPath, 'utf8').split('\n').length - 1;
  const shrunk = 3503 - parentLines;
  assert.ok(shrunk >= 165, `Expected parent to shrink by at least 165 lines from 3,503, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 195 && newLines <= 235, `Expected PropertyComplexLevel.tsx to be 195-235 lines, got ${newLines}`);
});

check('16. Moved JSX in PropertyComplexLevel.tsx is byte-identical to 54162a8 lines 995-1190 after prop renames and collapsed move-sheet calls', () => {
  assert.ok(fs.existsSync(complexLevelPath), 'PropertyComplexLevel.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '54162a8:components/properties/PropertyListView.tsx'], { encoding: 'utf8' });
  const oldLines = oldFile.split('\n').slice(994, 1190); // lines 995..1190 (1-based)
  const oldInner = oldLines
    .slice(2, -2) // strip comment + "{navLevel === 'complex' && activeComplex && (" at start, and ")}" at end
    .map((l) => l.replace(/^ {14}/, ''))
    .join('\n')
    .replaceAll('handleNavRoot', 'onNavRoot')
    .replaceAll('handleNavComplex', 'onNavComplex')
    .replaceAll('handleNavBuilding', 'onNavBuilding')
    .replaceAll('handleNavDefaults', 'onNavDefaults')
    .replace(
      /setMoveSheetEntries\(([^;]+)\);\s*\n\s*setIsMoveSheetOpen\(true\);/g,
      'onOpenMoveSheet($1);'
    )
    .replaceAll('setShowMcKayMenu(true)', 'onShowMcKayMenu()');

  const newSrc = fs.readFileSync(complexLevelPath, 'utf8');
  const startIdx = newSrc.indexOf('<div className="space-y-6">');
  assert.ok(startIdx !== -1, 'Could not find <div className="space-y-6"> in PropertyComplexLevel.tsx');
  const endIdx = newSrc.lastIndexOf('</div>');
  assert.ok(endIdx !== -1, 'Could not find closing </div> in PropertyComplexLevel.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '</div>'.length)
    .split('\n')
    .map((l) => l.replace(/^ {4}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 54162a8 lines 997-1188 after renames');
});

check('17. components/properties/PropertyHeader.tsx exists and exports a PropertyHeader component', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const src = fs.readFileSync(headerPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyHeader\b/.test(src), 'PropertyHeader.tsx must export PropertyHeader');
});

check('18. PropertyHeader.tsx contains moved header markers verbatim', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const src = fs.readFileSync(headerPath, 'utf8');
  for (const marker of [
    'All Complexes',
    'Appliance Defaults',
    'inventory-search-input',
    'Search units, buildings, appliances, models, parts, or storages',
    'TOP HEADER & BREADCRUMBS',
  ]) {
    assert.ok(src.includes(marker), `Missing header marker: ${marker}`);
  }
});

check('19. PropertyHeader.tsx defines all 12 props and uses callback props with zero handleNavRoot / handleNavComplex / handleNavBuilding / setSearchQuery', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const src = fs.readFileSync(headerPath, 'utf8');
  for (const prop of [
    'navLevel',
    'activeComplex',
    'activeBuilding',
    'activeUnit',
    'searchQuery',
    'onSearchQueryChange',
    'searchInputRef',
    'onNavRoot',
    'onNavComplex',
    'onNavBuilding',
    'isPrincessTrioBuildingId',
    'getPrincessOriginPrefix',
  ]) {
    assert.ok(new RegExp(`\\b${prop}\\b`).test(src), `Missing prop: ${prop}`);
  }
  for (const forbidden of [
    'handleNavRoot',
    'handleNavComplex',
    'handleNavBuilding',
    'setSearchQuery',
  ]) {
    assert.ok(!src.includes(forbidden), `PropertyHeader.tsx must not reference ${forbidden}`);
  }
});

check('20. PropertyListView.tsx imports PropertyHeader from ./PropertyHeader and renders <PropertyHeader with all 12 props before max-w-4xl wrapper', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyHeader\s*\}\s*from\s*['"]\.\/PropertyHeader['"]/.test(src),
    'Missing import { PropertyHeader } from ./PropertyHeader'
  );
  const headerIdx = src.indexOf('<PropertyHeader');
  const maxWIdx = src.indexOf('<div className="max-w-4xl mx-auto w-full px-4 pt-4">');
  assert.ok(headerIdx !== -1 && maxWIdx !== -1 && headerIdx < maxWIdx, '<PropertyHeader must appear before max-w-4xl wrapper');
  const block = src.slice(headerIdx, maxWIdx);
  for (const prop of [
    'navLevel={navLevel}',
    'activeComplex={activeComplex}',
    'activeBuilding={activeBuilding}',
    'activeUnit={activeUnit}',
    'searchQuery={searchQuery}',
    'onSearchQueryChange={setSearchQuery}',
    'searchInputRef={searchInputRef}',
    'onNavRoot={handleNavRoot}',
    'onNavComplex={handleNavComplex}',
    'onNavBuilding={handleNavBuilding}',
    'isPrincessTrioBuildingId={isPrincessTrioBuildingId}',
    'getPrincessOriginPrefix={getPrincessOriginPrefix}',
  ]) {
    assert.ok(block.includes(prop), `Missing prop binding in <PropertyHeader>: ${prop}`);
  }
});

check('21. PropertyListView.tsx no longer contains TOP HEADER & BREADCRUMBS, All Complexes, or inventory-search-input', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('TOP HEADER & BREADCRUMBS'), 'Parent still contains TOP HEADER & BREADCRUMBS');
  assert.ok(!src.includes('All Complexes'), 'Parent still contains All Complexes');
  assert.ok(!src.includes('inventory-search-input'), 'Parent still contains inventory-search-input');
});

check('22. PropertyListView.tsx keeps navLevel, searchQuery, searchInputRef, memos, nav handlers, and Princess predicates alongside PropertyHeader', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const [navLevel, setNavLevelState] =',
    'const [searchQuery, setSearchQuery] =',
    'const searchInputRef =',
    'const activeComplex = useMemo(',
    'const activeBuilding = useMemo(',
    'const activeUnit = useMemo(',
    'const handleNavRoot =',
    'const handleNavComplex =',
    'const handleNavBuilding =',
    'const isPrincessTrioBuildingId =',
    'const getPrincessOriginPrefix =',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('23. Line-count arithmetic: parent shrank by 75-105 lines from 3,332 and PropertyHeader.tsx is 100-140 lines', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(headerPath, 'utf8').split('\n').length - 1;
  const shrunk = 3332 - parentLines;
  assert.ok(shrunk >= 75 && shrunk <= 105, `Expected parent to shrink by 75-105 lines, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 100 && newLines <= 140, `Expected PropertyHeader.tsx to be 100-140 lines, got ${newLines}`);
});

check('24. Moved JSX in PropertyHeader.tsx is byte-identical to eba729a lines 846-943 after prop renames', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const oldFile = execFileSync('git', ['show', 'eba729a:components/properties/PropertyListView.tsx'], { encoding: 'utf8' });
  const oldLines = oldFile.split('\n').slice(845, 943); // lines 846..943 (1-based)
  const oldInner = oldLines
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n')
    .replaceAll('handleNavRoot', 'onNavRoot')
    .replaceAll('handleNavComplex', 'onNavComplex')
    .replaceAll('handleNavBuilding', 'onNavBuilding')
    .replaceAll('setSearchQuery(e.target.value)', 'onSearchQueryChange(e.target.value)')
    .replaceAll("setSearchQuery('')", "onSearchQueryChange('')");

  const newSrc = fs.readFileSync(headerPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* 1. TOP HEADER & BREADCRUMBS */}');
  assert.ok(startIdx !== -1, 'Could not find {/* 1. TOP HEADER & BREADCRUMBS */} in PropertyHeader.tsx');
  const endIdx = newSrc.lastIndexOf('</div>');
  assert.ok(endIdx !== -1, 'Could not find closing </div> in PropertyHeader.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '</div>'.length)
    .split('\n')
    .map((l) => l.replace(/^ {4}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match eba729a lines 846-943 after renames');
});

console.log(`\nPropertyListSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
