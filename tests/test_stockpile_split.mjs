import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/parts/StockpileInventoryView.tsx');
const storedAppliancesPath = path.resolve('components/parts/StockpileStoredAppliances.tsx');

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

console.log('--- StockpileInventoryView Split Tests (Rank 12 Run 1: Stored Appliances) ---');

check('1. components/parts/StockpileStoredAppliances.tsx exists and exports StockpileStoredAppliances', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(storedAppliancesPath, 'utf8');
  assert.ok(
    /export\s+(const|function)\s+StockpileStoredAppliances\b/.test(src),
    'StockpileStoredAppliances is not exported'
  );
});

check('2. StockpileStoredAppliances.tsx contains moved markers verbatim and !readOnly gating for Add Appliance and Move / Install', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(storedAppliancesPath, 'utf8');
  for (const marker of [
    'Stored Appliances',
    'TBD (Unknown)',
    'Add Appliance',
    'Move / Install',
    'kitchen',
    'No donor or stored appliances currently logged at this location.',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Add Appliance/.test(src), 'Missing !readOnly gating for Add Appliance');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Move \/ Install/.test(src), 'Missing !readOnly gating for Move / Install');
});

check('3. StockpileStoredAppliances.tsx props interface carries exactly 4 props, imports ExplainableTerm, and has ZERO useData / useSWRData / apiClient / getProperty', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(storedAppliancesPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileStoredAppliancesProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileStoredAppliancesProps interface');
  const propLines = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));
  assert.equal(propLines.length, 4, `Expected 4 props in StockpileStoredAppliancesProps, got ${propLines.length}`);
  for (const prop of ['storedAppliances', 'readOnly', 'onAddAppliance', 'onMoveAppliance']) {
    assert.ok(ifaceMatch[1].includes(prop), `Missing prop ${prop} in StockpileStoredAppliancesProps`);
  }
  assert.ok(
    src.includes("import { ExplainableTerm } from '../common/ExplainableTerm'"),
    'Missing ExplainableTerm import'
  );
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in StockpileStoredAppliances.tsx: ${forbidden}`);
  }
});

check('4. StockpileInventoryView.tsx imports StockpileStoredAppliances from ./StockpileStoredAppliances and renders <StockpileStoredAppliances with all 4 props', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes("import { StockpileStoredAppliances } from './StockpileStoredAppliances'") ||
      src.includes("import StockpileStoredAppliances from './StockpileStoredAppliances'"),
    'Missing StockpileStoredAppliances import in StockpileInventoryView.tsx'
  );
  const renderMatch = src.match(/<StockpileStoredAppliances[\s\S]*?\/>/);
  assert.ok(renderMatch, 'Missing <StockpileStoredAppliances ... /> render in StockpileInventoryView.tsx');
  for (const prop of ['storedAppliances={storedAppliances}', 'readOnly={readOnly}', 'onAddAppliance={', 'onMoveAppliance={']) {
    assert.ok(renderMatch[0].includes(prop), `Missing prop binding in <StockpileStoredAppliances>: ${prop}`);
  }
});

check('5. StockpileInventoryView.tsx no longer contains {/* Stored Appliances Section, TBD (Unknown), or Appliance ({storedAppliances.length})', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('{/* Stored Appliances Section'), 'Parent still contains {/* Stored Appliances Section');
  assert.ok(!src.includes("'TBD (Unknown)'"), "Parent still contains 'TBD (Unknown)'");
  assert.ok(!src.includes('Appliance ({storedAppliances.length})'), 'Parent still contains Appliance ({storedAppliances.length})');
});

check('6. StockpileInventoryView.tsx keeps storedAppliances derivation, appliances useSWRData hook, readOnly prop, Add Appliance modal, Move / Install modal, Equipment/Tools section, header block, and main stock list', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const storedAppliances = appliancesData ?? [];',
    'data: appliancesData',
    'readOnly = false',
    'Add Appliance to Storage Modal',
    'Move / Install Appliance Modal',
    'Tools & Equipment',
    'Start Count',
    'Transfer Stock',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('7. Line-count arithmetic: parent shrank by at least 80 lines from 1847 and StockpileStoredAppliances.tsx is 95-125 lines', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(storedAppliancesPath, 'utf8').split('\n').length - 1;
  const shrunk = 1847 - parentLines;
  assert.ok(shrunk >= 80, `Expected parent to shrink by at least 80 lines from 1847, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 95 && newLines <= 125, `Expected StockpileStoredAppliances.tsx to be 95-125 lines, got ${newLines}`);
});

check('8. Moved JSX in StockpileStoredAppliances.tsx is byte-identical to 3fd9be5 lines 914-1018 after the two callback renames', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '3fd9be5:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(913, 1018) // lines 914..1018 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner.replace(
`      <button
        onClick={() => {
          setApplianceType('');
          setApplianceModel('');
          setApplianceSerial('');
          setApplianceStatus('stored');
          setApplianceNotes('');
          setApplianceError(null);
          setIsAddApplianceOpen(true);
        }}`,
`      <button
        onClick={onAddAppliance}`
  );
  oldInner = oldInner.replace(
`                <button
                  onClick={() => {
                    setMovingAppliance(app);
                    setMoveDisposition('installed');
                    setMoveNotes('');
                    setMoveUnitId('');
                  }}`,
`                <button
                  onClick={() => onMoveAppliance(app)}`
  );

  const newSrc = fs.readFileSync(storedAppliancesPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Stored Appliances Section (distinct from parts) */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Stored Appliances Section (distinct from parts) */} in StockpileStoredAppliances.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileStoredAppliances.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 3fd9be5 lines 914-1018 after callback renames');
});

console.log(`\nStockpileSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
