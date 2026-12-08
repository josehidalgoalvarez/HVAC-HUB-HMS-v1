import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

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

const clientSrc = fs.readFileSync(path.resolve('src/api/client.ts'), 'utf8');
const dataCtxSrc = fs.readFileSync(path.resolve('context/DataContext.tsx'), 'utf8');
const authGateSrc = fs.readFileSync(path.resolve('components/auth/AuthGate.tsx'), 'utf8');
const indexSrc = fs.readFileSync(path.resolve('index.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.resolve('App.tsx'), 'utf8');
const routerSrc = fs.readFileSync(path.resolve('components/Router.tsx'), 'utf8');
const partsViewSrc = fs.readFileSync(path.resolve('components/parts/PartsView.tsx'), 'utf8');
const stockpileViewSrc = fs.readFileSync(path.resolve('components/parts/StockpileInventoryView.tsx'), 'utf8');
const propListSrc = fs.readFileSync(path.resolve('components/properties/PropertyListView.tsx'), 'utf8');

console.log('--- Public Mode Frontend Tests (Run B) ---');

check('1. src/api/client.ts routes the nine inventory GETs through /api/public/ when unauthenticated', () => {
  assert.ok(clientSrc.includes("'/api/public/'"), 'Missing /api/public/ publicOrAuthed replacement');
  assert.ok(clientSrc.includes('publicOrAuthed('), 'Missing publicOrAuthed helper');
  assert.ok(clientSrc.includes('this.getToken()'), 'Missing this.getToken() guard');
  for (const method of [
    'getHarvestCandidates',
    'getParts',
    'getPart',
    'getStockpiles',
    'getStockpileParts',
    'getStockpileAppliances',
    'getStockpileCountHistory',
    'getStockpileEquipment',
    'getSuppliers',
  ]) {
    const idx = clientSrc.indexOf(`async ${method}(`);
    assert.ok(idx !== -1, `Missing method ${method}`);
    const slice = clientSrc.slice(idx, idx + 400);
    assert.ok(slice.includes('this.publicOrAuthed('), `${method} must call this.publicOrAuthed(...)`);
  }
});

check('2. src/api/client.ts setToken / clearToken dispatch hvachome:auth-changed', () => {
  assert.ok(clientSrc.includes("new CustomEvent('hvachome:auth-changed')"), 'Missing hvachome:auth-changed CustomEvent dispatch');
});

check('3. context/DataContext.tsx chooses /api/public/inventory when unauthenticated and /api/inventory when authenticated', () => {
  assert.ok(dataCtxSrc.includes("'/api/public/inventory'"), 'Missing /api/public/inventory path');
  assert.ok(dataCtxSrc.includes("'/api/inventory'"), 'Missing /api/inventory path');
  assert.ok(/apiClient\.getToken\(\)\s*\?\s*'\/api\/inventory'\s*:\s*'\/api\/public\/inventory'/.test(dataCtxSrc), 'Missing token switch for inventory fetch');
});

check('4. components/auth/AuthGate.tsx accepts publicView, exports PUBLIC_VIEWS / isPublicView containing PARTS/STOCKPILE_INVENTORY/PROPERTIES and excluding TICKETS/RUN_SHEET/BUY_LIST', () => {
  assert.ok(/\bpublicView\??:\s*boolean\b/.test(authGateSrc), 'Missing publicView prop on AuthGateProps');
  assert.ok(/export\s+const\s+PUBLIC_VIEWS\b/.test(authGateSrc), 'Missing export const PUBLIC_VIEWS');
  assert.ok(/export\s+function\s+isPublicView\b|export\s+const\s+isPublicView\b/.test(authGateSrc), 'Missing exported isPublicView helper');
  for (const pub of ['ViewType.PROPERTIES', 'ViewType.PARTS', 'ViewType.STOCKPILE_INVENTORY']) {
    assert.ok(authGateSrc.includes(pub), `PUBLIC_VIEWS missing ${pub}`);
  }
  for (const gated of ['ViewType.TICKETS', 'ViewType.RUN_SHEET', 'ViewType.BUY_LIST']) {
    assert.ok(!authGateSrc.includes(gated), `PUBLIC_VIEWS must not contain ${gated}`);
  }
});

check('5. AuthGate renders public-bar / public-sign-in-button with children when publicView is true without token, and login-form when publicView is false', () => {
  assert.ok(authGateSrc.includes('id="public-bar"'), 'Missing id="public-bar"');
  assert.ok(authGateSrc.includes('id="public-sign-in-button"'), 'Missing id="public-sign-in-button"');
  assert.ok(authGateSrc.includes('Viewing public inventory'), 'Missing Viewing public inventory text');
  assert.ok(authGateSrc.includes('id="login-form"'), 'Missing id="login-form"');
});

check('6. index.tsx drops AuthGate wrapper and App.tsx renders <AuthGate with token, onTokenChange, and publicView props', () => {
  assert.ok(!indexSrc.includes('AuthGate'), 'index.tsx must not reference AuthGate');
  assert.ok(appSrc.includes('<AuthGate'), 'App.tsx must render <AuthGate');
  assert.ok(appSrc.includes('token={token}'), 'App.tsx must pass token={token} to AuthGate');
  assert.ok(appSrc.includes('onTokenChange={setToken}'), 'App.tsx must pass onTokenChange={setToken} to AuthGate');
  assert.ok(appSrc.includes('publicView={'), 'App.tsx must pass publicView={...} to AuthGate');
});

check('7. App.tsx reads ?view= on load and writes view back via history.replaceState (no pushState)', () => {
  assert.ok(appSrc.includes('URLSearchParams'), 'App.tsx must parse URLSearchParams');
  assert.ok(appSrc.includes("params.get('view')"), 'App.tsx must read ?view=');
  assert.ok(appSrc.includes('window.history.replaceState'), 'App.tsx must use window.history.replaceState');
  assert.ok(!appSrc.includes('pushState'), 'App.tsx must NOT use pushState');
});

check('8. Router.tsx accepts readOnly, forces isEditMode false when readOnly, and omits onOpenBuyList on PartsView when readOnly', () => {
  assert.ok(/\breadOnly\??:\s*boolean\b/.test(routerSrc), 'Router.tsx missing readOnly prop');
  assert.ok(routerSrc.includes('isEditMode={readOnly ? false : isEditMode}'), 'Router.tsx must force isEditMode false when readOnly');
  assert.ok(/onOpenBuyList=\{readOnly\s*\?\s*undefined\s*:/.test(routerSrc), 'Router.tsx must omit onOpenBuyList when readOnly');
});

check('9. PartsView.tsx accepts readOnly prop and gates Add Part button, AddPartModal, and LogPartUseModal behind it', () => {
  assert.ok(/\breadOnly\??:\s*boolean\b/.test(partsViewSrc), 'PartsView.tsx missing readOnly prop');
  assert.ok(/\{!readOnly\s*&&[\s\S]*id="add-part-btn"/.test(partsViewSrc), 'PartsView.tsx must gate add-part-btn behind !readOnly');
  assert.ok(/\{!readOnly\s*&&\s*\([\s\S]*<AddPartModal/.test(partsViewSrc), 'PartsView.tsx must gate AddPartModal behind !readOnly');
  assert.ok(/\{activePartForUsage\s*&&\s*\([\s\S]*!readOnly\s*&&[\s\S]*<LogPartUseModal/.test(partsViewSrc), 'PartsView.tsx must gate LogPartUseModal behind !readOnly');
});

check('10. StockpileInventoryView.tsx accepts readOnly prop and gates count-audit, move-appliance, create-appliance, create-equipment, and update/delete-equipment actions behind it', () => {
  assert.ok(/\breadOnly\??:\s*boolean\b/.test(stockpileViewSrc), 'StockpileInventoryView.tsx missing readOnly prop');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Start Count/.test(stockpileViewSrc), 'StockpileInventoryView.tsx must gate Start Count behind !readOnly');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Move \/ Install/.test(stockpileViewSrc), 'StockpileInventoryView.tsx must gate Move / Install behind !readOnly');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Add Appliance/.test(stockpileViewSrc), 'StockpileInventoryView.tsx must gate Add Appliance behind !readOnly');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Add Equipment/.test(stockpileViewSrc), 'StockpileInventoryView.tsx must gate Add Equipment behind !readOnly');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?handleDeleteEquipment/.test(stockpileViewSrc), 'StockpileInventoryView.tsx must gate equipment status/delete behind !readOnly');
});

check('11. StockpileInventoryView.tsx serial displays have fallbacks for absent serials (TBD (Unknown) and –)', () => {
  assert.ok(stockpileViewSrc.includes("'TBD (Unknown)'"), "Missing 'TBD (Unknown)' fallback in StockpileInventoryView.tsx");
  assert.ok(stockpileViewSrc.includes("eq.serialNumber || '–'"), "Missing eq.serialNumber || '–' fallback in StockpileInventoryView.tsx");
});

check('12. PropertyListView.tsx accepts readOnly prop and gates Add Property affordance via readOnly ? false : rawIsEditMode', () => {
  assert.ok(/\breadOnly\??:\s*boolean\b/.test(propListSrc), 'PropertyListView.tsx missing readOnly prop');
  assert.ok(propListSrc.includes('readOnly ? false : rawIsEditMode'), 'PropertyListView.tsx must force isEditMode false when readOnly');
});

console.log(`\nPublicMode Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
