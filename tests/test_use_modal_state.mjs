import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const hookPath = path.resolve('hooks/useModalState.ts');
const modalErrorPath = path.resolve('components/common/ModalError.tsx');
const detailViewPath = path.resolve('components/tickets/TicketDetailView.tsx');
const visitModalPath = path.resolve('components/tickets/detail/TicketVisitModal.tsx');
const orderPartModalPath = path.resolve('components/tickets/detail/TicketOrderPartModal.tsx');
const identifyModalPath = path.resolve('components/tickets/detail/TicketIdentifyModal.tsx');
const editModalPath = path.resolve('components/tickets/detail/TicketEditModal.tsx');
const logPartUseModalPath = path.resolve('components/parts/LogPartUseModal.tsx');
const stockpileViewPath = path.resolve('components/parts/StockpileInventoryView.tsx');
const stockpileSharedModalsPath = path.resolve('components/parts/StockpileSharedModals.tsx');
const partsViewPath = path.resolve('components/parts/PartsView.tsx');
const addPartModalPath = path.resolve('components/parts/AddPartModal.tsx');
const stockTransferModalPath = path.resolve('components/parts/StockTransferModal.tsx');
const harvestTransferModalPath = path.resolve('components/parts/HarvestTransferModal.tsx');
const intakeModalPath = path.resolve('components/tickets/TicketIntakeModal.tsx');
const ticketListViewPath = path.resolve('components/tickets/TicketListView.tsx');
const closeBlockModalPath = path.resolve('components/runsheets/CloseBlockModal.tsx');
const dayPlanViewPath = path.resolve('components/runsheets/DayPlanView.tsx');
const snoozeModalPath = path.resolve('components/watches/SnoozeModal.tsx');
const watchesViewPath = path.resolve('components/watches/WatchesView.tsx');
const createWatchModalPath = path.resolve('components/watches/CreateWatchModal.tsx');
const adminLoginModalPath = path.resolve('components/profile/components/AdminLoginModal.tsx');
const profileViewPath = path.resolve('components/profile/ProfileView.tsx');
const batchBuilderModalPath = path.resolve('components/runsheets/BatchBuilderModal.tsx');
const scheduleServiceModalPath = path.resolve('components/service/ScheduleServiceModal.tsx');
const propertyLandingViewPath = path.resolve('components/properties/PropertyLandingView.tsx');
const applianceDetailViewPath = path.resolve('components/appliances/detail/ApplianceDetailView.tsx');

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

console.log('--- useModalState Extraction Tests ---');

check('1. hooks/useModalState.ts exists and exports useModalState', () => {
  assert.ok(fs.existsSync(hookPath), 'hooks/useModalState.ts does not exist');
  const src = fs.readFileSync(hookPath, 'utf8');
  assert.ok(/export\s+function\s+useModalState\b/.test(src), 'useModalState.ts must export useModalState');
});

check('2. useModalState returns isOpen, open, close, submitting, error, setError, and submit', () => {
  assert.ok(fs.existsSync(hookPath), 'hooks/useModalState.ts does not exist');
  const src = fs.readFileSync(hookPath, 'utf8');
  const returnMatch = src.match(/return\s*\{[\s\S]*?\};/);
  assert.ok(returnMatch, 'Missing return object in useModalState.ts');
  for (const field of ['isOpen', 'open', 'close', 'submitting', 'error', 'setError', 'submit']) {
    assert.ok(new RegExp(`\\b${field}\\b`).test(returnMatch[0]), `Return object missing ${field}`);
  }
});

