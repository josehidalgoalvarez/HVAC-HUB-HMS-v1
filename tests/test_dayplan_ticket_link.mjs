import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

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

const viewPath = path.resolve('components/runsheets/DayPlanView.tsx');
const src = fs.readFileSync(viewPath, 'utf8');

console.log('--- Day Plan Ticket Link Tests ---');

check('1. Linked chip falls back to Ticket #<id> and removes the old WO #<id> fallback', () => {
  assert.ok(
    src.includes('block.wo_number || `Ticket #${block.ticket_id}`'),
    'Missing honest Ticket #<id> fallback on linked block chip'
  );
  assert.ok(
    !src.includes('`WO #${block.ticket_id}`'),
    'Old WO #<id> fallback must be removed'
  );
});

check('2. Unlinked block renders a tappable Link ticket button instead of dead Site Task span', () => {
  assert.ok(
    src.includes('Link ticket'),
    'Unlinked block must render a Link ticket button'
  );
  assert.ok(
    !src.includes('>Site Task</span>'),
    'Dead Site Task span must be replaced'
  );
});

check('3. Link ticket modal uses existing Modal component and wires createTicket + updateRunSheetBlock with ticket_id and reason', () => {
  assert.ok(
    src.includes('apiClient.createTicket('),
    'Must call apiClient.createTicket'
  );
  assert.ok(
    /apiClient\.updateRunSheetBlock\([\s\S]*?ticket_id\s*:[\s\S]*?reason\s*:/.test(src),
    'Must call apiClient.updateRunSheetBlock with ticket_id and reason'
  );
});

check('4. Create ticket path prefills title, building_id, and unit_id from the block with empty optional wo_number', () => {
  assert.ok(src.includes('const trimmedTitle = linkTitle.trim() || linkingBlock.title;') && src.includes('title: trimmedTitle'), 'Must pass trimmed title from prefilled linkTitle state');
  assert.ok(src.includes('building_id: linkingBlock.building_id'), 'Must prefill building_id from linkingBlock');
  assert.ok(src.includes('unit_id: linkingBlock.unit_id'), 'Must prefill unit_id from linkingBlock');
  assert.ok(src.includes("useState('')") && src.includes('wo_number: linkWoNumber.trim() || null'), 'wo_number must default empty and send null when blank');
});

check('5. Existing ticket list loads via getTickets, supports search, and excludes closed/done/archived statuses', () => {
  assert.ok(src.includes('apiClient.getTickets('), 'Must load existing tickets via apiClient.getTickets');
  assert.ok(
    src.includes("'closed'") && src.includes("'done'") && src.includes("'archived'"),
    'Must exclude closed, done, and archived ticket statuses'
  );
});

check('6. Partial-failure honesty names the created ticket id if createTicket succeeds and block link PATCH fails', () => {
  assert.ok(
    /createdTicketId[\s\S]*?updateRunSheetBlock[\s\S]*?Ticket #\$\{createdTicketId\}|created\.id/.test(src),
    'Error path must explicitly name the created ticket id if link PATCH fails'
  );
});

check('7. Linked chip classes branch on block.wo_number with amber styling when absent', () => {
  assert.ok(
    /block\.wo_number\s*\?[\s\S]*?bg-primary\/10[\s\S]*?:[\s\S]*?bg-amber-100/.test(src),
    'Linked chip className must branch on block.wo_number with amber classes for no-WO tickets'
  );
});

check('8. No-WO chip carries title and aria-label saying "No Yardi WO number assigned"', () => {
  assert.ok(
    src.includes('No Yardi WO number assigned'),
    'No-WO chip must carry "No Yardi WO number assigned" for non-color-only clarity'
  );
  assert.ok(
    /title=\{block\.wo_number\s*\?/.test(src) && /aria-label=\{block\.wo_number\s*\?/.test(src),
    'Both title and aria-label should branch on block.wo_number'
  );
});

check('9. Completed footer renders an Edit time button gated on isCompleted', () => {
  assert.ok(
    /isCompleted[\s\S]*?Edit time/.test(src),
    'Completed footer must render an Edit time button gated on isCompleted'
  );
});

check('10. Edit-time save calls updateRunSheetBlock with actual_minutes and reason', () => {
  assert.ok(
    /apiClient\.updateRunSheetBlock\([\s\S]*?actual_minutes[\s\S]*?Edited in Day Plan/.test(src),
    'Edit-time save must call apiClient.updateRunSheetBlock with actual_minutes and reason "Edited in Day Plan"'
  );
});

check('11. Completed block footer wraps cleanly on narrow screens with nowrap Est/Act and action buttons', () => {
  const footerIdx = src.indexOf('{/* Footer / Actions */}');
  assert.ok(footerIdx !== -1, 'Missing Footer / Actions comment');
  const footerEnd = src.indexOf('</PullToRefresh>', footerIdx);
  const footerBlock = src.slice(footerIdx, footerEnd !== -1 ? footerEnd : footerIdx + 6000);
  assert.ok(/flex flex-wrap items-center justify-between gap-2/.test(footerBlock), 'Footer container must use flex-wrap');
  assert.ok(/bg-emerald-600 text-white font-bold flex items-center gap-1 shadow-2xs shrink-0 whitespace-nowrap/.test(footerBlock), 'Completed badge must stay shrink-0 whitespace-nowrap');
  assert.ok(/font-mono font-bold text-emerald-950 dark:text-emerald-100 whitespace-nowrap/.test(footerBlock), 'Est/Act span must have whitespace-nowrap');
  const btnMatches = footerBlock.match(/whitespace-nowrap shrink-0/g) || [];
  assert.ok(btnMatches.length >= 4, `Expected whitespace-nowrap shrink-0 on all 4 footer action buttons, got ${btnMatches.length}`);
});

console.log(`\nDayPlanTicketLink Tests: ${passes} Passed, ${failures} Failed`);
process.exit(failures > 0 ? 1 : 0);
