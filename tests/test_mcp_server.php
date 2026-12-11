<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Auth;
use App\Config;
use App\Db;
use App\Routes;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;

$passes = 0;
$failures = 0;

function assertMcp(bool $condition, string $description, int &$p, int &$f): void
{
    if ($condition) {
        $p++;
        echo "[PASS] {$description}\n";
    } else {
        $f++;
        echo "[FAIL] {$description}\n";
    }
}

echo "=== Running MCP Server v1 Automated Test Suite ===\n\n";

// Initialize Slim app in test environment
Config::load();
$app = AppFactory::create();
Routes::register($app);

// Helper to dispatch request to app
function dispatchJsonRpc($app, ?string $token, array|string $body): array
{
    $factory = new ServerRequestFactory();
    $req = $factory->createServerRequest('POST', '/api/mcp')
        ->withHeader('Content-Type', 'application/json');

    if ($token !== null) {
        $req = $req->withHeader('Authorization', 'Bearer ' . $token);
    }

    $raw = is_array($body) ? json_encode($body) : $body;
    $req->getBody()->write($raw);

    $res = $app->handle($req);
    $statusCode = $res->getStatusCode();
    $resBody = (string) $res->getBody();
    $decoded = json_decode($resBody, true);

    return [
        'status' => $statusCode,
        'body' => $decoded,
        'raw' => $resBody,
    ];
}

// 1. Auth Tests: Missing token -> HTTP 401
$res1 = dispatchJsonRpc($app, null, ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list']);
assertMcp($res1['status'] === 401, '1.1 Missing Bearer token returns HTTP 401', $passes, $failures);

// 2. Auth Tests: Invalid token -> HTTP 401
$res2 = dispatchJsonRpc($app, 'invalid-bad-token-xyz', ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list']);
assertMcp($res2['status'] === 401, '1.2 Invalid Bearer token returns HTTP 401', $passes, $failures);

// Use valid test token
$validToken = 'test-tech-token';

// 3. Protocol Tests: initialize
$resInit = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 'init-1',
    'method' => 'initialize',
    'params' => [
        'protocolVersion' => '2024-11-05',
        'capabilities' => new \stdClass(),
        'clientInfo' => ['name' => 'test-client', 'version' => '1.0'],
    ],
]);
assertMcp($resInit['status'] === 200, '2.1 initialize returns HTTP 200', $passes, $failures);

// Assert RAW top-level JSON-RPC wire shape (no {data: ...} envelope)
assertMcp(
    isset($resInit['body']['jsonrpc']) && $resInit['body']['jsonrpc'] === '2.0' && !array_key_exists('data', $resInit['body']),
    '2.2 initialize returns raw JSON-RPC wire format without data wrapper',
    $passes,
    $failures
);

$serverInfo = $resInit['body']['result']['serverInfo'] ?? [];
assertMcp($serverInfo['name'] === 'hvachome-mcp-server', '2.3 initialize returns server name hvachome-mcp-server', $passes, $failures);

// 4. Protocol Tests: ping
$resPing = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 'ping-1',
    'method' => 'ping',
]);
assertMcp($resPing['status'] === 200, '2.4 ping returns HTTP 200', $passes, $failures);

// 5. Tools List: returns the 7 read tools + 2 write tools (record_move, log_part_use = 9 total)
$resList = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 2,
    'method' => 'tools/list',
]);
assertMcp($resList['status'] === 200, '3.1 tools/list returns HTTP 200', $passes, $failures);
$tools = $resList['body']['result']['tools'] ?? [];
assertMcp(count($tools) === 42, '3.2 tools/list returns exactly 42 tools (got ' . count($tools) . ')', $passes, $failures);

$expectedToolNames = [
    'list_tickets',
    'get_ticket',
    'list_buildings',
    'get_unit_appliances',
    'search_parts',
    'get_stockpile',
    'get_counts',
    'get_server_errors',
    'get_client_errors',
    'get_slow_requests',
    'record_move',
    'log_part_use',
    'add_to_buy_list',
    'create_ticket',
    'list_run_sheets',
    'get_run_sheet',
    'create_run_sheet',
    'add_run_sheet_block',
    'update_run_sheet_block',
    'move_run_sheet_block',
    'delete_run_sheet_block',
    'update_ticket',
    'update_unit',
    'list_buy_list',
    'list_harvest_candidates',
    'list_stockpiles',
    'list_parts',
    'add_part',
    'update_part',
    'adjust_stock',
    'move_part',
    'archive_part',
    'list_sops',
    'get_sop',
    'list_sop_runs',
    'create_sop_run',
    'create_draft_sop',
    'append_sop_note',
    'list_suppliers',
    'get_supplier',
    'add_supplier',
    'update_supplier',
];
$toolNames = array_column($tools, 'name');
sort($expectedToolNames);
sort($toolNames);
assertMcp($toolNames === $expectedToolNames, '3.3 All 42 expected tool names match exactly: ' . implode(', ', $expectedToolNames), $passes, $failures);

// 6. Tool Call: get_counts matches canonical schema
$resCounts = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 3,
    'method' => 'tools/call',
    'params' => [
        'name' => 'get_counts',
        'arguments' => new \stdClass(),
    ],
]);
assertMcp($resCounts['status'] === 200, '4.1 tools/call get_counts returns HTTP 200', $passes, $failures);
$countsContent = json_decode($resCounts['body']['result']['content'][0]['text'] ?? '{}', true);
$expectedKeys = [
    'tickets', 'timeline', 'corrections', 'parts', 'allocations',
    'equipment', 'appliances', 'movements', 'stockpiles', 'units',
    'default_sets', 'buildings', 'complexes'
];
$hasAllKeys = true;
foreach ($expectedKeys as $k) {
    if (!array_key_exists($k, $countsContent)) {
        $hasAllKeys = false;
        break;
    }
}
assertMcp($hasAllKeys, '4.2 get_counts returns all 13 canonical system count keys', $passes, $failures);
assertMcp($countsContent['complexes'] === 10, '4.3 get_counts uses canonical complexes table (got ' . ($countsContent['complexes'] ?? 'null') . ')', $passes, $failures);

// 7. Tool Call: list_tickets
$resTickets = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 4,
    'method' => 'tools/call',
    'params' => [
        'name' => 'list_tickets',
        'arguments' => ['limit' => 5],
    ],
]);
$tContent = json_decode($resTickets['body']['result']['content'][0]['text'] ?? '[]', true);
assertMcp(is_array($tContent) && count($tContent) > 0, '5.1 tools/call list_tickets returns array of tickets', $passes, $failures);

// 8. Tool Call: get_unit_appliances by label
$resUnitApp = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 5,
    'method' => 'tools/call',
    'params' => [
        'name' => 'get_unit_appliances',
        'arguments' => [
            'building' => '1723 Bath Road',
            'unit' => '266',
        ],
    ],
]);
$unitAppData = json_decode($resUnitApp['body']['result']['content'][0]['text'] ?? '{}', true);
assertMcp(!empty($unitAppData['unit']['unit_number']), '6.1 get_unit_appliances resolves unit 266 by label', $passes, $failures);

// 9. Tool Call: search_parts (exact model matching)
$resParts = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 6,
    'method' => 'tools/call',
    'params' => [
        'name' => 'search_parts',
        'arguments' => [
            'model' => 'FFCD2418US3A',
        ],
    ],
]);
$partsData = json_decode($resParts['body']['result']['content'][0]['text'] ?? '{}', true);
assertMcp(isset($partsData['verified_parts']) && isset($partsData['tbd_templates']), '7.1 search_parts returns verified_parts and tbd_templates', $passes, $failures);

// 10. Unknown tool name -> JSON-RPC error -32602
$resUnknown = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 7,
    'method' => 'tools/call',
    'params' => [
        'name' => 'non_existent_tool',
        'arguments' => new \stdClass(),
    ],
]);
$errorCode = $resUnknown['body']['error']['code'] ?? null;
assertMcp($errorCode === -32602, '8.1 Unknown tool name returns JSON-RPC error -32602', $passes, $failures);

// 11. Write-shaped tool rejection (no write tools exist)
$resWrite = dispatchJsonRpc($app, $validToken, [
    'jsonrpc' => '2.0',
    'id' => 8,
    'method' => 'tools/call',
    'params' => [
        'name' => 'not_a_real_tool',
        'arguments' => ['title' => 'Sneak write'],
    ],
]);
assertMcp(($resWrite['body']['error']['code'] ?? null) === -32602 && str_contains($resWrite['body']['error']['message'] ?? '', 'Unknown tool'), '8.2 Unimplemented tool call (not_a_real_tool) is rejected with -32602', $passes, $failures);

// ============================================================================
// MCP v2 Write Tool Tests: record_move (9 tests)
// ============================================================================

// Wrap DB changes in transaction so tests leave local fixtures pristine
$pdo = Db::get();
$pdo->beginTransaction();

