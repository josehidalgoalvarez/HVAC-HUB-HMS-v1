<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Db;
use App\Routes;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Factory\StreamFactory;

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
Db::setPdo($pdo);
Db::ensureSqliteSchema($pdo);

$pdo->exec("INSERT INTO building (id, name, address) VALUES (1, '507 Days Road', '507 Days Road')");
$pdo->exec("INSERT INTO unit (id, building_id, unit_number) VALUES (1, 1, '29')");

$token = bin2hex(random_bytes(32));
$stmtUser = $pdo->prepare('INSERT INTO users (name, email, password_hash, role, api_token, is_active) VALUES (?, ?, ?, ?, ?, 1)');
$stmtUser->execute(['Jose Tech', 'jose@example.test', password_hash('TestPass!2026', PASSWORD_DEFAULT), 'tech', $token]);
$techId = (int) $pdo->lastInsertId();

$stmtTicket = $pdo->prepare('INSERT INTO ticket (title, status, building_id, unit_id, wo_number) VALUES (?, ?, ?, ?, ?)');
$stmtTicket->execute(['Water heater unions', 'open', 1, 1, '21133']);
$ticketWithSheets = (int) $pdo->lastInsertId();

$stmtTicket->execute(['Drywall patching', 'open', 1, 1, null]);
$ticketNoSheets = (int) $pdo->lastInsertId();

$stmtSheet = $pdo->prepare('INSERT INTO run_sheet (tech_id, title, run_date, status) VALUES (?, ?, ?, ?)');
$stmtSheet->execute([$techId, 'Day Plan — 2026-12-01', '2026-12-01', 'active']);
$sheetOldId = (int) $pdo->lastInsertId();

$stmtSheet->execute([$techId, 'Day Plan — 2026-12-04', '2026-12-04', 'active']);
$sheetNewId = (int) $pdo->lastInsertId();

