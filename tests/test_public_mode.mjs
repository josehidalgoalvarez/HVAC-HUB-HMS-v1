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

check('10. StockpileInventoryView.tsx accepts readOnly prop and gates count-audit behind it', () => {
  assert.ok(/\breadOnly\??:\s*boolean\b/.test(stockpileViewSrc), 'StockpileInventoryView.tsx missing readOnly prop');
  assert.ok(/\{!readOnly\s*&&[\s\S]*?Start Count/.test(stockpileViewSrc), 'StockpileInventoryView.tsx must gate Start Count behind !readOnly');
});

check('11. StockpileStoredAppliances.tsx, StockpileEquipmentSection.tsx, and StockpileInventoryView.tsx serial displays have fallbacks for absent serials (TBD (Unknown) and –)', () => {
  const storedAppliancesSrc = fs.readFileSync(path.resolve('components/parts/StockpileStoredAppliances.tsx'), 'utf8');
  const equipmentSectionSrc = fs.readFileSync(path.resolve('components/parts/StockpileEquipmentSection.tsx'), 'utf8');
  assert.ok(storedAppliancesSrc.includes("'TBD (Unknown)'"), "Missing 'TBD (Unknown)' fallback in StockpileStoredAppliances.tsx");
  assert.ok(equipmentSectionSrc.includes("eq.serialNumber || '–'"), "Missing eq.serialNumber || '–' fallback in StockpileEquipmentSection.tsx");
});

check('12. PropertyListView.tsx accepts readOnly prop and gates Add Property affordance via readOnly ? false : rawIsEditMode', () => {
  assert.ok(/\breadOnly\??:\s*boolean\b/.test(propListSrc), 'PropertyListView.tsx missing readOnly prop');
  assert.ok(propListSrc.includes('readOnly ? false : rawIsEditMode'), 'PropertyListView.tsx must force isEditMode false when readOnly');
});

check('13. AuthGate.tsx sign-in form contains id="browse-public-button" labelled Browse public inventory', () => {
  assert.ok(authGateSrc.includes('id="browse-public-button"'), 'AuthGate.tsx missing id="browse-public-button"');
  assert.ok(authGateSrc.includes('Browse public inventory'), 'AuthGate.tsx missing Browse public inventory label');
});

check('14. AuthGate.tsx accepts onBrowsePublic callback prop and calls it after setShowLogin(false)', () => {
  assert.ok(/\bonBrowsePublic\??:\s*\(\)\s*=>\s*void\b/.test(authGateSrc), 'AuthGate.tsx missing onBrowsePublic prop');
  const btnSlice = authGateSrc.slice(authGateSrc.indexOf('id="browse-public-button"'));
  assert.ok(
    /setShowLogin\(false\);\s*onBrowsePublic\?\.\(\)/.test(btnSlice),
    'browse-public-button handler must call setShowLogin(false) then onBrowsePublic?.()'
  );
});

check('15. App.tsx passes onBrowsePublic to AuthGate setting activeView to ViewType.PROPERTIES and clearing authPrompt', () => {
  assert.ok(
    /onBrowsePublic=\{\(\)\s*=>\s*\{\s*setActiveView\(ViewType\.PROPERTIES\);\s*setAuthPrompt\(null\);\s*\}\}/.test(appSrc),
    'App.tsx must pass onBrowsePublic setting ViewType.PROPERTIES and clearing authPrompt'
  );
});

check('16. AuthGate.tsx renders browse-public-button outside the forgot/login ternary so it appears in both modes', () => {
  const formBody = authGateSrc.slice(
    authGateSrc.indexOf('id="login-form"'),
    authGateSrc.indexOf('</form>')
  );
  const ternaryEnd = formBody.lastIndexOf(')}');
  const btnPos = formBody.indexOf('id="browse-public-button"');
  assert.ok(ternaryEnd !== -1 && btnPos > ternaryEnd, 'browse-public-button must render after the authMode ternary so both login and forgot modes show it');
});

check('17. PUBLIC_VIEWS gated-views boundary is unchanged (8 public views)', () => {
  const expectedPublic = [
    'ViewType.PROPERTIES',
    'ViewType.PROPERTY_LANDING',
    'ViewType.PROPERTY_DETAIL',
    'ViewType.APPLIANCES',
    'ViewType.APPLIANCE_DETAIL',
    'ViewType.PARTS',
    'ViewType.STOCKPILE_INVENTORY',
    'ViewType.RESET_PASSWORD',
  ];
  for (const v of expectedPublic) {
    assert.ok(authGateSrc.includes(v), `Missing ${v} in PUBLIC_VIEWS`);
  }
  const m = authGateSrc.match(/export const PUBLIC_VIEWS:\s*ViewType\[\]\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(m, 'Could not find PUBLIC_VIEWS array');
  const items = m[1].match(/ViewType\.[A-Z_]+/g) || [];
  assert.equal(items.length, 8, `Expected 8 PUBLIC_VIEWS, got ${items.length}`);
});

check('18. AuthGate.tsx login gate is secure by default (VITE_REQUIRE_LOGIN !== false) without old opt-in expression', () => {
  assert.ok(
    authGateSrc.includes("const gateEnabled = import.meta.env.VITE_REQUIRE_LOGIN !== 'false';"),
    "AuthGate.tsx must default gateEnabled on unless VITE_REQUIRE_LOGIN === 'false'"
  );
  assert.ok(
    !authGateSrc.includes("import.meta.env.DEV || import.meta.env.VITE_REQUIRE_LOGIN === 'true'"),
    'AuthGate.tsx must not retain the old opt-in gate expression'
  );
});

check('19. index.html carries meta description, robots noindex, Open Graph tags, and favicon.ico link', () => {
  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('<meta name="description" content="HVACHome operations: building inventory, parts, and maintenance records.">'),
    'Missing meta description in index.html'
  );
  assert.ok(
    indexHtml.includes('<meta name="robots" content="noindex, nofollow">'),
    'Missing robots noindex, nofollow meta in index.html'
  );
  assert.ok(indexHtml.includes('<meta property="og:title" content="HVACHome Operations">'), 'Missing og:title');
  assert.ok(
    indexHtml.includes('<meta property="og:description" content="HVACHome operations: building inventory, parts, and maintenance records.">'),
    'Missing og:description'
  );
  assert.ok(indexHtml.includes('<meta property="og:type" content="website">'), 'Missing og:type');
  assert.ok(
    indexHtml.includes('<meta property="og:image" content="https://mediumturquoise-gazelle-912925.hostingersite.com/icons/pwa-512x512.png">'),
    'Missing og:image'
  );
  assert.ok(
    indexHtml.includes('<link rel="icon" href="/favicon.ico" sizes="any">'),
    'Missing favicon.ico link in index.html'
  );
});

check('20. public/robots.txt disallows all crawling without sitemap and public/favicon.ico exists', () => {
  const robotsPath = path.resolve('public/robots.txt');
  assert.ok(fs.existsSync(robotsPath), 'public/robots.txt does not exist');
  const robots = fs.readFileSync(robotsPath, 'utf8');
  assert.ok(robots.includes('User-agent: *'), 'robots.txt missing User-agent: *');
  assert.ok(robots.includes('Disallow: /'), 'robots.txt missing Disallow: /');
  assert.ok(!/sitemap/i.test(robots), 'robots.txt must not include a Sitemap line');
  const favPath = path.resolve('public/favicon.ico');
  assert.ok(fs.existsSync(favPath) && fs.statSync(favPath).size > 0, 'public/favicon.ico missing or empty');
});

console.log(`\nPublicMode Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