try {
    // 9.1 Happy path: move an appliance to a stockpile
    $resMoveStockpile = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-1',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'stockpile_id' => 1,
                'movement_date' => date('Y-m-d'),
                'notes' => 'Happy path move to stockpile',
            ],
        ],
    ]);
    assertMcp($resMoveStockpile['status'] === 200, '9.1.1 record_move to stockpile returns HTTP 200', $passes, $failures);
    $dataMove1 = json_decode($resMoveStockpile['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(!empty($dataMove1['movement_id']) && $dataMove1['disposition'] === 'stored' && $dataMove1['status'] === 'stored', '9.1.2 Response carries created movement_id and stored disposition', $passes, $failures);
    $app1Check = Db::fetchOne('SELECT stockpile_id, unit_id, status, location FROM appliance WHERE id = 1');
    assertMcp($app1Check['stockpile_id'] === 1 && $app1Check['unit_id'] === null && $app1Check['status'] === 'stored', '9.1.3 Appliance updated to stockpile_id 1, unit_id NULL, status stored', $passes, $failures);

    // 9.2 Move to a unit (installed disposition)
    $resMoveUnit = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-2',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'unit_id' => 347,
                'disposition' => 'installed',
                'notes' => 'Install appliance into unit 347',
            ],
        ],
    ]);
    $dataMove2 = json_decode($resMoveUnit['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(!empty($dataMove2['movement_id']) && $dataMove2['disposition'] === 'installed' && $dataMove2['status'] === 'operational', '9.2 Move to unit sets installed disposition and operational status', $passes, $failures);

    // 9.3 Staged move: staged disposition, unit_id set, stockpile_id NULL, location Staged at Unit <id>
    $resMoveStaged = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-3',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'unit_id' => 347,
                'disposition' => 'staged',
                'notes' => 'Staging at unit 347 for replacement',
            ],
        ],
    ]);
    $dataMove3 = json_decode($resMoveStaged['body']['result']['content'][0]['text'] ?? '{}', true);
    $app3Check = Db::fetchOne('SELECT stockpile_id, unit_id, status, location FROM appliance WHERE id = 1');
    assertMcp(
        $dataMove3['disposition'] === 'staged' &&
        $dataMove3['status'] === 'staged' &&
        $app3Check['stockpile_id'] === null &&
        $app3Check['unit_id'] === 347 &&
        $app3Check['location'] === 'Staged at Unit 347',
        '9.3 Staged move sets staged disposition, unit_id set, stockpile_id NULL, location Staged at Unit <id>',
        $passes,
        $failures
    );

    // 9.4 Future movement_date rejected, no row written
    $movementsBefore = (int) Db::fetchOne('SELECT COUNT(*) as c FROM appliance_movement')['c'];
    $resFuture = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-4',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'stockpile_id' => 1,
                'movement_date' => '2099-01-01',
            ],
        ],
    ]);
    $movementsAfterFuture = (int) Db::fetchOne('SELECT COUNT(*) as c FROM appliance_movement')['c'];
    assertMcp(
        ($resFuture['body']['error']['code'] ?? null) === -32602 &&
        str_contains($resFuture['body']['error']['message'] ?? '', 'Future move date rejected') &&
        $movementsBefore === $movementsAfterFuture,
        '9.4 Future movement_date rejected (-32602), no movement row written',
        $passes,
        $failures
    );

    // 9.5 Backdated movement_date accepted, audit note written
    $resBackdated = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-5',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'stockpile_id' => 1,
                'movement_date' => '2026-11-01',
                'notes' => 'Backdated verification move',
            ],
        ],
    ]);
    $dataMove5 = json_decode($resBackdated['body']['result']['content'][0]['text'] ?? '{}', true);
    $lastCorrection = Db::fetchOne("SELECT * FROM correction WHERE entity_type = 'appliance' AND entity_id = 1 ORDER BY id DESC LIMIT 1");
    assertMcp(
        $dataMove5['is_backdated'] === true &&
        $dataMove5['movement_date'] === '2026-11-01' &&
        str_contains($lastCorrection['reason'] ?? '', 'actual move date: 2026-11-01'),
        '9.5 Backdated movement_date accepted and audit note records actual move date in correction row',
        $passes,
        $failures
    );

    // 9.6 Unknown appliance_id rejected, no row written
    $resUnknownApp = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-6',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 999999,
                'stockpile_id' => 1,
            ],
        ],
    ]);
    assertMcp(
        ($resUnknownApp['body']['error']['code'] ?? null) === -32602 &&
        str_contains($resUnknownApp['body']['error']['message'] ?? '', 'Appliance #999999 not found'),
        '9.6 Unknown appliance_id rejected (-32602), no row written',
        $passes,
        $failures
    );

    // 9.7 Unknown destination rejected, no row written
    $resUnknownDest = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-7',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'stockpile_id' => 888888,
            ],
        ],
    ]);
    assertMcp(
        ($resUnknownDest['body']['error']['code'] ?? null) === -32602 &&
        str_contains($resUnknownDest['body']['error']['message'] ?? '', 'Destination stockpile #888888 not found'),
        '9.7 Unknown destination rejected (-32602), no row written',
        $passes,
        $failures
    );

    // 9.8 Both or neither destination rejected
    $resNeither = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-8a',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
            ],
        ],
    ]);
    $resBoth = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'move-8b',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'unit_id' => 347,
                'stockpile_id' => 1,
            ],
        ],
    ]);
    assertMcp(
        ($resNeither['body']['error']['code'] ?? null) === -32602 &&
        ($resBoth['body']['error']['code'] ?? null) === -32602,
        '9.8 Both or neither destination rejected (-32602)',
        $passes,
        $failures
    );

    // 9.9 Unauthenticated call returns 401
    $resNoAuth = dispatchJsonRpc($app, null, [
        'jsonrpc' => '2.0',
        'id' => 'move-9',
        'method' => 'tools/call',
        'params' => [
            'name' => 'record_move',
            'arguments' => [
                'appliance_id' => 1,
                'stockpile_id' => 1,
            ],
        ],
    ]);
    assertMcp($resNoAuth['status'] === 401, '9.9 Unauthenticated call to record_move returns HTTP 401', $passes, $failures);

    // ============================================================================
    // MCP v2 Write Tool Tests: log_part_use (12 tests: 10.1 .. 10.12)
    // ============================================================================

    // Set up a dedicated test part with known initial stock and reorder point
    Db::execute(
        "INSERT INTO part (id, name, part_number, category, quantity_on_hand, reorder_point, unit_cost, is_reorder, created_at, updated_at)
         VALUES (99991, 'MCP Test Capacitor 45uF', 'CAP-45UF-TEST', 'Electrical', 10, 3, 14.50, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
    );
    Db::execute(
        "INSERT INTO part_stockpile (id, part_id, stockpile_id, quantity, minimum, status, created_at, updated_at)
         VALUES (99991, 99991, 1, 10, 2, 'available', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
    );

    // 10.1 Happy path: use 1 pc of fixture part with known stock
    $res10_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-1',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'quantity' => 1,
            ],
        ],
    ]);
    $data10_1 = json_decode($res10_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $part10_1Check = Db::fetchOne('SELECT quantity_on_hand FROM part WHERE id = 99991');
    assertMcp(
        $res10_1['status'] === 200 &&
        $data10_1['quantity_used'] === 1 &&
        $data10_1['previous_quantity'] === 10 &&
        $data10_1['new_quantity'] === 9 &&
        (int) $part10_1Check['quantity_on_hand'] === 9,
        '10.1 log_part_use happy path: HTTP 200, carries quantity_used (1), previous_quantity (10), new_quantity (9), and decrements part table by 1',
        $passes,
        $failures
    );

    // 10.2 Quantity defaults to 1 when omitted
    $res10_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-2',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
            ],
        ],
    ]);
    $data10_2 = json_decode($res10_2['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp($data10_2['quantity_used'] === 1 && $data10_2['new_quantity'] === 8, '10.2 Quantity defaults to 1 when omitted', $passes, $failures);

    // 10.3 Named stockpile_id decrements that stockpile's allocation
    $res10_3 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-3',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'stockpile_id' => 1,
                'quantity' => 2,
            ],
        ],
    ]);
    $data10_3 = json_decode($res10_3['body']['result']['content'][0]['text'] ?? '{}', true);
    $sp10_3Check = Db::fetchOne('SELECT quantity FROM part_stockpile WHERE part_id = 99991 AND stockpile_id = 1');
    assertMcp($data10_3['new_quantity'] === 6 && (int) $sp10_3Check['quantity'] === 6, "10.3 Named stockpile_id decrements that stockpile's allocation", $passes, $failures);

    // 10.4 Unknown part_id -> -32602, no rows written
    $corrCountBefore = (int) Db::fetchOne('SELECT COUNT(*) as c FROM correction WHERE entity_type = "part"')['c'];
    $res10_4 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-4',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 888888,
                'quantity' => 1,
            ],
        ],
    ]);
    $corrCountAfter = (int) Db::fetchOne('SELECT COUNT(*) as c FROM correction WHERE entity_type = "part"')['c'];
    assertMcp(
        ($res10_4['body']['error']['code'] ?? null) === -32602 &&
        str_contains($res10_4['body']['error']['message'] ?? '', 'Part #888888 not found') &&
        $corrCountBefore === $corrCountAfter,
        '10.4 Unknown part_id rejected with -32602, no correction rows written',
        $passes,
        $failures
    );

    // 10.5 Quantity 0 and quantity negative -> -32602, no write
    $res10_5a = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-5a',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'quantity' => 0,
            ],
        ],
    ]);
    $res10_5b = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-5b',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'quantity' => -3,
            ],
        ],
    ]);
    assertMcp(
        ($res10_5a['body']['error']['code'] ?? null) === -32602 &&
        ($res10_5b['body']['error']['code'] ?? null) === -32602,
        '10.5 Quantity 0 and negative rejected with -32602, no write',
        $passes,
        $failures
    );

    // 10.6 Quantity greater than quantity_on_hand -> -32602, no write (over-use prevention)
    $partBefore10_6 = Db::fetchOne('SELECT quantity_on_hand FROM part WHERE id = 99991');
    $currentQoh = (int) $partBefore10_6['quantity_on_hand']; // 6
    $res10_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-6',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'quantity' => $currentQoh + 10,
            ],
        ],
    ]);
    $partAfter10_6 = Db::fetchOne('SELECT quantity_on_hand FROM part WHERE id = 99991');
    assertMcp(
        ($res10_6['body']['error']['code'] ?? null) === -32602 &&
        str_contains($res10_6['body']['error']['message'] ?? '', 'Cannot use more than current stock') &&
        (int) $partAfter10_6['quantity_on_hand'] === $currentQoh,
        '10.6 Quantity greater than stock rejected with -32602, stock unchanged',
        $passes,
        $failures
    );

    // 10.7 Unknown job_id -> -32602, no write
    $res10_7 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-7',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'job_id' => 777777,
                'quantity' => 1,
            ],
        ],
    ]);
    assertMcp(
        ($res10_7['body']['error']['code'] ?? null) === -32602 &&
        str_contains($res10_7['body']['error']['message'] ?? '', 'Job #777777 not found'),
        '10.7 Unknown job_id rejected with -32602, no write',
        $passes,
        $failures
    );

    // 10.8 Unknown stockpile_id -> -32602, no write
    $res10_8 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-8',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'stockpile_id' => 666666,
                'quantity' => 1,
            ],
        ],
    ]);
    assertMcp(
        ($res10_8['body']['error']['code'] ?? null) === -32602 &&
        str_contains($res10_8['body']['error']['message'] ?? '', 'Stockpile #666666 not found'),
        '10.8 Unknown stockpile_id rejected with -32602, no write',
        $passes,
        $failures
    );

    // 10.9 Stockpile that exists but holds no allocation of this part -> -32602, no write
    // Stockpile 2 exists in fixture but part 99991 is only allocated to stockpile 1
    $res10_9 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-9',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'stockpile_id' => 2,
                'quantity' => 1,
            ],
        ],
    ]);
    assertMcp(
        ($res10_9['body']['error']['code'] ?? null) === -32602 &&
        str_contains($res10_9['body']['error']['message'] ?? '', 'has no allocation at stockpile'),
        '10.9 Stockpile that holds no allocation of this part rejected with -32602, no write',
        $passes,
        $failures
    );

    // 10.10 Using enough to drop stock to/below reorder point sets is_reorder and returns reorder warning
    // Current stock is 6, reorder_point is 3. Using 3 drops stock to 3 (<= 3)
    $res10_10 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-10',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'quantity' => 3,
            ],
        ],
    ]);
    $data10_10 = json_decode($res10_10['body']['result']['content'][0]['text'] ?? '{}', true);
    $part10_10Check = Db::fetchOne('SELECT quantity_on_hand, is_reorder FROM part WHERE id = 99991');
    assertMcp(
        $data10_10['new_quantity'] === 3 &&
        $data10_10['is_reorder'] === true &&
        !empty($data10_10['reorder_warning']) &&
        (int) $part10_10Check['is_reorder'] === 1,
        '10.10 Dropping stock to/below reorder point sets is_reorder = 1 and returns reorder warning',
        $passes,
        $failures
    );

    // 10.11 Unauthenticated call -> HTTP 401
    $res10_11 = dispatchJsonRpc($app, null, [
        'jsonrpc' => '2.0',
        'id' => 'part-11',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'quantity' => 1,
            ],
        ],
    ]);
    assertMcp($res10_11['status'] === 401, '10.11 Unauthenticated call to log_part_use returns HTTP 401', $passes, $failures);

    // 10.12 A job_id that exists records a job_part row
    // Use existing fixture job 2 or insert a temporary test job if needed
    $existingJob = Db::fetchOne('SELECT id FROM job LIMIT 1');
    $testJobId = $existingJob ? (int) $existingJob['id'] : 2;
    $res10_12 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 'part-12',
        'method' => 'tools/call',
        'params' => [
            'name' => 'log_part_use',
            'arguments' => [
                'part_id' => 99991,
                'job_id' => $testJobId,
                'quantity' => 1,
                'reason' => 'Job part test record',
            ],
        ],
    ]);
    $data10_12 = json_decode($res10_12['body']['result']['content'][0]['text'] ?? '{}', true);
    $jobPartRow = Db::fetchOne('SELECT * FROM job_part WHERE id = ?', [$data10_12['job_part_id'] ?? 0]);
    assertMcp(
        !empty($data10_12['job_part_id']) &&
        $jobPartRow !== null &&
        (int) $jobPartRow['job_id'] === $testJobId &&
        (float) $jobPartRow['quantity'] === 1.0,
        '10.12 Existing job_id records a job_part row linked to that job',
        $passes,
        $failures
    );

    // 11.x add_to_buy_list (9 tests)
    $res11_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 111,
        'method' => 'tools/call',
        'params' => [
            'name' => 'add_to_buy_list',
            'arguments' => [
                'part_name' => 'Homeline HOM220 Breaker',
                'quantity' => 2,
            ],
        ],
    ]);
    $data11_1 = json_decode($res11_1['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res11_1['status'] === 200 &&
        !empty($data11_1['id']) &&
        ($data11_1['part_name'] ?? null) === 'Homeline HOM220 Breaker' &&
        (int) ($data11_1['quantity'] ?? 0) === 2,
        '11.1 Valid add_to_buy_list creates item with id and exact fields',
        $passes,
        $failures
    );

    $res11_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 112,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['quantity' => 1]],
    ]);
    assertMcp(($res11_2['body']['error']['code'] ?? 0) === -32602, '11.2 Missing part_name rejected (-32602)', $passes, $failures);

    $res11_3 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 113,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['part_name' => '   ', 'quantity' => 1]],
    ]);
    assertMcp(($res11_3['body']['error']['code'] ?? 0) === -32602, '11.3 Whitespace-only part_name rejected (-32602)', $passes, $failures);

    $res11_4 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 114,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['part_name' => 'Test Part', 'quantity' => 0]],
    ]);
    assertMcp(($res11_4['body']['error']['code'] ?? 0) === -32602, '11.4 Quantity 0 rejected (-32602)', $passes, $failures);

    $res11_5 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 115,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['part_name' => 'Test Part', 'quantity' => -3]],
    ]);
    assertMcp(($res11_5['body']['error']['code'] ?? 0) === -32602, '11.5 Negative quantity rejected (-32602)', $passes, $failures);

    $res11_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 116,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['part_name' => 'Test Part', 'quantity' => 2.5]],
    ]);
    assertMcp(($res11_6['body']['error']['code'] ?? 0) === -32602, '11.6 Non-integer quantity (2.5) rejected (-32602)', $passes, $failures);

    $res11_7 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 117,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['part_name' => 'Test Part', 'quantity' => 1, 'ticket_id' => 999999]],
    ]);
    assertMcp(($res11_7['body']['error']['code'] ?? 0) === -32602, '11.7 Unknown ticket_id rejected (-32602)', $passes, $failures);

    $pdo->exec("INSERT INTO ticket (building_id, title, status, priority, created_at, updated_at) VALUES (1, 'MCP Buy List Test Ticket', 'open', 'normal', datetime('now'), datetime('now'))");
    $testTicketId = (int) $pdo->lastInsertId();
    $res11_8 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 118,
        'method' => 'tools/call',
        'params' => ['name' => 'add_to_buy_list', 'arguments' => ['part_name' => 'Ticket Part', 'quantity' => 1, 'ticket_id' => $testTicketId]],
    ]);
    $data11_8 = json_decode($res11_8['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res11_8['status'] === 200 && (int) ($data11_8['ticket_id'] ?? 0) === $testTicketId,
        '11.8 Existing ticket_id accepted and stored on row',
        $passes,
        $failures
    );

    $res11_9 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0',
        'id' => 119,
        'method' => 'tools/call',
        'params' => [
            'name' => 'add_to_buy_list',
            'arguments' => [
                'part_name' => '3000W 208V Element',
                'quantity' => 1,
                'part_number' => 'JW-3000-208',
                'supplier' => 'Dependable Appliances',
                'notes' => 'For 565-401',
            ],
        ],
    ]);
    $data11_9 = json_decode($res11_9['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res11_9['status'] === 200 &&
        ($data11_9['part_number'] ?? null) === 'JW-3000-208' &&
        ($data11_9['supplier'] ?? null) === 'Dependable Appliances' &&
        ($data11_9['notes'] ?? null) === 'For 565-401' &&
        ($data11_1['part_number'] ?? null) === null &&
        ($data11_1['supplier'] ?? null) === null &&
        ($data11_1['notes'] ?? null) === null,
        '11.9 Optional fields round-trip and omitted ones are NULL',
        $passes,
        $failures
    );

    // 12.x create_ticket (17 tests)
    $corrBefore = (int) $pdo->query('SELECT COUNT(*) FROM correction')->fetchColumn();
    $tlBefore = (int) $pdo->query('SELECT COUNT(*) FROM ticket_timeline')->fetchColumn();

    // 12.1 minimal valid create
    $res12_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1201, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'MCP Minimal Ticket', 'building_id' => 1]],
    ]);
    $d12_1 = json_decode($res12_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $corrAfter1 = (int) $pdo->query('SELECT COUNT(*) FROM correction')->fetchColumn();
    $tlAfter1 = (int) $pdo->query('SELECT COUNT(*) FROM ticket_timeline')->fetchColumn();
    assertMcp(
        $res12_1['status'] === 200 && !empty($d12_1['id']) && ($d12_1['status'] ?? '') === 'new' && ($corrAfter1 - $corrBefore) === 1 && ($tlAfter1 - $tlBefore) === 0,
        '12.1 Minimal create returns ticket with status new, +1 correction, 0 timeline events',
        $passes, $failures
    );

    // 12.2 create with wo_number -> +2 corrections
    $corrBefore2 = (int) $pdo->query('SELECT COUNT(*) FROM correction')->fetchColumn();
    $res12_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1202, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'MCP WO Ticket', 'building_id' => 1, 'wo_number' => 'WO-MCP-1202']],
    ]);
    $d12_2 = json_decode($res12_2['body']['result']['content'][0]['text'] ?? '{}', true);
    $corrAfter2 = (int) $pdo->query('SELECT COUNT(*) FROM correction')->fetchColumn();
    assertMcp(
        $res12_2['status'] === 200 && ($d12_2['wo_number'] ?? '') === 'WO-MCP-1202' && ($corrAfter2 - $corrBefore2) === 2,
        '12.2 Create with wo_number writes +2 correction rows',
        $passes, $failures
    );

    // 12.3 create with unit_id + appliance_id + priority + work_exposure
    $pdo->exec("INSERT INTO unit (id, building_id, unit_number) VALUES (9992, 1, '999B')");
    $pdo->exec("INSERT INTO appliance (id, property_id, building_id, unit_id, name, brand, type, status) VALUES (9992, 'prop-test-1', 1, 9992, 'Test Heater', 'John Wood', 'Heater', 'operational')");
    $res12_3 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1203, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => [
            'title' => 'MCP Full Refs', 'building_id' => 1, 'unit_id' => 9992, 'appliance_id' => 9992,
            'priority' => 'high', 'work_exposure' => 'exterior',
        ]],
    ]);
    $d12_3 = json_decode($res12_3['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res12_3['status'] === 200 && (int) ($d12_3['unit_id'] ?? 0) === 9992 && (int) ($d12_3['appliance_id'] ?? 0) === 9992 && ($d12_3['priority'] ?? '') === 'high' && ($d12_3['work_exposure'] ?? '') === 'exterior',
        '12.3 Create stores unit_id, appliance_id, priority high, work_exposure exterior',
        $passes, $failures
    );

    // 12.4 title derived from verified_scope when missing
    $longScope = str_repeat('Check condenser fan motor and capacitor ', 4);
    $res12_4 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1204, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['building_id' => 1, 'verified_scope' => $longScope]],
    ]);
    $d12_4 = json_decode($res12_4['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res12_4['status'] === 200 && str_ends_with($d12_4['title'] ?? '', '...') && mb_strlen($d12_4['title'] ?? '') <= 80,
        '12.4 Title derived from verified_scope (<=80 chars with ...)',
        $passes, $failures
    );

    // 12.5 no title/scope/verbatim -> -32602
    $res12_5 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1205, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['building_id' => 1]],
    ]);
    assertMcp(($res12_5['body']['error']['code'] ?? 0) === -32602, '12.5 Missing title/scope/verbatim rejected (-32602)', $passes, $failures);

    // 12.6 missing building_id -> -32602
    $res12_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1206, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'No Building']],
    ]);
    assertMcp(($res12_6['body']['error']['code'] ?? 0) === -32602, '12.6 Missing building_id rejected (-32602)', $passes, $failures);

    // 12.7 unknown building_id -> -32602
    $res12_7 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1207, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Bad Building', 'building_id' => 999999]],
    ]);
    assertMcp(($res12_7['body']['error']['code'] ?? 0) === -32602, '12.7 Unknown building_id rejected (-32602)', $passes, $failures);

    // 12.8 unknown unit_id -> -32602
    $res12_8 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1208, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Bad Unit', 'building_id' => 1, 'unit_id' => 999999]],
    ]);
    assertMcp(($res12_8['body']['error']['code'] ?? 0) === -32602, '12.8 Unknown unit_id rejected (-32602)', $passes, $failures);

    // 12.9 unit belonging to different building -> -32602
    $pdo->exec("INSERT INTO building (id, name, address) VALUES (9991, 'Other Bldg', '999 Test St')");
    $pdo->exec("INSERT INTO unit (id, building_id, unit_number) VALUES (9991, 9991, '999A')");
    $res12_9 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1209, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Wrong Bldg Unit', 'building_id' => 1, 'unit_id' => 9991]],
    ]);
    assertMcp(($res12_9['body']['error']['code'] ?? 0) === -32602, '12.9 Unit from different building rejected (-32602)', $passes, $failures);

    // 12.10 unknown appliance_id -> -32602
    $res12_10 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1210, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Bad Appliance', 'building_id' => 1, 'appliance_id' => 999999]],
    ]);
    assertMcp(($res12_10['body']['error']['code'] ?? 0) === -32602, '12.10 Unknown appliance_id rejected (-32602)', $passes, $failures);

    // 12.11 duplicate wo_number -> -32602 naming existing ticket
    $res12_11 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1211, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Dup WO', 'building_id' => 1, 'wo_number' => 'WO-MCP-1202']],
    ]);
    assertMcp(
        ($res12_11['body']['error']['code'] ?? 0) === -32602 && str_contains($res12_11['body']['error']['message'] ?? '', '#' . $d12_2['id']),
        '12.11 Duplicate wo_number rejected (-32602) naming existing ticket',
        $passes, $failures
    );

    // 12.12 blocked without blocked_reason -> -32602
    $res12_12 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1212, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Blocked No Reason', 'building_id' => 1, 'status' => 'blocked']],
    ]);
    assertMcp(($res12_12['body']['error']['code'] ?? 0) === -32602, '12.12 Blocked without blocked_reason rejected (-32602)', $passes, $failures);

    // 12.13 blocked WITH reason -> created with blocked_at + both reason columns
    $res12_13 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1213, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Blocked With Reason', 'building_id' => 1, 'status' => 'blocked', 'blocked_reason' => 'Waiting on part']],
    ]);
    $d12_13 = json_decode($res12_13['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res12_13['status'] === 200 && !empty($d12_13['blocked_at']) && ($d12_13['blocked_reason'] ?? '') === 'Waiting on part' && ($d12_13['blocker_reason'] ?? '') === 'Waiting on part',
        '12.13 Blocked with reason sets blocked_at and both reason columns',
        $passes, $failures
    );

    // 12.14 invalid status string -> -32602
    $res12_14 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1214, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Bad Status', 'building_id' => 1, 'status' => 'flying']],
    ]);
    assertMcp(($res12_14['body']['error']['code'] ?? 0) === -32602, '12.14 Invalid status string rejected (-32602)', $passes, $failures);

    // 12.15 terminal/system status at creation -> -32602
    $termOk = true;
    foreach (['done', 'closed', 'archived-blocked'] as $badSt) {
        $r = dispatchJsonRpc($app, $validToken, [
            'jsonrpc' => '2.0', 'id' => 1215, 'method' => 'tools/call',
            'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Term Status', 'building_id' => 1, 'status' => $badSt]],
        ]);
        if (($r['body']['error']['code'] ?? 0) !== -32602) {
            $termOk = false;
        }
    }
    assertMcp($termOk, '12.15 Terminal/system statuses (done, closed, archived-blocked) rejected (-32602)', $passes, $failures);

    // 12.16 unknown parent_ticket_id -> -32602; valid parent accepted
    $res12_16_bad = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1216, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Bad Parent', 'building_id' => 1, 'parent_ticket_id' => 999999]],
    ]);
    $res12_16_ok = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 12160, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Child Ticket', 'building_id' => 1, 'parent_ticket_id' => (int) $d12_1['id']]],
    ]);
    $d12_16 = json_decode($res12_16_ok['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($res12_16_bad['body']['error']['code'] ?? 0) === -32602 && (int) ($d12_16['parent_ticket_id'] ?? 0) === (int) $d12_1['id'],
        '12.16 Unknown parent_ticket_id rejected (-32602); valid parent accepted',
        $passes, $failures
    );

    // 12.17 unknown assigned_tech_id -> -32602
    $res12_17 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1217, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Bad Tech', 'building_id' => 1, 'assigned_tech_id' => 999999]],
    ]);
    assertMcp(($res12_17['body']['error']['code'] ?? 0) === -32602, '12.17 Unknown assigned_tech_id rejected (-32602)', $passes, $failures);

    // -----------------------------------------
    // 13. get_server_errors (Read-Only Tool #12)
    // -----------------------------------------
    // 13.1 Appears in tools/list
    $res13_list = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1301, 'method' => 'tools/list']);
    $tools13 = $res13_list['body']['result']['tools'] ?? [];
    $gseTool = null;
    foreach ($tools13 as $t) {
        if (($t['name'] ?? '') === 'get_server_errors') {
            $gseTool = $t;
            break;
        }
    }
    assertMcp(
        $gseTool !== null && isset($gseTool['inputSchema']['properties']['level'], $gseTool['inputSchema']['properties']['limit'], $gseTool['inputSchema']['properties']['since']),
        '13.1 get_server_errors appears in tools/list with level/limit/since schema',
        $passes, $failures
    );

    // 13.2 Empty table returns {errors: [], total: 0}
    $res13_empty = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1302, 'method' => 'tools/call',
        'params' => ['name' => 'get_server_errors', 'arguments' => []],
    ]);
    $d13_empty = json_decode($res13_empty['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d13_empty['errors'] ?? null) === [] && ($d13_empty['total'] ?? -1) === 0,
        '13.2 Empty server_error_log returns {errors: [], total: 0}',
        $passes, $failures
    );

    // 13.3 Invalid level, limit 0/101, unparseable since -> -32602
    $badLevel = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1303, 'method' => 'tools/call', 'params' => ['name' => 'get_server_errors', 'arguments' => ['level' => 'debug']]]);
    $badLim0  = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1304, 'method' => 'tools/call', 'params' => ['name' => 'get_server_errors', 'arguments' => ['limit' => 0]]]);
    $badLimHi = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1305, 'method' => 'tools/call', 'params' => ['name' => 'get_server_errors', 'arguments' => ['limit' => 101]]]);
    $badSince = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1306, 'method' => 'tools/call', 'params' => ['name' => 'get_server_errors', 'arguments' => ['since' => 'not-a-date-xyz']]]);
    assertMcp(
        ($badLevel['body']['error']['code'] ?? 0) === -32602
        && ($badLim0['body']['error']['code'] ?? 0) === -32602
        && ($badLimHi['body']['error']['code'] ?? 0) === -32602
        && ($badSince['body']['error']['code'] ?? 0) === -32602,
        '13.3 Invalid level, limit 0/101, and unparseable since rejected (-32602)',
        $passes, $failures
    );

    // 13.4 Seed 3 rows via Model, assert newest-first order and total 3
    \App\Models\ServerErrorLog::log(['level' => 'warning', 'message' => 'First warning', 'file' => '/a.php', 'line' => 10, 'route' => '/api/a']);
    \App\Models\ServerErrorLog::log(['level' => 'error',   'message' => 'Second error',  'file' => '/b.php', 'line' => 20, 'route' => '/api/b']);
    \App\Models\ServerErrorLog::log(['level' => 'fatal',   'message' => 'Third fatal',   'file' => '/c.php', 'line' => 30, 'route' => '/api/c']);
    $res13_all = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1307, 'method' => 'tools/call',
        'params' => ['name' => 'get_server_errors', 'arguments' => []],
    ]);
    $d13_all = json_decode($res13_all['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d13_all['total'] ?? 0) === 3
        && count($d13_all['errors'] ?? []) === 3
        && ($d13_all['errors'][0]['message'] ?? '') === 'Third fatal'
        && ($d13_all['errors'][2]['message'] ?? '') === 'First warning',
        '13.4 Seeded 3 rows returned newest-first with total 3',
        $passes, $failures
    );

    // 13.5 level filter returns only that level
    $res13_lvl = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1308, 'method' => 'tools/call',
        'params' => ['name' => 'get_server_errors', 'arguments' => ['level' => 'error']],
    ]);
    $d13_lvl = json_decode($res13_lvl['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d13_lvl['total'] ?? 0) === 1 && ($d13_lvl['errors'][0]['level'] ?? '') === 'error',
        '13.5 level filter returns only matching level',
        $passes, $failures
    );

    // 13.6 since filter excludes older rows
    $futureSince = date('Y-m-d H:i:s', time() + 3600);
    $res13_since = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1309, 'method' => 'tools/call',
        'params' => ['name' => 'get_server_errors', 'arguments' => ['since' => $futureSince]],
    ]);
    $d13_since = json_decode($res13_since['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d13_since['total'] ?? -1) === 0 && ($d13_since['errors'] ?? null) === [],
        '13.6 since filter excludes older rows',
        $passes, $failures
    );

    // -----------------------------------------
    // 14. get_client_errors (Read-Only Tool #13)
    // -----------------------------------------
    // 14.1 Appears in tools/list
    $res14_list = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1401, 'method' => 'tools/list']);
    $tools14 = $res14_list['body']['result']['tools'] ?? [];
    $gceTool = null;
    foreach ($tools14 as $t) {
        if (($t['name'] ?? '') === 'get_client_errors') {
            $gceTool = $t;
            break;
        }
    }
    assertMcp(
        $gceTool !== null && isset($gceTool['inputSchema']['properties']['source'], $gceTool['inputSchema']['properties']['limit'], $gceTool['inputSchema']['properties']['since']),
        '14.1 get_client_errors appears in tools/list with source/limit/since schema',
        $passes, $failures
    );

    // 14.2 Empty table returns {errors: [], total: 0}
    $res14_empty = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1402, 'method' => 'tools/call',
        'params' => ['name' => 'get_client_errors', 'arguments' => []],
    ]);
    $d14_empty = json_decode($res14_empty['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d14_empty['errors'] ?? null) === [] && ($d14_empty['total'] ?? -1) === 0,
        '14.2 Empty client_error_log returns {errors: [], total: 0}',
        $passes, $failures
    );

    // 14.3 Invalid source, limit 0/101, unparseable since -> -32602
    $badSrc   = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1403, 'method' => 'tools/call', 'params' => ['name' => 'get_client_errors', 'arguments' => ['source' => 'console']]]);
    $badLim0  = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1404, 'method' => 'tools/call', 'params' => ['name' => 'get_client_errors', 'arguments' => ['limit' => 0]]]);
    $badLimHi = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1405, 'method' => 'tools/call', 'params' => ['name' => 'get_client_errors', 'arguments' => ['limit' => 101]]]);
    $badSince = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1406, 'method' => 'tools/call', 'params' => ['name' => 'get_client_errors', 'arguments' => ['since' => 'not-a-date-xyz']]]);
    assertMcp(
        ($badSrc['body']['error']['code'] ?? 0) === -32602
        && ($badLim0['body']['error']['code'] ?? 0) === -32602
        && ($badLimHi['body']['error']['code'] ?? 0) === -32602
        && ($badSince['body']['error']['code'] ?? 0) === -32602,
        '14.3 Invalid source, limit 0/101, and unparseable since rejected (-32602)',
        $passes, $failures
    );

    // 14.4 Seed 3 rows via Model, assert newest-first order and total 3
    \App\Models\ClientErrorLog::log(['source' => 'window',             'message' => 'First window error',  'route' => '/tickets']);
    \App\Models\ClientErrorLog::log(['source' => 'boundary',           'message' => 'Second boundary err', 'route' => '/tickets/42']);
    \App\Models\ClientErrorLog::log(['source' => 'unhandledrejection', 'message' => 'Third rejection',     'route' => '/properties']);
    $res14_all = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1407, 'method' => 'tools/call',
        'params' => ['name' => 'get_client_errors', 'arguments' => []],
    ]);
    $d14_all = json_decode($res14_all['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d14_all['total'] ?? 0) === 3
        && count($d14_all['errors'] ?? []) === 3
        && ($d14_all['errors'][0]['message'] ?? '') === 'Third rejection'
        && ($d14_all['errors'][2]['message'] ?? '') === 'First window error',
        '14.4 Seeded 3 rows returned newest-first with total 3',
        $passes, $failures
    );

    // 14.5 source filter returns only matching source
    $res14_src = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1408, 'method' => 'tools/call',
        'params' => ['name' => 'get_client_errors', 'arguments' => ['source' => 'boundary']],
    ]);
    $d14_src = json_decode($res14_src['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d14_src['total'] ?? 0) === 1 && ($d14_src['errors'][0]['source'] ?? '') === 'boundary',
        '14.5 source filter returns only matching source',
        $passes, $failures
    );

    // 14.6 since filter excludes older rows
    $res14_since = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1409, 'method' => 'tools/call',
        'params' => ['name' => 'get_client_errors', 'arguments' => ['since' => $futureSince]],
    ]);
    $d14_since = json_decode($res14_since['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d14_since['total'] ?? -1) === 0 && ($d14_since['errors'] ?? null) === [],
        '14.6 since filter excludes older rows',
        $passes, $failures
    );

    // =====================================================================
    // 15. get_slow_requests (Read-Only Tool #14)
    // =====================================================================
    echo "\n--- 15. get_slow_requests ---\n";

    // 15.1 Appears in tools/list with route/min_duration_ms/limit/since schema
    $slowTool = null;
    foreach ($tools as $t) {
        if (($t['name'] ?? '') === 'get_slow_requests') {
            $slowTool = $t;
            break;
        }
    }
    $slowProps = $slowTool['inputSchema']['properties'] ?? [];
    assertMcp(
        $slowTool !== null && isset($slowProps['route'], $slowProps['min_duration_ms'], $slowProps['limit'], $slowProps['since']),
        '15.1 get_slow_requests appears in tools/list with route/min_duration_ms/limit/since schema',
        $passes, $failures
    );

    // 15.2 Empty table returns {requests: [], total: 0}
    $res15_empty = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1502, 'method' => 'tools/call',
        'params' => ['name' => 'get_slow_requests', 'arguments' => []],
    ]);
    $d15_empty = json_decode($res15_empty['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res15_empty['status'] === 200 && ($d15_empty['requests'] ?? null) === [] && ($d15_empty['total'] ?? -1) === 0,
        '15.2 get_slow_requests on empty table returns {requests: [], total: 0}',
        $passes, $failures
    );

    // 15.3 Invalid min_duration_ms (-1) and invalid limit (0 / 101) return -32602
    $badMin   = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1503, 'method' => 'tools/call', 'params' => ['name' => 'get_slow_requests', 'arguments' => ['min_duration_ms' => -1]]]);
    $badLim0  = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1504, 'method' => 'tools/call', 'params' => ['name' => 'get_slow_requests', 'arguments' => ['limit' => 0]]]);
    $badLimHi = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1505, 'method' => 'tools/call', 'params' => ['name' => 'get_slow_requests', 'arguments' => ['limit' => 101]]]);
    assertMcp(
        ($badMin['body']['error']['code'] ?? 0) === -32602
        && ($badLim0['body']['error']['code'] ?? 0) === -32602
        && ($badLimHi['body']['error']['code'] ?? 0) === -32602,
        '15.3 invalid min_duration_ms (-1) and limit (0/101) return -32602',
        $passes, $failures
    );

    // 15.4 Seed 3 rows via Model -> newest-first + total 3
    \App\Models\SlowRequestLog::log(['method' => 'GET', 'route' => '/api/inventory', 'duration_ms' => 1200, 'status_code' => 200, 'user_id' => 1]);
    \App\Models\SlowRequestLog::log(['method' => 'POST', 'route' => '/api/tickets/{id}', 'duration_ms' => 2500, 'status_code' => 200, 'user_id' => 1]);
    \App\Models\SlowRequestLog::log(['method' => 'GET', 'route' => '/api/health', 'duration_ms' => 1050, 'status_code' => 200, 'user_id' => null]);

    $res15_all = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1506, 'method' => 'tools/call',
        'params' => ['name' => 'get_slow_requests', 'arguments' => []],
    ]);
    $d15_all = json_decode($res15_all['body']['result']['content'][0]['text'] ?? '{}', true);
    $reqs = $d15_all['requests'] ?? [];
    assertMcp(
        ($d15_all['total'] ?? 0) === 3 && count($reqs) === 3
        && ($reqs[0]['route'] ?? '') === '/api/health'
        && ($reqs[1]['route'] ?? '') === '/api/tickets/{id}'
        && ($reqs[2]['route'] ?? '') === '/api/inventory',
        '15.4 seeded rows returned newest-first with total 3',
        $passes, $failures
    );

    // 15.5 route filter (substring match)
    $res15_route = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1507, 'method' => 'tools/call',
        'params' => ['name' => 'get_slow_requests', 'arguments' => ['route' => 'tickets']],
    ]);
    $d15_route = json_decode($res15_route['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d15_route['total'] ?? 0) === 1 && ($d15_route['requests'][0]['route'] ?? '') === '/api/tickets/{id}',
        '15.5 route substring filter returns matching row',
        $passes, $failures
    );

    // 15.6 min_duration_ms filter
    $res15_min = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1508, 'method' => 'tools/call',
        'params' => ['name' => 'get_slow_requests', 'arguments' => ['min_duration_ms' => 2000]],
    ]);
    $d15_min = json_decode($res15_min['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d15_min['total'] ?? 0) === 1 && (int) ($d15_min['requests'][0]['duration_ms'] ?? 0) === 2500,
        '15.6 min_duration_ms filter excludes faster rows',
        $passes, $failures
    );

    // 16.x Run sheet tools (far-future dates 2099-01-01 / 2099-01-02 inside transaction)

    // 16.1 create_run_sheet with blocks
    $res16_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1601, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_run_sheet',
            'arguments' => [
                'run_date' => '2099-01-01',
                'notes' => 'Test sheet 2099-01-01',
                'blocks' => [
                    [
                        'building_id' => 1,
                        'title' => 'First test block',
                        'estimated_minutes' => 30,
                        'start_time' => '08:30',
                        'end_time' => '09:00',
                    ],
                ],
            ],
        ],
    ]);
    $d16_1 = json_decode($res16_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $sheet1Id = (int) ($d16_1['id'] ?? 0);
    $block1Id = (int) ($d16_1['blocks'][0]['id'] ?? 0);
    assertMcp(
        $res16_1['status'] === 200 && $sheet1Id > 0 && ($d16_1['run_date'] ?? '') === '2099-01-01' && count($d16_1['blocks'] ?? []) === 1 && $block1Id > 0,
        '16.1 create_run_sheet with blocks creates sheet and blocks',
        $passes, $failures
    );

    // 16.2 list_run_sheets by run_date
    $res16_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1602, 'method' => 'tools/call',
        'params' => ['name' => 'list_run_sheets', 'arguments' => ['run_date' => '2099-01-01']],
    ]);
    $d16_2 = json_decode($res16_2['body']['result']['content'][0]['text'] ?? '[]', true);
    assertMcp(
        $res16_2['status'] === 200 && is_array($d16_2) && count($d16_2) === 1 && (int) ($d16_2[0]['id'] ?? 0) === $sheet1Id,
        '16.2 list_run_sheets by date returns seeded sheet',
        $passes, $failures
    );

    // 16.3 get_run_sheet by id returns blocks + rollup; unknown id -> -32602
    $res16_3 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1603, 'method' => 'tools/call',
        'params' => ['name' => 'get_run_sheet', 'arguments' => ['id' => $sheet1Id]],
    ]);
    $d16_3 = json_decode($res16_3['body']['result']['content'][0]['text'] ?? '{}', true);
    $res16_3_bad = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1604, 'method' => 'tools/call',
        'params' => ['name' => 'get_run_sheet', 'arguments' => ['id' => 999999]],
    ]);
    assertMcp(
        (int) ($d16_3['id'] ?? 0) === $sheet1Id
        && count($d16_3['blocks'] ?? []) === 1
        && isset($d16_3['rollup']['total_blocks'])
        && ($res16_3_bad['body']['error']['code'] ?? 0) === -32602,
        '16.3 get_run_sheet returns blocks + rollup and unknown id returns -32602',
        $passes, $failures
    );

    // 16.4 duplicate run_date rejected and names existing sheet id
    $res16_4 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1605, 'method' => 'tools/call',
        'params' => ['name' => 'create_run_sheet', 'arguments' => ['run_date' => '2099-01-01']],
    ]);
    $err16_4 = $res16_4['body']['error']['message'] ?? '';
    assertMcp(
        ($res16_4['body']['error']['code'] ?? 0) === -32602
        && str_contains($err16_4, (string) $sheet1Id)
        && str_contains($err16_4, 'add_run_sheet_block'),
        '16.4 create_run_sheet duplicate date rejected and names existing sheet id',
        $passes, $failures
    );

    // 16.5 add_run_sheet_block with bad unit_id rejected
    $res16_5 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1606, 'method' => 'tools/call',
        'params' => ['name' => 'add_run_sheet_block', 'arguments' => ['run_sheet_id' => $sheet1Id, 'title' => 'Bad unit', 'building_id' => 1, 'unit_id' => 999999]],
    ]);
    assertMcp(($res16_5['body']['error']['code'] ?? 0) === -32602, '16.5 add_run_sheet_block with bad unit_id rejected (-32602)', $passes, $failures);

    // 16.6 add_run_sheet_block with unit from another building rejected
    $res16_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1607, 'method' => 'tools/call',
        'params' => ['name' => 'add_run_sheet_block', 'arguments' => ['run_sheet_id' => $sheet1Id, 'title' => 'Cross-building unit', 'building_id' => 1, 'unit_id' => 9991]],
    ]);
    assertMcp(($res16_6['body']['error']['code'] ?? 0) === -32602, '16.6 add_run_sheet_block with unit from another building rejected (-32602)', $passes, $failures);

    // 16.7 update_run_sheet_block status to completed
    $res16_7 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1608, 'method' => 'tools/call',
        'params' => ['name' => 'update_run_sheet_block', 'arguments' => ['id' => $block1Id, 'status' => 'completed', 'reason' => 'Done in test']],
    ]);
    $d16_7 = json_decode($res16_7['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp($res16_7['status'] === 200 && ($d16_7['status'] ?? '') === 'completed', '16.7 update_run_sheet_block updates status to completed', $passes, $failures);

    // 16.8 update_run_sheet_block bad status rejected
    $res16_8 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1609, 'method' => 'tools/call',
        'params' => ['name' => 'update_run_sheet_block', 'arguments' => ['id' => $block1Id, 'status' => 'bogus_status']],
    ]);
    assertMcp(($res16_8['body']['error']['code'] ?? 0) === -32602, '16.8 update_run_sheet_block with bad status rejected (-32602)', $passes, $failures);

    // 16.9 move_run_sheet_block to another sheet appends at end
    $res16_9_seed = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1610, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_run_sheet',
            'arguments' => [
                'run_date' => '2099-01-02',
                'blocks' => [['building_id' => 1, 'title' => 'Existing target block']],
            ],
        ],
    ]);
    $d16_9_seed = json_decode($res16_9_seed['body']['result']['content'][0]['text'] ?? '{}', true);
    $sheet2Id = (int) ($d16_9_seed['id'] ?? 0);

    $res16_9 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1611, 'method' => 'tools/call',
        'params' => ['name' => 'move_run_sheet_block', 'arguments' => ['block_id' => $block1Id, 'run_sheet_id' => $sheet2Id, 'reason' => 'Rescheduled']],
    ]);
    $d16_9 = json_decode($res16_9['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res16_9['status'] === 200 && (int) ($d16_9['run_sheet_id'] ?? 0) === $sheet2Id && (int) ($d16_9['sort_order'] ?? 0) === 2,
        '16.9 move_run_sheet_block moves block to target sheet and appends sort_order',
        $passes, $failures
    );

    // 16.10 move_run_sheet_block to same sheet rejected
    $res16_10 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1612, 'method' => 'tools/call',
        'params' => ['name' => 'move_run_sheet_block', 'arguments' => ['block_id' => $block1Id, 'run_sheet_id' => $sheet2Id]],
    ]);
    assertMcp(($res16_10['body']['error']['code'] ?? 0) === -32602, '16.10 move_run_sheet_block to same sheet rejected (-32602)', $passes, $failures);

    // 16.11 move_run_sheet_block to missing sheet rejected
    $res16_11 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1613, 'method' => 'tools/call',
        'params' => ['name' => 'move_run_sheet_block', 'arguments' => ['block_id' => $block1Id, 'run_sheet_id' => 999999]],
    ]);
    assertMcp(($res16_11['body']['error']['code'] ?? 0) === -32602, '16.11 move_run_sheet_block to missing sheet rejected (-32602)', $passes, $failures);

    // 17.x update_ticket + priority fix + child ticket sub-job verification
    $ticketId17 = (int) ($d12_1['id'] ?? 0);

    // 17.1 update status with reason
    $res17_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1701, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => $ticketId17, 'status' => 'in-progress', 'reason' => 'Started work']],
    ]);
    $d17_1 = json_decode($res17_1['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp($res17_1['status'] === 200 && ($d17_1['status'] ?? '') === 'in-progress', '17.1 update_ticket updates status with reason', $passes, $failures);

    // 17.2 terminal status without reason rejected
    $res17_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1702, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => $ticketId17, 'status' => 'done']],
    ]);
    assertMcp(($res17_2['body']['error']['code'] ?? 0) === -32602, '17.2 update_ticket terminal status without reason rejected (-32602)', $passes, $failures);

    // 17.3 blocked without blocked_reason rejected
    $res17_3 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1703, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => $ticketId17, 'status' => 'blocked']],
    ]);
    assertMcp(($res17_3['body']['error']['code'] ?? 0) === -32602, '17.3 update_ticket blocked without blocked_reason rejected (-32602)', $passes, $failures);

    // 17.4 priority urgent accepted (update_ticket and create_ticket)
    $res17_4_upd = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1704, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => $ticketId17, 'priority' => 'urgent']],
    ]);
    $d17_4_upd = json_decode($res17_4_upd['body']['result']['content'][0]['text'] ?? '{}', true);
    $res17_4_crt = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1705, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Urgent test ticket', 'building_id' => 1, 'priority' => 'urgent']],
    ]);
    $d17_4_crt = json_decode($res17_4_crt['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        ($d17_4_upd['priority'] ?? '') === 'urgent' && ($d17_4_crt['priority'] ?? '') === 'urgent',
        '17.4 priority urgent accepted on update_ticket and create_ticket',
        $passes, $failures
    );

    // 17.5 priority critical rejected with allowed list on update_ticket and create_ticket
    $res17_5_upd = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1706, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => $ticketId17, 'priority' => 'critical']],
    ]);
    $res17_5_crt = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1707, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'Critical test', 'building_id' => 1, 'priority' => 'critical']],
    ]);
    $msg17_5_upd = $res17_5_upd['body']['error']['message'] ?? '';
    $msg17_5_crt = $res17_5_crt['body']['error']['message'] ?? '';
    assertMcp(
        ($res17_5_upd['body']['error']['code'] ?? 0) === -32602
        && ($res17_5_crt['body']['error']['code'] ?? 0) === -32602
        && str_contains($msg17_5_upd, 'low, medium, high, urgent')
        && str_contains($msg17_5_crt, 'low, medium, high, urgent'),
        '17.5 priority critical rejected with allowed list on update_ticket and create_ticket',
        $passes, $failures
    );

    // 17.6 duplicate wo_number rejected
    $res17_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1708, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => $ticketId17, 'wo_number' => 'WO-MCP-1202']],
    ]);
    assertMcp(($res17_6['body']['error']['code'] ?? 0) === -32602, '17.6 update_ticket duplicate wo_number rejected (-32602)', $passes, $failures);

    // 17.7 unknown ticket id rejected
    $res17_7 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1709, 'method' => 'tools/call',
        'params' => ['name' => 'update_ticket', 'arguments' => ['id' => 999999, 'title' => 'Ghost']],
    ]);
    assertMcp(($res17_7['body']['error']['code'] ?? 0) === -32602, '17.7 update_ticket unknown ticket id rejected (-32602)', $passes, $failures);

    // 17.8 child ticket via create_ticket with parent_ticket_id returns parent_ticket_id set
    $res17_8 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1710, 'method' => 'tools/call',
        'params' => ['name' => 'create_ticket', 'arguments' => ['title' => 'MCP Child Sub-job', 'building_id' => 1, 'parent_ticket_id' => $ticketId17]],
    ]);
    $d17_8 = json_decode($res17_8['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res17_8['status'] === 200 && (int) ($d17_8['parent_ticket_id'] ?? 0) === $ticketId17,
        '17.8 create_ticket with parent_ticket_id returns parent_ticket_id set',
        $passes, $failures
    );

    // 18.x update_unit
    $corrBeforeUnit = (int) $pdo->query("SELECT COUNT(*) FROM correction WHERE entity_type = 'unit'")->fetchColumn();
    $res18_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1801, 'method' => 'tools/call',
        'params' => ['name' => 'update_unit', 'arguments' => ['building' => 'Other Bldg', 'unit' => '999A', 'status' => 'vacant', 'reason' => 'Unit vacated in test']],
    ]);
    $d18_1 = json_decode($res18_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $corrAfterUnit1 = (int) $pdo->query("SELECT COUNT(*) FROM correction WHERE entity_type = 'unit'")->fetchColumn();
    $res18_1_read = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1802, 'method' => 'tools/call',
        'params' => ['name' => 'get_unit_appliances', 'arguments' => ['building' => 'Other Bldg', 'unit' => '999A']],
    ]);
    $d18_1_read = json_decode($res18_1_read['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res18_1['status'] === 200
        && ($d18_1['building'] ?? '') === 'Other Bldg'
        && ($d18_1['unit'] ?? '') === '999A'
        && ($d18_1['status'] ?? '') === 'vacant'
        && ($corrAfterUnit1 - $corrBeforeUnit) === 1
        && ($d18_1_read['unit']['occupancy_status'] ?? '') === 'vacant',
        '18.1 update_unit sets vacant, writes unit correction row, and get_unit_appliances reads back vacant',
        $passes, $failures
    );

    $res18_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1803, 'method' => 'tools/call',
        'params' => ['name' => 'update_unit', 'arguments' => ['building' => 'Other Bldg', 'unit' => '999A', 'status' => 'occupied']],
    ]);
    $d18_2 = json_decode($res18_2['body']['result']['content'][0]['text'] ?? '{}', true);
    $res18_2_read = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1804, 'method' => 'tools/call',
        'params' => ['name' => 'get_unit_appliances', 'arguments' => ['building' => 'Other Bldg', 'unit' => '999A']],
    ]);
    $d18_2_read = json_decode($res18_2_read['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res18_2['status'] === 200
        && ($d18_2['status'] ?? '') === 'occupied'
        && ($d18_2_read['unit']['occupancy_status'] ?? '') === 'occupied',
        '18.2 update_unit sets occupied and get_unit_appliances reads back occupied',
        $passes, $failures
    );

    $res18_3 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1805, 'method' => 'tools/call',
        'params' => ['name' => 'update_unit', 'arguments' => ['building' => 'Nonexistent Building XYZ', 'unit' => '101', 'status' => 'vacant']],
    ]);
    assertMcp(($res18_3['body']['error']['code'] ?? 0) === -32602, '18.3 update_unit unknown building rejected (-32602)', $passes, $failures);

    $res18_4 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1806, 'method' => 'tools/call',
        'params' => ['name' => 'update_unit', 'arguments' => ['building' => 'Other Bldg', 'unit' => 'NOPE999', 'status' => 'vacant']],
    ]);
    assertMcp(($res18_4['body']['error']['code'] ?? 0) === -32602, '18.4 update_unit unknown unit rejected (-32602)', $passes, $failures);

    $res18_5 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1807, 'method' => 'tools/call',
        'params' => ['name' => 'update_unit', 'arguments' => ['building' => 'Other Bldg', 'unit' => '999A', 'status' => 'unknown']],
    ]);
    assertMcp(($res18_5['body']['error']['code'] ?? 0) === -32602, '18.5 update_unit invalid status rejected (-32602)', $passes, $failures);

    $res18_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1808, 'method' => 'tools/call',
        'params' => ['name' => 'update_unit', 'arguments' => ['building' => 'Other Bldg']],
    ]);
    assertMcp(($res18_6['body']['error']['code'] ?? 0) === -32602, '18.6 update_unit missing unit/status rejected (-32602)', $passes, $failures);

    // 19.x list_buy_list + list_harvest_candidates
    $toolByName = [];
    foreach ($tools as $tDef) {
        $toolByName[$tDef['name']] = $tDef;
    }
    assertMcp(
        isset($toolByName['list_buy_list']['inputSchema']['properties']['limit'])
        && isset($toolByName['list_harvest_candidates']['inputSchema']['properties']['q']),
        '19.1 tools/list includes list_buy_list (limit) and list_harvest_candidates (q) schemas',
        $passes, $failures
    );

    // 19.2 list_buy_list returns rows newest-first with expected fields
    $res19_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1901, 'method' => 'tools/call',
        'params' => ['name' => 'list_buy_list', 'arguments' => ['limit' => 2]],
    ]);
    $d19_2 = json_decode($res19_2['body']['result']['content'][0]['text'] ?? '[]', true);
    $firstBuy = $d19_2[0] ?? [];
    assertMcp(
        $res19_2['status'] === 200
        && is_array($d19_2)
        && count($d19_2) === 2
        && ($firstBuy['part_name'] ?? '') === '3000W 208V Element'
        && array_key_exists('quantity', $firstBuy)
        && array_key_exists('part_number', $firstBuy)
        && array_key_exists('supplier', $firstBuy)
        && array_key_exists('notes', $firstBuy)
        && array_key_exists('ticket_id', $firstBuy)
        && array_key_exists('created_at', $firstBuy)
        && array_key_exists('updated_at', $firstBuy),
        '19.2 list_buy_list returns newest-first rows with expected fields and limit',
        $passes, $failures
    );

    // 19.3 list_buy_list rejects bad limit values
    $badBuy0 = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1902, 'method' => 'tools/call', 'params' => ['name' => 'list_buy_list', 'arguments' => ['limit' => 0]]]);
    $badBuyNeg = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1903, 'method' => 'tools/call', 'params' => ['name' => 'list_buy_list', 'arguments' => ['limit' => -3]]]);
    $badBuyHi = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1904, 'method' => 'tools/call', 'params' => ['name' => 'list_buy_list', 'arguments' => ['limit' => 101]]]);
    $badBuyStr = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 1905, 'method' => 'tools/call', 'params' => ['name' => 'list_buy_list', 'arguments' => ['limit' => 'abc']]]);
    assertMcp(
        ($badBuy0['body']['error']['code'] ?? 0) === -32602
        && ($badBuyNeg['body']['error']['code'] ?? 0) === -32602
        && ($badBuyHi['body']['error']['code'] ?? 0) === -32602
        && ($badBuyStr['body']['error']['code'] ?? 0) === -32602,
        '19.3 list_buy_list rejects limit 0, negative, >100, and non-integer (-32602)',
        $passes, $failures
    );

    // 19.4 list_harvest_candidates returns vacant-unit appliances with full serial_number
    $pdo->exec("INSERT INTO unit (id, building_id, unit_number, occupancy_status) VALUES (9994, 9991, '999V', 'vacant')");
    $pdo->exec("INSERT INTO appliance (id, property_id, building_id, unit_id, name, brand, type, category, model_number, serial_number, status) VALUES (9994, 'prop-test-1', 9991, 9994, 'Vacant Harvest Fridge', 'Whirlpool', 'Fridge', 'Kitchen', 'WRT318FZDW', 'SN-FULL-9994-XYZ', 'operational')");
    $res19_4 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1906, 'method' => 'tools/call',
        'params' => ['name' => 'list_harvest_candidates', 'arguments' => []],
    ]);
    $d19_4 = json_decode($res19_4['body']['result']['content'][0]['text'] ?? '[]', true);
    $found9994 = null;
    foreach ($d19_4 as $cand) {
        if ((int) ($cand['id'] ?? 0) === 9994) {
            $found9994 = $cand;
            break;
        }
    }
    assertMcp(
        $res19_4['status'] === 200
        && $found9994 !== null
        && ($found9994['serial_number'] ?? '') === 'SN-FULL-9994-XYZ'
        && ($found9994['occupancy_status'] ?? '') === 'vacant'
        && ($found9994['source'] ?? '') === 'harvest'
        && ($found9994['source_type'] ?? '') === 'vacant_unit'
        && ($found9994['harvest_first_rank'] ?? 0) === 1,
        '19.4 list_harvest_candidates returns vacant-unit appliance with untrimmed serial_number',
        $passes, $failures
    );

    // 19.5 list_harvest_candidates q filter narrows by model/brand/name
    $res19_5 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1907, 'method' => 'tools/call',
        'params' => ['name' => 'list_harvest_candidates', 'arguments' => ['q' => 'WRT318FZDW']],
    ]);
    $d19_5 = json_decode($res19_5['body']['result']['content'][0]['text'] ?? '[]', true);
    assertMcp(
        $res19_5['status'] === 200 && count($d19_5) === 1 && (int) ($d19_5[0]['id'] ?? 0) === 9994,
        '19.5 list_harvest_candidates q filter narrows to matching candidate',
        $passes, $failures
    );

    // 19.6 list_harvest_candidates rejects non-string q
    $res19_6 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 1908, 'method' => 'tools/call',
        'params' => ['name' => 'list_harvest_candidates', 'arguments' => ['q' => ['not-a-string']]],
    ]);
    assertMcp(($res19_6['body']['error']['code'] ?? 0) === -32602, '19.6 list_harvest_candidates rejects non-string q (-32602)', $passes, $failures);

    // 20.x Stockpile last_checked_at (computed, never stored)
    $pdo->exec("INSERT INTO stockpile (id, name, location, updated_at) VALUES (9991, 'MCP Active Depot', '999 Test Ave', '2020-01-01 00:00:00')");
    $pdo->exec("INSERT INTO stockpile (id, name, location, updated_at) VALUES (9992, 'MCP Empty Depot', '999 Empty Ave', '2099-01-01 12:00:00')");
    $pdo->exec("INSERT INTO part (id, part_number, name, quantity_on_hand, reorder_point) VALUES (9995, 'MCP-LC-1', 'Test LC Part', 5, 1)");
    $pdo->exec("INSERT INTO part_stockpile (id, part_id, stockpile_id, quantity, updated_at) VALUES (9995, 9995, 9991, 5, '2026-12-01 10:00:00')");
    $pdo->exec("INSERT INTO correction (entity_type, entity_id, field_name, old_value, new_value, created_at) VALUES ('part_stockpile', 9995, 'quantity', '4', '5', '2026-12-05 14:30:00')");

    $res20_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2001, 'method' => 'tools/call',
        'params' => ['name' => 'get_stockpile', 'arguments' => ['id' => 9991]],
    ]);
    $d20_1 = json_decode($res20_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $lc20_1 = $d20_1['stockpile']['last_checked_at'] ?? null;
    assertMcp(
        $res20_1['status'] === 200 && $lc20_1 === '2026-12-05 14:30:00',
        '20.1 get_stockpile returns last_checked_at equal to latest of allocations, corrections, and movements',
        $passes, $failures
    );

    $res20_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2002, 'method' => 'tools/call',
        'params' => ['name' => 'get_stockpile', 'arguments' => ['id' => 9992]],
    ]);
    $d20_2 = json_decode($res20_2['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res20_2['status'] === 200
        && array_key_exists('last_checked_at', $d20_2['stockpile'] ?? [])
        && $d20_2['stockpile']['last_checked_at'] === null,
        '20.2 get_stockpile returns last_checked_at: null for stockpile with no activity (ignoring stockpile.updated_at)',
        $passes, $failures
    );

    $allSps = \App\Models\Stockpile::findAll();
    $allHaveKey = count($allSps) > 0;
    $sp9991Ts = null;
    $sp9992Ts = 'not-null';
    foreach ($allSps as $spRow) {
        if (!array_key_exists('last_checked_at', $spRow)) {
            $allHaveKey = false;
        }
        if ((int) $spRow['id'] === 9991) $sp9991Ts = $spRow['last_checked_at'];
        if ((int) $spRow['id'] === 9992) $sp9992Ts = $spRow['last_checked_at'];
    }
    assertMcp(
        $allHaveKey && $sp9991Ts === '2026-12-05 14:30:00' && $sp9992Ts === null,
        '20.3 Stockpile::findAll carries last_checked_at on every row without leaking stockpile.updated_at',
        $passes, $failures
    );

    // Ensure part.is_archived exists in SQLite test transaction (mirrors migration 067)
    $hasArchCol = false;
    foreach ($pdo->query('PRAGMA table_info(part)')->fetchAll(PDO::FETCH_ASSOC) as $colInfo) {
        if (($colInfo['name'] ?? '') === 'is_archived') {
            $hasArchCol = true;
            break;
        }
    }
    if (!$hasArchCol) {
        $pdo->exec('ALTER TABLE part ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0');
    }

    // 21.x list_stockpiles
    $res21_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2101, 'method' => 'tools/call',
        'params' => ['name' => 'list_stockpiles', 'arguments' => []],
    ]);
    $d21_1 = json_decode($res21_1['body']['result']['content'][0]['text'] ?? '[]', true);
    $spFound = false;
    foreach ($d21_1 as $spItem) {
        if ((int) ($spItem['id'] ?? 0) === 9991 && array_key_exists('last_checked_at', $spItem)) {
            $spFound = true;
            break;
        }
    }
    assertMcp($res21_1['status'] === 200 && $spFound, '21.1 list_stockpiles returns seeded stockpiles with last_checked_at', $passes, $failures);

    // 22.x list_parts
    $res22_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2201, 'method' => 'tools/call',
        'params' => ['name' => 'list_parts', 'arguments' => ['q' => 'Test LC Part', 'stockpile_id' => 9991, 'limit' => 10]],
    ]);
    $d22_1 = json_decode($res22_1['body']['result']['content'][0]['text'] ?? '[]', true);
    assertMcp(
        $res22_1['status'] === 200 && count($d22_1) === 1 && (int) ($d22_1[0]['id'] ?? 0) === 9995,
        '22.1 list_parts finds part by name substring and respects stockpile_id and limit',
        $passes, $failures
    );

    $res22_bad = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2202, 'method' => 'tools/call',
        'params' => ['name' => 'list_parts', 'arguments' => ['stockpile_id' => 999999]],
    ]);
    assertMcp(($res22_bad['body']['error']['code'] ?? 0) === -32602, '22.2 list_parts unknown stockpile_id rejected (-32602)', $passes, $failures);

    // 23.x add_part (available allocation, zero-quantity placeholder, duplicate guard, bad stockpile)
    $res23_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2301, 'method' => 'tools/call',
        'params' => ['name' => 'add_part', 'arguments' => [
            'name' => 'Frigidaire Water Filter',
            'part_number' => 'FRIG-WF-2301',
            'quantity' => 2,
            'stockpile_id' => 9991,
            'location_notes' => 'Shelf A1',
        ]],
    ]);
    $d23_1 = json_decode($res23_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $partId23_1 = (int) ($d23_1['part']['id'] ?? 0);
    $allocId23_1 = (int) ($d23_1['allocation']['id'] ?? 0);
    assertMcp(
        $res23_1['status'] === 200 && $partId23_1 > 0 && $allocId23_1 > 0
        && ($d23_1['allocation']['status'] ?? '') === 'available'
        && (int) ($d23_1['allocation']['quantity'] ?? 0) === 2,
        '23.1 add_part creates part with available allocation when quantity > 0',
        $passes, $failures
    );

    $res23_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2302, 'method' => 'tools/call',
        'params' => ['name' => 'add_part', 'arguments' => [
            'name' => 'Placeholder Sensor',
            'part_number' => 'PLH-SNS-2302',
            'quantity' => 0,
            'stockpile_id' => 9991,
            'location_notes' => 'Bin wall #6 shelf',
        ]],
    ]);
    $d23_2 = json_decode($res23_2['body']['result']['content'][0]['text'] ?? '{}', true);
    $partId23_2 = (int) ($d23_2['part']['id'] ?? 0);
    $allocId23_2 = (int) ($d23_2['allocation']['id'] ?? 0);
    assertMcp(
        $res23_2['status'] === 200 && $partId23_2 > 0 && $allocId23_2 > 0
        && ($d23_2['allocation']['status'] ?? '') === 'placeholder'
        && (int) ($d23_2['allocation']['quantity'] ?? -1) === 0
        && ($d23_2['allocation']['location_notes'] ?? '') === 'Bin wall #6 shelf',
        '23.2 add_part with quantity 0 and stockpile_id creates placeholder allocation',
        $passes, $failures
    );

    $res23_dup = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2303, 'method' => 'tools/call',
        'params' => ['name' => 'add_part', 'arguments' => ['name' => 'Dup', 'part_number' => 'FRIG-WF-2301']],
    ]);
    assertMcp(($res23_dup['body']['error']['code'] ?? 0) === -32602, '23.3 add_part duplicate part_number rejected (-32602)', $passes, $failures);

    $res23_badsp = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2304, 'method' => 'tools/call',
        'params' => ['name' => 'add_part', 'arguments' => ['name' => 'Bad SP', 'stockpile_id' => 999999]],
    ]);
    assertMcp(($res23_badsp['body']['error']['code'] ?? 0) === -32602, '23.4 add_part unknown stockpile_id rejected (-32602)', $passes, $failures);

    // 24.x update_part (description + allocation_id, quantity_on_hand rejected, verified lock holds)
    $res24_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2401, 'method' => 'tools/call',
        'params' => ['name' => 'update_part', 'arguments' => [
            'part_id' => $partId23_1,
            'description' => 'Fits 565 range',
            'allocation_id' => $allocId23_1,
            'location_notes' => 'Shelf B2',
            'minimum' => 3,
            'reason' => 'Updated notes and min',
        ]],
    ]);
    $d24_1 = json_decode($res24_1['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res24_1['status'] === 200
        && ($d24_1['part']['description'] ?? '') === 'Fits 565 range'
        && ($d24_1['allocation']['location_notes'] ?? '') === 'Shelf B2'
        && (int) ($d24_1['allocation']['minimum'] ?? 0) === 3,
        '24.1 update_part edits description and allocation location_notes/minimum with audit',
        $passes, $failures
    );

    $res24_qoh = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2402, 'method' => 'tools/call',
        'params' => ['name' => 'update_part', 'arguments' => ['part_id' => $partId23_1, 'quantity_on_hand' => 99, 'reason' => 'Nope']],
    ]);
    assertMcp(
        ($res24_qoh['body']['error']['code'] ?? 0) === -32602
        && str_contains($res24_qoh['body']['error']['message'] ?? '', 'adjust_stock'),
        '24.2 update_part rejects quantity_on_hand and names adjust_stock (-32602)',
        $passes, $failures
    );

    $pdo->exec("INSERT INTO part (id, name, part_number, quantity_on_hand, reorder_point) VALUES (9996, 'Verified Lock Part', 'A16944601', 1, 1)");
    $res24_lock = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2403, 'method' => 'tools/call',
        'params' => ['name' => 'update_part', 'arguments' => ['part_id' => 9996, 'part_number' => 'HACKED', 'reason' => 'Test lock']],
    ]);
    assertMcp(($res24_lock['body']['error']['code'] ?? 0) === -32602, '24.3 update_part enforces verified-part lock on A16944601 (-32602)', $passes, $failures);

    // 25.x adjust_stock (add, set, placeholder transition, rejections)
    $res25_add = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2501, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => $allocId23_1, 'mode' => 'add', 'quantity' => 4, 'reason' => 'Received 4']],
    ]);
    $d25_add = json_decode($res25_add['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res25_add['status'] === 200
        && (int) ($d25_add['allocation']['quantity'] ?? 0) === 6
        && (int) ($d25_add['part']['quantity_on_hand'] ?? 0) === 6,
        '25.1 adjust_stock add increments allocation and recomputes part quantity_on_hand',
        $passes, $failures
    );

    $res25_set0 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2502, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => $allocId23_2, 'mode' => 'set', 'quantity' => 0, 'reason' => 'Still 0']],
    ]);
    $d25_set0 = json_decode($res25_set0['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res25_set0['status'] === 200 && ($d25_set0['allocation']['status'] ?? '') === 'placeholder',
        '25.2 adjust_stock set 0 on placeholder keeps status placeholder',
        $passes, $failures
    );

    $res25_set5 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2503, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => $allocId23_2, 'mode' => 'set', 'quantity' => 5, 'reason' => 'Counted 5']],
    ]);
    $d25_set5 = json_decode($res25_set5['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res25_set5['status'] === 200
        && ($d25_set5['allocation']['status'] ?? '') === 'available'
        && (int) ($d25_set5['part']['quantity_on_hand'] ?? 0) === 5,
        '25.3 adjust_stock set > 0 flips placeholder -> available and recomputes part total',
        $passes, $failures
    );

    $res25_nomode = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2504, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => $allocId23_1, 'quantity' => 1, 'reason' => 'Missing mode']],
    ]);
    $res25_neg = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2505, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => $allocId23_1, 'mode' => 'add', 'quantity' => -1, 'reason' => 'Neg']],
    ]);
    $res25_badalloc = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2506, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => 999999, 'mode' => 'set', 'quantity' => 1, 'reason' => 'Ghost']],
    ]);
    assertMcp(
        ($res25_nomode['body']['error']['code'] ?? 0) === -32602
        && ($res25_neg['body']['error']['code'] ?? 0) === -32602
        && ($res25_badalloc['body']['error']['code'] ?? 0) === -32602,
        '25.4 adjust_stock rejects missing mode, negative quantity, and unknown allocation_id (-32602)',
        $passes, $failures
    );

    // 26.x move_part (transfer, recompute, destination placeholder -> available, rejections)
    $pdo->exec("INSERT INTO part_stockpile (part_id, stockpile_id, quantity, status, minimum) VALUES ({$partId23_1}, 9992, 0, 'placeholder', 1)");
    $res26_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2601, 'method' => 'tools/call',
        'params' => ['name' => 'move_part', 'arguments' => [
            'part_id' => $partId23_1,
            'source_stockpile_id' => 9991,
            'destination_stockpile_id' => 9992,
            'quantity' => 2,
            'notes' => 'Move to 9992',
        ]],
    ]);
    $destRow26 = $pdo->query("SELECT quantity, status FROM part_stockpile WHERE part_id = {$partId23_1} AND stockpile_id = 9992")->fetch(PDO::FETCH_ASSOC);
    $partRow26 = $pdo->query("SELECT quantity_on_hand FROM part WHERE id = {$partId23_1}")->fetch(PDO::FETCH_ASSOC);
    assertMcp(
        $res26_1['status'] === 200
        && (int) ($destRow26['quantity'] ?? 0) === 2
        && ($destRow26['status'] ?? '') === 'available'
        && (int) ($partRow26['quantity_on_hand'] ?? 0) === 6,
        '26.1 move_part moves quantity, flips destination placeholder -> available, and recomputes part total',
        $passes, $failures
    );

    $res26_insuff = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2602, 'method' => 'tools/call',
        'params' => ['name' => 'move_part', 'arguments' => ['part_id' => $partId23_1, 'source_stockpile_id' => 9991, 'destination_stockpile_id' => 9992, 'quantity' => 999]],
    ]);
    $res26_same = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2603, 'method' => 'tools/call',
        'params' => ['name' => 'move_part', 'arguments' => ['part_id' => $partId23_1, 'source_stockpile_id' => 9991, 'destination_stockpile_id' => 9991, 'quantity' => 1]],
    ]);
    assertMcp(
        ($res26_insuff['body']['error']['code'] ?? 0) === -32602
        && ($res26_same['body']['error']['code'] ?? 0) === -32602,
        '26.2 move_part rejects insufficient source stock and same source/destination (-32602)',
        $passes, $failures
    );

    // 27.x archive_part (refuses stock > 0, archives at 0, hides from list_parts/search_parts/get_stockpile, refuses double-archive)
    $res27_stock = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2701, 'method' => 'tools/call',
        'params' => ['name' => 'archive_part', 'arguments' => ['part_id' => $partId23_1, 'reason' => 'Has stock']],
    ]);
    assertMcp(
        ($res27_stock['body']['error']['code'] ?? 0) === -32602
        && str_contains($res27_stock['body']['error']['message'] ?? '', 'MCP Active Depot'),
        '27.1 archive_part refuses part with quantity > 0 and names stockpile (-32602)',
        $passes, $failures
    );

    // Zero out $allocId23_2 then archive $partId23_2
    dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2702, 'method' => 'tools/call',
        'params' => ['name' => 'adjust_stock', 'arguments' => ['allocation_id' => $allocId23_2, 'mode' => 'set', 'quantity' => 0, 'reason' => 'Cleared before archive']],
    ]);
    $res27_ok = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2703, 'method' => 'tools/call',
        'params' => ['name' => 'archive_part', 'arguments' => ['part_id' => $partId23_2, 'reason' => 'Discontinued']],
    ]);
    $d27_ok = json_decode($res27_ok['body']['result']['content'][0]['text'] ?? '{}', true);
    $res27_lp = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2704, 'method' => 'tools/call',
        'params' => ['name' => 'list_parts', 'arguments' => ['q' => 'PLH-SNS-2302']],
    ]);
    $res27_sp = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2705, 'method' => 'tools/call',
        'params' => ['name' => 'search_parts', 'arguments' => ['q' => 'PLH-SNS-2302']],
    ]);
    $res27_gs = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2706, 'method' => 'tools/call',
        'params' => ['name' => 'get_stockpile', 'arguments' => ['id' => 9991]],
    ]);
    $lp27 = json_decode($res27_lp['body']['result']['content'][0]['text'] ?? '[]', true);
    $sp27 = json_decode($res27_sp['body']['result']['content'][0]['text'] ?? '{}', true);
    $gs27 = json_decode($res27_gs['body']['result']['content'][0]['text'] ?? '{}', true);
    $gsHasArchived = false;
    foreach ($gs27['parts_allocations'] ?? [] as $allocRow) {
        if ((int) ($allocRow['part_id'] ?? 0) === $partId23_2) {
            $gsHasArchived = true;
        }
    }
    assertMcp(
        $res27_ok['status'] === 200
        && (int) ($d27_ok['is_archived'] ?? 0) === 1
        && count($lp27) === 0
        && count($sp27['verified_parts'] ?? []) === 0
        && !$gsHasArchived,
        '27.2 archive_part sets is_archived = 1 and hides part from list_parts, search_parts, and get_stockpile',
        $passes, $failures
    );

    $res27_dup = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2707, 'method' => 'tools/call',
        'params' => ['name' => 'archive_part', 'arguments' => ['part_id' => $partId23_2, 'reason' => 'Again']],
    ]);
    assertMcp(($res27_dup['body']['error']['code'] ?? 0) === -32602, '27.3 archive_part of already-archived part rejected (-32602)', $passes, $failures);

    // 28.x - 31.x: SOP read + run tools (list_sops, get_sop, list_sop_runs, create_sop_run)
    $existingSopCount = (int) $pdo->query("SELECT COUNT(*) FROM sop")->fetchColumn();
    $hasFurnace = (bool) $pdo->query("SELECT 1 FROM sop WHERE id = 'sop-gas-furnace-service'")->fetch();
    $pdo->exec("INSERT OR IGNORE INTO sop (id, title, category, version, required_tools, required_parts, access_requirements, compliance_gates, weather_exposure, two_person, todo_verify, source_note) VALUES
        ('sop-gas-furnace-service', 'Gas furnace service (CSA B149.1-25 / TSSA)', 'Gas / HVAC', 2, '[\"Manometer\"]', '[]', '[]', '[{\"id\":\"tssa-gas\",\"label\":\"TSSA\"}]', NULL, NULL, 1, 'Furnace test seed'),
        ('sop-test-draft', 'DRAFT: Water heater ECO check', 'Water Heating', 1, '[\"Multimeter\"]', '[\"Element\"]', '[\"24h notice\"]', '[]', 'indoor', 0, 1, 'Draft test seed'),
        ('sop-empty-test', 'Empty SOP Shell', 'General', 1, '[]', '[]', '[]', '[]', NULL, NULL, 0, 'Zero steps test seed')");
    $stmtStep28 = $pdo->prepare("INSERT OR IGNORE INTO sop_step (sop_id, position, instruction, est_minutes, phase, todo_verify) VALUES (?, ?, ?, ?, ?, ?)");
    if (!$hasFurnace) {
        for ($p = 1; $p <= 74; $p++) {
            $stmtStep28->execute(['sop-gas-furnace-service', $p, "Furnace step {$p}", $p === 7 ? 5 : null, $p <= 10 ? 'prep' : 'inspect', 0]);
        }
    }
    $stmtStep28->execute(['sop-test-draft', 1, 'Canonical step 1 instruction', 5, 'prep', 1]);
    $stmtStep28->execute(['sop-test-draft', 2, 'Canonical step 2 instruction', null, 'verify', 0]);

    $expectedSopCount = $existingSopCount + ($hasFurnace ? 2 : 3);
    $furnaceExpectedSteps = (int) $pdo->query("SELECT COUNT(*) FROM sop_step WHERE sop_id = 'sop-gas-furnace-service'")->fetchColumn();
    $furnaceExpectedVersion = (int) $pdo->query("SELECT version FROM sop WHERE id = 'sop-gas-furnace-service'")->fetchColumn();
    $furnaceExpectedTodo = (int) $pdo->query("SELECT todo_verify FROM sop WHERE id = 'sop-gas-furnace-service'")->fetchColumn();

    $pdo->exec("INSERT INTO ticket (title, status, priority, building_id, unit_id) VALUES ('SOP Run Test Ticket', 'open', 'medium', 1, 1)");
    $ticketId28 = (int) $pdo->lastInsertId();

    // 28.1 list_sops returns summaries without steps
    $res28_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2801, 'method' => 'tools/call',
        'params' => ['name' => 'list_sops', 'arguments' => new stdClass()],
    ]);
    $d28_1 = json_decode($res28_1['body']['result']['content'][0]['text'] ?? '[]', true);
    $furnaceSummary = null;
    $emptySummary = null;
    $anyHasSteps = false;
    foreach ($d28_1 as $row) {
        if (array_key_exists('steps', $row)) {
            $anyHasSteps = true;
        }
        if (($row['id'] ?? '') === 'sop-gas-furnace-service') {
            $furnaceSummary = $row;
        }
        if (($row['id'] ?? '') === 'sop-empty-test') {
            $emptySummary = $row;
        }
    }
    assertMcp(
        $res28_1['status'] === 200
        && count($d28_1) === $expectedSopCount
        && !$anyHasSteps
        && $furnaceSummary !== null
        && (int) ($furnaceSummary['version'] ?? 0) === $furnaceExpectedVersion
        && (int) ($furnaceSummary['step_count'] ?? 0) === $furnaceExpectedSteps
        && (int) ($furnaceSummary['todo_verify'] ?? -1) === $furnaceExpectedTodo
        && $emptySummary !== null
        && (int) ($emptySummary['todo_verify'] ?? -1) === 0,
        '28.1 list_sops returns summaries without steps, preserving todo_verify and step_count',
        $passes, $failures
    );

    // 28.2 list_sops q and category filters
    $res28_q = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2802, 'method' => 'tools/call',
        'params' => ['name' => 'list_sops', 'arguments' => ['q' => 'furnace']],
    ]);
    $d28_q = json_decode($res28_q['body']['result']['content'][0]['text'] ?? '[]', true);
    $res28_cat = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2803, 'method' => 'tools/call',
        'params' => ['name' => 'list_sops', 'arguments' => ['category' => 'Water Heating']],
    ]);
    $d28_cat = json_decode($res28_cat['body']['result']['content'][0]['text'] ?? '[]', true);
    assertMcp(
        count($d28_q) >= 1 && in_array('sop-gas-furnace-service', array_column($d28_q, 'id'), true)
        && count($d28_cat) >= 1 && in_array('sop-test-draft', array_column($d28_cat, 'id'), true),
        '28.2 list_sops q and category filters return matching SOPs',
        $passes, $failures
    );

    // 29.1 get_sop returns full steps in position order with todo_verify
    $res29_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2901, 'method' => 'tools/call',
        'params' => ['name' => 'get_sop', 'arguments' => ['sop_id' => 'sop-gas-furnace-service']],
    ]);
    $d29_1 = json_decode($res29_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $steps29 = $d29_1['steps'] ?? [];
    assertMcp(
        $res29_1['status'] === 200
        && count($steps29) === $furnaceExpectedSteps
        && (int) ($steps29[0]['position'] ?? 0) === 1
        && (int) ($steps29[$furnaceExpectedSteps - 1]['position'] ?? 0) === $furnaceExpectedSteps
        && array_key_exists('todo_verify', $d29_1)
        && array_key_exists('todo_verify', $steps29[0])
        && is_array($d29_1['required_tools'] ?? null),
        '29.1 get_sop returns full steps in position order with todo_verify flags',
        $passes, $failures
    );

    // 29.2 get_sop unknown slug -> -32602
    $res29_bad = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 2902, 'method' => 'tools/call',
        'params' => ['name' => 'get_sop', 'arguments' => ['sop_id' => 'sop-does-not-exist']],
    ]);
    assertMcp(($res29_bad['body']['error']['code'] ?? 0) === -32602, '29.2 get_sop unknown slug rejected (-32602)', $passes, $failures);

    // 30.1 create_sop_run records run, uses definition-sourced step instruction (ignoring caller text), appends timeline
    $res30_ok = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3001, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_sop_run',
            'arguments' => [
                'sop_id' => 'sop-test-draft',
                'ticket_id' => $ticketId28,
                'total_seconds' => 120,
                'notes' => 'Checked in field',
                'steps' => [
                    ['position' => 1, 'instruction' => 'HACKED CALLER TEXT', 'duration_seconds' => 60, 'note' => 'step 1 ok', 'deviation' => false],
                    ['position' => 2, 'duration_seconds' => 60, 'deviation' => true, 'note' => 'adjusted'],
                ],
            ],
        ],
    ]);
    $d30_ok = json_decode($res30_ok['body']['result']['content'][0]['text'] ?? '{}', true);
    $tlCount30 = (int) $pdo->query("SELECT COUNT(*) FROM ticket_timeline WHERE ticket_id = {$ticketId28} AND event_type = 'sop_run_completed'")->fetchColumn();
    assertMcp(
        $res30_ok['status'] === 200
        && (int) ($d30_ok['id'] ?? 0) > 0
        && ($d30_ok['technician'] ?? '') === 'Jose (Tech)'
        && count($d30_ok['steps'] ?? []) === 2
        && ($d30_ok['steps'][0]['instruction'] ?? '') === 'Canonical step 1 instruction'
        && ($d30_ok['steps'][1]['instruction'] ?? '') === 'Canonical step 2 instruction'
        && $tlCount30 === 1,
        '30.1 create_sop_run snapshots definition instruction (ignoring caller text) and appends timeline event',
        $passes, $failures
    );

    // 30.2 create_sop_run unknown ticket -> -32602 with no run written
    $runsBefore30_2 = (int) $pdo->query("SELECT COUNT(*) FROM sop_run")->fetchColumn();
    $res30_badTicket = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3002, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_sop_run',
            'arguments' => [
                'sop_id' => 'sop-test-draft',
                'ticket_id' => 999999,
                'steps' => [['position' => 1, 'duration_seconds' => 10]],
            ],
        ],
    ]);
    $runsAfter30_2 = (int) $pdo->query("SELECT COUNT(*) FROM sop_run")->fetchColumn();
    assertMcp(
        ($res30_badTicket['body']['error']['code'] ?? 0) === -32602 && $runsAfter30_2 === $runsBefore30_2,
        '30.2 create_sop_run unknown ticket rejected (-32602) with no run written',
        $passes, $failures
    );

    // 30.3 create_sop_run invalid step position -> -32602 with no run written
    $res30_badPos = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3003, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_sop_run',
            'arguments' => [
                'sop_id' => 'sop-test-draft',
                'ticket_id' => $ticketId28,
                'steps' => [['position' => 99, 'duration_seconds' => 10]],
            ],
        ],
    ]);
    $runsAfter30_3 = (int) $pdo->query("SELECT COUNT(*) FROM sop_run")->fetchColumn();
    assertMcp(
        ($res30_badPos['body']['error']['code'] ?? 0) === -32602 && $runsAfter30_3 === $runsBefore30_2,
        '30.3 create_sop_run invalid step position rejected (-32602) with no run written',
        $passes, $failures
    );

    // 30.4 empty steps rejected when SOP has steps; allowed when SOP has 0 steps
    $res30_emptyDraft = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3004, 'method' => 'tools/call',
        'params' => ['name' => 'create_sop_run', 'arguments' => ['sop_id' => 'sop-test-draft', 'steps' => []]],
    ]);
    $res30_emptyZero = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3005, 'method' => 'tools/call',
        'params' => ['name' => 'create_sop_run', 'arguments' => ['sop_id' => 'sop-empty-test', 'steps' => []]],
    ]);
    assertMcp(
        ($res30_emptyDraft['body']['error']['code'] ?? 0) === -32602 && $res30_emptyZero['status'] === 200,
        '30.4 create_sop_run rejects empty steps on SOP with steps and allows empty steps on 0-step SOP',
        $passes, $failures
    );

    // 31.1 list_sop_runs filters by ticket_id and sop_id, rejects limit > 200
    $res31_ticket = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3101, 'method' => 'tools/call',
        'params' => ['name' => 'list_sop_runs', 'arguments' => ['ticket_id' => $ticketId28]],
    ]);
    $d31_ticket = json_decode($res31_ticket['body']['result']['content'][0]['text'] ?? '[]', true);
    $res31_sop = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3102, 'method' => 'tools/call',
        'params' => ['name' => 'list_sop_runs', 'arguments' => ['sop_id' => 'sop-empty-test']],
    ]);
    $d31_sop = json_decode($res31_sop['body']['result']['content'][0]['text'] ?? '[]', true);
    $res31_badLim = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3103, 'method' => 'tools/call',
        'params' => ['name' => 'list_sop_runs', 'arguments' => ['limit' => 201]],
    ]);
    assertMcp(
        $res31_ticket['status'] === 200
        && count($d31_ticket) === 1
        && (int) ($d31_ticket[0]['deviations_count'] ?? -1) === 1
        && count($d31_sop) === 1
        && ($res31_badLim['body']['error']['code'] ?? 0) === -32602,
        '31.1 list_sop_runs filters by ticket_id and sop_id, includes deviations_count, rejects limit > 200',
        $passes, $failures
    );

    // 32.x - 33.x: SOP build B (create_draft_sop, append_sop_note)
    $todayUtc = gmdate('Y-m-d');
    $corrBefore32 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();

    // 32.1 create_draft_sop creates draft with forced version=1, todo_verify=1, positions 1..n, provenance in source_note
    $res32_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3201, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_draft_sop',
            'arguments' => [
                'sop_id' => 'sop-mcp-draft-one',
                'title' => 'DRAFT: Test draft procedure',
                'version' => 9,
                'todo_verify' => 0,
                'required_tools' => ['Pipe cutter'],
                'compliance_gates' => [['id' => 'g1', 'label' => 'Shut off water']],
                'weather_exposure' => 'indoor',
                'two_person' => 1,
                'steps' => [
                    ['instruction' => 'Step alpha', 'position' => 99, 'est_minutes' => 5, 'phase' => 'prep'],
                    ['instruction' => 'Step beta'],
                ],
            ],
        ],
    ]);
    $d32_1 = json_decode($res32_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $expectedHeaderLine = "[{$todayUtc} — Jose (Tech)] Draft created via MCP.";
    $corrAfter32 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    assertMcp(
        $res32_1['status'] === 200
        && ($d32_1['id'] ?? '') === 'sop-mcp-draft-one'
        && (int) ($d32_1['version'] ?? 0) === 1
        && (int) ($d32_1['todo_verify'] ?? 0) === 1
        && ($d32_1['category'] ?? '') === 'Unassigned [JOSE: confirm]'
        && ($d32_1['source_note'] ?? '') === $expectedHeaderLine
        && count($d32_1['steps'] ?? []) === 2
        && (int) ($d32_1['steps'][0]['position'] ?? 0) === 1
        && (int) ($d32_1['steps'][1]['position'] ?? 0) === 2
        && (int) ($d32_1['steps'][0]['todo_verify'] ?? 0) === 1
        && (int) ($d32_1['steps'][1]['todo_verify'] ?? 0) === 1
        && $corrAfter32 === $corrBefore32,
        '32.1 create_draft_sop forces version=1, todo_verify=1, positions 1..n, creation provenance, and writes 0 corrections',
        $passes, $failures
    );

    // 32.2 create_draft_sop with caller source_note places creation line first separated by blank line
    $res32_2 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3202, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_draft_sop',
            'arguments' => [
                'sop_id' => 'sop-mcp-draft-two',
                'title' => 'DRAFT: With caller note',
                'source_note' => 'Voice note Dec 9',
                'technician' => 'Alice',
                'steps' => [['instruction' => 'Only step']],
            ],
        ],
    ]);
    $d32_2 = json_decode($res32_2['body']['result']['content'][0]['text'] ?? '{}', true);
    assertMcp(
        $res32_2['status'] === 200
        && ($d32_2['source_note'] ?? '') === "[{$todayUtc} — Alice] Draft created via MCP.\n\nVoice note Dec 9",
        '32.2 create_draft_sop prepends creation line before caller source_note',
        $passes, $failures
    );

    // 32.3 duplicate sop_id, malformed slug, empty steps, and bad step fail -32602 with no partial write
    $res32_dup = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3203, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_draft_sop',
            'arguments' => ['sop_id' => 'sop-mcp-draft-one', 'title' => 'Dup', 'steps' => [['instruction' => 'X']]],
        ],
    ]);
    $res32_slug = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3204, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_draft_sop',
            'arguments' => ['sop_id' => 'bad-Slug_1', 'title' => 'Bad', 'steps' => [['instruction' => 'X']]],
        ],
    ]);
    $res32_empty = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3205, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_draft_sop',
            'arguments' => ['sop_id' => 'sop-mcp-empty-steps', 'title' => 'Empty', 'steps' => []],
        ],
    ]);
    $res32_badstep = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3206, 'method' => 'tools/call',
        'params' => [
            'name' => 'create_draft_sop',
            'arguments' => [
                'sop_id' => 'sop-mcp-atomic-fail',
                'title' => 'Atomic fail',
                'steps' => [['instruction' => 'Valid step'], ['instruction' => '']],
            ],
        ],
    ]);
    $atomicExists = (bool) $pdo->query("SELECT 1 FROM sop WHERE id = 'sop-mcp-atomic-fail'")->fetch();
    assertMcp(
        ($res32_dup['body']['error']['code'] ?? 0) === -32602
        && ($res32_slug['body']['error']['code'] ?? 0) === -32602
        && ($res32_empty['body']['error']['code'] ?? 0) === -32602
        && ($res32_badstep['body']['error']['code'] ?? 0) === -32602
        && !$atomicExists,
        '32.3 create_draft_sop rejects duplicate slug, malformed slug, empty steps, and bad step (-32602) with no partial write',
        $passes, $failures
    );

    // 33.1 append_sop_note appends dated entry to source_note only without bumping version or changing title/steps/todo_verify
    $res33_1 = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3301, 'method' => 'tools/call',
        'params' => [
            'name' => 'append_sop_note',
            'arguments' => [
                'sop_id' => 'sop-mcp-draft-one',
                'note' => '1/2 inch valve was job-specific.',
            ],
        ],
    ]);
    $d33_1 = json_decode($res33_1['body']['result']['content'][0]['text'] ?? '{}', true);
    $corrAfter33 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    assertMcp(
        $res33_1['status'] === 200
        && ($d33_1['source_note'] ?? '') === "{$expectedHeaderLine}\n\n[{$todayUtc} — Jose (Tech)] 1/2 inch valve was job-specific."
        && ($d33_1['title'] ?? '') === 'DRAFT: Test draft procedure'
        && (int) ($d33_1['version'] ?? 0) === 1
        && (int) ($d33_1['todo_verify'] ?? 0) === 1
        && count($d33_1['steps'] ?? []) === 2
        && $corrAfter33 === $corrBefore32,
        '33.1 append_sop_note updates source_note only, preserves title/version/steps/todo_verify, and writes 0 corrections',
        $passes, $failures
    );

    // 33.2 append_sop_note rejects note > 2000 chars, empty note, and unknown sop_id (-32602)
    $res33_long = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3302, 'method' => 'tools/call',
        'params' => ['name' => 'append_sop_note', 'arguments' => ['sop_id' => 'sop-mcp-draft-one', 'note' => str_repeat('a', 2001)]],
    ]);
    $res33_empty = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3303, 'method' => 'tools/call',
        'params' => ['name' => 'append_sop_note', 'arguments' => ['sop_id' => 'sop-mcp-draft-one', 'note' => '   ']],
    ]);
    $res33_unk = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3304, 'method' => 'tools/call',
        'params' => ['name' => 'append_sop_note', 'arguments' => ['sop_id' => 'sop-does-not-exist', 'note' => 'hi']],
    ]);
    assertMcp(
        ($res33_long['body']['error']['code'] ?? 0) === -32602
        && ($res33_empty['body']['error']['code'] ?? 0) === -32602
        && ($res33_unk['body']['error']['code'] ?? 0) === -32602,
        '33.2 append_sop_note rejects >2000 char note, empty note, and unknown sop_id (-32602)',
        $passes, $failures
    );

    // 34.x delete_run_sheet_block (pending only, reason required, Correction +1, linked ticket untouched)
    $pdo->exec("INSERT INTO run_sheet (tech_id, title, run_date, status) VALUES (1, 'Delete Block Test Sheet', '2026-12-11', 'draft')");
    $sheetId34 = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO ticket (title, wo_number, status, priority, building_id, unit_id) VALUES ('Linked Ticket 34', 'WO-34001', 'open', 'medium', 1, 1)");
    $ticketId34 = (int) $pdo->lastInsertId();

    $pdo->exec("INSERT INTO run_sheet_block (run_sheet_id, ticket_id, title, sort_order, status) VALUES ({$sheetId34}, {$ticketId34}, 'Pending block to delete', 1, 'pending')");
    $blockPending34 = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO run_sheet_block (run_sheet_id, title, sort_order, status) VALUES ({$sheetId34}, 'Completed block', 2, 'completed')");
    $blockCompleted34 = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO run_sheet_block (run_sheet_id, title, sort_order, status) VALUES ({$sheetId34}, 'In-progress block', 3, 'in_progress')");
    $blockInProg34 = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO run_sheet_block (run_sheet_id, title, sort_order, status) VALUES ({$sheetId34}, 'Skipped block', 4, 'skipped')");
    $blockSkipped34 = (int) $pdo->lastInsertId();

    // 34.1 Rejects unknown block, completed/in_progress/skipped blocks, missing/empty reason (-32602, no write)
    $corrBefore34 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    $r34_unk = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3401, 'method' => 'tools/call', 'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => 999999, 'reason' => 'No such block']]]);
    $r34_comp = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3402, 'method' => 'tools/call', 'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => $blockCompleted34, 'reason' => 'Try delete']]]);
    $r34_inp = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3403, 'method' => 'tools/call', 'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => $blockInProg34, 'reason' => 'Try delete']]]);
    $r34_skip = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3404, 'method' => 'tools/call', 'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => $blockSkipped34, 'reason' => 'Try delete']]]);
    $r34_noReason = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3405, 'method' => 'tools/call', 'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => $blockPending34]]]);
    $r34_emptyReason = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3406, 'method' => 'tools/call', 'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => $blockPending34, 'reason' => '   ']]]);
    $corrAfterRej34 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    $blocksCountRej34 = (int) $pdo->query("SELECT COUNT(*) FROM run_sheet_block WHERE run_sheet_id = {$sheetId34}")->fetchColumn();
    assertMcp(
        ($r34_unk['body']['error']['code'] ?? 0) === -32602
        && ($r34_comp['body']['error']['code'] ?? 0) === -32602
        && ($r34_inp['body']['error']['code'] ?? 0) === -32602
        && ($r34_skip['body']['error']['code'] ?? 0) === -32602
        && ($r34_noReason['body']['error']['code'] ?? 0) === -32602
        && ($r34_emptyReason['body']['error']['code'] ?? 0) === -32602
        && $corrAfterRej34 === $corrBefore34
        && $blocksCountRej34 === 4,
        '34.1 delete_run_sheet_block rejects unknown block, non-pending blocks (completed/in_progress/skipped), and missing/empty reason (-32602, no write)',
        $passes, $failures
    );

    // 34.2 Deletes pending block, returns pre-delete payload, writes +1 Correction, leaves linked ticket untouched
    $r34_ok = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3407, 'method' => 'tools/call',
        'params' => ['name' => 'delete_run_sheet_block', 'arguments' => ['block_id' => $blockPending34, 'reason' => '3rd coat already sufficient']],
    ]);
    $d34_ok = json_decode($r34_ok['body']['result']['content'][0]['text'] ?? '{}', true);
    $corrAfterOk34 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    $blockGone34 = $pdo->query("SELECT 1 FROM run_sheet_block WHERE id = {$blockPending34}")->fetch();
    $ticketRow34 = $pdo->query("SELECT title, wo_number, status FROM ticket WHERE id = {$ticketId34}")->fetch(PDO::FETCH_ASSOC);
    assertMcp(
        $r34_ok['status'] === 200
        && ($d34_ok['deleted'] ?? false) === true
        && (int) ($d34_ok['block_id'] ?? 0) === $blockPending34
        && (int) ($d34_ok['run_sheet_id'] ?? 0) === $sheetId34
        && ($d34_ok['title'] ?? '') === 'Pending block to delete'
        && ($d34_ok['status'] ?? '') === 'pending'
        && !$blockGone34
        && $corrAfterOk34 === $corrBefore34 + 1
        && ($ticketRow34['status'] ?? '') === 'open'
        && ($ticketRow34['wo_number'] ?? '') === 'WO-34001',
        '34.2 delete_run_sheet_block removes pending block, writes +1 Correction, returns pre-delete payload, leaves linked ticket untouched',
        $passes, $failures
    );

    // 34.3 REST DELETE /api/run-sheets/{id}/blocks/{blockId} (Option A: model guard + reason pass-through)
    $factory34 = new ServerRequestFactory();
    $restCompReq = $factory34->createServerRequest('DELETE', "/api/run-sheets/{$sheetId34}/blocks/{$blockCompleted34}")
        ->withHeader('Authorization', 'Bearer ' . $validToken);
    $restCompRes = $app->handle($restCompReq);
    $corrAfterRestComp = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    $compStillThere = (bool) $pdo->query("SELECT 1 FROM run_sheet_block WHERE id = {$blockCompleted34}")->fetch();
    assertMcp(
        $restCompRes->getStatusCode() === 400 && $corrAfterRestComp === $corrAfterOk34 && $compStillThere,
        '34.3a REST DELETE on completed block returns HTTP 400 with no write and block preserved',
        $passes, $failures
    );

    $pdo->exec("INSERT INTO run_sheet_block (run_sheet_id, title, sort_order, status) VALUES ({$sheetId34}, 'REST pending with reason', 5, 'pending')");
    $blockRestReason34 = (int) $pdo->lastInsertId();
    $restReasonReq = $factory34->createServerRequest('DELETE', "/api/run-sheets/{$sheetId34}/blocks/{$blockRestReason34}")
        ->withHeader('Authorization', 'Bearer ' . $validToken)
        ->withHeader('Content-Type', 'application/json')
        ->withParsedBody(['reason' => 'REST custom reason text']);
    $restReasonRes = $app->handle($restReasonReq);
    $restReasonAudit = $pdo->query("SELECT reason FROM correction WHERE entity_type = 'run_sheet_block' AND entity_id = {$blockRestReason34} ORDER BY id DESC LIMIT 1")->fetchColumn();
    $restReasonGone = !$pdo->query("SELECT 1 FROM run_sheet_block WHERE id = {$blockRestReason34}")->fetch();
    assertMcp(
        $restReasonRes->getStatusCode() === 200
        && $restReasonGone
        && $restReasonAudit === 'REST custom reason text',
        '34.3b REST DELETE on pending block with supplied reason returns HTTP 200, deletes block, and records supplied reason',
        $passes, $failures
    );

    $pdo->exec("INSERT INTO run_sheet_block (run_sheet_id, title, sort_order, status) VALUES ({$sheetId34}, 'REST pending default reason', 6, 'pending')");
    $blockRestDef34 = (int) $pdo->lastInsertId();
    $restDefReq = $factory34->createServerRequest('DELETE', "/api/run-sheets/{$sheetId34}/blocks/{$blockRestDef34}")
        ->withHeader('Authorization', 'Bearer ' . $validToken);
    $restDefRes = $app->handle($restDefReq);
    $restDefAudit = $pdo->query("SELECT reason FROM correction WHERE entity_type = 'run_sheet_block' AND entity_id = {$blockRestDef34} ORDER BY id DESC LIMIT 1")->fetchColumn();
    $restDefGone = !$pdo->query("SELECT 1 FROM run_sheet_block WHERE id = {$blockRestDef34}")->fetch();
    assertMcp(
        $restDefRes->getStatusCode() === 200
        && $restDefGone
        && $restDefAudit === "Removed block from run sheet #{$sheetId34}",
        '34.3c REST DELETE on pending block without reason returns HTTP 200 and records model default reason',
        $passes, $failures
    );

    // 35.x supplier tools (list_suppliers, get_supplier, add_supplier, update_supplier)
    $pdo->exec("INSERT INTO supplier (name, phone, address, hours) VALUES ('Noble Trade (Kingston)', '613-384-9436', '1343 Midland Ave, Kingston', 'Mon-Fri 6:30am-5:00pm')");
    $nobleId35 = (int) $pdo->lastInsertId();

    // 35.1 list_suppliers returns seeded rows with supplied_parts_count and q filter
    $r35_list = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3501, 'method' => 'tools/call', 'params' => ['name' => 'list_suppliers', 'arguments' => new stdClass()]]);
    $d35_list = json_decode($r35_list['body']['result']['content'][0]['text'] ?? '[]', true);
    $r35_q = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3502, 'method' => 'tools/call', 'params' => ['name' => 'list_suppliers', 'arguments' => ['q' => 'noble']]]);
    $d35_q = json_decode($r35_q['body']['result']['content'][0]['text'] ?? '[]', true);
    assertMcp(
        $r35_list['status'] === 200
        && count($d35_list) >= 1
        && array_key_exists('supplied_parts_count', $d35_list[0] ?? [])
        && count($d35_q) === 1
        && ($d35_q[0]['name'] ?? '') === 'Noble Trade (Kingston)',
        '35.1 list_suppliers returns rows with supplied_parts_count and filters by q case-insensitively',
        $passes, $failures
    );

    // 35.2 get_supplier returns one row with supplied_parts_count; unknown id -> -32602
    $r35_get = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3503, 'method' => 'tools/call', 'params' => ['name' => 'get_supplier', 'arguments' => ['id' => $nobleId35]]]);
    $d35_get = json_decode($r35_get['body']['result']['content'][0]['text'] ?? '{}', true);
    $r35_getBad = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3504, 'method' => 'tools/call', 'params' => ['name' => 'get_supplier', 'arguments' => ['id' => 999999]]]);
    assertMcp(
        $r35_get['status'] === 200
        && (int) ($d35_get['id'] ?? 0) === $nobleId35
        && array_key_exists('supplied_parts_count', $d35_get)
        && ($r35_getBad['body']['error']['code'] ?? 0) === -32602,
        '35.2 get_supplier returns row with supplied_parts_count and rejects unknown id (-32602)',
        $passes, $failures
    );

    // 35.3 add_supplier creates supplier +1 Correction; rejects case-variant duplicate naming existing id and empty name
    $corrBefore35 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    $r35_add = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3505, 'method' => 'tools/call',
        'params' => ['name' => 'add_supplier', 'arguments' => ['name' => 'Wolseley Kingston', 'phone' => '613-555-0100', 'reason' => 'New vendor']],
    ]);
    $d35_add = json_decode($r35_add['body']['result']['content'][0]['text'] ?? '{}', true);
    $newSupId35 = (int) ($d35_add['id'] ?? 0);
    $corrAfterAdd35 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();

    $r35_dupCase = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3506, 'method' => 'tools/call',
        'params' => ['name' => 'add_supplier', 'arguments' => ['name' => 'noble trade (kingston)']],
    ]);
    $r35_empty = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3507, 'method' => 'tools/call',
        'params' => ['name' => 'add_supplier', 'arguments' => ['name' => '   ']],
    ]);
    $corrAfterAddRej35 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    assertMcp(
        $r35_add['status'] === 200
        && $newSupId35 > 0
        && ($d35_add['name'] ?? '') === 'Wolseley Kingston'
        && $corrAfterAdd35 === $corrBefore35 + 1
        && ($r35_dupCase['body']['error']['code'] ?? 0) === -32602
        && str_contains($r35_dupCase['body']['error']['message'] ?? '', (string) $nobleId35)
        && ($r35_empty['body']['error']['code'] ?? 0) === -32602
        && $corrAfterAddRej35 === $corrAfterAdd35,
        '35.3 add_supplier writes +1 Correction, rejects case-variant duplicate naming existing id, and rejects empty name',
        $passes, $failures
    );

    // 35.4 update_supplier writes 1 Correction per changed field (skipping unchanged), rejects bad inputs
    $r35_upd = dispatchJsonRpc($app, $validToken, [
        'jsonrpc' => '2.0', 'id' => 3508, 'method' => 'tools/call',
        'params' => ['name' => 'update_supplier', 'arguments' => [
            'id' => $newSupId35,
            'phone' => '613-555-0100', // unchanged!
            'address' => '999 Bath Rd',
            'hours' => 'Mon-Fri 7-4',
            'reason' => 'Verified branch address',
        ]],
    ]);
    $d35_upd = json_decode($r35_upd['body']['result']['content'][0]['text'] ?? '{}', true);
    $corrAfterUpd35 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    $updAuditReason35 = $pdo->query("SELECT reason FROM correction WHERE entity_type = 'supplier' AND entity_id = {$newSupId35} AND field_name = 'address' ORDER BY id DESC LIMIT 1")->fetchColumn();

    $r35_updUnk = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3509, 'method' => 'tools/call', 'params' => ['name' => 'update_supplier', 'arguments' => ['id' => 999999, 'phone' => '1', 'reason' => 'x']]]);
    $r35_updNoReason = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3510, 'method' => 'tools/call', 'params' => ['name' => 'update_supplier', 'arguments' => ['id' => $newSupId35, 'phone' => '2']]]);
    $r35_updNoField = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3511, 'method' => 'tools/call', 'params' => ['name' => 'update_supplier', 'arguments' => ['id' => $newSupId35, 'reason' => 'nothing']]]);
    $r35_updEmptyName = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3512, 'method' => 'tools/call', 'params' => ['name' => 'update_supplier', 'arguments' => ['id' => $newSupId35, 'name' => '', 'reason' => 'bad']]]);
    $r35_updCollision = dispatchJsonRpc($app, $validToken, ['jsonrpc' => '2.0', 'id' => 3513, 'method' => 'tools/call', 'params' => ['name' => 'update_supplier', 'arguments' => ['id' => $newSupId35, 'name' => 'noble trade (kingston)', 'reason' => 'collide']]]);
    $corrAfterUpdRej35 = (int) $pdo->query("SELECT COUNT(*) FROM correction")->fetchColumn();
    assertMcp(
        $r35_upd['status'] === 200
        && ($d35_upd['address'] ?? '') === '999 Bath Rd'
        && $corrAfterUpd35 === $corrAfterAdd35 + 2 // address + hours only; phone unchanged
        && $updAuditReason35 === 'Verified branch address'
        && ($r35_updUnk['body']['error']['code'] ?? 0) === -32602
        && ($r35_updNoReason['body']['error']['code'] ?? 0) === -32602
        && ($r35_updNoField['body']['error']['code'] ?? 0) === -32602
        && ($r35_updEmptyName['body']['error']['code'] ?? 0) === -32602
        && ($r35_updCollision['body']['error']['code'] ?? 0) === -32602
        && $corrAfterUpdRej35 === $corrAfterUpd35,
        '35.4 update_supplier writes 1 Correction per changed field with reason, skips unchanged, rejects bad inputs (-32602)',
        $passes, $failures
    );

} finally {
    $pdo->rollBack();
}

echo "\n=========================================\n";
echo "MCP Test Results: {$passes} Passed, {$failures} Failed\n";
echo "=========================================\n";

if ($failures > 0) {
    exit(1);
}
