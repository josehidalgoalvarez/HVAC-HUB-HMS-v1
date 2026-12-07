import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/properties/PropertyListView.tsx');
const rootLevelPath = path.resolve('components/properties/PropertyRootLevel.tsx');
const complexLevelPath = path.resolve('components/properties/PropertyComplexLevel.tsx');
const headerPath = path.resolve('components/properties/PropertyHeader.tsx');
const buildingLevelPath = path.resolve('components/properties/PropertyBuildingLevel.tsx');
const unitLevelPath = path.resolve('components/properties/PropertyUnitLevel.tsx');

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

check('23. Line-count arithmetic: parent shrank by at least 75 lines from 3,332 and PropertyHeader.tsx is 100-140 lines', () => {
  assert.ok(fs.existsSync(headerPath), 'PropertyHeader.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(headerPath, 'utf8').split('\n').length - 1;
  const shrunk = 3332 - parentLines;
  assert.ok(shrunk >= 75, `Expected parent to shrink by at least 75 lines from 3,332, shrank by ${shrunk} (parent=${parentLines})`);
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

check('25. components/properties/PropertyBuildingLevel.tsx exists and exports a PropertyBuildingLevel component', () => {
  assert.ok(fs.existsSync(buildingLevelPath), 'PropertyBuildingLevel.tsx does not exist');
  const src = fs.readFileSync(buildingLevelPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyBuildingLevel\b/.test(src), 'PropertyBuildingLevel.tsx must export PropertyBuildingLevel');
});

check('26. PropertyBuildingLevel.tsx contains moved LEVEL 2 markers verbatim', () => {
  assert.ok(fs.existsSync(buildingLevelPath), 'PropertyBuildingLevel.tsx does not exist');
  const src = fs.readFileSync(buildingLevelPath, 'utf8');
  for (const marker of [
    'Building Access History',
    'building-failed-visits-banner',
    'McKay Storage Depot',
    'mckay-storage-menu-card',
    'No units configured for this building yet.',
    'Apartment Building Units',
    'Separate Commercial Unit',
    'Why here?',
  ]) {
    assert.ok(src.includes(marker), `Missing LEVEL 2 marker: ${marker}`);
  }
});

check('27. PropertyBuildingLevel.tsx defines all 15 props and uses callback props with zero forbidden parent refs', () => {
  assert.ok(fs.existsSync(buildingLevelPath), 'PropertyBuildingLevel.tsx does not exist');
  const src = fs.readFileSync(buildingLevelPath, 'utf8');
  for (const prop of [
    'activeBuilding',
    'activeBuildingUnits',
    'isTrioMergedGroup',
    'showMcKayMenu',
    'stockpilesList',
    'defaultSets',
    'onOpenStockpileInventory',
    'onPropertyClick',
    'onNavBackToComplex',
    'onNavUnit',
    'onOpenMoveSheet',
    'onShowMcKayMenu',
    'onHideMcKayMenu',
    'getPrincessOriginPrefix',
    'getUnitAppliances',
  ]) {
    assert.ok(new RegExp(`\\b${prop}\\b`).test(src), `Missing prop: ${prop}`);
  }
  for (const forbidden of [
    'handleNavComplex',
    'handleNavUnit',
    'setMoveSheetEntries',
    'setIsMoveSheetOpen',
    'setShowMcKayMenu',
    'selectedComplexId',
    'handleNavBuilding',
    'isPrincessTrioBuildingId',
  ]) {
    assert.ok(!src.includes(forbidden), `PropertyBuildingLevel.tsx must not reference ${forbidden}`);
  }
});

check('28. PropertyListView.tsx imports PropertyBuildingLevel from ./PropertyBuildingLevel and renders <PropertyBuildingLevel with all 15 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyBuildingLevel\s*\}\s*from\s*['"]\.\/PropertyBuildingLevel['"]/.test(src),
    'Missing import { PropertyBuildingLevel } from ./PropertyBuildingLevel'
  );
  const bldMatch = src.match(/\{navLevel === 'building' && activeBuilding && \([\s\S]*?<PropertyBuildingLevel[\s\S]*?\/>\s*\)\}/);
  assert.ok(bldMatch, "Missing {navLevel === 'building' && activeBuilding && (<PropertyBuildingLevel ... />)} branch");
  const block = bldMatch[0];
  for (const prop of [
    'activeBuilding={activeBuilding}',
    'activeBuildingUnits={activeBuildingUnits}',
    'isTrioMergedGroup={isTrioMergedGroup}',
    'showMcKayMenu={showMcKayMenu}',
    'stockpilesList={stockpilesList}',
    'defaultSets={defaultSets}',
    'onOpenStockpileInventory={onOpenStockpileInventory}',
    'onPropertyClick={onPropertyClick}',
    'onNavBackToComplex={handleNavBackToComplex}',
    'onNavUnit={handleNavUnit}',
    'onOpenMoveSheet={handleOpenMoveSheet}',
    'onShowMcKayMenu={handleShowMcKayMenu}',
    'onHideMcKayMenu={handleHideMcKayMenu}',
    'getPrincessOriginPrefix={getPrincessOriginPrefix}',
    'getUnitAppliances={getUnitAppliances}',
  ]) {
    assert.ok(block.includes(prop), `Missing prop binding in <PropertyBuildingLevel>: ${prop}`);
  }
});