$stmtBlock = $pdo->prepare('INSERT INTO run_sheet_block (run_sheet_id, ticket_id, building_id, unit_id, title, notes, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
$stmtBlock->execute([$sheetOldId, $ticketWithSheets, 1, 1, 'Initial heater visit', 'Installed shut-off valves.', 1, 'completed']);
$stmtBlock->execute([$sheetNewId, $ticketWithSheets, 1, 1, 'Water heater unions + inspect', 'Done per ticket 101 timeline: unions soldered.', 2, 'completed']);
$stmtBlock->execute([$sheetNewId, null, 1, 1, 'Skipped hallway check', 'Tenant away.', 3, 'skipped']);

$app = AppFactory::create();
$app->addBodyParsingMiddleware();
$app->addRoutingMiddleware();
Routes::register($app);

$requestFactory = new ServerRequestFactory();
$streamFactory = new StreamFactory();

$dispatch = function (string $method, string $uri, ?string $bearer = null) use ($app, $requestFactory): array {
    $req = $requestFactory->createServerRequest($method, $uri);
    if ($bearer !== null) {
        $req = $req->withHeader('Authorization', 'Bearer ' . $bearer);
    }
    try {
        $res = $app->handle($req);
        $raw = (string) $res->getBody();
        return [
            'status' => $res->getStatusCode(),
            'body' => json_decode($raw, true),
            'raw' => $raw,
        ];
    } catch (\Slim\Exception\HttpNotFoundException $e) {
        return ['status' => 404, 'body' => null, 'raw' => '404 Not Found'];
    }
};

$passes = 0;
$failures = 0;

function check(bool $cond, string $label, int &$passes, int &$failures): void
{
    if ($cond) {
        echo "  [PASS] {$label}\n";
        $passes++;
    } else {
        echo "  [FAIL] {$label}\n";
        $failures++;
    }
}

echo "=== Ticket Run Sheets Verification Suite ===\n";

$sheetCountBefore = (int) $pdo->query('SELECT COUNT(*) FROM run_sheet')->fetchColumn();
$blockCountBefore = (int) $pdo->query('SELECT COUNT(*) FROM run_sheet_block')->fetchColumn();
$corrCountBefore = (int) $pdo->query('SELECT COUNT(*) FROM correction')->fetchColumn();

// 1. Ticket with appearances returns them newest first with all 8 fields
$rAppearances = $dispatch('GET', "/api/tickets/{$ticketWithSheets}/run-sheets", $token);
$rows = $rAppearances['body']['data'] ?? [];
$hasAllFields = is_array($rows) && count($rows) === 2;
if ($hasAllFields) {
    foreach ($rows as $row) {
        foreach (['run_sheet_id', 'run_date', 'sheet_title', 'block_id', 'block_title', 'block_status', 'block_notes', 'wo_number', 'sort_order'] as $k) {
            if (!array_key_exists($k, $row)) {
                $hasAllFields = false;
                break 2;
            }
        }
    }
}
check(
    $rAppearances['status'] === 200
    && $hasAllFields
    && ($rows[0]['run_date'] ?? '') === '2026-12-04'
    && ($rows[1]['run_date'] ?? '') === '2026-12-01'
    && ($rows[0]['wo_number'] ?? '') === '21133',
    '1. Ticket with appearances returns them newest first with all required fields and wo_number',
    $passes,
    $failures
);

// 2. Ticket with no appearances returns empty array, not error
$rEmpty = $dispatch('GET', "/api/tickets/{$ticketNoSheets}/run-sheets", $token);
check(
    $rEmpty['status'] === 200
    && ($rEmpty['body']['data'] ?? null) === [],
    '2. Ticket with no appearances returns empty array []',
    $passes,
    $failures
);

// 3. Unknown ticket id returns 404
$rUnknown = $dispatch('GET', '/api/tickets/99999/run-sheets', $token);
check(
    $rUnknown['status'] === 404
    && ($rUnknown['body']['error']['code'] ?? '') === 'not_found',
    '3. Unknown ticket id returns 404 not_found envelope',
    $passes,
    $failures
);

// 4. Block statuses and notes match stored completed/reconciled rows
check(
    count($rows) === 2
    && ($rows[0]['block_status'] ?? '') === 'completed'
    && str_contains((string) ($rows[0]['block_notes'] ?? ''), 'unions soldered')
    && ($rows[0]['sort_order'] ?? 0) === 2,
    '4. Block status, notes, and sort_order match stored completed block',
    $passes,
    $failures
);

// 5. GET /api/run-sheets returns skipped_blocks_count matching stored skipped blocks
$rSheets = $dispatch('GET', '/api/run-sheets', $token);
$sheetsList = $rSheets['body']['data'] ?? [];
$byId = [];
foreach (is_array($sheetsList) ? $sheetsList : [] as $s) {
    $byId[(int) $s['id']] = $s;
}
check(
    $rSheets['status'] === 200
    && isset($byId[$sheetNewId])
    && array_key_exists('skipped_blocks_count', $byId[$sheetNewId])
    && (int) $byId[$sheetNewId]['skipped_blocks_count'] === 1
    && (int) ($byId[$sheetOldId]['skipped_blocks_count'] ?? -1) === 0,
    '5. GET /api/run-sheets returns accurate skipped_blocks_count per sheet',
    $passes,
    $failures
);

// 6. Read-only: no rows created or changed
$sheetCountAfter = (int) $pdo->query('SELECT COUNT(*) FROM run_sheet')->fetchColumn();
$blockCountAfter = (int) $pdo->query('SELECT COUNT(*) FROM run_sheet_block')->fetchColumn();
$corrCountAfter = (int) $pdo->query('SELECT COUNT(*) FROM correction')->fetchColumn();
check(
    $sheetCountBefore === $sheetCountAfter
    && $blockCountBefore === $blockCountAfter
    && $corrCountBefore === $corrCountAfter,
    '6. Endpoint is read-only and mutates zero run_sheet, run_sheet_block, or correction rows',
    $passes,
    $failures
);

echo "\nTicket Run Sheets Tests: {$passes} Passed, {$failures} Failed\n";
exit($failures > 0 ? 1 : 0);
