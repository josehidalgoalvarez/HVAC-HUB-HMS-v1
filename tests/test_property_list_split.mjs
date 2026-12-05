import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/properties/PropertyListView.tsx');
const rootLevelPath = path.resolve('components/properties/PropertyRootLevel.tsx');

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

check('7. Line-count arithmetic: parent shrank by 120-150 lines from 3,626 and PropertyRootLevel.tsx is 130-170 lines', () => {
  assert.ok(fs.existsSync(rootLevelPath), 'PropertyRootLevel.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(rootLevelPath, 'utf8').split('\n').length - 1;
  const shrunk = 3626 - parentLines;
  assert.ok(shrunk >= 120 && shrunk <= 150, `Expected parent to shrink by 120-150 lines, shrank by ${shrunk} (parent=${parentLines})`);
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

console.log(`\nPropertyListSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
