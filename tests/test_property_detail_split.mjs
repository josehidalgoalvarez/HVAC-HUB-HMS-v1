import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const parentPath = path.resolve('components/properties/PropertyDetailView.tsx');
const buildingDetailsPath = path.resolve('components/properties/PropertyBuildingDetails.tsx');
const inventoryListPath = path.resolve('components/properties/PropertyInventoryList.tsx');
const unitHistoryPath = path.resolve('components/properties/PropertyUnitHistory.tsx');
const storageCardPath = path.resolve('components/properties/PropertyStorageCard.tsx');
const houseHeaderCardPath = path.resolve('components/properties/PropertyHouseHeaderCard.tsx');
const editImageModalPath = path.resolve('components/properties/PropertyEditImageModal.tsx');
const detailHeaderPath = path.resolve('components/properties/PropertyDetailHeader.tsx');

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

check('6. PropertyDetailView.tsx keeps useData destructure, state, stockpiles SWR, memos, and move sheet alongside PropertyBuildingDetails', () => {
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
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('7. Line-count arithmetic: parent shrank by at least 140 lines from 676 and PropertyBuildingDetails.tsx is 150-180 lines', () => {
  assert.ok(fs.existsSync(buildingDetailsPath), 'PropertyBuildingDetails.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(buildingDetailsPath, 'utf8').split('\n').length - 1;
  const shrunk = 676 - parentLines;
  assert.ok(shrunk >= 140, `Expected parent to shrink by at least 140 lines from 676, shrank by ${shrunk} (parent=${parentLines})`);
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

console.log('\n--- PropertyDetailView Split Tests (Rank 11 Run 2: Inventory List) ---');

check('9. components/properties/PropertyInventoryList.tsx exists and exports a PropertyInventoryList component', () => {
  assert.ok(fs.existsSync(inventoryListPath), 'PropertyInventoryList.tsx does not exist');
  const src = fs.readFileSync(inventoryListPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyInventoryList\b/.test(src), 'PropertyInventoryList.tsx must export PropertyInventoryList');
});

check('10. PropertyInventoryList.tsx contains moved Inventory List markers verbatim', () => {
  assert.ok(fs.existsSync(inventoryListPath), 'PropertyInventoryList.tsx does not exist');
  const src = fs.readFileSync(inventoryListPath, 'utf8');
  for (const marker of [
    'Equipment Inventory',
    'Rating Plate &amp; Specs',
    'Model Number',
    'Serial Number',
    'Install Date',
  ]) {
    assert.ok(src.includes(marker), `Missing Inventory List marker: ${marker}`);
  }
});

check('11. PropertyInventoryList.tsx defines all 3 props and has zero useData / getProperty / appliances', () => {
  assert.ok(fs.existsSync(inventoryListPath), 'PropertyInventoryList.tsx does not exist');
  const src = fs.readFileSync(inventoryListPath, 'utf8');
  assert.ok(/\bproperty:\s*Property\b/.test(src), 'Missing property: Property prop');
  assert.ok(/\bpropertyAppliances:\s*Appliance\[\]/.test(src), 'Missing propertyAppliances: Appliance[] prop');
  assert.ok(/\bonApplianceClick:\s*\(id:\s*string\)\s*=>\s*void\b/.test(src), 'Missing onApplianceClick: (id: string) => void prop');
  for (const forbidden of [/\buseData\b/, /\bgetProperty\b/, /\bappliances\b/]) {
    assert.ok(!forbidden.test(src), `PropertyInventoryList.tsx must not reference ${forbidden}`);
  }
});

check('12. PropertyDetailView.tsx imports PropertyInventoryList from ./PropertyInventoryList and renders <PropertyInventoryList with all 3 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyInventoryList\s*\}\s*from\s*['"]\.\/PropertyInventoryList['"]/.test(src),
    'Missing import { PropertyInventoryList } from ./PropertyInventoryList'
  );
  assert.ok(
    src.includes('<PropertyInventoryList property={property} propertyAppliances={propertyAppliances} onApplianceClick={onApplianceClick} />'),
    'Missing <PropertyInventoryList property={property} propertyAppliances={propertyAppliances} onApplianceClick={onApplianceClick} /> render'
  );
});

check('13. PropertyDetailView.tsx no longer contains Equipment Inventory, Rating Plate &amp; Specs, or Install Date', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('Equipment Inventory'), 'Parent still contains Equipment Inventory');
  assert.ok(!src.includes('Rating Plate &amp; Specs'), 'Parent still contains Rating Plate &amp; Specs');
  assert.ok(!src.includes('Install Date'), 'Parent still contains Install Date');
});

