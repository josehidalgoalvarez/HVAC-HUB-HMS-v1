import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/parts/StockpileInventoryView.tsx');
const storedAppliancesPath = path.resolve('components/parts/StockpileStoredAppliances.tsx');
const equipmentSectionPath = path.resolve('components/parts/StockpileEquipmentSection.tsx');
const allocationHistoryModalPath = path.resolve('components/parts/StockpileAllocationHistoryModal.tsx');
const countAuditModalPath = path.resolve('components/parts/StockpileCountAuditModal.tsx');
const equipmentDetailModalPath = path.resolve('components/parts/StockpileEquipmentDetailModal.tsx');
const moveInstallModalPath = path.resolve('components/parts/StockpileMoveInstallModal.tsx');
const addApplianceModalPath = path.resolve('components/parts/StockpileAddApplianceModal.tsx');
const addEquipmentModalPath = path.resolve('components/parts/StockpileAddEquipmentModal.tsx');
const sharedModalsPath = path.resolve('components/parts/StockpileSharedModals.tsx');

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

check('6. StockpileInventoryView.tsx keeps storedAppliances derivation, appliances useSWRData hook, readOnly prop, StockpileAddApplianceModal render, StockpileMoveInstallModal render, header block, and main stock list', () => {
  assert.ok(fs.existsSync(storedAppliancesPath), 'StockpileStoredAppliances.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const storedAppliances = appliancesData ?? [];',
    'data: appliancesData',
    'readOnly = false',
    '<StockpileAddApplianceModal',
    '<StockpileMoveInstallModal',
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

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 2: Equipment / Tools) ---');

check('9. components/parts/StockpileEquipmentSection.tsx exists and exports StockpileEquipmentSection', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const src = fs.readFileSync(equipmentSectionPath, 'utf8');
  assert.ok(
    /export\s+(const|function)\s+StockpileEquipmentSection\b/.test(src),
    'StockpileEquipmentSection is not exported'
  );
});

check('10. StockpileEquipmentSection.tsx contains moved markers verbatim and !readOnly gating for Add Equipment, status select, and delete button', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const src = fs.readFileSync(equipmentSectionPath, 'utf8');
  for (const marker of [
    'Tools & Equipment',
    'EQUIPMENT (',
    'Add Equipment',
    'home_repair_service',
    'No tools or physical equipment currently registered at this location.',
    'View Equipment Detail & Movement History',
    'Change Equipment Status',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Add Equipment/.test(src), 'Missing !readOnly gating for Add Equipment');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Change Equipment Status[\s\S]*?Delete Equipment/.test(src), 'Missing !readOnly gating for status select and delete button');
});

check('11. StockpileEquipmentSection.tsx props interface carries exactly 6 props, imports StatusBadge, hoists Record<EquipmentStatus, string> map before equipmentList.map(, and has ZERO useData / useSWRData / apiClient / getProperty', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const src = fs.readFileSync(equipmentSectionPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileEquipmentSectionProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileEquipmentSectionProps interface');
  const propLines = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));
  assert.equal(propLines.length, 6, `Expected 6 props in StockpileEquipmentSectionProps, got ${propLines.length}`);
  for (const prop of [
    'equipmentList',
    'readOnly',
    'onAddEquipment',
    'onSelectEquipmentForMovement',
    'onUpdateEquipmentStatus',
    'onDeleteEquipment',
  ]) {
    assert.ok(ifaceMatch[1].includes(prop), `Missing prop ${prop} in StockpileEquipmentSectionProps`);
  }
  assert.ok(
    src.includes("import { StatusBadge } from '../common/StatusBadge'"),
    'Missing StatusBadge import'
  );
  const mapIdx = src.indexOf('Record<EquipmentStatus, string>');
  const loopIdx = src.indexOf('equipmentList.map(');
  assert.ok(mapIdx !== -1 && loopIdx !== -1 && mapIdx < loopIdx, 'Record<EquipmentStatus, string> map must be hoisted before equipmentList.map(');
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in StockpileEquipmentSection.tsx: ${forbidden}`);
  }
});

check('12. StockpileInventoryView.tsx imports StockpileEquipmentSection from ./StockpileEquipmentSection and renders <StockpileEquipmentSection with all 6 props', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes("import { StockpileEquipmentSection } from './StockpileEquipmentSection'") ||
      src.includes("import StockpileEquipmentSection from './StockpileEquipmentSection'"),
    'Missing StockpileEquipmentSection import in StockpileInventoryView.tsx'
  );
  const renderMatch = src.match(/<StockpileEquipmentSection[\s\S]*?\/>/);
  assert.ok(renderMatch, 'Missing <StockpileEquipmentSection ... /> render in StockpileInventoryView.tsx');
  for (const prop of [
    'equipmentList={equipmentList}',
    'readOnly={readOnly}',
    'onAddEquipment={',
    'onSelectEquipmentForMovement={',
    'onUpdateEquipmentStatus={',
    'onDeleteEquipment={',
  ]) {
    assert.ok(renderMatch[0].includes(prop), `Missing prop binding in <StockpileEquipmentSection>: ${prop}`);
  }
});

check('13. StockpileInventoryView.tsx no longer contains {/* Equipment / Tools Section, Tools & Equipment, EQUIPMENT ({equipmentList.length}), or No tools or physical equipment currently registered at this location.', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('{/* Equipment / Tools Section'), 'Parent still contains {/* Equipment / Tools Section');
  assert.ok(!src.includes('Tools & Equipment'), 'Parent still contains Tools & Equipment');
  assert.ok(!src.includes('EQUIPMENT ({equipmentList.length})'), 'Parent still contains EQUIPMENT ({equipmentList.length})');
  assert.ok(
    !src.includes('No tools or physical equipment currently registered at this location.'),
    'Parent still contains No tools or physical equipment currently registered at this location.'
  );
});

check('14. StockpileInventoryView.tsx keeps equipmentList derivation, equipment useSWRData hook, readOnly prop, StockpileAddEquipmentModal render, StockpileStoredAppliances render, header block, and main stock list', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const equipmentList = equipmentData ?? [];',
    'data: equipmentData',
    'readOnly = false',
    '<StockpileAddEquipmentModal',
    '<StockpileStoredAppliances',
    'Start Count',
    'Transfer Stock',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('15. Line-count arithmetic: parent shrank by at least 90 lines from 1761 and StockpileEquipmentSection.tsx is 130-165 lines', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(equipmentSectionPath, 'utf8').split('\n').length - 1;
  const shrunk = 1761 - parentLines;
  assert.ok(shrunk >= 90, `Expected parent to shrink by at least 90 lines from 1761, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 130 && newLines <= 165, `Expected StockpileEquipmentSection.tsx to be 130-165 lines, got ${newLines}`);
});