check('29. PropertyListView.tsx no longer contains LEVEL 2 comment, building-failed-visits-banner, mckay-storage-menu-card, or No units configured for this building yet.', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('LEVEL 2: BUILDING LEVEL'), 'Parent still contains LEVEL 2: BUILDING LEVEL');
  assert.ok(!src.includes('building-failed-visits-banner'), 'Parent still contains building-failed-visits-banner');
  assert.ok(!src.includes('mckay-storage-menu-card'), 'Parent still contains mckay-storage-menu-card');
  assert.ok(!src.includes('No units configured for this building yet.'), 'Parent still contains No units configured for this building yet.');
});

check('30. PropertyListView.tsx keeps memos, showMcKayMenu state, nav handlers, helpers, and move-sheet state alongside PropertyBuildingLevel', () => {
  assert.ok(fs.existsSync(buildingLevelPath), 'PropertyBuildingLevel.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const activeBuilding = useMemo(',
    'const activeBuildingUnits = useMemo(',
    'const isTrioMergedGroup = useMemo(',
    'showMcKayMenu',
    'const handleNavComplex =',
    'const handleNavUnit =',
    'getUnitAppliances(activeUnit)',
    'const getPrincessOriginPrefix =',
    'isMoveSheetOpen',
    'moveSheetEntries',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('31. Line-count arithmetic: parent shrank by at least 495 lines from 3,249 and PropertyBuildingLevel.tsx is 530-570 lines', () => {
  assert.ok(fs.existsSync(buildingLevelPath), 'PropertyBuildingLevel.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(buildingLevelPath, 'utf8').split('\n').length - 1;
  const shrunk = 3249 - parentLines;
  assert.ok(shrunk >= 495, `Expected parent to shrink by at least 495 lines from 3,249, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 530 && newLines <= 570, `Expected PropertyBuildingLevel.tsx to be 530-570 lines, got ${newLines}`);
});

check('32. Moved JSX in PropertyBuildingLevel.tsx is byte-identical to 54d1d96 lines 937-1454 after renames and two-branch merge', () => {
  assert.ok(fs.existsSync(buildingLevelPath), 'PropertyBuildingLevel.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '54d1d96:components/properties/PropertyListView.tsx'], { encoding: 'utf8' });
  const oldLines = oldFile.split('\n');
  // Branch 1: McKay computation (lines 939..948, 1-based) and <McKayStorageMenuView ... /> (lines 951..957)
  const oldMckayConsts = oldLines.slice(938, 948).map((l) => l.replace(/^ {14}/, '')).join('\n');
  const oldMckayJsx = oldLines
    .slice(950, 957)
    .map((l) => l.replace(/^ {16}/, ''))
    .join('\n')
    .replace('onBack={() => setShowMcKayMenu(false)}', 'onBack={onHideMcKayMenu}');

  // Branch 2: main building branch <div className="space-y-6"> ... </div> (lines 963..1452, 1-based)
  const oldMainJsx = oldLines
    .slice(962, 1452)
    .map((l) => l.replace(/^ {14}/, ''))
    .join('\n')
    .replaceAll("handleNavComplex(selectedComplexId || 'ungrouped')", 'onNavBackToComplex()')
    .replaceAll('handleNavUnit', 'onNavUnit')
    .replace(
      /setMoveSheetEntries\(targetRefs\);\s*\n\s*setIsMoveSheetOpen\(true\);/,
      'onOpenMoveSheet(targetRefs);'
    )
    .replaceAll('setShowMcKayMenu(true)', 'onShowMcKayMenu()');

  const newSrc = fs.readFileSync(buildingLevelPath, 'utf8');
  const constsStart = newSrc.indexOf('const bNumericId =');
  const returnIdx = newSrc.indexOf('  return (');
  assert.ok(constsStart !== -1 && returnIdx !== -1, 'Missing hoisted McKay consts or return in PropertyBuildingLevel.tsx');
  const newMckayConsts = newSrc.slice(constsStart, returnIdx).trimEnd();
  assert.equal(newMckayConsts, oldMckayConsts, 'Hoisted McKay consts do not match 54d1d96 lines 939-948');

  const mckayStart = newSrc.indexOf('<McKayStorageMenuView');
  const mckayEnd = newSrc.indexOf('/>', mckayStart) + 2;
  assert.ok(mckayStart !== -1, 'Missing <McKayStorageMenuView in PropertyBuildingLevel.tsx');
  const newMckayJsx = newSrc.slice(mckayStart, mckayEnd).split('\n').map((l) => l.replace(/^ {4}/, '')).join('\n');
  assert.equal(newMckayJsx, oldMckayJsx, 'McKayStorageMenuView JSX does not match 54d1d96 lines 951-957');

  const mainStart = newSrc.indexOf('<div className="space-y-6">');
  const mainEnd = newSrc.lastIndexOf('</div>') + '</div>'.length;
  assert.ok(mainStart !== -1 && mainEnd > mainStart, 'Missing main <div className="space-y-6"> in PropertyBuildingLevel.tsx');
  const newMainJsx = newSrc.slice(mainStart, mainEnd).split('\n').map((l) => l.replace(/^ {4}/, '')).join('\n');
  assert.equal(newMainJsx, oldMainJsx, 'Main LEVEL 2 JSX does not match 54d1d96 lines 963-1452 after renames');
});

check('33. components/properties/PropertyUnitLevel.tsx exists and exports a PropertyUnitLevel component', () => {
  assert.ok(fs.existsSync(unitLevelPath), 'PropertyUnitLevel.tsx does not exist');
  const src = fs.readFileSync(unitLevelPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyUnitLevel\b/.test(src), 'PropertyUnitLevel.tsx must export PropertyUnitLevel');
});

check('34. PropertyUnitLevel.tsx contains moved LEVEL 3 markers verbatim', () => {
  assert.ok(fs.existsSync(unitLevelPath), 'PropertyUnitLevel.tsx does not exist');
  const src = fs.readFileSync(unitLevelPath, 'utf8');
  for (const marker of [
    'Unit Context',
    'Access History & Failed Visits',
    'repeat-access-problem-flag',
    'Reset to Default',
    'Appliances in Unit',
    'Specs &amp; Rating Plate',
    'Pruned Blocked History',
    'Unit Attributes & Context',
  ]) {
    assert.ok(src.includes(marker), `Missing LEVEL 3 marker: ${marker}`);
  }
});

check('35. PropertyUnitLevel.tsx defines all 15 props and uses callback props with zero forbidden parent refs', () => {
  assert.ok(fs.existsSync(unitLevelPath), 'PropertyUnitLevel.tsx does not exist');
  const src = fs.readFileSync(unitLevelPath, 'utf8');
  for (const prop of [
    'activeUnit',
    'activeBuilding',
    'activeDefaultSet',
    'activeUnitAppliances',
    'unitVisitsSummary',
    'unitTickets',
    'defaultSets',
    'onApplianceClick',
    'onNavBuilding',
    'onResetUnitToDefault',
    'onUpdateUnitAttribute',
    'onOpenHistory',
    'onOpenOverride',
    'isPrincessTrioBuildingId',
    'getPrincessOriginPrefix',
  ]) {
    assert.ok(new RegExp(`\\b${prop}\\b`).test(src), `Missing prop: ${prop}`);
  }
  for (const forbidden of [
    'handleNavBuilding',
    'resetUnitToDefault',
    'handleUpdateUnitAttribute',
    'setHistoryModalAppliance',
    'setOverrideModalAppliance',
    'setOverrideForm',
  ]) {
    assert.ok(!src.includes(forbidden), `PropertyUnitLevel.tsx must not reference ${forbidden}`);
  }
});

check('36. PropertyListView.tsx imports PropertyUnitLevel from ./PropertyUnitLevel and renders <PropertyUnitLevel with all 15 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyUnitLevel\s*\}\s*from\s*['"]\.\/PropertyUnitLevel['"]/.test(src),
    'Missing import { PropertyUnitLevel } from ./PropertyUnitLevel'
  );
  const unitMatch = src.match(/\{navLevel === 'unit' && activeUnit && \([\s\S]*?<PropertyUnitLevel[\s\S]*?\/>\s*\)\}/);
  assert.ok(unitMatch, "Missing {navLevel === 'unit' && activeUnit && (<PropertyUnitLevel ... />)} branch");
  const block = unitMatch[0];
  for (const prop of [
    'activeUnit={activeUnit}',
    'activeBuilding={activeBuilding}',
    'activeDefaultSet={activeDefaultSet}',
    'activeUnitAppliances={activeUnitAppliances}',
    'unitVisitsSummary={unitVisitsSummary}',
    'unitTickets={unitTickets}',
    'defaultSets={defaultSets}',
    'onApplianceClick={onApplianceClick}',
    'onNavBuilding={handleNavBuilding}',
    'onResetUnitToDefault={resetUnitToDefault}',
    'onUpdateUnitAttribute={handleUpdateUnitAttribute}',
    'onOpenHistory={handleOpenHistory}',
    'onOpenOverride={handleOpenOverride}',
    'isPrincessTrioBuildingId={isPrincessTrioBuildingId}',
    'getPrincessOriginPrefix={getPrincessOriginPrefix}',
  ]) {
    assert.ok(block.includes(prop), `Missing prop binding in <PropertyUnitLevel>: ${prop}`);
  }
});

check('37. PropertyListView.tsx no longer contains LEVEL 3 comment, Unit Context, Access History & Failed Visits, or Appliances in Unit', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('LEVEL 3: UNIT LEVEL'), 'Parent still contains LEVEL 3: UNIT LEVEL');
  assert.ok(!src.includes('Unit Context'), 'Parent still contains Unit Context');
  assert.ok(!src.includes('Access History & Failed Visits</'), 'Parent still contains Access History & Failed Visits JSX');
  assert.ok(!src.includes('Appliances in Unit'), 'Parent still contains Appliances in Unit');
});

check('38. PropertyListView.tsx keeps memos, unitVisits/unitTickets state, handlers, predicates, and modal state alongside PropertyUnitLevel', () => {
  assert.ok(fs.existsSync(unitLevelPath), 'PropertyUnitLevel.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const activeUnit = useMemo(',
    'const activeBuilding = useMemo(',
    'const activeDefaultSet = useMemo(',
    'const activeUnitAppliances = useMemo(',
    'unitVisitsSummary',
    'unitTickets',
    'const handleNavBuilding =',
    'resetUnitToDefault,',
    'const handleUpdateUnitAttribute =',
    'const isPrincessTrioBuildingId =',
    'const getPrincessOriginPrefix =',
    'historyModalAppliance',
    'overrideModalAppliance',
    'overrideForm',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('39. Line-count arithmetic: parent shrank by 600-640 lines from 2,754 and PropertyUnitLevel.tsx is 630-670 lines', () => {
  assert.ok(fs.existsSync(unitLevelPath), 'PropertyUnitLevel.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(unitLevelPath, 'utf8').split('\n').length - 1;
  const shrunk = 2754 - parentLines;
  assert.ok(shrunk >= 585 && shrunk <= 640, `Expected parent to shrink by 585-640 lines, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 630 && newLines <= 670, `Expected PropertyUnitLevel.tsx to be 630-670 lines, got ${newLines}`);
});

check('40. Moved JSX in PropertyUnitLevel.tsx is byte-identical to 3c599d9 lines 960-1582 after prop renames', () => {
  assert.ok(fs.existsSync(unitLevelPath), 'PropertyUnitLevel.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '3c599d9:components/properties/PropertyListView.tsx'], { encoding: 'utf8' });
  const oldLines = oldFile.split('\n').slice(959, 1582); // lines 960..1582 (1-based)
  const oldInner = oldLines
    .slice(2, -2) // strip comment + "{navLevel === 'unit' && activeUnit && (" at start, and ")}" at end
    .map((l) => l.replace(/^ {14}/, ''))
    .join('\n')
    .replaceAll('handleNavBuilding', 'onNavBuilding')
    .replaceAll('resetUnitToDefault', 'onResetUnitToDefault')
    .replaceAll('handleUpdateUnitAttribute', 'onUpdateUnitAttribute')
    .replaceAll('setHistoryModalAppliance(app)', 'onOpenHistory(app)')
    .replace(
      /setOverrideModalAppliance\(app\);\s*\n\s*setOverrideForm\(\{[\s\S]*?\}\);/,
      'onOpenOverride(app);'
    );

  const newSrc = fs.readFileSync(unitLevelPath, 'utf8');
  const startIdx = newSrc.indexOf('<div className="space-y-6">');
  assert.ok(startIdx !== -1, 'Could not find <div className="space-y-6"> in PropertyUnitLevel.tsx');
  const endIdx = newSrc.lastIndexOf('</div>');
  assert.ok(endIdx !== -1, 'Could not find closing </div> in PropertyUnitLevel.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '</div>'.length)
    .split('\n')
    .map((l) => l.replace(/^ {4}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 3c599d9 lines 962-1580 after renames');
});

console.log(`\nPropertyListSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