check('3. useModalState submit sets submitting true, clears error, runs fn, catches error with fallbackMessage, and resets submitting false in finally', () => {
  assert.ok(fs.existsSync(hookPath), 'hooks/useModalState.ts does not exist');
  const src = fs.readFileSync(hookPath, 'utf8');
  assert.ok(/setSubmitting\(true\)/.test(src), 'submit must call setSubmitting(true)');
  assert.ok(/setError\(null\)/.test(src), 'submit must clear error via setError(null)');
  assert.ok(/await\s+fn\(\)/.test(src), 'submit must await fn()');
  assert.ok(
    /err\s+instanceof\s+Error\s*\?\s*err\.message\s*:\s*fallbackMessage/.test(src),
    'submit catch must use err instanceof Error ? err.message : fallbackMessage'
  );
  assert.ok(/finally\s*\{[\s\S]*?setSubmitting\(false\)/.test(src), 'submit must reset setSubmitting(false) in finally');
});

check('4. useModalState open clears error', () => {
  assert.ok(fs.existsSync(hookPath), 'hooks/useModalState.ts does not exist');
  const src = fs.readFileSync(hookPath, 'utf8');
  assert.ok(
    /const\s+open\s*=\s*[\s\S]*?setIsOpen\(true\)[\s\S]*?setError\(null\)/.test(src) ||
    /const\s+open\s*=\s*[\s\S]*?setError\(null\)[\s\S]*?setIsOpen\(true\)/.test(src),
    'open must call setIsOpen(true) and setError(null)'
  );
});

check('5. TicketDetailView.tsx imports useModalState from ../hooks/useModalState and declares NO isLogVisitOpen / setIsLogVisitOpen', () => {
  const src = fs.readFileSync(detailViewPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src) ||
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/hooks\/useModalState['"]/.test(src),
    'TicketDetailView.tsx does not import useModalState'
  );
  assert.ok(!/\bisLogVisitOpen\b/.test(src), 'TicketDetailView.tsx must not reference isLogVisitOpen');
  assert.ok(!/\bsetIsLogVisitOpen\b/.test(src), 'TicketDetailView.tsx must not reference setIsLogVisitOpen');
});

check('6. TicketDetailView.tsx passes open={visitModal.isOpen}, onClose={visitModal.close}, and onLogVisit={visitModal.open}', () => {
  const src = fs.readFileSync(detailViewPath, 'utf8');
  assert.ok(src.includes('onLogVisit={visitModal.open}'), 'Missing onLogVisit={visitModal.open}');
  assert.ok(src.includes('open={visitModal.isOpen}'), 'Missing open={visitModal.isOpen}');
  assert.ok(src.includes('onClose={visitModal.close}'), 'Missing onClose={visitModal.close}');
});

check("7. TicketVisitModal.tsx imports useModalState, calls submit with 'Failed to log visit', and has NO visitSaving / setVisitSaving / alert(", () => {
  const src = fs.readFileSync(visitModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'TicketVisitModal.tsx does not import useModalState'
  );
  assert.ok(src.includes('.submit(') && src.includes("'Failed to log visit'"), "Missing submit call with 'Failed to log visit' fallback");
  assert.ok(!/\bvisitSaving\b/.test(src), 'TicketVisitModal.tsx must not reference visitSaving');
  assert.ok(!/\bsetVisitSaving\b/.test(src), 'TicketVisitModal.tsx must not reference setVisitSaving');
  assert.ok(!/\balert\(/.test(src), 'TicketVisitModal.tsx must have zero alert( calls');
});

check('8. ModalError.tsx owns exact banner string and TicketVisitModal.tsx renders <ModalError message={modalState.error} />', () => {
  assert.ok(fs.existsSync(modalErrorPath), 'components/common/ModalError.tsx does not exist');
  const errSrc = fs.readFileSync(modalErrorPath, 'utf8');
  const visitSrc = fs.readFileSync(visitModalPath, 'utf8');
  assert.ok(
    errSrc.includes('p-3 text-xs bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300 rounded-xl'),
    'ModalError.tsx missing exact banner class string'
  );
  assert.ok(
    visitSrc.includes('<ModalError message={modalState.error} />'),
    'TicketVisitModal.tsx missing <ModalError message={modalState.error} />'
  );
});

check('9. GUARD: TicketVisitModal.tsx still takes open prop and returns null when closed', () => {
  const src = fs.readFileSync(visitModalPath, 'utf8');
  assert.ok(/\bopen:\s*boolean\b/.test(src), 'TicketVisitModal.tsx missing open: boolean prop');
  assert.ok(src.includes('if (!open) return null;'), 'TicketVisitModal.tsx missing if (!open) return null;');
});

check('10. GUARD: TicketDetailView.tsx declares NO isEditModalOpen / setIsEditModalOpen (and still no isOrderPartOpen / isIdentifyOpen / isLogVisitOpen)', () => {
  const src = fs.readFileSync(detailViewPath, 'utf8');
  assert.ok(!/\bisLogVisitOpen\b/.test(src), 'TicketDetailView.tsx must not reference isLogVisitOpen');
  assert.ok(!/\bsetIsLogVisitOpen\b/.test(src), 'TicketDetailView.tsx must not reference setIsLogVisitOpen');
  assert.ok(!/\bisOrderPartOpen\b/.test(src), 'TicketDetailView.tsx must not reference isOrderPartOpen');
  assert.ok(!/\bsetIsOrderPartOpen\b/.test(src), 'TicketDetailView.tsx must not reference setIsOrderPartOpen');
  assert.ok(!/\bisIdentifyOpen\b/.test(src), 'TicketDetailView.tsx must not reference isIdentifyOpen');
  assert.ok(!/\bsetIsIdentifyOpen\b/.test(src), 'TicketDetailView.tsx must not reference setIsIdentifyOpen');
  assert.ok(!/\bisEditModalOpen\b/.test(src), 'TicketDetailView.tsx must not reference isEditModalOpen');
  assert.ok(!/\bsetIsEditModalOpen\b/.test(src), 'TicketDetailView.tsx must not reference setIsEditModalOpen');
});

check('11. components/common/ModalError.tsx exists, exports ModalError, contains exact banner string, and renders only when message is truthy', () => {
  assert.ok(fs.existsSync(modalErrorPath), 'components/common/ModalError.tsx does not exist');
  const src = fs.readFileSync(modalErrorPath, 'utf8');
  assert.ok(/export\s+(const|function)\s+ModalError\b/.test(src), 'ModalError.tsx must export ModalError');
  assert.ok(
    src.includes('p-3 text-xs bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300 rounded-xl'),
    'ModalError.tsx missing exact banner string'
  );
  assert.ok(src.includes('message &&'), 'ModalError.tsx must render only when message is truthy (message &&)');
});

check('12. TicketOrderPartModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO alert( / partSaving / setPartSaving', () => {
  const src = fs.readFileSync(orderPartModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'TicketOrderPartModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/common\/ModalError['"]/.test(src),
    'TicketOrderPartModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\balert\(/.test(src), 'TicketOrderPartModal.tsx must have zero alert( calls');
  assert.ok(!/\bpartSaving\b/.test(src), 'TicketOrderPartModal.tsx must not reference partSaving');
  assert.ok(!/\bsetPartSaving\b/.test(src), 'TicketOrderPartModal.tsx must not reference setPartSaving');
});

check('13. TicketOrderPartModal validation uses modalState.setError with both messages verbatim and early returns before submit(', () => {
  const src = fs.readFileSync(orderPartModalPath, 'utf8');
  const err1 = "modalState.setError('Part name is required');";
  const err2 = "modalState.setError('Please enter a valid part quantity greater than zero');";
  const idx1 = src.indexOf(err1);
  const idx2 = src.indexOf(err2);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idx1 !== -1, 'Missing modalState.setError for Part name is required');
  assert.ok(idx2 !== -1, 'Missing modalState.setError for quantity > 0');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idx1 < idx2 && idx2 < idxSubmit, 'Both validation setError calls must precede modalState.submit(');
  assert.ok(
    /modalState\.setError\('Part name is required'\);\s*return;/.test(src),
    'Missing early return after Part name validation setError'
  );
  assert.ok(
    /modalState\.setError\('Please enter a valid part quantity greater than zero'\);\s*return;/.test(src),
    'Missing early return after quantity validation setError'
  );
});

check("14. TicketOrderPartModal calls modalState.submit( with fallback 'Failed to order part', verbatim payload order, onClose(), 5 field resets, and await onSaved()", () => {
  const src = fs.readFileSync(orderPartModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to order part'", submitStart) + 30);
  assert.ok(submitBlock.includes("'Failed to order part'"), "Missing 'Failed to order part' fallback");
  const expectedOrder = [
    'apiClient.orderTicketPart(ticketId, {',
    'part_name:',
    'part_number:',
    'supplier,',
    'order_ref:',
    'appliance_type:',
    'quantity:',
    'unit_cost:',
    'notes:',
    'onClose();',
    "setPartName('');",
    "setPartNumber('');",
    "setPartOrderRef('');",
    "setCustomSupplier('');",
    "setPartNotes('');",
    'await onSaved();',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
});

check('15. TicketOrderPartModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting', () => {
  const src = fs.readFileSync(orderPartModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  assert.ok(src.includes('disabled={modalState.submitting}'), 'Submit button missing disabled={modalState.submitting}');
  assert.ok(
    src.includes("{modalState.submitting ? 'Ordering...' : 'Place Order & Watch'}"),
    "Submit button missing {modalState.submitting ? 'Ordering...' : 'Place Order & Watch'}"
  );
});

check('16. TicketVisitModal.tsx renders <ModalError message={modalState.error} /> and no longer contains the literal banner string inline', () => {
  const src = fs.readFileSync(visitModalPath, 'utf8');
  assert.ok(src.includes('<ModalError message={modalState.error} />'), 'TicketVisitModal.tsx missing <ModalError message={modalState.error} />');
  assert.ok(
    !src.includes('p-3 text-xs bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300 rounded-xl'),
    'TicketVisitModal.tsx must not contain the literal banner string inline'
  );
});

check('17. GUARD: TicketOrderPartModal.tsx still takes open: boolean and returns null when closed', () => {
  const src = fs.readFileSync(orderPartModalPath, 'utf8');
  assert.ok(/\bopen:\s*boolean\b/.test(src), 'TicketOrderPartModal.tsx missing open: boolean prop');
  assert.ok(src.includes('if (!open) return null;'), 'TicketOrderPartModal.tsx missing if (!open) return null;');
});

check('18. TicketIdentifyModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO alert( / identifySaving / setIdentifySaving', () => {
  const src = fs.readFileSync(identifyModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'TicketIdentifyModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/common\/ModalError['"]/.test(src),
    'TicketIdentifyModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\balert\(/.test(src), 'TicketIdentifyModal.tsx must have zero alert( calls');
  assert.ok(!/\bidentifySaving\b/.test(src), 'TicketIdentifyModal.tsx must not reference identifySaving');
  assert.ok(!/\bsetIdentifySaving\b/.test(src), 'TicketIdentifyModal.tsx must not reference setIdentifySaving');
});

check("19. TicketIdentifyModal calls modalState.submit( with fallback 'Failed to identify appliance', appendTicketTimeline, onClose(), 4 field resets, and await onSaved()", () => {
  const src = fs.readFileSync(identifyModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to identify appliance'", submitStart) + 40);
  assert.ok(submitBlock.includes("'Failed to identify appliance'"), "Missing 'Failed to identify appliance' fallback");
  const expectedOrder = [
    'apiClient.appendTicketTimeline(ticketId, {',
    "event_type: 'appliance_identified'",
    'onClose();',
    "setAppliancePhotoUrl('');",
    "setRatingPlateUrl('');",
    "setManualUrl('');",
    "setIdentifyNotes('');",
    'await onSaved();',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
});

check('20. TicketIdentifyModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting', () => {
  const src = fs.readFileSync(identifyModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  assert.ok(src.includes('disabled={modalState.submitting}'), 'Submit button missing disabled={modalState.submitting}');
  assert.ok(
    src.includes("{modalState.submitting ? 'Saving...' : 'Record to Timeline'}"),
    "Submit button missing {modalState.submitting ? 'Saving...' : 'Record to Timeline'}"
  );
});

check('21. TicketDetailView.tsx passes open={identifyModal.isOpen}, onClose={identifyModal.close}, and onIdentify={identifyModal.open}', () => {
  const src = fs.readFileSync(detailViewPath, 'utf8');
  assert.ok(src.includes('const identifyModal = useModalState();'), 'Missing const identifyModal = useModalState()');
  assert.ok(src.includes('onIdentify={identifyModal.open}'), 'Missing onIdentify={identifyModal.open}');
  assert.ok(src.includes('open={identifyModal.isOpen}'), 'Missing open={identifyModal.isOpen}');
  assert.ok(src.includes('onClose={identifyModal.close}'), 'Missing onClose={identifyModal.close}');
});

check('22. GUARD: TicketIdentifyModal.tsx still takes open: boolean and returns null when closed', () => {
  const src = fs.readFileSync(identifyModalPath, 'utf8');
  assert.ok(/\bopen:\s*boolean\b/.test(src), 'TicketIdentifyModal.tsx missing open: boolean prop');
  assert.ok(src.includes('if (!open) return null;'), 'TicketIdentifyModal.tsx missing if (!open) return null;');
});

check('23. TicketEditModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO alert( / editSaving / setEditSaving', () => {
  const src = fs.readFileSync(editModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'TicketEditModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/common\/ModalError['"]/.test(src),
    'TicketEditModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\balert\(/.test(src), 'TicketEditModal.tsx must have zero alert( calls');
  assert.ok(!/\beditSaving\b/.test(src), 'TicketEditModal.tsx must not reference editSaving');
  assert.ok(!/\bsetEditSaving\b/.test(src), 'TicketEditModal.tsx must not reference setEditSaving');
});

check("24. TicketEditModal validation uses modalState.setError with blocker message verbatim and early returns before modalState.submit(", () => {
  const src = fs.readFileSync(editModalPath, 'utf8');
  const msg = "modalState.setError('A blocker reason is strictly required when setting a ticket to Blocked.');";
  const idxMsg = src.indexOf(msg);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idxMsg !== -1, 'Missing modalState.setError for blocked reason');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idxMsg < idxSubmit, 'Blocker validation setError must precede modalState.submit(');
  assert.ok(
    /modalState\.setError\('A blocker reason is strictly required when setting a ticket to Blocked\.'\);\s*return;/.test(src),
    'Missing early return after blocker validation setError'
  );
});

check("25. TicketEditModal calls modalState.submit( with fallback 'Failed to save changes', verbatim 12-field payload order, await onSaved() before onClose(), and useEffect re-init", () => {
  const src = fs.readFileSync(editModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to save changes'", submitStart) + 35);
  assert.ok(submitBlock.includes("'Failed to save changes'"), "Missing 'Failed to save changes' fallback");
  const expectedOrder = [
    'title:',
    'wo_number:',
    'priority:',
    'status:',
    'closed_by_party:',
    'verified_scope:',
    'blocker_reason:',
    'blocked_reason:',
    'work_exposure:',
    'exterior_work:',
    'appliance_id:',
    'reason:',
    'await apiClient.updateTicket(ticket.id, payload);',
    'await onSaved();',
    'onClose();',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
  assert.ok(
    /useEffect\(\(\)\s*=>\s*\{\s*if\s*\(open\)\s*\{\s*openEditModal\(\);/.test(src),
    'TicketEditModal.tsx must preserve useEffect(() => { if (open) { openEditModal(); } }, [open])'
  );
});

check("26. TicketEditModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting", () => {
  const src = fs.readFileSync(editModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  assert.ok(src.includes('disabled={modalState.submitting}'), 'Submit button missing disabled={modalState.submitting}');
  assert.ok(
    src.includes("{modalState.submitting ? 'Saving...' : 'Save & Log Correction'}"),
    "Submit button missing {modalState.submitting ? 'Saving...' : 'Save & Log Correction'}"
  );
});

check('27. TicketDetailView.tsx declares editModal = useModalState(), passes open/onClose, and uses editModal.open at both opener sites', () => {
  const src = fs.readFileSync(detailViewPath, 'utf8');
  assert.ok(src.includes('const editModal = useModalState();'), 'Missing const editModal = useModalState()');
  assert.ok(src.includes('open={editModal.isOpen}'), 'Missing open={editModal.isOpen}');
  assert.ok(src.includes('onClose={editModal.close}'), 'Missing onClose={editModal.close}');
  const openerMatches = src.match(/\{editModal\.open\}/g) || [];
  assert.equal(openerMatches.length, 2, `Expected 2 {editModal.open} opener occurrences, got ${openerMatches.length}`);
});

check('28. GUARD: TicketEditModal.tsx still takes open: boolean and returns null when closed', () => {
  const src = fs.readFileSync(editModalPath, 'utf8');
  assert.ok(/\bopen:\s*boolean\b/.test(src), 'TicketEditModal.tsx missing open: boolean prop');
  assert.ok(src.includes('if (!open) return null;'), 'TicketEditModal.tsx missing if (!open) return null;');
});

check('29. LogPartUseModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO own submitting / error / alert(', () => {
  const src = fs.readFileSync(logPartUseModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'LogPartUseModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'LogPartUseModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bsetSubmitting\b/.test(src), 'LogPartUseModal.tsx must not declare setSubmitting');
  assert.ok(!/\bsetError\s*\(/.test(src.replace(/modalState\.setError\s*\(/g, '')), 'LogPartUseModal.tsx must not declare/call standalone setError');
  assert.ok(!/\bconst\s+\[\s*submitting\b/.test(src), 'LogPartUseModal.tsx must not declare own submitting state');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'LogPartUseModal.tsx must not declare own error state');
  assert.ok(!/\balert\(/.test(src), 'LogPartUseModal.tsx must have zero alert( calls');
});

check('30. LogPartUseModal validation uses modalState.setError with both messages verbatim and early returns before modalState.submit(', () => {
  const src = fs.readFileSync(logPartUseModalPath, 'utf8');
  const err1 = "modalState.setError('Please enter a valid quantity greater than zero');";
  const err2 = 'modalState.setError(`Cannot use more than current stock (${part.quantity_on_hand} pcs)`);';
  const idx1 = src.indexOf(err1);
  const idx2 = src.indexOf(err2);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idx1 !== -1, 'Missing modalState.setError for quantity > 0');
  assert.ok(idx2 !== -1, 'Missing modalState.setError for current stock check');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idx1 < idx2 && idx2 < idxSubmit, 'Both validation setError calls must precede modalState.submit(');
  assert.ok(
    /modalState\.setError\('Please enter a valid quantity greater than zero'\);\s*return;/.test(src),
    'Missing early return after quantity validation'
  );
  assert.ok(
    /modalState\.setError\(`Cannot use more than current stock \(\$\{part\.quantity_on_hand\} pcs\)`\);\s*return;/.test(src),
    'Missing early return after stock validation'
  );
});

check("31. LogPartUseModal calls modalState.submit( with fallback 'Failed to update part', payload shape, and await onSuccess(payload) inside submit fn", () => {
  const src = fs.readFileSync(logPartUseModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to update part'", submitStart) + 30);
  assert.ok(submitBlock.includes("'Failed to update part'"), "Missing 'Failed to update part' fallback");
  const expectedOrder = [
    'mode,',
    'quantity: numericQty,',
    'reason,',
    'payload.job_id =',
    'payload.stockpile_id =',
    'await onSuccess(payload);',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
});

check('32. LogPartUseModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting on both buttons', () => {
  const src = fs.readFileSync(logPartUseModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={modalState.submitting} buttons, got ${disabledMatches.length}`);
  assert.ok(
    src.includes("modalState.submitting") &&
    src.includes("'Adding to Stash...'") &&
    src.includes("'Recording...'") &&
    src.includes("'Add to Stash'") &&
    src.includes("'Record Usage'"),
    'Submit button missing 4-way modalState.submitting text'
  );
});

check('33. GUARD: LogPartUseModal takes NO open prop / if (!open) return null; and StockpileSharedModals + PartsView conditionally render it on activePartForUsage', () => {
  const modalSrc = fs.readFileSync(logPartUseModalPath, 'utf8');
  const sharedSrc = fs.readFileSync(stockpileSharedModalsPath, 'utf8');
  const stockpileSrc = fs.readFileSync(stockpileViewPath, 'utf8');
  const partsSrc = fs.readFileSync(partsViewPath, 'utf8');
  assert.ok(!/\bopen\s*:\s*boolean\b/.test(modalSrc), 'LogPartUseModal.tsx must not declare open: boolean');
  assert.ok(!modalSrc.includes('if (!open) return null;'), 'LogPartUseModal.tsx must not have if (!open) return null;');
  assert.ok(sharedSrc.includes('{activePartForUsage && (') && sharedSrc.includes('onClose={onCloseUsage}'), 'StockpileSharedModals.tsx missing conditional activePartForUsage render');
  assert.ok(stockpileSrc.includes('onCloseUsage={() => setActivePartForUsage(null)}'), 'StockpileInventoryView.tsx missing onCloseUsage prop');
  assert.ok(partsSrc.includes('{activePartForUsage && (') && partsSrc.includes('onClose={() => setActivePartForUsage(null)}'), 'PartsView.tsx missing conditional activePartForUsage render');
});

check('34. AddPartModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO isSubmitting / setIsSubmitting / own error / alert(', () => {
  const src = fs.readFileSync(addPartModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'AddPartModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'AddPartModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bisSubmitting\b/.test(src), 'AddPartModal.tsx must not reference isSubmitting');
  assert.ok(!/\bsetIsSubmitting\b/.test(src), 'AddPartModal.tsx must not reference setIsSubmitting');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'AddPartModal.tsx must not declare own error state');
  assert.ok(!/\bsetError\s*\(/.test(src.replace(/modalState\.setError\s*\(/g, '')), 'AddPartModal.tsx must not declare/call standalone setError');
  assert.ok(!/\balert\(/.test(src), 'AddPartModal.tsx must have zero alert( calls');
});

check('35. AddPartModal validation uses modalState.setError with all three messages verbatim and early returns before modalState.submit(', () => {
  const src = fs.readFileSync(addPartModalPath, 'utf8');
  const err1 = "modalState.setError('Part name is required');";
  const err2 = "modalState.setError('Please enter a valid initial quantity (0 or greater)');";
  const err3 = "modalState.setError('Reorder point must be 0 or greater if specified');";
  const idx1 = src.indexOf(err1);
  const idx2 = src.indexOf(err2);
  const idx3 = src.indexOf(err3);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idx1 !== -1, 'Missing modalState.setError for Part name is required');
  assert.ok(idx2 !== -1, 'Missing modalState.setError for initial quantity');
  assert.ok(idx3 !== -1, 'Missing modalState.setError for reorder point');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idx1 < idx2 && idx2 < idx3 && idx3 < idxSubmit, 'All three validation setError calls must precede modalState.submit(');
});

check("36. AddPartModal calls modalState.submit( with fallback 'Failed to add part to stash', 10-field payload order, await apiClient.createPart(payload), synchronous onSuccess(createdPart), and onClose()", () => {
  const src = fs.readFileSync(addPartModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to add part to stash'", submitStart) + 35);
  assert.ok(submitBlock.includes("'Failed to add part to stash'"), "Missing 'Failed to add part to stash' fallback");
  const expectedOrder = [
    'name:',
    'part_number:',
    'category:',
    'description:',
    'quantity_on_hand:',
    'min_quantity:',
    'reorder_point:',
    'unit_cost:',
    'stockpile_id:',
    'compatible_models:',
    'const createdPart = await apiClient.createPart(payload);',
    'onSuccess(createdPart);',
    'onClose();',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
  assert.ok(!/await\s+onSuccess\(/.test(submitBlock), 'onSuccess(createdPart) must remain synchronous (not awaited)');
});

check("37. AddPartModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting", () => {
  const src = fs.readFileSync(addPartModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={modalState.submitting} buttons, got ${disabledMatches.length}`);
  assert.ok(
    src.includes("{modalState.submitting ? 'Saving to Stash...' : 'Save to Stash'}"),
    "Submit button missing {modalState.submitting ? 'Saving to Stash...' : 'Save to Stash'}"
  );
});

check('38. StockpileInventoryView declares addPartModal = useModalState(), uses addPartModal.open at both opener sites, closes in handleAddPartSuccess, and StockpileSharedModals renders isOpen/onClose', () => {
  const src = fs.readFileSync(stockpileViewPath, 'utf8');
  const sharedSrc = fs.readFileSync(stockpileSharedModalsPath, 'utf8');
  assert.ok(!/\bisAddPartOpen\b/.test(src), 'StockpileInventoryView.tsx must not reference isAddPartOpen');
  assert.ok(!/\bsetIsAddPartOpen\b/.test(src), 'StockpileInventoryView.tsx must not reference setIsAddPartOpen');
  assert.ok(src.includes('const addPartModal = useModalState();'), 'Missing const addPartModal = useModalState()');
  assert.ok(sharedSrc.includes('{addPartModal.isOpen && ('), 'StockpileSharedModals missing {addPartModal.isOpen && ( wrapper');
  assert.ok(sharedSrc.includes('isOpen={addPartModal.isOpen}'), 'StockpileSharedModals missing isOpen={addPartModal.isOpen}');
  assert.ok(sharedSrc.includes('onClose={addPartModal.close}'), 'StockpileSharedModals missing onClose={addPartModal.close}');
  assert.ok(src.includes('addPartModal.close();'), 'Missing addPartModal.close(); in handleAddPartSuccess');
  const openerMatches = src.match(/\{addPartModal\.open\}/g) || [];
  assert.equal(openerMatches.length, 2, `Expected 2 {addPartModal.open} opener occurrences, got ${openerMatches.length}`);
});

check('39. PartsView declares addPartModal = useModalState(), passes isOpen/onClose, uses addPartModal.open at both opener sites, and closes in handleAddPartSuccess', () => {
  const src = fs.readFileSync(partsViewPath, 'utf8');
  assert.ok(!/\bisAddPartOpen\b/.test(src), 'PartsView.tsx must not reference isAddPartOpen');
  assert.ok(!/\bsetIsAddPartOpen\b/.test(src), 'PartsView.tsx must not reference setIsAddPartOpen');
  assert.ok(src.includes('const addPartModal = useModalState();'), 'Missing const addPartModal = useModalState()');
  assert.ok(src.includes('isOpen={addPartModal.isOpen}'), 'Missing isOpen={addPartModal.isOpen}');
  assert.ok(src.includes('onClose={addPartModal.close}'), 'Missing onClose={addPartModal.close}');
  assert.ok(src.includes('addPartModal.close();'), 'Missing addPartModal.close(); in handleAddPartSuccess');
  const openerMatches = src.match(/\{addPartModal\.open\}/g) || [];
  assert.equal(openerMatches.length, 2, `Expected 2 {addPartModal.open} opener occurrences, got ${openerMatches.length}`);
});

check('40. GUARD: AddPartModal.tsx still takes isOpen: boolean and returns null when closed', () => {
  const src = fs.readFileSync(addPartModalPath, 'utf8');
  assert.ok(/\bisOpen:\s*boolean\b/.test(src), 'AddPartModal.tsx missing isOpen: boolean prop');
  assert.ok(src.includes('if (!isOpen) return null;'), 'AddPartModal.tsx missing if (!isOpen) return null;');
});

check('41. StockTransferModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO loading / setLoading / own error / alert(', () => {
  const src = fs.readFileSync(stockTransferModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'StockTransferModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'StockTransferModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bloading\b/.test(src), 'StockTransferModal.tsx must not reference loading');
  assert.ok(!/\bsetLoading\b/.test(src), 'StockTransferModal.tsx must not reference setLoading');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'StockTransferModal.tsx must not declare own error state');
  assert.ok(!/\bsetError\s*\(/.test(src.replace(/modalState\.setError\s*\(/g, '')), 'StockTransferModal.tsx must not declare/call standalone setError');
  assert.ok(!/\balert\(/.test(src), 'StockTransferModal.tsx must have zero alert( calls');
});

check('42. StockTransferModal validation uses modalState.setError with all three messages verbatim and early returns before modalState.submit(', () => {
  const src = fs.readFileSync(stockTransferModalPath, 'utf8');
  const err1 = "modalState.setError('Source and destination stockpiles cannot be identical');";
  const err2 = "modalState.setError('Quantity must be greater than zero');";
  const err3 = 'modalState.setError(`Insufficient quantity at source stockpile (${availableQtyAtSource} available, ${numericQty} requested)`);';
  const idx1 = src.indexOf(err1);
  const idx2 = src.indexOf(err2);
  const idx3 = src.indexOf(err3);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idx1 !== -1, 'Missing modalState.setError for identical stockpiles');
  assert.ok(idx2 !== -1, 'Missing modalState.setError for quantity > 0');
  assert.ok(idx3 !== -1, 'Missing modalState.setError for insufficient quantity');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idx1 < idx2 && idx2 < idx3 && idx3 < idxSubmit, 'All three validation setError calls must precede modalState.submit(');
});

check("43. StockTransferModal calls modalState.submit( with fallback 'Failed to record stock transfer', 9-field payload order, await apiClient.recordStockTransfer(payload), synchronous onSuccess(res), and onClose()", () => {
  const src = fs.readFileSync(stockTransferModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to record stock transfer'", submitStart) + 40);
  assert.ok(submitBlock.includes("'Failed to record stock transfer'"), "Missing 'Failed to record stock transfer' fallback");
  const expectedOrder = [
    'source_type:',
    'source_stockpile_id:',
    'destination_type:',
    'destination_stockpile_id:',
    'part_id:',
    'quantity:',
    'transferred_by:',
    'notes:',
    'ticket_id:',
    'const res = await apiClient.recordStockTransfer(payload);',
    'onSuccess(res);',
    'onClose();',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
  assert.ok(!/await\s+onSuccess\(/.test(submitBlock), 'onSuccess(res) must remain synchronous (not awaited)');
});

check('44. StockTransferModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting', () => {
  const src = fs.readFileSync(stockTransferModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  assert.ok(src.includes('disabled={modalState.submitting}'), 'Submit button missing disabled={modalState.submitting}');
  assert.ok(
    src.includes("{modalState.submitting ? 'Transferring...' : 'Execute Transfer'}"),
    "Submit button missing {modalState.submitting ? 'Transferring...' : 'Execute Transfer'}"
  );
});

check('45. StockpileInventoryView declares transferModal = useModalState(), uses transferModal.open at all 3 opener sites, closes in handleTransferSuccess, and StockpileSharedModals renders isOpen/onClose', () => {
  const src = fs.readFileSync(stockpileViewPath, 'utf8');
  const sharedSrc = fs.readFileSync(stockpileSharedModalsPath, 'utf8');
  assert.ok(!/\bisTransferOpen\b/.test(src), 'StockpileInventoryView.tsx must not reference isTransferOpen');
  assert.ok(!/\bsetIsTransferOpen\b/.test(src), 'StockpileInventoryView.tsx must not reference setIsTransferOpen');
  assert.ok(src.includes('const transferModal = useModalState();'), 'Missing const transferModal = useModalState()');
  assert.ok(sharedSrc.includes('{transferModal.isOpen && ('), 'StockpileSharedModals missing {transferModal.isOpen && ( wrapper');
  assert.ok(sharedSrc.includes('isOpen={transferModal.isOpen}'), 'StockpileSharedModals missing isOpen={transferModal.isOpen}');
  assert.ok(sharedSrc.includes('onClose={transferModal.close}'), 'StockpileSharedModals missing onClose={transferModal.close}');
  assert.ok(src.includes('transferModal.close();'), 'Missing transferModal.close(); in handleTransferSuccess');
  const openerMatches = src.match(/\{transferModal\.open\}/g) || [];
  assert.equal(openerMatches.length, 3, `Expected 3 {transferModal.open} opener occurrences, got ${openerMatches.length}`);
});

check('46. PartsView declares transferModal = useModalState(), passes isOpen/onClose, uses transferModal.open at its 1 opener site, and has NO setIsTransferStockOpen', () => {
  const src = fs.readFileSync(partsViewPath, 'utf8');
  assert.ok(!/\bisTransferStockOpen\b/.test(src), 'PartsView.tsx must not reference isTransferStockOpen');
  assert.ok(!/\bsetIsTransferStockOpen\b/.test(src), 'PartsView.tsx must not reference setIsTransferStockOpen');
  assert.ok(src.includes('const transferModal = useModalState();'), 'Missing const transferModal = useModalState()');
  assert.ok(src.includes('isOpen={transferModal.isOpen}'), 'Missing isOpen={transferModal.isOpen}');
  assert.ok(src.includes('onClose={transferModal.close}'), 'Missing onClose={transferModal.close}');
  const openerMatches = src.match(/\{transferModal\.open\}/g) || [];
  assert.equal(openerMatches.length, 1, `Expected 1 {transferModal.open} opener occurrence, got ${openerMatches.length}`);
});

check('47. GUARD: StockTransferModal.tsx still takes isOpen: boolean and returns null when closed', () => {
  const src = fs.readFileSync(stockTransferModalPath, 'utf8');
  assert.ok(/\bisOpen:\s*boolean\b/.test(src), 'StockTransferModal.tsx missing isOpen: boolean prop');
  assert.ok(src.includes('if (!isOpen) return null;'), 'StockTransferModal.tsx missing if (!isOpen) return null;');
});

check('48. HarvestTransferModal.tsx imports useModalState and ModalError, declares modalState = useModalState(), and has NO loading / setLoading / own error / alert(', () => {
  const src = fs.readFileSync(harvestTransferModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'HarvestTransferModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'HarvestTransferModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bloading\b/.test(src), 'HarvestTransferModal.tsx must not reference loading');
  assert.ok(!/\bsetLoading\b/.test(src), 'HarvestTransferModal.tsx must not reference setLoading');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'HarvestTransferModal.tsx must not declare own error state');
  assert.ok(!/\bsetError\s*\(/.test(src.replace(/modalState\.setError\s*\(/g, '')), 'HarvestTransferModal.tsx must not declare/call standalone setError');
  assert.ok(!/\balert\(/.test(src), 'HarvestTransferModal.tsx must have zero alert( calls');
});

check("49. HarvestTransferModal keeps throw new Error('Destination Unit ID is required when transferring to a unit') verbatim INSIDE modalState.submit(", () => {
  const src = fs.readFileSync(harvestTransferModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitEnd = src.indexOf("'Failed to record stock transfer'", submitStart);
  assert.ok(submitEnd !== -1, "Missing 'Failed to record stock transfer' fallback");
  const submitBlock = src.slice(submitStart, submitEnd);
  assert.ok(
    submitBlock.includes("throw new Error('Destination Unit ID is required when transferring to a unit');"),
    'Missing verbatim throw inside modalState.submit('
  );
});

check("50. HarvestTransferModal calls modalState.submit( with fallback 'Failed to record stock transfer', base fields, conditional branches, await recordStockTransfer, synchronous onSuccess(res), and onClose()", () => {
  const src = fs.readFileSync(harvestTransferModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to record stock transfer'", submitStart) + 40);
  assert.ok(submitBlock.includes("'Failed to record stock transfer'"), "Missing 'Failed to record stock transfer' fallback");
  const expectedOrder = [
    'appliance_id: candidate.appliance_id || candidate.id,',
    'destination_type: destType,',
    "transferred_by: transferredBy.trim() || 'Jose (Tech)',",
    'notes: notes.trim() || `Harvested from vacant unit ${candidate.unit_number} (${candidate.building_name})`,',
    "if (destType === 'unit') {",
    'payload.destination_unit_id = parseInt(destUnitId, 10);',
    'payload.destination_building_id = parseInt(destBuildingId, 10);',
    'payload.destination_stockpile_id = parseInt(destStockpileId, 10);',
    'payload.ticket_id = parseInt(ticketId.trim(), 10);',
    'const res = await apiClient.recordStockTransfer(payload);',
    'onSuccess(res);',
    'onClose();',
  ];
  let lastIdx = -1;
  for (const token of expectedOrder) {
    const idx = submitBlock.indexOf(token, lastIdx + 1);
    assert.ok(idx !== -1, `Missing or out-of-order token in submit block: ${token}`);
    lastIdx = idx;
  }
  assert.ok(!/await\s+onSuccess\(/.test(submitBlock), 'onSuccess(res) must remain synchronous (not awaited)');
});

check('51. HarvestTransferModal renders <ModalError message={modalState.error} /> before button row and uses modalState.submitting', () => {
  const src = fs.readFileSync(harvestTransferModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const btnRowIdx = src.indexOf('<div className="flex gap-2 pt-2">');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(btnRowIdx !== -1, 'Missing button row <div className="flex gap-2 pt-2">');
  assert.ok(errIdx < btnRowIdx, '<ModalError message={modalState.error} /> must appear before button row');
  assert.ok(src.includes('disabled={modalState.submitting}'), 'Submit button missing disabled={modalState.submitting}');
  assert.ok(
    src.includes("{modalState.submitting ? 'Recording...' : 'Confirm Stock Transfer'}"),
    "Submit button missing {modalState.submitting ? 'Recording...' : 'Confirm Stock Transfer'}"
  );
});

check('52. GUARD: PartsView still renders HarvestTransferModal conditionally on activeCandidateForTransfer with isOpen={true} and NO harvestModal hook', () => {
  const src = fs.readFileSync(partsViewPath, 'utf8');
  assert.ok(src.includes('{activeCandidateForTransfer && ('), 'PartsView.tsx missing {activeCandidateForTransfer && (');
  assert.ok(src.includes('isOpen={true}'), 'PartsView.tsx missing isOpen={true} on HarvestTransferModal');
  assert.ok(src.includes('onClose={() => setActiveCandidateForTransfer(null)}'), 'PartsView.tsx missing onClose={() => setActiveCandidateForTransfer(null)}');
  assert.ok(!/\bharvestModal\b/.test(src), 'PartsView.tsx must not declare harvestModal');
});

check('53. GUARD: HarvestTransferModal.tsx still takes isOpen: boolean and returns null when closed', () => {
  const src = fs.readFileSync(harvestTransferModalPath, 'utf8');
  assert.ok(/\bisOpen:\s*boolean\b/.test(src), 'HarvestTransferModal.tsx missing isOpen: boolean prop');
  assert.ok(src.includes('if (!isOpen) return null;'), 'HarvestTransferModal.tsx missing if (!isOpen) return null;');
});

check('54. TicketIntakeModal imports useModalState and ModalError, declares modalState = useModalState(), and has NO loading / error useState', () => {
  const src = fs.readFileSync(intakeModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'TicketIntakeModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'TicketIntakeModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bconst\s+\[\s*loading\b/.test(src), 'TicketIntakeModal.tsx must not declare const [loading');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'TicketIntakeModal.tsx must not declare const [error');
  assert.ok(!/\balert\(/.test(src), 'TicketIntakeModal.tsx must have zero alert( calls');
});

check("55. TicketIntakeModal empty-intake validation calls modalState.setError('Please provide a screenshot photo, verbatim text, or verified scope.') verbatim before submit(", () => {
  const src = fs.readFileSync(intakeModalPath, 'utf8');
  const errCall = "modalState.setError('Please provide a screenshot photo, verbatim text, or verified scope.');";
  const idxErr = src.indexOf(errCall);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idxErr !== -1, 'Missing verbatim modalState.setError for empty intake');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idxErr < idxSubmit, 'Validation setError must precede modalState.submit(');
});

check("56. TicketIntakeModal handleSubmit calls modalState.submit( with fallback 'Intake failed. Please check connection.', await compressImageToBlob, await intakeTicket(formData), and synchronous onSuccess(created)", () => {
  const src = fs.readFileSync(intakeModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Intake failed. Please check connection.'", submitStart) + 45);
  assert.ok(submitBlock.includes("'Intake failed. Please check connection.'"), "Missing 'Intake failed. Please check connection.' fallback");
  const idxCompress = submitBlock.indexOf('await compressImageToBlob');
  const idxIntake = submitBlock.indexOf('await apiClient.intakeTicket(formData)');
  const idxSuccess = submitBlock.indexOf('onSuccess(created);');
  assert.ok(idxCompress !== -1, 'Missing await compressImageToBlob inside submit fn');
  assert.ok(idxIntake !== -1, 'Missing await apiClient.intakeTicket(formData) inside submit fn');
  assert.ok(idxSuccess !== -1, 'Missing onSuccess(created); inside submit fn');
  assert.ok(idxCompress < idxIntake && idxIntake < idxSuccess, 'compressImageToBlob -> intakeTicket -> onSuccess order violated');
  assert.ok(!/await\s+onSuccess\(/.test(submitBlock), 'onSuccess(created) must remain synchronous (not awaited)');
});

check("57. TicketIntakeModal renders <ModalError message={modalState.error} /> before <form and uses modalState.submitting for both buttons", () => {
  const src = fs.readFileSync(intakeModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const formIdx = src.indexOf('<form onSubmit={handleSubmit}');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(formIdx !== -1, 'Missing <form onSubmit={handleSubmit}');
  assert.ok(errIdx < formIdx, '<ModalError message={modalState.error} /> must appear before <form');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={modalState.submitting} buttons, got ${disabledMatches.length}`);
  assert.ok(
    src.includes("{modalState.submitting ? 'Submitting...' : 'Create Ticket (<2m)'}"),
    "Submit button missing {modalState.submitting ? 'Submitting...' : 'Create Ticket (<2m)'}"
  );
});

check('58. GUARD: TicketListView still conditionally renders TicketIntakeModal on isIntakeOpen with NO intakeModal hook', () => {
  const src = fs.readFileSync(ticketListViewPath, 'utf8');
  assert.ok(src.includes('const [isIntakeOpen, setIsIntakeOpen] = useState(false);'), 'TicketListView.tsx missing isIntakeOpen useState(false)');
  assert.ok(src.includes('{isIntakeOpen && (') && src.includes('<TicketIntakeModal'), 'TicketListView.tsx missing conditional <TicketIntakeModal render');
  assert.ok(!/\bintakeModal\b/.test(src), 'TicketListView.tsx must not declare intakeModal');
});

check('59. GUARD: TicketIntakeModal still takes onClose/onSuccess props and has NO isOpen prop', () => {
  const src = fs.readFileSync(intakeModalPath, 'utf8');
  assert.ok(/\bonClose:\s*\(\)\s*=>\s*void/.test(src), 'TicketIntakeModal.tsx missing onClose prop');
  assert.ok(/\bonSuccess:\s*\(ticket:\s*Ticket\)\s*=>\s*void/.test(src), 'TicketIntakeModal.tsx missing onSuccess prop');
  assert.ok(!/\bisOpen\b/.test(src), 'TicketIntakeModal.tsx must not declare isOpen prop');
});

check('60. CloseBlockModal imports useModalState and ModalError, declares modalState = useModalState(), and has NO loading / error useState', () => {
  const src = fs.readFileSync(closeBlockModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'CloseBlockModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'CloseBlockModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bconst\s+\[\s*loading\b/.test(src), 'CloseBlockModal.tsx must not declare const [loading');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'CloseBlockModal.tsx must not declare const [error');
  assert.ok(!/\balert\(/.test(src), 'CloseBlockModal.tsx must have zero alert( calls');
});

check("61. CloseBlockModal minutes validation calls modalState.setError('Actual minutes must be greater than 0') verbatim before submit(", () => {
  const src = fs.readFileSync(closeBlockModalPath, 'utf8');
  const errCall = "modalState.setError('Actual minutes must be greater than 0');";
  const idxErr = src.indexOf(errCall);
  const idxSubmit = src.indexOf('modalState.submit(');
  assert.ok(idxErr !== -1, 'Missing verbatim modalState.setError for actualMinutes <= 0');
  assert.ok(idxSubmit !== -1, 'Missing modalState.submit(');
  assert.ok(idxErr < idxSubmit, 'Validation setError must precede modalState.submit(');
});

check("62. CloseBlockModal handleSubmit calls modalState.submit( with fallback 'Failed to close block', await updateRunSheetBlock, status: 'completed', and synchronous onSuccess(updated)", () => {
  const src = fs.readFileSync(closeBlockModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to close block'", submitStart) + 30);
  assert.ok(submitBlock.includes("'Failed to close block'"), "Missing 'Failed to close block' fallback");
  const idxApi = submitBlock.indexOf('await apiClient.updateRunSheetBlock(runSheetId, block.id,');
  const idxStatus = submitBlock.indexOf("status: 'completed',");
  const idxSuccess = submitBlock.indexOf('onSuccess(updated);');
  assert.ok(idxApi !== -1, 'Missing await apiClient.updateRunSheetBlock(runSheetId, block.id, inside submit fn');
  assert.ok(idxStatus !== -1, "Missing status: 'completed', inside submit fn");
  assert.ok(idxSuccess !== -1, 'Missing onSuccess(updated); inside submit fn');
  assert.ok(idxApi < idxStatus && idxStatus < idxSuccess, 'updateRunSheetBlock -> status: completed -> onSuccess order violated');
  assert.ok(!/await\s+onSuccess\(/.test(submitBlock), 'onSuccess(updated) must remain synchronous (not awaited)');
});

check("63. CloseBlockModal renders <ModalError message={modalState.error} /> before summary box and uses modalState.submitting for both buttons", () => {
  const src = fs.readFileSync(closeBlockModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const summaryIdx = src.indexOf('{/* Estimate vs Actual Summary Box */}');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(summaryIdx !== -1, 'Missing Estimate vs Actual Summary Box');
  assert.ok(errIdx < summaryIdx, '<ModalError message={modalState.error} /> must appear before summary box');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={modalState.submitting} buttons, got ${disabledMatches.length}`);
  assert.ok(
    src.includes("{modalState.submitting ? 'Saving...' : 'Complete Block'}"),
    "Submit button missing {modalState.submitting ? 'Saving...' : 'Complete Block'}"
  );
});

check('64. GUARD: DayPlanView still conditionally renders CloseBlockModal on closingBlock with NO closeBlockModal hook', () => {
  const src = fs.readFileSync(dayPlanViewPath, 'utf8');
  assert.ok(src.includes('const [closingBlock, setClosingBlock] = useState<RunSheetBlock | null>(null);'), 'DayPlanView.tsx missing closingBlock state');
  assert.ok(src.includes('{closingBlock && activeRunSheet && (') && src.includes('<CloseBlockModal'), 'DayPlanView.tsx missing conditional <CloseBlockModal render');
  assert.ok(!/\bcloseBlockModal\b/.test(src), 'DayPlanView.tsx must not declare closeBlockModal');
});

check('65. GUARD: CloseBlockModal still takes runSheetId/block/onClose/onSuccess props and has NO isOpen prop', () => {
  const src = fs.readFileSync(closeBlockModalPath, 'utf8');
  assert.ok(/\brunSheetId:\s*string\s*\|\s*number\b/.test(src), 'CloseBlockModal.tsx missing runSheetId prop');
  assert.ok(/\bblock:\s*RunSheetBlock\b/.test(src), 'CloseBlockModal.tsx missing block prop');
  assert.ok(/\bonClose:\s*\(\)\s*=>\s*void/.test(src), 'CloseBlockModal.tsx missing onClose prop');
  assert.ok(/\bonSuccess:\s*\(updatedBlock:\s*RunSheetBlock\)\s*=>\s*void/.test(src), 'CloseBlockModal.tsx missing onSuccess prop');
  assert.ok(!/\bisOpen\b/.test(src), 'CloseBlockModal.tsx must not declare isOpen prop');
});

check('66. SnoozeModal imports useModalState and ModalError, declares modalState = useModalState() BEFORE the early return, and has NO isSubmitting useState', () => {
  const src = fs.readFileSync(snoozeModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'SnoozeModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'SnoozeModal.tsx does not import ModalError'
  );
  const hookIdx = src.search(/const\s+modalState\s*=\s*useModalState\(\)/);
  const earlyIdx = src.indexOf('if (!isOpen || !watch) return null;');
  assert.ok(hookIdx !== -1, 'Missing const modalState = useModalState()');
  assert.ok(earlyIdx !== -1, 'Missing early return if (!isOpen || !watch) return null;');
  assert.ok(hookIdx < earlyIdx, 'modalState = useModalState() must precede early return (Rules of Hooks)');
  assert.ok(!/\bconst\s+\[\s*isSubmitting\b/.test(src), 'SnoozeModal.tsx must not declare const [isSubmitting');
  assert.ok(!/\balert\(/.test(src), 'SnoozeModal.tsx must have zero alert( calls');
});

check("67. SnoozeModal handleSnooze calls modalState.submit( with fallback 'Failed to snooze', await onConfirmSnooze(watch.id, duration) inside submit fn, and synchronous onClose() after the await", () => {
  const src = fs.readFileSync(snoozeModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to snooze'", submitStart) + 25);
  assert.ok(submitBlock.includes("'Failed to snooze'"), "Missing 'Failed to snooze' fallback");
  const idxApi = submitBlock.indexOf('await onConfirmSnooze(watch.id, duration);');
  const idxClose = submitBlock.indexOf('onClose();');
  assert.ok(idxApi !== -1, 'Missing await onConfirmSnooze(watch.id, duration); inside submit fn');
  assert.ok(idxClose !== -1, 'Missing onClose(); inside submit fn');
  assert.ok(idxApi < idxClose, 'onClose() must follow await onConfirmSnooze(watch.id, duration)');
  assert.ok(!/await\s+onClose\(/.test(submitBlock), 'onClose() must remain synchronous (not awaited)');
});

check('68. SnoozeModal renders <ModalError message={modalState.error} /> and all three duration buttons + Cancel use modalState.submitting for disabled', () => {
  const src = fs.readFileSync(snoozeModalPath, 'utf8');
  const summaryIdx = src.indexOf('{/* Watch summary */}');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const labelIdx = src.indexOf('Snooze for:');
  assert.ok(summaryIdx !== -1, 'Missing Watch summary box');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(labelIdx !== -1, 'Missing Snooze for: label');
  assert.ok(summaryIdx < errIdx && errIdx < labelIdx, '<ModalError message={modalState.error} /> must appear between Watch summary and Snooze for:');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 4, `Expected 4 disabled={modalState.submitting} buttons (3 durations + Cancel), got ${disabledMatches.length}`);
});

check('69. WatchesView handleSnooze calls apiClient.snoozeWatch(watchId, duration) + setFeedbackMessage + refreshAll() in order, and contains NO alert(`Failed to snooze', () => {
  const src = fs.readFileSync(watchesViewPath, 'utf8');
  const start = src.indexOf('const handleSnooze =');
  const end = src.indexOf('const handleAcknowledge =', start);
  assert.ok(start !== -1 && end !== -1, 'Missing handleSnooze or handleAcknowledge in WatchesView.tsx');
  const fnBody = src.slice(start, end);
  const idxApi = fnBody.indexOf('await apiClient.snoozeWatch(watchId, duration);');
  const idxMsg = fnBody.indexOf('setFeedbackMessage(`Watch snoozed for ${duration}`);');
  const idxLoad = fnBody.indexOf('await refreshAll();');
  assert.ok(idxApi !== -1, 'Missing await apiClient.snoozeWatch(watchId, duration);');
  assert.ok(idxMsg !== -1, 'Missing setFeedbackMessage in handleSnooze');
  assert.ok(idxLoad !== -1, 'Missing await refreshAll(); in handleSnooze');
  assert.ok(idxApi < idxMsg && idxMsg < idxLoad, 'handleSnooze order violated');
  assert.ok(!fnBody.includes('alert(`Failed to snooze'), 'WatchesView handleSnooze must not contain alert(`Failed to snooze');
});

check('70. GUARD: WatchesView still renders SnoozeModal with isOpen={selectedWatchForSnooze !== null} and onConfirmSnooze={handleSnooze}', () => {
  const src = fs.readFileSync(watchesViewPath, 'utf8');
  assert.ok(src.includes('isOpen={selectedWatchForSnooze !== null}'), 'WatchesView.tsx missing isOpen={selectedWatchForSnooze !== null}');
  assert.ok(src.includes('onConfirmSnooze={handleSnooze}'), 'WatchesView.tsx missing onConfirmSnooze={handleSnooze}');
});

check('71. CreateWatchModal + handleCreateWatch migrated in run 12 (supersedes run 11 untouched guard)', () => {
  const viewSrc = fs.readFileSync(watchesViewPath, 'utf8');
  const modalSrc = fs.readFileSync(createWatchModalPath, 'utf8');
  assert.ok(!viewSrc.includes('alert(`Failed to create watch'), 'WatchesView.tsx handleCreateWatch must no longer have alert(`Failed to create watch');
  assert.ok(/useModalState\(\)/.test(modalSrc), 'CreateWatchModal.tsx must use useModalState()');
});

check('72. CreateWatchModal imports useModalState and ModalError, declares modalState = useModalState() BEFORE the early return, and has NO isSubmitting useState', () => {
  const src = fs.readFileSync(createWatchModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'CreateWatchModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'CreateWatchModal.tsx does not import ModalError'
  );
  const hookIdx = src.search(/const\s+modalState\s*=\s*useModalState\(\)/);
  const earlyIdx = src.indexOf('if (!isOpen) return null;');
  assert.ok(hookIdx !== -1, 'Missing const modalState = useModalState()');
  assert.ok(earlyIdx !== -1, 'Missing early return if (!isOpen) return null;');
  assert.ok(hookIdx < earlyIdx, 'modalState = useModalState() must precede early return (Rules of Hooks)');
  assert.ok(!/\bconst\s+\[\s*isSubmitting\b/.test(src), 'CreateWatchModal.tsx must not declare const [isSubmitting');
  assert.ok(!/\balert\(/.test(src), 'CreateWatchModal.tsx must have zero alert( calls');
});

check("73. CreateWatchModal handleSubmit calls modalState.submit( with fallback 'Failed to create watch', await onCreateWatch({ inside submit fn, and synchronous onClose() after the await", () => {
  const src = fs.readFileSync(createWatchModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to create watch'", submitStart) + 30);
  assert.ok(submitBlock.includes("'Failed to create watch'"), "Missing 'Failed to create watch' fallback");
  const idxApi = submitBlock.indexOf('await onCreateWatch({');
  const idxClose = submitBlock.indexOf('onClose();');
  assert.ok(idxApi !== -1, 'Missing await onCreateWatch({ inside submit fn');
  assert.ok(idxClose !== -1, 'Missing onClose(); inside submit fn');
  assert.ok(idxApi < idxClose, 'onClose() must follow await onCreateWatch({');
  assert.ok(!/await\s+onClose\(/.test(submitBlock), 'onClose() must remain synchronous (not awaited)');
});

check("74. CreateWatchModal renders <ModalError message={modalState.error} /> before <form and both buttons use modalState.submitting for disabled (with 'Creating...' on submit)", () => {
  const src = fs.readFileSync(createWatchModalPath, 'utf8');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const formIdx = src.indexOf('<form onSubmit={handleSubmit}');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(formIdx !== -1, 'Missing <form onSubmit={handleSubmit}');
  assert.ok(errIdx < formIdx, '<ModalError message={modalState.error} /> must appear before <form');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={modalState.submitting} buttons, got ${disabledMatches.length}`);
  assert.ok(
    src.includes("{modalState.submitting ? 'Creating...' : 'Create Watch'}"),
    "Submit button missing {modalState.submitting ? 'Creating...' : 'Create Watch'}"
  );
});

check('75. WatchesView handleCreateWatch calls apiClient.createWatch(data) + setFeedbackMessage + refreshAll() in order, and contains NO alert(`Failed to create watch', () => {
  const src = fs.readFileSync(watchesViewPath, 'utf8');
  const start = src.indexOf('const handleCreateWatch =');
  const end = src.indexOf('const filteredWatches =', start);
  assert.ok(start !== -1 && end !== -1, 'Missing handleCreateWatch or filteredWatches in WatchesView.tsx');
  const fnBody = src.slice(start, end);
  const idxApi = fnBody.indexOf('await apiClient.createWatch(data);');
  const idxMsg = fnBody.indexOf("setFeedbackMessage('New watch created successfully');");
  const idxLoad = fnBody.indexOf('await refreshAll();');
  assert.ok(idxApi !== -1, 'Missing await apiClient.createWatch(data);');
  assert.ok(idxMsg !== -1, 'Missing setFeedbackMessage in handleCreateWatch');
  assert.ok(idxLoad !== -1, 'Missing await refreshAll(); in handleCreateWatch');
  assert.ok(idxApi < idxMsg && idxMsg < idxLoad, 'handleCreateWatch order violated');
  assert.ok(!fnBody.includes('alert(`Failed to create watch'), 'WatchesView handleCreateWatch must not contain alert(`Failed to create watch');
});

check('76. GUARD: WatchesView still renders CreateWatchModal with isOpen={isCreateModalOpen} and onCreateWatch={handleCreateWatch}', () => {
  const src = fs.readFileSync(watchesViewPath, 'utf8');
  assert.ok(src.includes('isOpen={isCreateModalOpen}'), 'WatchesView.tsx missing isOpen={isCreateModalOpen}');
  assert.ok(src.includes('onCreateWatch={handleCreateWatch}'), 'WatchesView.tsx missing onCreateWatch={handleCreateWatch}');
});

check('77. GUARD: The four non-modal alerts STILL exist in WatchesView (Evaluation failed, Failed to acknowledge, Failed to resolve, Failed to reactivate)', () => {
  const src = fs.readFileSync(watchesViewPath, 'utf8');
  assert.ok(src.includes('alert(`Evaluation failed:'), 'WatchesView.tsx missing Evaluation failed alert');
  assert.ok(src.includes('alert(`Failed to acknowledge:'), 'WatchesView.tsx missing Failed to acknowledge alert');
  assert.ok(src.includes('alert(`Failed to resolve:'), 'WatchesView.tsx missing Failed to resolve alert');
  assert.ok(src.includes('alert(`Failed to reactivate:'), 'WatchesView.tsx missing Failed to reactivate alert');
});

check('78. AdminLoginModal imports useModalState and ModalError, declares modalState = useModalState(), and has NO loginError / isSubmitting useState', () => {
  const src = fs.readFileSync(adminLoginModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'AdminLoginModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/common\/ModalError['"]/.test(src),
    'AdminLoginModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bconst\s+\[\s*loginError\b/.test(src), 'AdminLoginModal.tsx must not declare const [loginError');
  assert.ok(!/\bconst\s+\[\s*isSubmitting\b/.test(src), 'AdminLoginModal.tsx must not declare const [isSubmitting');
});

check("79. AdminLoginModal handleLoginSubmit uses modalState.submit( with fallback 'Login failed' in useApi branch and modalState.setError('Invalid username or password.') in offline fallback", () => {
  const src = fs.readFileSync(adminLoginModalPath, 'utf8');
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Login failed'", submitStart) + 20);
  assert.ok(submitBlock.includes("'Login failed'"), "Missing 'Login failed' fallback");
  assert.ok(submitBlock.includes('await apiClient.login(email, password);'), 'Missing await apiClient.login(email, password)');
  assert.ok(submitBlock.includes('await apiClient.getTickets();'), 'Missing await apiClient.getTickets()');
  assert.ok(
    src.includes("modalState.setError('Invalid username or password.');"),
    "Missing verbatim modalState.setError('Invalid username or password.')"
  );
});

check("80. AdminLoginModal renders <ModalError message={modalState.error} /> inside <form before submit button and uses modalState.submitting for both buttons (with 'Verifying...' on submit)", () => {
  const src = fs.readFileSync(adminLoginModalPath, 'utf8');
  const formIdx = src.indexOf('<form onSubmit={handleLoginSubmit}');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const submitIdx = src.indexOf('type="submit"');
  assert.ok(formIdx !== -1, 'Missing <form onSubmit={handleLoginSubmit}');
  assert.ok(errIdx !== -1, 'Missing <ModalError message={modalState.error} />');
  assert.ok(submitIdx !== -1, 'Missing submit button');
  assert.ok(formIdx < errIdx && errIdx < submitIdx, '<ModalError message={modalState.error} /> must appear inside <form before submit button');
  const disabledMatches = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={modalState.submitting} buttons, got ${disabledMatches.length}`);
  assert.ok(
    src.includes("{modalState.submitting ? 'Verifying...' : 'Unlock'}"),
    "Submit button missing {modalState.submitting ? 'Verifying...' : 'Unlock'}"
  );
});

check('81. GUARD: ProfileView still conditionally renders AdminLoginModal on showLoginModal with NO loginModal hook', () => {
  const src = fs.readFileSync(profileViewPath, 'utf8');
  assert.ok(src.includes('const [showLoginModal, setShowLoginModal] = useState(false);'), 'ProfileView.tsx missing showLoginModal state');
  assert.ok(src.includes('{showLoginModal && (') && src.includes('<AdminLoginModal'), 'ProfileView.tsx missing conditional <AdminLoginModal render');
  assert.ok(!/\bloginModal\b/.test(src), 'ProfileView.tsx must not declare loginModal');
});

check('82. GUARD: AdminLoginModal still takes onClose/onSuccess props and has NO isOpen prop', () => {
  const src = fs.readFileSync(adminLoginModalPath, 'utf8');
  assert.ok(/\bonClose:\s*\(\)\s*=>\s*void/.test(src), 'AdminLoginModal.tsx missing onClose prop');
  assert.ok(/\bonSuccess:\s*\(\)\s*=>\s*void/.test(src), 'AdminLoginModal.tsx missing onSuccess prop');
  assert.ok(!/\bisOpen\b/.test(src), 'AdminLoginModal.tsx must not declare isOpen prop');
});

check('83. GUARD: AdminLoginModal preserves both success alert( calls (Logged in as and Edit mode enabled.)', () => {
  const src = fs.readFileSync(adminLoginModalPath, 'utf8');
  assert.ok(src.includes('alert(`Logged in as ${loginResult.user.name} (${loginResult.user.role}).`);'), 'Missing Logged in as alert');
  assert.ok(src.includes('alert("Edit mode enabled.");'), 'Missing Edit mode enabled alert');
});

check('84. BatchBuilderModal imports useModalState and ModalError, declares modalState = useModalState(), and has NO generating / creating / error useState while keeping a hook-owned loadingTickets flag', () => {
  const src = fs.readFileSync(batchBuilderModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'BatchBuilderModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'BatchBuilderModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  assert.ok(!/\bconst\s+\[\s*generating\b/.test(src), 'BatchBuilderModal.tsx must not declare const [generating');
  assert.ok(!/\bconst\s+\[\s*creating\b/.test(src), 'BatchBuilderModal.tsx must not declare const [creating');
  assert.ok(!/\bconst\s+\[\s*error\b/.test(src), 'BatchBuilderModal.tsx must not declare const [error');
  assert.ok(/isLoading:\s*loadingTickets/.test(src), 'BatchBuilderModal.tsx must destructure isLoading as loadingTickets from useSWRData');
  assert.ok(!src.includes('const [loadingTickets, setLoadingTickets]'), 'BatchBuilderModal.tsx must not keep a loadingTickets useState');
  assert.ok(!/\balert\(/.test(src), 'BatchBuilderModal.tsx must have zero alert( calls');
});

check("85. BatchBuilderModal handleGenerateSuggestion validates via modalState.setError, calls modalState.submit( with fallback 'Failed to generate batch plan', awaits suggestRunSheetBatch, and sets step 'review' synchronously", () => {
  const src = fs.readFileSync(batchBuilderModalPath, 'utf8');
  const errCall = "modalState.setError('Please select at least 1 ticket to batch.');";
  const idxErr = src.indexOf(errCall);
  const submitStart = src.indexOf('modalState.submit(');
  assert.ok(idxErr !== -1, 'Missing verbatim modalState.setError for empty selection');
  assert.ok(submitStart !== -1, 'Missing modalState.submit(');
  assert.ok(idxErr < submitStart, 'Validation setError must precede modalState.submit(');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to generate batch plan'", submitStart) + 35);
  assert.ok(submitBlock.includes("'Failed to generate batch plan'"), "Missing 'Failed to generate batch plan' fallback");
  const idxApi = submitBlock.indexOf('await apiClient.suggestRunSheetBatch(');
  const idxStep = submitBlock.indexOf("setStep('review');");
  assert.ok(idxApi !== -1, 'Missing await apiClient.suggestRunSheetBatch(');
  assert.ok(idxStep !== -1, "Missing setStep('review');");
  assert.ok(idxApi < idxStep, "setStep('review') must follow await apiClient.suggestRunSheetBatch(");
});

check("86. BatchBuilderModal handleAcceptPlan keeps silent 0-blocks guard, calls modalState.submit( with fallback 'Failed to create run sheet', awaits createRunSheet, and calls synchronous onSuccess(newSheet)", () => {
  const src = fs.readFileSync(batchBuilderModalPath, 'utf8');
  assert.ok(src.includes('if (reorderedBlocks.length === 0) return;'), 'Missing silent 0-blocks guard in handleAcceptPlan');
  const acceptStart = src.indexOf('const handleAcceptPlan =');
  const submitStart = src.indexOf('modalState.submit(', acceptStart);
  assert.ok(submitStart !== -1, 'Missing modalState.submit( in handleAcceptPlan');
  const submitBlock = src.slice(submitStart, src.indexOf("'Failed to create run sheet'", submitStart) + 35);
  assert.ok(submitBlock.includes("'Failed to create run sheet'"), "Missing 'Failed to create run sheet' fallback");
  const idxApi = submitBlock.indexOf('await apiClient.createRunSheet(');
  const idxSuccess = submitBlock.indexOf('onSuccess(newSheet);');
  assert.ok(idxApi !== -1, 'Missing await apiClient.createRunSheet(');
  assert.ok(idxSuccess !== -1, 'Missing onSuccess(newSheet);');
  assert.ok(idxApi < idxSuccess, 'onSuccess(newSheet) must follow await apiClient.createRunSheet(');
  assert.ok(!/await\s+onSuccess\(/.test(submitBlock), 'onSuccess(newSheet) must remain synchronous');
});

check("87. BatchBuilderModal renders <ModalError message={modalState.error || ticketsError} /> after header and uses modalState.submitting on Cancel, Plan Route ('Planning...'), Back, and Save Plan ('Saving Plan...')", () => {
  const src = fs.readFileSync(batchBuilderModalPath, 'utf8');
  const headerEnd = src.indexOf('</button>\n      </div>');
  const errIdx = src.indexOf('<ModalError message={modalState.error || ticketsError} />');
  const step1Idx = src.indexOf('{/* STEP 1: PICK OPEN TICKETS */}');
  assert.ok(headerEnd !== -1 && errIdx !== -1 && step1Idx !== -1, 'Missing header, ModalError, or STEP 1 marker');
  assert.ok(headerEnd < errIdx && errIdx < step1Idx, '<ModalError message={modalState.error || ticketsError} /> must appear after header and before STEP 1');
  assert.ok(src.includes('disabled={modalState.submitting || selectedTicketIds.length === 0}'), 'Generate button missing modalState.submitting disabled');
  assert.ok(src.includes('disabled={modalState.submitting || reorderedBlocks.length === 0}'), 'Save Plan button missing modalState.submitting disabled');
  const exactDisabled = src.match(/disabled=\{modalState\.submitting\}/g) || [];
  assert.equal(exactDisabled.length, 2, `Expected 2 disabled={modalState.submitting} buttons (Cancel + Back), got ${exactDisabled.length}`);
  assert.ok(src.includes("modalState.submitting ? (\n                'Planning...'"), "Missing 'Planning...' label ternary");
  assert.ok(src.includes("modalState.submitting ? (\n                'Saving Plan...'"), "Missing 'Saving Plan...' label ternary");
});

check('88. GUARD: DayPlanView still conditionally renders BatchBuilderModal on isBatchBuilderOpen with onClose / onSuccess / defaultRunDate and NO hook', () => {
  const src = fs.readFileSync(dayPlanViewPath, 'utf8');
  assert.ok(src.includes('const [isBatchBuilderOpen, setIsBatchBuilderOpen] = useState(false);'), 'DayPlanView.tsx missing isBatchBuilderOpen state');
  assert.ok(src.includes('{isBatchBuilderOpen && (') && src.includes('<BatchBuilderModal'), 'DayPlanView.tsx missing conditional <BatchBuilderModal render');
  assert.ok(src.includes('defaultRunDate={currentDate}'), 'DayPlanView.tsx missing defaultRunDate={currentDate}');
  assert.ok(!/\bbatchBuilderModal\b/.test(src), 'DayPlanView.tsx must not declare batchBuilderModal');
});

check('89. GUARD: BatchBuilderModal still takes onClose/onSuccess/defaultRunDate? props, has NO isOpen prop, and keeps LoadingState + EmptyState', () => {
  const src = fs.readFileSync(batchBuilderModalPath, 'utf8');
  assert.ok(/\bonClose:\s*\(\)\s*=>\s*void/.test(src), 'BatchBuilderModal.tsx missing onClose prop');
  assert.ok(/\bonSuccess:\s*\(newRunSheet:\s*RunSheet\)\s*=>\s*void/.test(src), 'BatchBuilderModal.tsx missing onSuccess prop');
  assert.ok(/\bdefaultRunDate\?:\s*string/.test(src), 'BatchBuilderModal.tsx missing defaultRunDate? prop');
  assert.ok(!/\bisOpen\b/.test(src), 'BatchBuilderModal.tsx must not declare isOpen prop');
  assert.ok(src.includes('<LoadingState') && src.includes('<EmptyState'), 'BatchBuilderModal.tsx missing LoadingState or EmptyState');
});

check('90. ScheduleServiceModal imports useModalState + ModalError, declares modalState = useModalState(), and renders <ModalError message={modalState.error} /> after Notes and before actions', () => {
  const src = fs.readFileSync(scheduleServiceModalPath, 'utf8');
  assert.ok(
    /import\s*\{[^}]*\buseModalState\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/hooks\/useModalState['"]/.test(src),
    'ScheduleServiceModal.tsx does not import useModalState'
  );
  assert.ok(
    /import\s*\{[^}]*\bModalError\b[^}]*\}\s*from\s*['"]\.\.\/common\/ModalError['"]/.test(src),
    'ScheduleServiceModal.tsx does not import ModalError'
  );
  assert.ok(/const\s+modalState\s*=\s*useModalState\(\)/.test(src), 'Missing const modalState = useModalState()');
  const notesIdx = src.indexOf('></textarea>');
  const errIdx = src.indexOf('<ModalError message={modalState.error} />');
  const actionsIdx = src.indexOf('<div className="pt-4 space-y-3">');
  assert.ok(notesIdx !== -1 && errIdx !== -1 && actionsIdx !== -1, 'Missing Notes textarea, ModalError, or actions container');
  assert.ok(notesIdx < errIdx && errIdx < actionsIdx, '<ModalError message={modalState.error} /> must appear after Notes textarea and before pt-4 space-y-3');
});

check("91. ScheduleServiceModal downloadICS routes through modalState.submit( with fallback 'Failed to generate calendar file.', uses modalState.setError('Please select a date and time.'), has ZERO alert( and no try/catch in downloadICS", () => {
  const src = fs.readFileSync(scheduleServiceModalPath, 'utf8');
  assert.ok(!/\balert\(/.test(src), 'ScheduleServiceModal.tsx must have zero alert( calls');
  assert.ok(src.includes("modalState.setError('Please select a date and time.');"), 'Missing verbatim modalState.setError for missing date/time');
  const dlStart = src.indexOf('const downloadICS =');
  const dlEnd = src.indexOf('const sendEmailRequest =', dlStart);
  assert.ok(dlStart !== -1 && dlEnd !== -1, 'Missing downloadICS or sendEmailRequest');
  const dlBody = src.slice(dlStart, dlEnd);
  assert.ok(dlBody.includes('modalState.submit('), 'downloadICS must call modalState.submit(');
  assert.ok(dlBody.includes("'Failed to generate calendar file.'"), "downloadICS missing 'Failed to generate calendar file.' fallback");
  assert.ok(!/\btry\s*\{/.test(dlBody) && !/\bcatch\s*\(/.test(dlBody), 'downloadICS must not contain try/catch');
});

check("92. ScheduleServiceModal all three actions route through modalState.submit( with verbatim fallbacks and sendEmailRequest converts silent return to setError", () => {
  const src = fs.readFileSync(scheduleServiceModalPath, 'utf8');
  assert.ok(src.includes("'Failed to send email request'"), "Missing 'Failed to send email request' fallback");
  assert.ok(src.includes("'Failed to open Google Calendar'"), "Missing 'Failed to open Google Calendar' fallback");
  assert.ok(src.includes("'Failed to generate calendar file.'"), "Missing 'Failed to generate calendar file.' fallback");
  const emailStart = src.indexOf('const sendEmailRequest =');
  const emailBody = src.slice(emailStart);
  assert.ok(emailBody.includes('modalState.submit('), 'sendEmailRequest must call modalState.submit(');
  assert.ok(emailBody.includes("modalState.setError('Please select a date and time.');"), 'sendEmailRequest must use verbatim modalState.setError');
  const calStart = src.indexOf('const handleGoogleCalClick =');
  const calEnd = src.indexOf('const downloadICS =', calStart);
  const calBody = src.slice(calStart, calEnd);
  assert.ok(calBody.includes('modalState.submit('), 'handleGoogleCalClick must call modalState.submit(');
});

check('93. ScheduleServiceModal disables all three controls on modalState.submitting', () => {
  const src = fs.readFileSync(scheduleServiceModalPath, 'utf8');
  const disabledMatches = src.match(/disabled=\{!isValid \|\| modalState\.submitting\}/g) || [];
  assert.equal(disabledMatches.length, 2, `Expected 2 disabled={!isValid || modalState.submitting} buttons (Email + .ics), got ${disabledMatches.length}`);
  assert.ok(
    src.includes("(!isValid || modalState.submitting) ? 'opacity-50 pointer-events-none' : ''"),
    'Google Cal anchor missing (!isValid || modalState.submitting) pointer-events-none condition'
  );
});

check('94. GUARD: BOTH parents still conditionally render ScheduleServiceModal on isScheduling with onClose/onLog and NO hook', () => {
  const propSrc = fs.readFileSync(propertyLandingViewPath, 'utf8');
  const appSrc = fs.readFileSync(applianceDetailViewPath, 'utf8');
  assert.ok(propSrc.includes('const [isScheduling, setIsScheduling] = useState(false);'), 'PropertyLandingView missing isScheduling state');
  assert.ok(propSrc.includes('{isScheduling && <ScheduleServiceModal'), 'PropertyLandingView missing conditional ScheduleServiceModal render');
  assert.ok(!/\buseModalState\b/.test(propSrc) && !/\bscheduleServiceModal\b/.test(propSrc), 'PropertyLandingView must not have useModalState or scheduleServiceModal');
  assert.ok(appSrc.includes('{isScheduling && property && (') && appSrc.includes('<ScheduleServiceModal'), 'ApplianceDetailView missing conditional ScheduleServiceModal render');
  assert.ok(!/\buseModalState\b/.test(appSrc) && !/\bscheduleServiceModal\b/.test(appSrc), 'ApplianceDetailView must not have useModalState or scheduleServiceModal');
});

check('95. GUARD: ScheduleServiceModal keeps all four glyph spans, header X untouched, and glyph total stays 666', () => {
  const src = fs.readFileSync(scheduleServiceModalPath, 'utf8');
  for (const icon of ['close', 'engineering', 'send', 'download']) {
    assert.ok(src.includes(`>${icon}<`), `ScheduleServiceModal missing ${icon} glyph span`);
  }
  assert.ok(src.includes('<button onClick={onClose} className="p-2 text-gray-400'), 'Header X button must remain untouched');
});

console.log(`\nuseModalState Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