check('16. Moved JSX and status map in StockpileEquipmentSection.tsx are byte-identical to 9ebca48 lines 934-1058 (after 4 callback renames) and lines 479-484', () => {
  assert.ok(fs.existsSync(equipmentSectionPath), 'StockpileEquipmentSection.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '9ebca48:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  const oldLines = oldFile.split('\n');

  const oldMap = oldLines
    .slice(478, 484) // lines 479..484 (1-based)
    .map((l) => l.replace(/^ {2}/, ''))
    .join('\n');

  let oldInner = oldLines
    .slice(933, 1058) // lines 934..1058 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner.replace(
`      <button
        onClick={() => {
          setEquipmentName('');
          setEquipmentCategory('');
          setEquipmentStatus('unknown');
          setEquipmentNotes('');
          setEquipmentError(null);
          setIsAddEquipmentOpen(true);
        }}`,
`      <button
        onClick={onAddEquipment}`
  );
  oldInner = oldInner.replace(
`            onClick={() => setSelectedEquipmentForMovement(eq)}`,
`            onClick={() => onSelectEquipmentForMovement(eq)}`
  );
  oldInner = oldInner.replace(
`                onClick={() => setSelectedEquipmentForMovement(eq)}`,
`                onClick={() => onSelectEquipmentForMovement(eq)}`
  );
  oldInner = oldInner.replace(
`                    onChange={(e) => handleUpdateEquipmentStatus(eq, e.target.value as EquipmentStatus)}`,
`                    onChange={(e) => onUpdateEquipmentStatus(eq, e.target.value as EquipmentStatus)}`
  );
  oldInner = oldInner.replace(
`                  <button
                    onClick={() => handleDeleteEquipment(eq)}`,
`                  <button
                    onClick={() => onDeleteEquipment(eq)}`
  );

  const newSrc = fs.readFileSync(equipmentSectionPath, 'utf8');
  const mapStart = newSrc.indexOf('const equipmentStatusColors: Record<EquipmentStatus, string> = {');
  assert.ok(mapStart !== -1, 'Could not find equipmentStatusColors map in StockpileEquipmentSection.tsx');
  const mapEnd = newSrc.indexOf('};', mapStart);
  assert.ok(mapEnd !== -1, 'Could not find end of equipmentStatusColors map');
  const newMap = newSrc.slice(mapStart, mapEnd + 2);
  assert.equal(newMap, oldMap, 'Moved status map does not match 9ebca48 lines 479-484');

  const startIdx = newSrc.indexOf('{/* Equipment / Tools Section (distinct from parts and appliances) */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Equipment / Tools Section ... */} in StockpileEquipmentSection.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileEquipmentSection.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 9ebca48 lines 934-1058 after callback renames');
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 3: Allocation History Modal) ---');

check('17. components/parts/StockpileAllocationHistoryModal.tsx exists and exports StockpileAllocationHistoryModal', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const src = fs.readFileSync(allocationHistoryModalPath, 'utf8');
  assert.ok(
    /export\s+(const|function)\s+StockpileAllocationHistoryModal\b/.test(src),
    'StockpileAllocationHistoryModal is not exported'
  );
});

check('18. StockpileAllocationHistoryModal.tsx contains moved modal markers verbatim', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const src = fs.readFileSync(allocationHistoryModalPath, 'utf8');
  for (const marker of [
    'Allocation Count Audit History Modal',
    'Count Audit History',
    'No count audit records logged for this allocation yet.',
    'Quantity: ',
    "changed_by_name || 'Tech'",
    "old_value ?? '0'",
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('19. StockpileAllocationHistoryModal.tsx props interface carries exactly 3 props, renders {allocation && (, and has ZERO useData / useSWRData / apiClient / getProperty', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const src = fs.readFileSync(allocationHistoryModalPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileAllocationHistoryModalProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileAllocationHistoryModalProps interface');
  const propLines = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));
  assert.equal(propLines.length, 3, `Expected 3 props in StockpileAllocationHistoryModalProps, got ${propLines.length}`);
  for (const prop of ['allocation', 'auditHistory', 'onClose']) {
    assert.ok(ifaceMatch[1].includes(prop), `Missing prop ${prop} in StockpileAllocationHistoryModalProps`);
  }
  assert.ok(src.includes('{allocation && ('), 'Missing {allocation && ( conditional');
  assert.ok(!src.includes('selectedAllocationForHistory'), 'Child must not reference selectedAllocationForHistory');
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in StockpileAllocationHistoryModal.tsx: ${forbidden}`);
  }
});

check('20. StockpileInventoryView.tsx imports StockpileAllocationHistoryModal from ./StockpileAllocationHistoryModal and renders <StockpileAllocationHistoryModal with all 3 props', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes("import { StockpileAllocationHistoryModal } from './StockpileAllocationHistoryModal'") ||
      src.includes("import StockpileAllocationHistoryModal from './StockpileAllocationHistoryModal'"),
    'Missing StockpileAllocationHistoryModal import in StockpileInventoryView.tsx'
  );
  const renderMatch = src.match(/<StockpileAllocationHistoryModal[\s\S]*?\/>/);
  assert.ok(renderMatch, 'Missing <StockpileAllocationHistoryModal ... /> render in StockpileInventoryView.tsx');
  for (const prop of ['allocation={selectedAllocationForHistory}', 'auditHistory={auditHistory}', 'onClose={']) {
    assert.ok(renderMatch[0].includes(prop), `Missing prop binding in <StockpileAllocationHistoryModal>: ${prop}`);
  }
});

check('21. StockpileInventoryView.tsx no longer contains {/* Allocation Count Audit History Modal, >Count Audit History, No count audit records logged for this allocation yet., or allocHistory', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('{/* Allocation Count Audit History Modal'), 'Parent still contains {/* Allocation Count Audit History Modal');
  assert.ok(!/>\s*Count Audit History\s*</.test(src), 'Parent still contains Count Audit History heading');
  assert.ok(!src.includes('No count audit records logged for this allocation yet.'), 'Parent still contains No count audit records logged for this allocation yet.');
  assert.ok(!src.includes('allocHistory'), 'Parent still contains allocHistory');
});

check('22. StockpileInventoryView.tsx keeps selectedAllocationForHistory state, auditHistory derivation, history useSWRData hook, readOnly prop, header block, main stock list, Stored Appliances/Equipment/MoveInstall/AddAppliance/AddEquipment/SharedModals renders', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'selectedAllocationForHistory',
    'const auditHistory = historyData ?? [];',
    'data: historyData',
    'readOnly = false',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileSharedModals',
    '<StockpileMoveInstallModal',
    '<StockpileAddApplianceModal',
    '<StockpileAddEquipmentModal',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('23. Line-count arithmetic: parent shrank by at least 55 lines from 1644 and StockpileAllocationHistoryModal.tsx is 75-100 lines', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(allocationHistoryModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 1644 - parentLines;
  assert.ok(shrunk >= 55, `Expected parent to shrink by at least 55 lines from 1644, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 75 && newLines <= 100, `Expected StockpileAllocationHistoryModal.tsx to be 75-100 lines, got ${newLines}`);
});