check('14. PropertyDetailView.tsx keeps property/propertyAppliances useData destructure, onApplianceClick, PropertyBuildingDetails, and move sheet alongside PropertyInventoryList', () => {
  assert.ok(fs.existsSync(inventoryListPath), 'PropertyInventoryList.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const property = getProperty(propertyId);',
    'const propertyAppliances = appliances.filter',
    'onApplianceClick,',
    'isEditingImage',
    '<PropertyBuildingDetails',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('15. Line-count arithmetic: parent shrank by at least 70 lines from 530 and PropertyInventoryList.tsx is 80-100 lines', () => {
  assert.ok(fs.existsSync(inventoryListPath), 'PropertyInventoryList.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(inventoryListPath, 'utf8').split('\n').length - 1;
  const shrunk = 530 - parentLines;
  assert.ok(shrunk >= 70, `Expected parent to shrink by at least 70 lines from 530, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 80 && newLines <= 100, `Expected PropertyInventoryList.tsx to be 80-100 lines, got ${newLines}`);
});

check('16. Moved JSX in PropertyInventoryList.tsx is byte-identical to 9f4b860 lines 395-472', () => {
  assert.ok(fs.existsSync(inventoryListPath), 'PropertyInventoryList.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '9f4b860:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(394, 472) // lines 395..472 (1-based)
    .map((l) => l.replace(/^ {8}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(inventoryListPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Inventory List */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Inventory List */} in PropertyInventoryList.tsx');
  const endIdx = newSrc.lastIndexOf('</div>\n    </>');
  assert.ok(endIdx !== -1, 'Could not find closing </div> in PropertyInventoryList.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '</div>'.length)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 9f4b860 lines 395-472');
});

console.log('\n--- PropertyDetailView Split Tests (Rank 11 Run 3: Unit History) ---');

check('17. components/properties/PropertyUnitHistory.tsx exists and exports a PropertyUnitHistory component', () => {
  assert.ok(fs.existsSync(unitHistoryPath), 'PropertyUnitHistory.tsx does not exist');
  const src = fs.readFileSync(unitHistoryPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyUnitHistory\b/.test(src), 'PropertyUnitHistory.tsx must export PropertyUnitHistory');
});

check('18. PropertyUnitHistory.tsx contains moved Unit History markers verbatim', () => {
  assert.ok(fs.existsSync(unitHistoryPath), 'PropertyUnitHistory.tsx does not exist');
  const src = fs.readFileSync(unitHistoryPath, 'utf8');
  for (const marker of [
    'Unit History',
    'Select unit for history',
    '<UnitHistorySection',
  ]) {
    assert.ok(src.includes(marker), `Missing Unit History marker: ${marker}`);
  }
});

check('19. PropertyUnitHistory.tsx defines all 6 props, imports UnitHistorySection, and has zero useData / getProperty / updateProperty', () => {
  assert.ok(fs.existsSync(unitHistoryPath), 'PropertyUnitHistory.tsx does not exist');
  const src = fs.readFileSync(unitHistoryPath, 'utf8');
  assert.ok(/\bproperty:\s*Property\b/.test(src), 'Missing property: Property prop');
  assert.ok(/\bunits:\s*Unit\[\]/.test(src), 'Missing units: Unit[] prop');
  assert.ok(/\bappliances:\s*Appliance\[\]/.test(src), 'Missing appliances: Appliance[] prop');
  assert.ok(/\bselectedHistoryUnitId:\s*string\b/.test(src), 'Missing selectedHistoryUnitId: string prop');
  assert.ok(/\bonSelectHistoryUnit:\s*\(unitId:\s*string\)\s*=>\s*void\b/.test(src), 'Missing onSelectHistoryUnit: (unitId: string) => void prop');
  assert.ok(/\bonOpenTicket\?:\s*\(ticketId:\s*string\)\s*=>\s*void\b/.test(src), 'Missing onOpenTicket?: (ticketId: string) => void prop');
  assert.ok(
    /import\s*\{\s*UnitHistorySection\s*\}\s*from\s*['"]\.\/UnitHistorySection['"]/.test(src),
    'Missing import { UnitHistorySection } from ./UnitHistorySection'
  );
  for (const forbidden of ['useData', 'getProperty', 'updateProperty']) {
    assert.ok(!src.includes(forbidden), `PropertyUnitHistory.tsx must not reference ${forbidden}`);
  }
});

check('20. PropertyDetailView.tsx imports PropertyUnitHistory from ./PropertyUnitHistory and renders <PropertyUnitHistory with all 6 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyUnitHistory\s*\}\s*from\s*['"]\.\/PropertyUnitHistory['"]/.test(src),
    'Missing import { PropertyUnitHistory } from ./PropertyUnitHistory'
  );
  assert.ok(
    src.includes('<PropertyUnitHistory property={property} units={units} appliances={appliances} selectedHistoryUnitId={selectedHistoryUnitId} onSelectHistoryUnit={(value) => setSelectedHistoryUnitId(value)} onOpenTicket={onOpenTicket} />'),
    'Missing <PropertyUnitHistory ... /> render with all 6 props'
  );
});

check('21. PropertyDetailView.tsx no longer contains Unit History, Select unit for history, or <UnitHistorySection', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('Unit History'), 'Parent still contains Unit History');
  assert.ok(!src.includes('Select unit for history'), 'Parent still contains Select unit for history');
  assert.ok(!src.includes('<UnitHistorySection'), 'Parent still contains <UnitHistorySection');
});

check('22. PropertyDetailView.tsx keeps property/units/appliances useData destructure, selectedHistoryUnitId state, PropertyBuildingDetails, PropertyInventoryList, and move sheet alongside PropertyUnitHistory', () => {
  assert.ok(fs.existsSync(unitHistoryPath), 'PropertyUnitHistory.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const { getProperty, appliances, updateProperty, units } = useData();',
    'const [selectedHistoryUnitId, setSelectedHistoryUnitId] = useState<string>',
    'isEditingImage',
    '<PropertyBuildingDetails',
    '<PropertyInventoryList',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('23. Line-count arithmetic: parent shrank by at least 30 lines from 454 and PropertyUnitHistory.tsx is 45-65 lines', () => {
  assert.ok(fs.existsSync(unitHistoryPath), 'PropertyUnitHistory.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(unitHistoryPath, 'utf8').split('\n').length - 1;
  const shrunk = 454 - parentLines;
  assert.ok(shrunk >= 30, `Expected parent to shrink by at least 30 lines from 454, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 45 && newLines <= 65, `Expected PropertyUnitHistory.tsx to be 45-65 lines, got ${newLines}`);
});

check('24. Moved JSX in PropertyUnitHistory.tsx is byte-identical to 51fc26a lines 398-433 (after onSelectHistoryUnit rename)', () => {
  assert.ok(fs.existsSync(unitHistoryPath), 'PropertyUnitHistory.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '51fc26a:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(397, 433) // lines 398..433 (1-based)
    .map((l) => l.replace(/^ {8}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(unitHistoryPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Unit History Section */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Unit History Section */} in PropertyUnitHistory.tsx');
  const endIdx = newSrc.lastIndexOf('})()}');
  assert.ok(endIdx !== -1, 'Could not find closing })()} in PropertyUnitHistory.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '})()}'.length)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n')
    .replace('onSelectHistoryUnit(e.target.value)', 'setSelectedHistoryUnitId(e.target.value)');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 51fc26a lines 398-433');
});

console.log('\n--- PropertyDetailView Split Tests (Rank 11 Run 4: Storage Card) ---');

check('25. components/properties/PropertyStorageCard.tsx exists and exports a PropertyStorageCard component', () => {
  assert.ok(fs.existsSync(storageCardPath), 'PropertyStorageCard.tsx does not exist');
  const src = fs.readFileSync(storageCardPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyStorageCard\b/.test(src), 'PropertyStorageCard.tsx must export PropertyStorageCard');
});

check('26. PropertyStorageCard.tsx contains moved Storage Card markers verbatim', () => {
  assert.ok(fs.existsSync(storageCardPath), 'PropertyStorageCard.tsx does not exist');
  const src = fs.readFileSync(storageCardPath, 'utf8');
  for (const marker of [
    'McKay Storage Depot',
    'property-detail-mckay-storage-card',
    'property-detail-storage-inventory-card',
    'Location Stock & Inventory',
    'Central Storage Depot Stock',
  ]) {
    assert.ok(src.includes(marker), `Missing Storage Card marker: ${marker}`);
  }
});

check('27. PropertyStorageCard.tsx defines all 4 props, imports normalizeMatchString, and has zero useData / getProperty / updateProperty', () => {
  assert.ok(fs.existsSync(storageCardPath), 'PropertyStorageCard.tsx does not exist');
  const src = fs.readFileSync(storageCardPath, 'utf8');
  assert.ok(/\bproperty:\s*Property\b/.test(src), 'Missing property: Property prop');
  assert.ok(/\bresolution:\s*ReturnType<typeof resolveBuildingStockpile>/.test(src), 'Missing resolution: ReturnType<typeof resolveBuildingStockpile> prop');
  assert.ok(/\bonOpenStockpileInventory\?:\s*\(stockpileId:\s*number\s*\|\s*string\)\s*=>\s*void\b/.test(src), 'Missing onOpenStockpileInventory prop');
  assert.ok(/\bonOpenMcKayMenu:\s*\(\)\s*=>\s*void\b/.test(src), 'Missing onOpenMcKayMenu: () => void prop');
  assert.ok(
    /import\s*\{[^}]*\bnormalizeMatchString\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/utils\/stockpileMatching['"]/.test(src),
    'Missing normalizeMatchString import from ../../utils/stockpileMatching'
  );
  for (const forbidden of ['useData', 'getProperty', 'updateProperty']) {
    assert.ok(!src.includes(forbidden), `PropertyStorageCard.tsx must not reference ${forbidden}`);
  }
});

check('28. PropertyDetailView.tsx imports PropertyStorageCard from ./PropertyStorageCard and renders <PropertyStorageCard with all 4 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyStorageCard\s*\}\s*from\s*['"]\.\/PropertyStorageCard['"]/.test(src),
    'Missing import { PropertyStorageCard } from ./PropertyStorageCard'
  );
  assert.ok(
    src.includes('<PropertyStorageCard property={property} resolution={resolution} onOpenStockpileInventory={onOpenStockpileInventory} onOpenMcKayMenu={() => setShowMcKayMenu(true)} />'),
    'Missing <PropertyStorageCard ... /> render with all 4 props'
  );
});

check('29. PropertyDetailView.tsx no longer contains McKay Storage Depot, property-detail-mckay-storage-card, property-detail-storage-inventory-card, or Location Stock & Inventory', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('McKay Storage Depot'), 'Parent still contains McKay Storage Depot');
  assert.ok(!src.includes('property-detail-mckay-storage-card'), 'Parent still contains property-detail-mckay-storage-card');
  assert.ok(!src.includes('property-detail-storage-inventory-card'), 'Parent still contains property-detail-storage-inventory-card');
  assert.ok(!src.includes('Location Stock & Inventory'), 'Parent still contains Location Stock & Inventory');
});

