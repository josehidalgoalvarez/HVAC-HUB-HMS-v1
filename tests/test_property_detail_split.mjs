import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/properties/PropertyDetailView.tsx');
const buildingDetailsPath = path.resolve('components/properties/PropertyBuildingDetails.tsx');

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

console.log('--- PropertyDetailView Split Tests (Rank 11 Run 1: Building Details) ---');

check('1. components/properties/PropertyBuildingDetails.tsx exists and exports a PropertyBuildingDetails component', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const src = fs.readFileSync(buildingDetailsPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyBuildingDetails\b/.test(src), 'PropertyBuildingDetails.tsx must export PropertyBuildingDetails');
});

check('2. PropertyBuildingDetails.tsx contains moved Building Details markers verbatim', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const src = fs.readFileSync(buildingDetailsPath, 'utf8');
  for (const marker of [
    'Building Details',
    'building-details-section',
    'Total units',
    'Mechanical room',
    'Solar panels',
    'Not yet recorded',
  ]) {
    assert.ok(src.includes(marker), `Missing Building Details marker: ${marker}`);
  }
});

check('3. PropertyBuildingDetails.tsx defines both props, imports getBuildingProfile, and has zero useData / getProperty / updateProperty', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const src = fs.readFileSync(buildingDetailsPath, 'utf8');
  assert.ok(/\bproperty:\s*Property\b/.test(src), 'Missing property: Property prop');
  assert.ok(/\bunits:\s*Unit\[\]/.test(src), 'Missing units: Unit[] prop');
  assert.ok(
    /import\s*\{\s*getBuildingProfile\s*\}\s*from\s*['"]\.\.\/\.\.\/utils\/buildingProfiles['"]/.test(src),
    'Missing getBuildingProfile import from ../../utils/buildingProfiles'
  );
  for (const forbidden of ['useData', 'getProperty', 'updateProperty']) {
    assert.ok(!src.includes(forbidden), `PropertyBuildingDetails.tsx must not reference ${forbidden}`);
  }
});

check('4. PropertyDetailView.tsx imports PropertyBuildingDetails from ./PropertyBuildingDetails and renders <PropertyBuildingDetails with both props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyBuildingDetails\s*\}\s*from\s*['"]\.\/PropertyBuildingDetails['"]/.test(src),
    'Missing import { PropertyBuildingDetails } from ./PropertyBuildingDetails'
  );
  assert.ok(
    src.includes('<PropertyBuildingDetails property={property} units={units} />'),
    'Missing <PropertyBuildingDetails property={property} units={units} /> render'
  );
});

check('5. PropertyDetailView.tsx no longer contains Building Details Section comment, building-details-section, Mechanical room, or Not yet recorded', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('Building Details Section'), 'Parent still contains Building Details Section');
  assert.ok(!src.includes('building-details-section'), 'Parent still contains building-details-section');
  assert.ok(!src.includes('Mechanical room'), 'Parent still contains Mechanical room');
  assert.ok(!src.includes('Not yet recorded'), 'Parent still contains Not yet recorded');
});

check('6. PropertyDetailView.tsx keeps useData destructure, state, stockpiles SWR, memos, header, storage card, edit-image modal, inventory list, unit history, and move sheet alongside PropertyBuildingDetails', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'useData()',
    'selectedHistoryUnitId',
    'isEditingImage',
    "useSWRData<Stockpile[]>('stockpiles'",
    'showMcKayMenu',
    'isMoveSheetOpen',
    'isPrincessTrio',
    'Equipment Inventory',
    '<UnitHistorySection',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('7. Line-count arithmetic: parent shrank by 140-160 lines from 676 and PropertyBuildingDetails.tsx is 150-180 lines', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(buildingDetailsPath, 'utf8').split('\n').length - 1;
  const shrunk = 676 - parentLines;
  assert.ok(shrunk >= 140 && shrunk <= 160, `Expected parent to shrink by 140-160 lines, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 150 && newLines <= 180, `Expected PropertyBuildingDetails.tsx to be 150-180 lines, got ${newLines}`);
});

check('8. Moved JSX in PropertyBuildingDetails.tsx is byte-identical to 1643cee lines 393-539', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '1643cee:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(392, 539) // lines 393..539 (1-based)
    .map((l) => l.replace(/^ {8}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(buildingDetailsPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Building Details Section */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Building Details Section */} in PropertyBuildingDetails.tsx');
  const endIdx = newSrc.lastIndexOf('})()}');
  assert.ok(endIdx !== -1, 'Could not find closing })()} in PropertyBuildingDetails.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '})()}'.length)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 1643cee lines 393-539');
});

console.log(`\nPropertyDetailSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