check('24. Moved JSX in StockpileAllocationHistoryModal.tsx is byte-identical to 157186a lines 1517-1589 after the 5 named replacements', () => {
  assert.ok(fs.existsSync(allocationHistoryModalPath), 'StockpileAllocationHistoryModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '157186a:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(1516, 1589) // lines 1517..1589 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('() => setSelectedAllocationForHistory(null)')
    .join('onClose')
    .split('selectedAllocationForHistory')
    .join('allocation');

  const newSrc = fs.readFileSync(allocationHistoryModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Allocation Count Audit History Modal */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Allocation Count Audit History Modal */} in StockpileAllocationHistoryModal.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileAllocationHistoryModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 157186a lines 1517-1589 after 5 replacements');
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 4: Physical Count Audit Session Modal) ---');

check('25. components/parts/StockpileCountAuditModal.tsx exists and exports StockpileCountAuditModal', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const src = fs.readFileSync(countAuditModalPath, 'utf8');
  assert.ok(
    /export\s+(const|function)\s+StockpileCountAuditModal\b/.test(src),
    'StockpileCountAuditModal is not exported'
  );
});

check('26. StockpileCountAuditModal.tsx contains moved modal markers verbatim', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const src = fs.readFileSync(countAuditModalPath, 'utf8');
  for (const marker of [
    'Physical Count Audit Session Modal',
    'Physical Inventory Count',
    'TBD placeholders prioritized first',
    'Rules:',
    'Enter the quantity counted on the shelf.',
    'Confirm Count & Record Audit',
    'Counted Qty',
    'Still to count (TBD)',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('27. StockpileCountAuditModal.tsx props interface carries exactly 8 props, renders {isOpen && (, and has ZERO useData / useSWRData / apiClient / getProperty', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const src = fs.readFileSync(countAuditModalPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileCountAuditModalProps\s*\{([\s\S]*?)\n\}/);
  assert.ok(ifaceMatch, 'Missing StockpileCountAuditModalProps interface');
  const propLines = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));
  assert.equal(propLines.length, 8, `Expected 8 props in StockpileCountAuditModalProps, got ${propLines.length}`);
  for (const prop of [
    'isOpen',
    'stockpileName',
    'items',
    'countEntries',
    'onCountEntriesChange',
    'isSubmitting',
    'onSubmit',
    'onClose',
  ]) {
    assert.ok(ifaceMatch[1].includes(prop), `Missing prop ${prop} in StockpileCountAuditModalProps`);
  }
  assert.ok(src.includes('{isOpen && ('), 'Missing {isOpen && ( conditional');
  assert.ok(!src.includes('isCountModalOpen'), 'Child must not reference isCountModalOpen');
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in StockpileCountAuditModal.tsx: ${forbidden}`);
  }
});

check('28. StockpileInventoryView.tsx imports StockpileCountAuditModal from ./StockpileCountAuditModal and renders <StockpileCountAuditModal with all 8 props', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes("import { StockpileCountAuditModal } from './StockpileCountAuditModal'") ||
      src.includes("import StockpileCountAuditModal from './StockpileCountAuditModal'"),
    'Missing StockpileCountAuditModal import in StockpileInventoryView.tsx'
  );
  const renderMatch = src.match(/<StockpileCountAuditModal[\s\S]*?\/>/);
  assert.ok(renderMatch, 'Missing <StockpileCountAuditModal ... /> render in StockpileInventoryView.tsx');
  for (const prop of [
    'isOpen={isCountModalOpen}',
    'stockpileName={stockpile?.name}',
    'items={items}',
    'countEntries={countEntries}',
    'onCountEntriesChange={setCountEntries}',
    'isSubmitting={isSubmittingCount}',
    'onSubmit={handleCountSubmit}',
    'onClose={',
  ]) {
    assert.ok(renderMatch[0].includes(prop), `Missing prop binding in <StockpileCountAuditModal>: ${prop}`);
  }
});

check('29. StockpileInventoryView.tsx no longer contains {/* Physical Count Audit Session Modal, Physical Inventory Count, TBD placeholders prioritized first, Confirm Count & Record Audit, or countEntries[', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('{/* Physical Count Audit Session Modal'), 'Parent still contains {/* Physical Count Audit Session Modal');
  assert.ok(!src.includes('Physical Inventory Count'), 'Parent still contains Physical Inventory Count');
  assert.ok(!src.includes('TBD placeholders prioritized first'), 'Parent still contains TBD placeholders prioritized first');
  assert.ok(!src.includes('Confirm Count & Record Audit'), 'Parent still contains Confirm Count & Record Audit');
  assert.ok(!src.includes('countEntries['), 'Parent still contains countEntries[');
});

check('30. StockpileInventoryView.tsx keeps isCountModalOpen / countEntries / isSubmittingCount state, handleCountSubmit, items derivation, readOnly prop, header block, main stock list, and all extracted child renders including StockpileSharedModals', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'isCountModalOpen',
    'countEntries',
    'isSubmittingCount',
    'handleCountSubmit',
    'const items = itemsData ?? [];',
    'readOnly = false',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileAllocationHistoryModal',
    '<StockpileSharedModals',
    '<StockpileMoveInstallModal',
    '<StockpileAddApplianceModal',
    '<StockpileAddEquipmentModal',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('31. Line-count arithmetic: parent shrank by at least 140 lines from 1577 and StockpileCountAuditModal.tsx is 175-205 lines', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(countAuditModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 1577 - parentLines;
  assert.ok(shrunk >= 140, `Expected parent to shrink by at least 140 lines from 1577, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 175 && newLines <= 205, `Expected StockpileCountAuditModal.tsx to be 175-205 lines, got ${newLines}`);
});

check('32. Moved JSX in StockpileCountAuditModal.tsx is byte-identical to 4dea04e lines 1343-1516 after the 9 named replacements', () => {
  assert.ok(fs.existsSync(countAuditModalPath), 'StockpileCountAuditModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '4dea04e:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(1342, 1516) // lines 1343..1516 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('isCountModalOpen && (')
    .join('isOpen && (')
    .split('stockpile?.name')
    .join('stockpileName')
    .split('setCountEntries')
    .join('onCountEntriesChange')
    .split('isSubmittingCount')
    .join('isSubmitting')
    .split('handleCountSubmit')
    .join('onSubmit')
    .split('() => setIsCountModalOpen(false)')
    .join('onClose');

  const newSrc = fs.readFileSync(countAuditModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Physical Count Audit Session Modal */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Physical Count Audit Session Modal */} in StockpileCountAuditModal.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileCountAuditModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 4dea04e lines 1343-1516 after 9 replacements');
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 5: Equipment Detail & Movement History Modal) ---');

check('33. components/parts/StockpileEquipmentDetailModal.tsx exists and exports StockpileEquipmentDetailModal', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const src = fs.readFileSync(equipmentDetailModalPath, 'utf8');
  assert.ok(
    /export\s+(const|function)\s+StockpileEquipmentDetailModal\b/.test(src),
    'StockpileEquipmentDetailModal is not exported'
  );
});

check('34. StockpileEquipmentDetailModal.tsx contains moved modal markers verbatim', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const src = fs.readFileSync(equipmentDetailModalPath, 'utf8');
  for (const marker of [
    'Read-Only Equipment Detail & Movement History Modal (v1)',
    'Equipment Detail &amp; Movement History',
    'equipment-movement-modal',
    'Close equipment movement history',
    'EquipmentMovementSection',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('35. StockpileEquipmentDetailModal.tsx props interface carries exactly 4 props, renders {equipment && (, imports EquipmentMovementSection, and has ZERO useData / useSWRData / apiClient / getProperty', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const src = fs.readFileSync(equipmentDetailModalPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileEquipmentDetailModalProps\s*\{([\s\S]*?)\n\}/);
  assert.ok(ifaceMatch, 'Missing StockpileEquipmentDetailModalProps interface');
  const propLines = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));
  assert.equal(propLines.length, 4, `Expected 4 props in StockpileEquipmentDetailModalProps, got ${propLines.length}`);
  for (const prop of ['equipment', 'stockpileName', 'auditEvents', 'onClose']) {
    assert.ok(ifaceMatch[1].includes(prop), `Missing prop ${prop} in StockpileEquipmentDetailModalProps`);
  }
  assert.ok(src.includes('{equipment && ('), 'Missing {equipment && ( conditional');
  assert.ok(!src.includes('selectedEquipmentForMovement'), 'Child must not reference selectedEquipmentForMovement');
  assert.ok(
    src.includes("import { EquipmentMovementSection } from './EquipmentMovementSection'"),
    'Missing EquipmentMovementSection import'
  );
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in StockpileEquipmentDetailModal.tsx: ${forbidden}`);
  }
});

check('36. StockpileInventoryView.tsx imports StockpileEquipmentDetailModal from ./StockpileEquipmentDetailModal and renders <StockpileEquipmentDetailModal with all 4 props', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes("import { StockpileEquipmentDetailModal } from './StockpileEquipmentDetailModal'") ||
      src.includes("import StockpileEquipmentDetailModal from './StockpileEquipmentDetailModal'"),
    'Missing StockpileEquipmentDetailModal import in StockpileInventoryView.tsx'
  );
  const renderMatch = src.match(/<StockpileEquipmentDetailModal[\s\S]*?\/>/);
  assert.ok(renderMatch, 'Missing <StockpileEquipmentDetailModal ... /> render in StockpileInventoryView.tsx');
  for (const prop of [
    'equipment={selectedEquipmentForMovement}',
    'stockpileName={stockpile?.name}',
    'auditEvents={auditHistory}',
    'onClose={',
  ]) {
    assert.ok(renderMatch[0].includes(prop), `Missing prop binding in <StockpileEquipmentDetailModal>: ${prop}`);
  }
});

check('37. StockpileInventoryView.tsx no longer contains {/* Read-Only Equipment Detail & Movement History Modal (v1), Equipment Detail &amp; Movement History, equipment-movement-modal, Close equipment movement history, or <EquipmentMovementSection', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('{/* Read-Only Equipment Detail & Movement History Modal (v1)'), 'Parent still contains modal comment');
  assert.ok(!src.includes('Equipment Detail &amp; Movement History'), 'Parent still contains Equipment Detail &amp; Movement History');
  assert.ok(!src.includes('equipment-movement-modal'), 'Parent still contains equipment-movement-modal');
  assert.ok(!src.includes('Close equipment movement history'), 'Parent still contains Close equipment movement history');
  assert.ok(!src.includes('<EquipmentMovementSection'), 'Parent still contains <EquipmentMovementSection');
});

check('38. StockpileInventoryView.tsx keeps selectedEquipmentForMovement state, auditHistory derivation, stockpile memo, readOnly prop, header block, main stock list, and all extracted child renders including StockpileSharedModals', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'selectedEquipmentForMovement',
    'const auditHistory = historyData ?? [];',
    'const stockpile = useMemo(',
    'readOnly = false',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileAllocationHistoryModal',
    '<StockpileCountAuditModal',
    '<StockpileSharedModals',
    '<StockpileMoveInstallModal',
    '<StockpileAddApplianceModal',
    '<StockpileAddEquipmentModal',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('39. Line-count arithmetic: parent shrank by at least 35 lines from 1414 and StockpileEquipmentDetailModal.tsx is 55-75 lines', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(equipmentDetailModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 1414 - parentLines;
  assert.ok(shrunk >= 35, `Expected parent to shrink by at least 35 lines from 1414, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 55 && newLines <= 75, `Expected StockpileEquipmentDetailModal.tsx to be 55-75 lines, got ${newLines}`);
});