check('30. PropertyDetailView.tsx keeps property, resolution memo, isPrincessTrio memo, showMcKayMenu state, PropertyBuildingDetails, PropertyInventoryList, PropertyUnitHistory, and move sheet alongside PropertyStorageCard', () => {
  assert.ok(fs.existsSync(storageCardPath), 'PropertyStorageCard.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const property = getProperty(propertyId);',
    'resolveBuildingStockpile(property, stockpilesList)',
    'isPrincessTrio',
    'showMcKayMenu',
    'isEditingImage',
    '<PropertyBuildingDetails',
    '<PropertyInventoryList',
    '<PropertyUnitHistory',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('31. Line-count arithmetic: parent shrank by at least 120 lines from 419 and PropertyStorageCard.tsx is 135-165 lines', () => {
  assert.ok(fs.existsSync(storageCardPath), 'PropertyStorageCard.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(storageCardPath, 'utf8').split('\n').length - 1;
  const shrunk = 419 - parentLines;
  assert.ok(shrunk >= 120, `Expected parent to shrink by at least 120 lines from 419, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 135 && newLines <= 165, `Expected PropertyStorageCard.tsx to be 135-165 lines, got ${newLines}`);
});

check('32. Moved JSX in PropertyStorageCard.tsx is byte-identical to 43adff6 lines 213-339 (after onOpenMcKayMenu rename)', () => {
  assert.ok(fs.existsSync(storageCardPath), 'PropertyStorageCard.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '43adff6:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(212, 339) // lines 213..339 (1-based)
    .map((l) => l.replace(/^ {8}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(storageCardPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Storage Location Inventory Whole-Box Navigation Card');
  assert.ok(startIdx !== -1, 'Could not find Storage Location Inventory comment in PropertyStorageCard.tsx');
  const endIdx = newSrc.lastIndexOf('})()}');
  assert.ok(endIdx !== -1, 'Could not find closing })()} in PropertyStorageCard.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '})()}'.length)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n')
    .replaceAll('onOpenMcKayMenu()', 'setShowMcKayMenu(true)');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 43adff6 lines 213-339');
});

console.log('\n--- PropertyDetailView Split Tests (Rank 11 Run 5: House Header Card) ---');

check('33. components/properties/PropertyHouseHeaderCard.tsx exists and exports a PropertyHouseHeaderCard component', () => {
  assert.ok(fs.existsSync(houseHeaderCardPath), 'PropertyHouseHeaderCard.tsx does not exist');
  const src = fs.readFileSync(houseHeaderCardPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyHouseHeaderCard\b/.test(src), 'PropertyHouseHeaderCard.tsx must export PropertyHouseHeaderCard');
});

check('34. PropertyHouseHeaderCard.tsx contains moved House Header Card markers verbatim', () => {
  assert.ok(fs.existsSync(houseHeaderCardPath), 'PropertyHouseHeaderCard.tsx does not exist');
  const src = fs.readFileSync(houseHeaderCardPath, 'utf8');
  for (const marker of [
    'House Header Card',
    'Why here?',
    'property-detail-storage-button',
    'External Super (Not Jose)',
    'Storage Node (Central)',
  ]) {
    assert.ok(src.includes(marker), `Missing House Header Card marker: ${marker}`);
  }
});

check('35. PropertyHouseHeaderCard.tsx defines all 8 props and has zero useData / getProperty / updateProperty', () => {
  assert.ok(fs.existsSync(houseHeaderCardPath), 'PropertyHouseHeaderCard.tsx does not exist');
  const src = fs.readFileSync(houseHeaderCardPath, 'utf8');
  assert.ok(/\bproperty:\s*Property\b/.test(src), 'Missing property: Property prop');
  assert.ok(/\bisEditMode:\s*boolean\b/.test(src), 'Missing isEditMode: boolean prop');
  assert.ok(/\bisPrincessTrio:\s*boolean\b/.test(src), 'Missing isPrincessTrio: boolean prop');
  assert.ok(/\bresolution:\s*ReturnType<typeof resolveBuildingStockpile>/.test(src), 'Missing resolution prop');
  assert.ok(/\bonOpenStockpileInventory\?:\s*\(stockpileId:\s*number\s*\|\s*string\)\s*=>\s*void\b/.test(src), 'Missing onOpenStockpileInventory prop');
  assert.ok(/\bonEditImage:\s*\(\)\s*=>\s*void\b/.test(src), 'Missing onEditImage: () => void prop');
  assert.ok(/\bonOpenMoveSheet:\s*\(\)\s*=>\s*void\b/.test(src), 'Missing onOpenMoveSheet: () => void prop');
  assert.ok(/\bonOpenMcKayMenu:\s*\(\)\s*=>\s*void\b/.test(src), 'Missing onOpenMcKayMenu: () => void prop');
  for (const forbidden of ['useData', 'getProperty', 'updateProperty']) {
    assert.ok(!src.includes(forbidden), `PropertyHouseHeaderCard.tsx must not reference ${forbidden}`);
  }
});

check('36. PropertyDetailView.tsx imports PropertyHouseHeaderCard from ./PropertyHouseHeaderCard and renders <PropertyHouseHeaderCard with all 8 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyHouseHeaderCard\s*\}\s*from\s*['"]\.\/PropertyHouseHeaderCard['"]/.test(src),
    'Missing import { PropertyHouseHeaderCard } from ./PropertyHouseHeaderCard'
  );
  assert.ok(
    src.includes('<PropertyHouseHeaderCard property={property} isEditMode={isEditMode} isPrincessTrio={isPrincessTrio} resolution={resolution} onOpenStockpileInventory={onOpenStockpileInventory} onEditImage={() => setIsEditingImage(true)} onOpenMoveSheet={() => setIsMoveSheetOpen(true)} onOpenMcKayMenu={() => setShowMcKayMenu(true)} />'),
    'Missing <PropertyHouseHeaderCard ... /> render with all 8 props'
  );
});

check('37. PropertyDetailView.tsx no longer contains House Header Card, Why here?, property-detail-storage-button, or External Super (Not Jose)', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('House Header Card'), 'Parent still contains House Header Card');
  assert.ok(!src.includes('Why here?'), 'Parent still contains Why here?');
  assert.ok(!src.includes('property-detail-storage-button'), 'Parent still contains property-detail-storage-button');
  assert.ok(!src.includes('External Super (Not Jose)'), 'Parent still contains External Super (Not Jose)');
});

check('38. PropertyDetailView.tsx keeps property, isEditMode, isPrincessTrio memo, resolution memo, PropertyStorageCard, PropertyBuildingDetails, PropertyInventoryList, PropertyUnitHistory, and move sheet alongside PropertyHouseHeaderCard', () => {
  assert.ok(fs.existsSync(houseHeaderCardPath), 'PropertyHouseHeaderCard.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const property = getProperty(propertyId);',
    'isEditMode,',
    'isPrincessTrio',
    'resolveBuildingStockpile(property, stockpilesList)',
    'isEditingImage',
    '<PropertyStorageCard',
    '<PropertyBuildingDetails',
    '<PropertyInventoryList',
    '<PropertyUnitHistory',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('39. Line-count arithmetic: parent shrank by at least 85 lines from 294 and PropertyHouseHeaderCard.tsx is 105-125 lines', () => {
  assert.ok(fs.existsSync(houseHeaderCardPath), 'PropertyHouseHeaderCard.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(houseHeaderCardPath, 'utf8').split('\n').length - 1;
  const shrunk = 294 - parentLines;
  assert.ok(shrunk >= 85, `Expected parent to shrink by at least 85 lines from 294, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 105 && newLines <= 125, `Expected PropertyHouseHeaderCard.tsx to be 105-125 lines, got ${newLines}`);
});

check('40. Moved JSX in PropertyHouseHeaderCard.tsx is byte-identical to f31747c lines 120-212 (after callback renames)', () => {
  assert.ok(fs.existsSync(houseHeaderCardPath), 'PropertyHouseHeaderCard.tsx does not exist');
  const oldFile = execFileSync('git', ['show', 'f31747c:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(119, 212) // lines 120..212 (1-based)
    .map((l) => l.replace(/^ {8}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(houseHeaderCardPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* House Header Card */}');
  assert.ok(startIdx !== -1, 'Could not find {/* House Header Card */} in PropertyHouseHeaderCard.tsx');
  const endIdx = newSrc.lastIndexOf('</div>\n    </>');
  assert.ok(endIdx !== -1, 'Could not find closing </div> in PropertyHouseHeaderCard.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + '</div>'.length)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n')
    .replaceAll('onEditImage()', 'setIsEditingImage(true)')
    .replaceAll('onOpenMoveSheet()', 'setIsMoveSheetOpen(true)')
    .replaceAll('onOpenMcKayMenu()', 'setShowMcKayMenu(true)');

  assert.equal(newInner, oldInner, 'Moved JSX does not match f31747c lines 120-212');
});

console.log('\n--- PropertyDetailView Split Tests (Rank 11 Run 6: Edit Image Modal) ---');

check('41. components/properties/PropertyEditImageModal.tsx exists and exports a PropertyEditImageModal component', () => {
  assert.ok(fs.existsSync(editImageModalPath), 'PropertyEditImageModal.tsx does not exist');
  const src = fs.readFileSync(editImageModalPath, 'utf8');
  assert.ok(/export\s+const\s+PropertyEditImageModal\b/.test(src), 'PropertyEditImageModal.tsx must export PropertyEditImageModal');
});

check('42. PropertyEditImageModal.tsx contains moved Edit Image Modal markers verbatim', () => {
  assert.ok(fs.existsSync(editImageModalPath), 'PropertyEditImageModal.tsx does not exist');
  const src = fs.readFileSync(editImageModalPath, 'utf8');
  for (const marker of [
    'Edit Image Modal',
    'Update Residence Image',
    'Upload or Capture',
    'Or paste an Image URL',
    'Save Image',
  ]) {
    assert.ok(src.includes(marker), `Missing Edit Image Modal marker: ${marker}`);
  }
});

check('43. PropertyEditImageModal.tsx defines all 8 props, imports Modal and Button, and has zero useData / getProperty / updateProperty', () => {
  assert.ok(fs.existsSync(editImageModalPath), 'PropertyEditImageModal.tsx does not exist');
  const src = fs.readFileSync(editImageModalPath, 'utf8');
  assert.ok(/\bisEditingImage:\s*boolean\b/.test(src), 'Missing isEditingImage: boolean prop');
  assert.ok(/\bfileInputRef:\s*React\.RefObject<HTMLInputElement \| null>/.test(src), 'Missing fileInputRef prop');
  assert.ok(/\bhandleFileChange:\s*\(e:\s*React\.ChangeEvent<HTMLInputElement>\)\s*=>\s*Promise<void>/.test(src), 'Missing handleFileChange prop');
  assert.ok(/\bisProcessing:\s*boolean\b/.test(src), 'Missing isProcessing: boolean prop');
  assert.ok(/\bnewImageUrl:\s*string\b/.test(src), 'Missing newImageUrl: string prop');
  assert.ok(/\bsetNewImageUrl:\s*React\.Dispatch<React\.SetStateAction<string>>/.test(src), 'Missing setNewImageUrl prop');
  assert.ok(/\bsetIsEditingImage:\s*React\.Dispatch<React\.SetStateAction<boolean>>/.test(src), 'Missing setIsEditingImage prop');
  assert.ok(/\bhandleUpdateImage:\s*\(\)\s*=>\s*void\b/.test(src), 'Missing handleUpdateImage: () => void prop');
  assert.ok(/import\s*\{\s*Modal\s*\}\s*from\s*['"]\.\.\/ui\/Modal['"]/.test(src), 'Missing Modal import from ../ui/Modal');
  assert.ok(/import\s+Button\s+from\s*['"]\.\.\/ui\/Button['"]/.test(src), 'Missing Button import from ../ui/Button');
  for (const forbidden of ['useData', 'getProperty', 'updateProperty']) {
    assert.ok(!src.includes(forbidden), `PropertyEditImageModal.tsx must not reference ${forbidden}`);
  }
});

check('44. PropertyDetailView.tsx imports PropertyEditImageModal from ./PropertyEditImageModal and renders <PropertyEditImageModal with all 8 props', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    /import\s*\{\s*PropertyEditImageModal\s*\}\s*from\s*['"]\.\/PropertyEditImageModal['"]/.test(src),
    'Missing import { PropertyEditImageModal } from ./PropertyEditImageModal'
  );
  assert.ok(
    src.includes('<PropertyEditImageModal isEditingImage={isEditingImage} fileInputRef={fileInputRef} handleFileChange={handleFileChange} isProcessing={isProcessing} newImageUrl={newImageUrl} setNewImageUrl={setNewImageUrl} setIsEditingImage={setIsEditingImage} handleUpdateImage={handleUpdateImage} />'),
    'Missing <PropertyEditImageModal ... /> render with all 8 props'
  );
});

check('45. PropertyDetailView.tsx no longer contains Edit Image Modal, Update Residence Image, Upload or Capture, or Save Image', () => {
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('Edit Image Modal'), 'Parent still contains Edit Image Modal');
  assert.ok(!src.includes('Update Residence Image'), 'Parent still contains Update Residence Image');
  assert.ok(!src.includes('Upload or Capture'), 'Parent still contains Upload or Capture');
  assert.ok(!src.includes('Save Image'), 'Parent still contains Save Image');
});

check('46. PropertyDetailView.tsx keeps isEditingImage state, handleUpdateImage, handleFileChange, fileInputRef, PropertyHouseHeaderCard, PropertyStorageCard, PropertyBuildingDetails, PropertyInventoryList, PropertyUnitHistory, and move sheet alongside PropertyEditImageModal', () => {
  assert.ok(fs.existsSync(editImageModalPath), 'PropertyEditImageModal.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'const [isEditingImage, setIsEditingImage] = useState(false);',
    'const handleUpdateImage = () =>',
    'const handleFileChange = async',
    'const fileInputRef = useRef<HTMLInputElement>(null);',
    '<PropertyHouseHeaderCard',
    '<PropertyStorageCard',
    '<PropertyBuildingDetails',
    '<PropertyInventoryList',
    '<PropertyUnitHistory',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('47. Line-count arithmetic: parent shrank by at least 45 lines from 203 and PropertyEditImageModal.tsx is 65-85 lines', () => {
  assert.ok(fs.existsSync(editImageModalPath), 'PropertyEditImageModal.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(editImageModalPath, 'utf8').split('\n').length - 1;
  const shrunk = 203 - parentLines;
  assert.ok(shrunk >= 45, `Expected parent to shrink by at least 45 lines from 203, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 65 && newLines <= 85, `Expected PropertyEditImageModal.tsx to be 65-85 lines, got ${newLines}`);
});

check('48. Moved JSX in PropertyEditImageModal.tsx is byte-identical to 20bf285 lines 125-176', () => {
  assert.ok(fs.existsSync(editImageModalPath), 'PropertyEditImageModal.tsx does not exist');
  const oldFile = execFileSync('git', ['show', '20bf285:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(124, 176) // lines 125..176 (1-based)
    .map((l) => l.replace(/^ {8}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(editImageModalPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Edit Image Modal */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Edit Image Modal */} in PropertyEditImageModal.tsx');
  const endIdx = newSrc.lastIndexOf(')}');
  assert.ok(endIdx !== -1, 'Could not find closing )} in PropertyEditImageModal.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx + ')}'.length)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match 20bf285 lines 125-176');
});

console.log('\n--- PropertyDetailView Split Tests (Rank 11 Run 7: Sticky Header) ---');

check('49. components/properties/PropertyDetailHeader.tsx exists and exports PropertyDetailHeader', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const src = fs.readFileSync(detailHeaderPath, 'utf8');
  assert.ok(
    /export\s+(const|function)\s+PropertyDetailHeader\b/.test(src),
    'PropertyDetailHeader is not exported'
  );
});

check('50. PropertyDetailHeader.tsx contains moved sticky header markers verbatim: Header, Property Equipment, arrow_back_ios_new, and Back', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const src = fs.readFileSync(detailHeaderPath, 'utf8');
  for (const marker of ['Header', 'Property Equipment', 'arrow_back_ios_new', 'Back']) {
    assert.ok(src.includes(marker), `Missing moved marker: ${marker}`);
  }
});

check('51. PropertyDetailHeader.tsx props interface carries exactly 1 prop (onBack) and has ZERO references to useData, getProperty, or updateProperty', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const src = fs.readFileSync(detailHeaderPath, 'utf8');
  const ifaceMatch = src.match(/interface\s+PropertyDetailHeaderProps\s*\{([\s\S]*?)\}/);
  assert.ok(ifaceMatch, 'Missing PropertyDetailHeaderProps interface');
  const propLines = ifaceMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));
  assert.equal(propLines.length, 1, `Expected exactly 1 prop in PropertyDetailHeaderProps, got ${propLines.length}`);
  assert.ok(src.includes('onBack: () => void'), 'Missing onBack prop in PropertyDetailHeaderProps');
  for (const forbidden of ['useData', 'getProperty', 'updateProperty']) {
    assert.ok(!src.includes(forbidden), `Forbidden reference in PropertyDetailHeader.tsx: ${forbidden}`);
  }
});

check('52. PropertyDetailView.tsx imports PropertyDetailHeader from ./PropertyDetailHeader and renders <PropertyDetailHeader with onBack', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(
    src.includes("import { PropertyDetailHeader } from './PropertyDetailHeader'") ||
      src.includes("import PropertyDetailHeader from './PropertyDetailHeader'"),
    'Missing PropertyDetailHeader import in PropertyDetailView.tsx'
  );
  assert.ok(
    /<PropertyDetailHeader[\s\S]*?onBack=\{onBack\}[\s\S]*?\/>/.test(src),
    'Missing <PropertyDetailHeader ... /> render with onBack'
  );
});

check('53. PropertyDetailView.tsx no longer contains Property Equipment, arrow_back_ios_new, or sticky top-0', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  assert.ok(!src.includes('Property Equipment'), 'Parent still contains Property Equipment');
  assert.ok(!src.includes('arrow_back_ios_new'), 'Parent still contains arrow_back_ios_new');
  assert.ok(!src.includes('sticky top-0'), 'Parent still contains sticky top-0');
});

check('54. PropertyDetailView.tsx keeps onBack prop, McKayMenu onBack, onBack() fallback, and all six other child renders + move sheet alongside PropertyDetailHeader', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const src = fs.readFileSync(parentPath, 'utf8');
  for (const sym of [
    'onBack,',
    'onBack={() => setShowMcKayMenu(false)}',
    'onBack();',
    '<PropertyHouseHeaderCard',
    '<PropertyStorageCard',
    '<PropertyEditImageModal',
    '<PropertyBuildingDetails',
    '<PropertyInventoryList',
    '<PropertyUnitHistory',
    '<BuildingMoveReferenceSheet',
  ]) {
    assert.ok(src.includes(sym), `Parent missing preserved symbol: ${sym}`);
  }
});

check('55. Line-count arithmetic: parent shrank by at least 10 lines from 155 and PropertyDetailHeader.tsx is 20-40 lines', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const parentLines = fs.readFileSync(parentPath, 'utf8').split('\n').length - 1;
  const newLines = fs.readFileSync(detailHeaderPath, 'utf8').split('\n').length - 1;
  const shrunk = 155 - parentLines;
  assert.ok(shrunk >= 10, `Expected parent to shrink by at least 10 lines from 155, shrank by ${shrunk} (parent=${parentLines})`);
  assert.ok(newLines >= 20 && newLines <= 40, `Expected PropertyDetailHeader.tsx to be 20-40 lines, got ${newLines}`);
});

check('56. Moved JSX in PropertyDetailHeader.tsx is byte-identical to a243018 lines 106-118', () => {
  assert.ok(fs.existsSync(detailHeaderPath), 'PropertyDetailHeader.tsx does not exist');
  const oldFile = execFileSync('git', ['show', 'a243018:components/properties/PropertyDetailView.tsx'], { encoding: 'utf8' });
  const oldInner = oldFile
    .split('\n')
    .slice(105, 118) // lines 106..118 (1-based)
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  const newSrc = fs.readFileSync(detailHeaderPath, 'utf8');
  const startIdx = newSrc.indexOf('{/* Header */}');
  assert.ok(startIdx !== -1, 'Could not find {/* Header */} in PropertyDetailHeader.tsx');
  const endIdx = newSrc.indexOf('\n    </>', startIdx);
  assert.ok(endIdx !== -1, 'Could not find closing </> in PropertyDetailHeader.tsx');
  const newInner = newSrc
    .slice(startIdx, endIdx)
    .split('\n')
    .map((l) => l.replace(/^ {6}/, ''))
    .join('\n');

  assert.equal(newInner, oldInner, 'Moved JSX does not match a243018 lines 106-118');
});

console.log(`\nPropertyDetailSplit Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