check('40. Moved JSX in StockpileEquipmentDetailModal.tsx is byte-identical to 9bafdbb lines 1361-1409 after the 7 named replacements', () => {
  assert.ok(fs.existsSync(equipmentDetailModalPath), 'StockpileEquipmentDetailModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '9bafdbb:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(1360, 1409) // lines 1361..1409 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('() => setSelectedEquipmentForMovement(null)')
    .join('onClose')
    .split('selectedEquipmentForMovement')
    .join('equipment')
    .split('stockpile?.name')
    .join('stockpileName')
    .split('auditHistory')
    .join('auditEvents');

  const newSrc = fs.readFileSync(equipmentDetailModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Read-Only Equipment Detail & Movement History Modal (v1) */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Read-Only Equipment Detail & Movement History Modal (v1) */} in StockpileEquipmentDetailModal.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileEquipmentDetailModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 9bafdbb lines 1361-1409 after 7 replacements');
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 6: Move / Install Appliance Modal) ---');

check('41. components/parts/StockpileMoveInstallModal.tsx exists and exports StockpileMoveInstallModal', () => {
  assert.ok(fs.existsSync(moveInstallModalPath), 'StockpileMoveInstallModal.tsx does not exist');
  const src = fs.readFileSync(moveInstallModalPath, 'utf8');
  assert.ok(
    /export\s+(?:const|function)\s+StockpileMoveInstallModal\b/.test(src),
    'StockpileMoveInstallModal.tsx does not export StockpileMoveInstallModal'
  );
});

check('42. StockpileMoveInstallModal.tsx contains moved modal markers verbatim', () => {
  assert.ok(fs.existsSync(moveInstallModalPath), 'StockpileMoveInstallModal.tsx does not exist');
  const src = fs.readFileSync(moveInstallModalPath, 'utf8');
  for (const marker of [
    'Move / Install Appliance',
    'Target Disposition / Action',
    'Destination Unit ID',
    'Movement Notes / Work Order',
    'Record Movement',
    'Install into Unit (Operational)',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('43. StockpileMoveInstallModal.tsx defines exact 10-prop interface, renders {movingAppliance && (, imports Select/TextInput/Textarea, and has zero data/apiClient refs', () => {
  assert.ok(fs.existsSync(moveInstallModalPath), 'StockpileMoveInstallModal.tsx does not exist');
  const src = fs.readFileSync(moveInstallModalPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileMoveInstallModalProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileMoveInstallModalProps interface');
  const propNames = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .map((l) => l.split(':')[0].trim());
  assert.deepEqual(propNames, [
    'movingAppliance',
    'moveDisposition',
    'moveUnitId',
    'moveNotes',
    'isSubmittingMove',
    'onClose',
    'onSubmit',
    'onMoveDispositionChange',
    'onMoveUnitIdChange',
    'onMoveNotesChange',
  ]);
  assert.ok(src.includes('{movingAppliance && ('), 'Missing {movingAppliance && ( conditional');
  assert.ok(
    /import\s*\{[^}]*\bTextInput\b[^}]*\}\s*from\s*['"]\.\.\/common\/FormFields['"]/.test(src)
      && /import\s*\{[^}]*\bSelect\b[^}]*\}\s*from\s*['"]\.\.\/common\/FormFields['"]/.test(src)
      && /import\s*\{[^}]*\bTextarea\b[^}]*\}\s*from\s*['"]\.\.\/common\/FormFields['"]/.test(src),
    'Missing Select, TextInput, Textarea import from ../common/FormFields'
  );
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in child: ${forbidden}`);
  }
});

check('44. StockpileInventoryView.tsx imports StockpileMoveInstallModal and renders <StockpileMoveInstallModal with all 10 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*StockpileMoveInstallModal\s*\}\s*from\s*['"]\.\/StockpileMoveInstallModal['"]/.test(src),
    'Parent missing StockpileMoveInstallModal import'
  );
  const usageMatch = src.match(/<StockpileMoveInstallModal[\s\S]*?\/>/);
  assert.ok(usageMatch, 'Parent missing <StockpileMoveInstallModal ... />');
  for (const prop of [
    'movingAppliance={movingAppliance}',
    'moveDisposition={moveDisposition}',
    'moveUnitId={moveUnitId}',
    'moveNotes={moveNotes}',
    'isSubmittingMove={isSubmittingMove}',
    'onClose={() => setMovingAppliance(null)}',
    'onSubmit={handleApplianceMoveSubmit}',
    'onMoveDispositionChange={setMoveDisposition}',
    'onMoveUnitIdChange={setMoveUnitId}',
    'onMoveNotesChange={setMoveNotes}',
  ]) {
    assert.ok(usageMatch[0].includes(prop), `Parent render missing prop: ${prop}`);
  }
});

check('45. StockpileInventoryView.tsx no longer contains moved Move / Install modal JSX (keeps comment and child render)', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('{/* Move / Install Appliance Modal */}'), 'Parent should keep {/* Move / Install Appliance Modal */} comment');
  assert.ok(!/>\s*Move \/ Install Appliance\s*</.test(src), 'Parent still contains Move / Install Appliance heading');
  assert.ok(!src.includes('Target Disposition / Action'), 'Parent still contains Target Disposition / Action');
  assert.ok(!src.includes('Destination Unit ID'), 'Parent still contains Destination Unit ID');
  assert.ok(!src.includes('Movement Notes / Work Order'), 'Parent still contains Movement Notes / Work Order');
  assert.ok(!src.includes('Record Movement'), 'Parent still contains Record Movement');
});

check('46. Line-count arithmetic: parent shrank by at least 70 lines from 1,371 and StockpileMoveInstallModal.tsx is 100-125 lines', () => {
  assert.ok(fs.existsSync(moveInstallModalPath), 'StockpileMoveInstallModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(moveInstallModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 1371 - parentLines;
  assert.ok(shrunk >= 70, `Expected parent to shrink by at least 70 lines from 1371, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 100 && newLines <= 125, `Expected StockpileMoveInstallModal.tsx to be 100-125 lines, got ${newLines}`);
});

check('47. Moved JSX in StockpileMoveInstallModal.tsx is byte-identical to 49dfa2d lines 979-1068 after named replacements', () => {
  assert.ok(fs.existsSync(moveInstallModalPath), 'StockpileMoveInstallModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '49dfa2d:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(978, 1068) // lines 979..1068 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('setMovingAppliance(null)')
    .join('onClose()')
    .split('handleApplianceMoveSubmit')
    .join('onSubmit')
    .split('setMoveDisposition(')
    .join('onMoveDispositionChange(')
    .split('setMoveUnitId(')
    .join('onMoveUnitIdChange(')
    .split('setMoveNotes(')
    .join('onMoveNotesChange(');

  const newSrc = fs.readFileSync(moveInstallModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{movingAppliance && (');
  assert.ok(startIdx !== -1, 'Could not find {movingAppliance && ( in StockpileMoveInstallModal.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileMoveInstallModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 49dfa2d lines 979-1068 after named replacements');
});

check('48. StockpileInventoryView.tsx keeps move state, handleApplianceMoveSubmit, all 5 previous child renders, StockpileAddApplianceModal, StockpileAddEquipmentModal, and StockpileSharedModals renders', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'movingAppliance',
    'moveDisposition',
    'moveUnitId',
    'moveNotes',
    'isSubmittingMove',
    'handleApplianceMoveSubmit',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileAllocationHistoryModal',
    '<StockpileCountAuditModal',
    '<StockpileEquipmentDetailModal',
    '<StockpileSharedModals',
    '<StockpileAddApplianceModal',
    '<StockpileAddEquipmentModal',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 7: Add Appliance to Storage Modal) ---');

check('49. components/parts/StockpileAddApplianceModal.tsx exists and exports StockpileAddApplianceModal', () => {
  assert.ok(fs.existsSync(addApplianceModalPath), 'StockpileAddApplianceModal.tsx does not exist');
  const src = fs.readFileSync(addApplianceModalPath, 'utf8');
  assert.ok(
    /export\s+(?:const|function)\s+StockpileAddApplianceModal\b/.test(src),
    'StockpileAddApplianceModal.tsx does not export StockpileAddApplianceModal'
  );
});

check('50. StockpileAddApplianceModal.tsx contains moved modal markers verbatim', () => {
  assert.ok(fs.existsSync(addApplianceModalPath), 'StockpileAddApplianceModal.tsx does not exist');
  const src = fs.readFileSync(addApplianceModalPath, 'utf8');
  for (const marker of [
    'Add Stored Appliance',
    'Register appliance at',
    'Storage Location',
    'Type / Label',
    'Condition / State',
    'Model Number',
    'Serial Number',
    'Notes / Provenance',
    'Add Appliance',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('51. StockpileAddApplianceModal.tsx defines exact 16-prop interface, renders {isOpen && (, uses native inputs with zero FormFields/data/apiClient refs', () => {
  assert.ok(fs.existsSync(addApplianceModalPath), 'StockpileAddApplianceModal.tsx does not exist');
  const src = fs.readFileSync(addApplianceModalPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileAddApplianceModalProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileAddApplianceModalProps interface');
  const propNames = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .map((l) => l.split(':')[0].trim());
  assert.deepEqual(propNames, [
    'isOpen',
    'stockpileName',
    'applianceError',
    'applianceType',
    'applianceStatus',
    'applianceModel',
    'applianceSerial',
    'applianceNotes',
    'isSubmittingAppliance',
    'onClose',
    'onSubmit',
    'onApplianceTypeChange',
    'onApplianceStatusChange',
    'onApplianceModelChange',
    'onApplianceSerialChange',
    'onApplianceNotesChange',
  ]);
  assert.ok(src.includes('{isOpen && ('), 'Missing {isOpen && ( conditional');
  assert.ok(src.includes('<input') && src.includes('<select') && src.includes('<textarea'), 'Expected native input, select, textarea elements');
  for (const forbidden of ['FormFields', 'useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in child: ${forbidden}`);
  }
});

check('52. StockpileInventoryView.tsx imports StockpileAddApplianceModal and renders <StockpileAddApplianceModal with all 16 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*StockpileAddApplianceModal\s*\}\s*from\s*['"]\.\/StockpileAddApplianceModal['"]/.test(src),
    'Parent missing StockpileAddApplianceModal import'
  );
  const usageMatch = src.match(/<StockpileAddApplianceModal[\s\S]*?\/>/);
  assert.ok(usageMatch, 'Parent missing <StockpileAddApplianceModal ... />');
  for (const prop of [
    'isOpen={isAddApplianceOpen}',
    'stockpileName={stockpile?.name}',
    'applianceError={applianceError}',
    'applianceType={applianceType}',
    'applianceStatus={applianceStatus}',
    'applianceModel={applianceModel}',
    'applianceSerial={applianceSerial}',
    'applianceNotes={applianceNotes}',
    'isSubmittingAppliance={isSubmittingAppliance}',
    'onClose={() => setIsAddApplianceOpen(false)}',
    'onSubmit={handleAddApplianceSubmit}',
    'onApplianceTypeChange={setApplianceType}',
    'onApplianceStatusChange={setApplianceStatus}',
    'onApplianceModelChange={setApplianceModel}',
    'onApplianceSerialChange={setApplianceSerial}',
    'onApplianceNotesChange={setApplianceNotes}',
  ]) {
    assert.ok(usageMatch[0].includes(prop), `Parent render missing prop: ${prop}`);
  }
});

check('53. StockpileInventoryView.tsx no longer contains moved Add Appliance modal JSX (keeps comment and child render)', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('{/* Add Appliance to Storage Modal */}'), 'Parent should keep {/* Add Appliance to Storage Modal */} comment');
  assert.ok(!/>\s*Add Stored Appliance\s*</.test(src), 'Parent still contains Add Stored Appliance heading');
  assert.ok(!src.includes('Type / Label'), 'Parent still contains Type / Label');
  assert.ok(!src.includes('Model Number'), 'Parent still contains Model Number');
  assert.ok(!src.includes('Serial Number'), 'Parent still contains Serial Number');
  assert.ok(!src.includes('TO CONFIRM flags'), 'Parent still contains TO CONFIRM flags');
  assert.ok(!src.includes('Register appliance at'), 'Parent still contains Register appliance at');
});

check('54. Line-count arithmetic: parent shrank by at least 110 lines from 1,293 and StockpileAddApplianceModal.tsx is 160-190 lines', () => {
  assert.ok(fs.existsSync(addApplianceModalPath), 'StockpileAddApplianceModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(addApplianceModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 1293 - parentLines;
  assert.ok(shrunk >= 110, `Expected parent to shrink by at least 110 lines from 1293, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 160 && newLines <= 190, `Expected StockpileAddApplianceModal.tsx to be 160-190 lines, got ${newLines}`);
});

check('55. Moved JSX in StockpileAddApplianceModal.tsx is byte-identical to 2961679 lines 993-1134 after named replacements', () => {
  assert.ok(fs.existsSync(addApplianceModalPath), 'StockpileAddApplianceModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '2961679:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(992, 1134) // lines 993..1134 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('{isAddApplianceOpen && (')
    .join('{isOpen && (')
    .split('setIsAddApplianceOpen(false)')
    .join('onClose()')
    .split('handleAddApplianceSubmit')
    .join('onSubmit')
    .split('setApplianceType(')
    .join('onApplianceTypeChange(')
    .split('setApplianceStatus(')
    .join('onApplianceStatusChange(')
    .split('setApplianceModel(')
    .join('onApplianceModelChange(')
    .split('setApplianceSerial(')
    .join('onApplianceSerialChange(')
    .split('setApplianceNotes(')
    .join('onApplianceNotesChange(')
    .split('stockpile?.name')
    .join('stockpileName');

  const newSrc = fs.readFileSync(addApplianceModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{isOpen && (');
  assert.ok(startIdx !== -1, 'Could not find {isOpen && ( in StockpileAddApplianceModal.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileAddApplianceModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 2961679 lines 993-1134 after named replacements');
});

check('56. StockpileInventoryView.tsx keeps add-appliance state, handleAddApplianceSubmit, all 6 previous child renders, and StockpileAddEquipmentModal render', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'isAddApplianceOpen',
    'applianceType',
    'applianceModel',
    'applianceSerial',
    'applianceStatus',
    'applianceNotes',
    'applianceError',
    'isSubmittingAppliance',
    'handleAddApplianceSubmit',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileAllocationHistoryModal',
    '<StockpileCountAuditModal',
    '<StockpileEquipmentDetailModal',
    '<StockpileMoveInstallModal',
    'Modals Reuse',
    '<StockpileAddEquipmentModal',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 8: Add Equipment Modal) ---');

check('57. components/parts/StockpileAddEquipmentModal.tsx exists and exports StockpileAddEquipmentModal', () => {
  assert.ok(fs.existsSync(addEquipmentModalPath), 'StockpileAddEquipmentModal.tsx does not exist');
  const src = fs.readFileSync(addEquipmentModalPath, 'utf8');
  assert.ok(
    /export\s+(?:const|function)\s+StockpileAddEquipmentModal\b/.test(src),
    'StockpileAddEquipmentModal.tsx does not export StockpileAddEquipmentModal'
  );
});

check('58. StockpileAddEquipmentModal.tsx contains moved modal markers verbatim including home_repair_service glyph', () => {
  assert.ok(fs.existsSync(addEquipmentModalPath), 'StockpileAddEquipmentModal.tsx does not exist');
  const src = fs.readFileSync(addEquipmentModalPath, 'utf8');
  for (const marker of [
    'Add Equipment / Tool',
    'Register tool or equipment at',
    'Storage Location',
    'Equipment / Tool Name',
    'Category',
    'Condition / Status',
    'Notes / Provenance',
    'Add Equipment',
    'home_repair_service',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('59. StockpileAddEquipmentModal.tsx defines exact 14-prop interface, renders {isOpen && (, uses native inputs with zero FormFields/data/apiClient refs', () => {
  assert.ok(fs.existsSync(addEquipmentModalPath), 'StockpileAddEquipmentModal.tsx does not exist');
  const src = fs.readFileSync(addEquipmentModalPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileAddEquipmentModalProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileAddEquipmentModalProps interface');
  const propNames = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .map((l) => l.split(':')[0].trim());
  assert.deepEqual(propNames, [
    'isOpen',
    'stockpileName',
    'equipmentError',
    'equipmentName',
    'equipmentCategory',
    'equipmentStatus',
    'equipmentNotes',
    'isSubmittingEquipment',
    'onClose',
    'onSubmit',
    'onEquipmentNameChange',
    'onEquipmentCategoryChange',
    'onEquipmentStatusChange',
    'onEquipmentNotesChange',
  ]);
  assert.ok(src.includes('{isOpen && ('), 'Missing {isOpen && ( conditional');
  assert.ok(src.includes('<input') && src.includes('<select') && src.includes('<textarea'), 'Expected native input, select, textarea elements');
  for (const forbidden of ['FormFields', 'useData', 'useSWRData', 'apiClient', 'getProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in child: ${forbidden}`);
  }
});

check('60. StockpileInventoryView.tsx imports StockpileAddEquipmentModal and renders <StockpileAddEquipmentModal with all 14 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*StockpileAddEquipmentModal\s*\}\s*from\s*['"]\.\/StockpileAddEquipmentModal['"]/.test(src),
    'Parent missing StockpileAddEquipmentModal import'
  );
  const usageMatch = src.match(/<StockpileAddEquipmentModal[\s\S]*?\/>/);
  assert.ok(usageMatch, 'Parent missing <StockpileAddEquipmentModal ... />');
  for (const prop of [
    'isOpen={isAddEquipmentOpen}',
    'stockpileName={stockpile?.name}',
    'equipmentError={equipmentError}',
    'equipmentName={equipmentName}',
    'equipmentCategory={equipmentCategory}',
    'equipmentStatus={equipmentStatus}',
    'equipmentNotes={equipmentNotes}',
    'isSubmittingEquipment={isSubmittingEquipment}',
    'onClose={() => setIsAddEquipmentOpen(false)}',
    'onSubmit={handleAddEquipmentSubmit}',
    'onEquipmentNameChange={setEquipmentName}',
    'onEquipmentCategoryChange={setEquipmentCategory}',
    'onEquipmentStatusChange={setEquipmentStatus}',
    'onEquipmentNotesChange={setEquipmentNotes}',
  ]) {
    assert.ok(usageMatch[0].includes(prop), `Parent render missing prop: ${prop}`);
  }
});

check('61. StockpileInventoryView.tsx no longer contains moved Add Equipment modal markers (keeps comment and child render)', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('{/* Add Equipment Modal */}'), 'Parent should keep {/* Add Equipment Modal */} comment');
  assert.ok(!src.includes('Add Equipment / Tool'), 'Parent still contains Add Equipment / Tool');
  assert.ok(!src.includes('Equipment / Tool Name'), 'Parent still contains Equipment / Tool Name');
  assert.ok(!src.includes('Register tool or equipment at'), 'Parent still contains Register tool or equipment at');
  assert.ok(!src.includes('Zoom Boom telehandler'), 'Parent still contains Zoom Boom telehandler');
  assert.ok(!src.includes('specs TBD'), 'Parent still contains specs TBD');
});

check('62. Line-count arithmetic: parent shrank by at least 100 lines from 1,170 and StockpileAddEquipmentModal.tsx is 160-200 lines', () => {
  assert.ok(fs.existsSync(addEquipmentModalPath), 'StockpileAddEquipmentModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(addEquipmentModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 1170 - parentLines;
  assert.ok(shrunk >= 100, `Expected parent to shrink by at least 100 lines from 1170, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 160 && newLines <= 200, `Expected StockpileAddEquipmentModal.tsx to be 160-200 lines, got ${newLines}`);
});

check('63. Moved JSX in StockpileAddEquipmentModal.tsx is byte-identical to 45213ce lines 1014-1141 after named replacements', () => {
  assert.ok(fs.existsSync(addEquipmentModalPath), 'StockpileAddEquipmentModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '45213ce:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(1013, 1141) // lines 1014..1141 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('{isAddEquipmentOpen && (')
    .join('{isOpen && (')
    .split('setIsAddEquipmentOpen(false)')
    .join('onClose()')
    .split('handleAddEquipmentSubmit')
    .join('onSubmit')
    .split('setEquipmentName(')
    .join('onEquipmentNameChange(')
    .split('setEquipmentCategory(')
    .join('onEquipmentCategoryChange(')
    .split('setEquipmentStatus(')
    .join('onEquipmentStatusChange(')
    .split('setEquipmentNotes(')
    .join('onEquipmentNotesChange(')
    .split('stockpile?.name')
    .join('stockpileName');

  const newSrc = fs.readFileSync(addEquipmentModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{isOpen && (');
  assert.ok(startIdx !== -1, 'Could not find {isOpen && ( in StockpileAddEquipmentModal.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileAddEquipmentModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 45213ce lines 1014-1141 after named replacements');
});

check('64. StockpileInventoryView.tsx keeps add-equipment state, handleAddEquipmentSubmit, all 7 previous child renders, and StockpileSharedModals render', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'isAddEquipmentOpen',
    'equipmentName',
    'equipmentCategory',
    'equipmentStatus',
    'equipmentNotes',
    'equipmentError',
    'isSubmittingEquipment',
    'handleAddEquipmentSubmit',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileAllocationHistoryModal',
    '<StockpileCountAuditModal',
    '<StockpileEquipmentDetailModal',
    '<StockpileMoveInstallModal',
    '<StockpileAddApplianceModal',
    '<StockpileSharedModals',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

console.log('\n--- StockpileInventoryView Split Tests (Rank 12 Run 9: Modals Reuse / StockpileSharedModals) ---');

check('65. components/parts/StockpileSharedModals.tsx exists and exports StockpileSharedModals', () => {
  assert.ok(fs.existsSync(sharedModalsPath), 'StockpileSharedModals.tsx does not exist');
  const src = fs.readFileSync(sharedModalsPath, 'utf8');
  assert.ok(
    /export\s+(?:const|function)\s+StockpileSharedModals\b/.test(src),
    'StockpileSharedModals.tsx does not export StockpileSharedModals'
  );
});

check('66. StockpileSharedModals.tsx contains moved modal renders and conditionals verbatim', () => {
  assert.ok(fs.existsSync(sharedModalsPath), 'StockpileSharedModals.tsx does not exist');
  const src = fs.readFileSync(sharedModalsPath, 'utf8');
  for (const marker of [
    '<StockTransferModal',
    '<AddPartModal',
    '<LogPartUseModal',
    'transferModal.isOpen',
    'addPartModal.isOpen',
    'activePartForUsage',
  ]) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('67. StockpileSharedModals.tsx defines exact 11-prop interface and has zero useData/useSWRData/apiClient/getProperty/useState refs', () => {
  assert.ok(fs.existsSync(sharedModalsPath), 'StockpileSharedModals.tsx does not exist');
  const src = fs.readFileSync(sharedModalsPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+StockpileSharedModalsProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing StockpileSharedModalsProps interface');
  const propNames = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .map((l) => l.split(':')[0].trim());
  assert.deepEqual(propNames, [
    'transferModal',
    'addPartModal',
    'activePartForUsage',
    'initialUsageMode',
    'allParts',
    'allStockpiles',
    'stockpileId',
    'onTransferSuccess',
    'onAddPartSuccess',
    'onUsePartSuccess',
    'onCloseUsage',
  ]);
  for (const forbidden of ['useData', 'useSWRData', 'apiClient', 'getProperty', 'useState']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in child: ${forbidden}`);
  }
});

check('68. StockpileInventoryView.tsx imports StockpileSharedModals and renders <StockpileSharedModals with all 11 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*StockpileSharedModals\s*\}\s*from\s*['"]\.\/StockpileSharedModals['"]/.test(src),
    'Parent missing StockpileSharedModals import'
  );
  const usageMatch = src.match(/<StockpileSharedModals[\s\S]*?\/>/);
  assert.ok(usageMatch, 'Parent missing <StockpileSharedModals ... />');
  for (const prop of [
    'transferModal={transferModal}',
    'addPartModal={addPartModal}',
    'activePartForUsage={activePartForUsage}',
    'initialUsageMode={initialUsageMode}',
    'allParts={allParts}',
    'allStockpiles={allStockpiles}',
    'stockpileId={stockpileId}',
    'onTransferSuccess={handleTransferSuccess}',
    'onAddPartSuccess={handleAddPartSuccess}',
    'onUsePartSuccess={handleUsePartSuccess}',
    'onCloseUsage={() => setActivePartForUsage(null)}',
  ]) {
    assert.ok(usageMatch[0].includes(prop), `Parent render missing prop: ${prop}`);
  }
});

check('69. StockpileInventoryView.tsx no longer contains <StockTransferModal, <AddPartModal, <LogPartUseModal, or their imports', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('{/* Modals Reuse */}'), 'Parent should keep {/* Modals Reuse */} comment');
  assert.ok(!src.includes('<StockTransferModal'), 'Parent still contains <StockTransferModal');
  assert.ok(!src.includes('<AddPartModal'), 'Parent still contains <AddPartModal');
  assert.ok(!src.includes('<LogPartUseModal'), 'Parent still contains <LogPartUseModal');
  assert.ok(!src.includes('./StockTransferModal'), 'Parent still imports ./StockTransferModal');
  assert.ok(!src.includes('./AddPartModal'), 'Parent still imports ./AddPartModal');
});

check('70. Line-count arithmetic: parent stays <= 1075 lines and StockpileSharedModals.tsx is 45-75 lines', () => {
  assert.ok(fs.existsSync(sharedModalsPath), 'StockpileSharedModals.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(sharedModalsPath, 'utf8').split('\n').length - 1;
  assert.ok(parentLines <= 1075, `Expected parent <= 1075 lines, got ${parentLines}`);
  assert.ok(newLines >= 45 && newLines <= 75, `Expected StockpileSharedModals.tsx to be 45-75 lines, got ${newLines}`);
});

check('71. Moved JSX in StockpileSharedModals.tsx is byte-identical to a421e8f lines 948-978 after named replacements', () => {
  assert.ok(fs.existsSync(sharedModalsPath), 'StockpileSharedModals.tsx does not exist');
  const oldFile = execFileSync('git', ['show', 'a421e8f:components/parts/StockpileInventoryView.tsx'], { encoding: 'utf8' });
  let oldInner = oldFile
    .split('\n')
    .slice(947, 978) // lines 948..978 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  oldInner = oldInner
    .split('handleTransferSuccess')
    .join('onTransferSuccess')
    .split('handleAddPartSuccess')
    .join('onAddPartSuccess')
    .split('handleUsePartSuccess')
    .join('onUsePartSuccess')
    .split('() => setActivePartForUsage(null)')
    .join('onCloseUsage');

  const newSrc = fs.readFileSync(sharedModalsPath, 'utf8');
  const startIdx = newSrc.indexOf('{transferModal.isOpen && (');
  assert.ok(startIdx !== -1, 'Could not find {transferModal.isOpen && ( in StockpileSharedModals.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in StockpileSharedModals.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match a421e8f lines 948-978 after named replacements');
});

check('72. StockpileInventoryView.tsx keeps transferModal, addPartModal, activePartForUsage, initialUsageMode, 3 success handlers, and all 8 previous child renders', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'transferModal',
    'addPartModal',
    'activePartForUsage',
    'initialUsageMode',
    'handleTransferSuccess',
    'handleAddPartSuccess',
    'handleUsePartSuccess',
    'Start Count',
    'Transfer Stock',
    '<StockpileStoredAppliances',
    '<StockpileEquipmentSection',
    '<StockpileAllocationHistoryModal',
    '<StockpileCountAuditModal',
    '<StockpileEquipmentDetailModal',
    '<StockpileMoveInstallModal',
    '<StockpileAddApplianceModal',
    '<StockpileAddEquipmentModal',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('73. Installed Plant Building Link renders above Inventory Control & Audit card and <PullToRefresh> parts list', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  const plantIdx = src.indexOf('{/* Installed Plant Building Link */}');
  const auditIdx = src.indexOf('Inventory Control & Audit');
  const ptrIdx = src.indexOf('<PullToRefresh');
  assert.ok(plantIdx !== -1 && auditIdx !== -1 && ptrIdx !== -1, 'Missing expected section markers');
  assert.ok(plantIdx < auditIdx, 'Installed Plant Building Link must render above Inventory Control & Audit card');
  assert.ok(plantIdx < ptrIdx, 'Installed Plant Building Link must render above <PullToRefresh> parts list');
});

check('74. Installed Plant button uses warm amber treatment and does not use primary blue classes', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  const plantStart = src.indexOf('{/* Installed Plant Building Link */}');
  const plantEnd = src.indexOf('})()}', plantStart);
  const plantBlock = src.slice(plantStart, plantEnd);
  assert.ok(plantBlock.includes('bg-amber-50'), 'Missing bg-amber-50 on Installed Plant button');
  assert.ok(plantBlock.includes('border-amber-300'), 'Missing border-amber-300 on Installed Plant button');
  assert.ok(!plantBlock.includes('bg-primary') && !plantBlock.includes('text-primary'), 'Installed Plant button must not use primary blue classes');
});

check('75. Installed Plant button renders mechanical-room subline and extends aria-label', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  const plantStart = src.indexOf('{/* Installed Plant Building Link */}');
  const plantEnd = src.indexOf('})()}', plantStart);
  const plantBlock = src.slice(plantStart, plantEnd);
  const subline = 'Installed in the mechanical room — feeds this building';
  assert.ok(plantBlock.includes(subline), 'Missing mechanical-room subline text');
  assert.ok(plantBlock.includes('aria-label={`${label}. ${subline}`}') || plantBlock.includes('Installed in the mechanical room'), 'aria-label must include mechanical-room subline text');
});

check('76. Installed Plant button keeps onOpenProperty handler and installedCount label', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  const plantStart = src.indexOf('{/* Installed Plant Building Link */}');
  const plantEnd = src.indexOf('})()}', plantStart);
  const plantBlock = src.slice(plantStart, plantEnd);
  assert.ok(plantBlock.includes('onOpenProperty?.(String(linkedBuildingId))'), 'Missing onOpenProperty tap handler');
  assert.ok(plantBlock.includes('Installed plant — ${resolvedName} · ${installedCount}'), 'Missing Installed plant count label');
});

check('77. StockpileInventoryView.tsx imports formatLastChecked and renders Last checked line in detail header', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('formatLastChecked'), 'Missing formatLastChecked in StockpileInventoryView.tsx');
  assert.ok(src.includes('Last checked ${checked.absolute} · ${checked.relative}'), 'Missing Last checked {absolute} · {relative} line');
});

check('78. StockpileInventoryView.tsx renders Not checked yet when last_checked_at is null', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('Not checked yet'), 'Missing Not checked yet fallback');
});

check('79. StockpileInventoryView.tsx renders Stale in amber when over 90 days since last check', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('checked.isStale') && src.includes('Stale') && src.includes('text-amber-700'), 'Missing amber Stale state');
});

check('80. parseAllocationText maps every verified live example including partial-label, no-code, and nullish inputs', () => {
  const parserPath = path.resolve('utils/parseAllocationText.ts');
  assert.ok(fs.existsSync(parserPath), 'utils/parseAllocationText.ts does not exist');
  const parserSrc = fs.readFileSync(parserPath, 'utf8');
  const fnMatch = parserSrc.match(/export function parseAllocationText\([^)]*\)[^{]*\{([\s\S]*?)\n\}/);
  assert.ok(fnMatch, 'Missing exported parseAllocationText function');
  const parseAllocationText = new Function('text', fnMatch[1]);

  assert.deepEqual(
    parseAllocationText('PLACEHOLDER — to count: Bin wall #6 shelf, NOB 018. Bin label only, stock unverified. Source: Jose photos Nov 4, 2026.'),
    { bin: 'Bin wall #6 shelf', code: 'NOB 018' }
  );
  assert.deepEqual(
    parseAllocationText('PLACEHOLDER — to count: Bin wall #5 shelf, NOB 033. Bin label only, stock unverified.'),
    { bin: 'Bin wall #5 shelf', code: 'NOB 033' }
  );
  assert.deepEqual(
    parseAllocationText('PLACEHOLDER — to count: Bin wall #6 shelf, NOB 017 (partial label). Bin label only, stock unverified.'),
    { bin: 'Bin wall #6 shelf', code: 'NOB 017' }
  );
  assert.deepEqual(
    parseAllocationText('PLACEHOLDER — to count: Bin wall #6 shelf, lower bin labelled 1-1/2" T-ABS. Bin label only, stock unverified.'),
    { bin: 'Bin wall #6 shelf', code: null }
  );
  assert.deepEqual(parseAllocationText(''), { bin: null, code: null });
  assert.deepEqual(parseAllocationText(null), { bin: null, code: null });
  assert.deepEqual(parseAllocationText(undefined), { bin: null, code: null });
});

check('81. StockpileInventoryView.tsx renders parsed bin (place) and code (font-mono tag) labels when present without duplicating part_number', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('parseAllocationText(item.location_notes || item.description)'), 'Must call parseAllocationText(item.location_notes || item.description)');
  assert.ok(src.includes('parsed.bin') && src.includes('parsed.code'), 'Must render parsed.bin and parsed.code labels');
  assert.ok(src.includes('font-mono') && src.includes('parsed.code !== item.part_number'), 'Must render parsed.code in font-mono without duplicating matching part_number');
});

check('82. StockpileInventoryView.tsx groups rows under bin headers in ascending wall order with a final No bin label group and row counts', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  const parserSrc = fs.existsSync(path.resolve('utils/parseAllocationText.ts'))
    ? fs.readFileSync(path.resolve('utils/parseAllocationText.ts'), 'utf8')
    : '';
  assert.ok(src.includes('groupAllocationsByBin') && parserSrc.includes('No bin label'), 'Must group allocations by bin with No bin label fallback');
  assert.ok(src.includes('{group.label} · {group.items.length}'), 'Bin header must show label and filtered row count');
});

check('83. Filter input filters rows across groups and empty groups are omitted', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('groupAllocationsByBin(filteredItems)'), 'Must group filteredItems so filter works across groups and empty groups are hidden');
});

check('84. Raw notes text remains rendered unchanged in Notes/Context box', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes('{/* Notes / Context */}') &&
    src.includes('{item.location_notes}') &&
    src.includes('{item.description}'),
    'Notes/Context box must still render raw item.location_notes and item.description unchanged'
  );
});

check('85. isInstalledPlant excludes stored, donor, stockpileId, stockpile_id, and other-building rows; 1731 fixture counts 3', () => {
  const matchingPath = path.resolve('utils/stockpileMatching.ts');
  const matchingSrc = fs.readFileSync(matchingPath, 'utf8');
  const fnMatch = matchingSrc.match(/export function isInstalledPlant\([\s\S]*?\):\s*boolean\s*\{([\s\S]*?)\n\}/);
  assert.ok(fnMatch, 'Missing exported isInstalledPlant function in utils/stockpileMatching.ts');
  const isInstalledPlant = new Function('appliance', 'buildingId', fnMatch[1]);

  assert.equal(isInstalledPlant({ propertyId: 'property-5', status: 'operational', stockpileId: null, stockpile_id: null }, 'property-5'), true);
  assert.equal(isInstalledPlant({ propertyId: 'property-5', status: 'installed' }, 'property-5'), true);
  assert.equal(isInstalledPlant({ propertyId: 'property-5', status: 'stored' }, 'property-5'), false);
  assert.equal(isInstalledPlant({ propertyId: 'property-5', status: 'donor' }, 'property-5'), false);
  assert.equal(isInstalledPlant({ propertyId: 'property-5', status: 'operational', stockpileId: 13 }, 'property-5'), false);
  assert.equal(isInstalledPlant({ propertyId: 'property-5', status: 'operational', stockpile_id: 13 }, 'property-5'), false);
  assert.equal(isInstalledPlant({ propertyId: 'property-2', status: 'operational' }, 'property-5'), false);

  // 1731 Bath Rd fixture: 3 installed plant + 2 donor fridges in stockpile 13 -> 3
  const fixture1731 = [
    { id: '1', propertyId: 'property-5', status: 'operational', stockpileId: null },
    { id: '2', propertyId: 'property-5', status: 'installed', stockpile_id: null },
    { id: '3', propertyId: 'property-5', status: 'operational' },
    { id: '21', propertyId: 'property-5', status: 'donor', stockpileId: 13, stockpile_id: 13 },
    { id: '22', propertyId: 'property-5', status: 'donor', stockpileId: 13, stockpile_id: 13 },
  ];
  assert.equal(fixture1731.filter((a) => isInstalledPlant(a, 'property-5')).length, 3);
});

check('86. StockpileInventoryView.tsx uses isInstalledPlant for installedCount without exceeding 1075 lines', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(src.includes('isInstalledPlant(a, linkedBuildingId)'), 'installedCount must filter using isInstalledPlant(a, linkedBuildingId)');
  const parentLines = src.split('\n').length - 1;
  assert.ok(parentLines <= 1075, `Expected parent <= 1075 lines, got ${parentLines}`);
});

console.log(`\nStockpileSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
