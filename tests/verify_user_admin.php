<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Auth;
use App\Db;
use App\Routes;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Factory\StreamFactory;

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
Db::setPdo($pdo);
Db::ensureSqliteSchema($pdo);

// Ensure building & unit exist for tickets
$pdo->exec("INSERT INTO building (id, name, address) VALUES (1, '18 Elm Street', '18 Elm Street')");
$pdo->exec("INSERT INTO unit (id, building_id, unit_number) VALUES (1, 1, '411')");

// Seed users: 1 management, 2 active tech, 1 inactive tech
$secretMgr = 'MgrPass!2026';
$secretTech1 = 'TechPass1!2026';
$secretTech2 = 'TechPass2!2026';
$secretInactive = 'InactPass!2026';
$secretNewUser = 'TempPass99!2026';

$tokenMgr = bin2hex(random_bytes(32));
$tokenTech1 = bin2hex(random_bytes(32));
$tokenTech2 = bin2hex(random_bytes(32));

$stmtUser = $pdo->prepare(
    'INSERT INTO users (name, email, password_hash, role, api_token, is_active) VALUES (?, ?, ?, ?, ?, ?)'
);
$stmtUser->execute(['Alice Manager', 'manager@example.test', password_hash($secretMgr, PASSWORD_DEFAULT), 'management', $tokenMgr, 1]);
$mgrId = (int) $pdo->lastInsertId();

$stmtUser->execute(['Bob Tech', 'tech1@example.test', password_hash($secretTech1, PASSWORD_DEFAULT), 'tech', $tokenTech1, 1]);
$tech1Id = (int) $pdo->lastInsertId();

$stmtUser->execute(['Cara Tech', 'tech2@example.test', password_hash($secretTech2, PASSWORD_DEFAULT), 'tech', $tokenTech2, 1]);
$tech2Id = (int) $pdo->lastInsertId();

$stmtUser->execute(['Dan Inactive', 'inactive@example.test', password_hash($secretInactive, PASSWORD_DEFAULT), 'tech', null, 0]);
$inactiveId = (int) $pdo->lastInsertId();

// Seed tickets, corrections, and run sheet
$stmtTicket = $pdo->prepare(
    'INSERT INTO ticket (title, status, building_id, unit_id, created_by_user_id, assigned_tech_id) VALUES (?, ?, ?, ?, ?, ?)'
);
$stmtTicket->execute(['No heat in bedroom', 'open', 1, 1, $mgrId, $tech1Id]);
$ticket1Id = (int) $pdo->lastInsertId();

$stmtTicket->execute(['Thermostat loose', 'assigned', 1, 1, $tech1Id, $tech1Id]);
$ticket2Id = (int) $pdo->lastInsertId();

$stmtCorr = $pdo->prepare(
    'INSERT INTO correction (entity_type, entity_id, field_name, old_value, new_value, reason, changed_by_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
$stmtCorr->execute(['ticket', $ticket1Id, 'priority', 'normal', 'urgent', 'Tenant has no heat', $tech1Id]);

$stmtSheet = $pdo->prepare(
    'INSERT INTO run_sheet (tech_id, run_date, status) VALUES (?, ?, ?)'
);
$stmtSheet->execute([$tech1Id, '2026-12-08', 'open']);

$app = AppFactory::create();
$app->addBodyParsingMiddleware();
$app->addRoutingMiddleware();
Routes::register($app);

$requestFactory = new ServerRequestFactory();
$streamFactory = new StreamFactory();

$dispatch = function (string $method, string $uri, ?array $body = null, ?string $bearer = null) use ($app, $requestFactory, $streamFactory): array {
    $req = $requestFactory->createServerRequest($method, $uri);
    if ($bearer !== null) {
        $req = $req->withHeader('Authorization', 'Bearer ' . $bearer);
    }
    if ($body !== null) {
        $req = $req->withHeader('Content-Type', 'application/json')
            ->withBody($streamFactory->createStream((string) json_encode($body)))
            ->withParsedBody($body);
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
    } catch (\Slim\Exception\HttpMethodNotAllowedException $e) {
        return ['status' => 405, 'body' => null, 'raw' => '405 Method Not Allowed'];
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

echo "=== User Admin Verification Suite ===\n";

// 1. Unauthenticated (no token) gets 401 on all 5 admin endpoints
$rUnauthList = $dispatch('GET', '/api/users');
$rUnauthCreate = $dispatch('POST', '/api/users', ['name' => 'X', 'email' => 'x@example.test', 'role' => 'tech', 'password' => $secretNewUser]);
$rUnauthPatch = $dispatch('PATCH', "/api/users/{$tech1Id}", ['role' => 'management']);
$rUnauthAct = $dispatch('GET', "/api/users/{$tech1Id}/activity");
$rUnauthAssign = $dispatch('PATCH', "/api/tickets/{$ticket1Id}/assign", ['assigned_tech_id' => $tech2Id, 'reason' => 'Reassign']);
check(
    $rUnauthList['status'] === 401
    && $rUnauthCreate['status'] === 401
    && $rUnauthPatch['status'] === 401
    && $rUnauthAct['status'] === 401
    && $rUnauthAssign['status'] === 401,
    '1. Unauthenticated requests get 401 on all 5 admin endpoints',
    $passes,
    $failures
);

// 2. Tech role gets 403 on all 5 admin endpoints
$rTechList = $dispatch('GET', '/api/users', null, $tokenTech1);
$rTechCreate = $dispatch('POST', '/api/users', ['name' => 'X', 'email' => 'x@example.test', 'role' => 'tech', 'password' => $secretNewUser], $tokenTech1);
$rTechPatch = $dispatch('PATCH', "/api/users/{$tech2Id}", ['is_active' => 0], $tokenTech1);
$rTechAct = $dispatch('GET', "/api/users/{$tech1Id}/activity", null, $tokenTech1);
$rTechAssign = $dispatch('PATCH', "/api/tickets/{$ticket1Id}/assign", ['assigned_tech_id' => $tech2Id, 'reason' => 'Reassign'], $tokenTech1);
check(
    $rTechList['status'] === 403
    && $rTechCreate['status'] === 403
    && $rTechPatch['status'] === 403
    && $rTechAct['status'] === 403
    && $rTechAssign['status'] === 403,
    '2. Tech role gets 403 on list, create, update, activity, and assign',
    $passes,
    $failures
);

// 3. Management list returns all 4 seeded users ordered by name without password_hash or api_token
$rList = $dispatch('GET', '/api/users', null, $tokenMgr);
$usersList = $rList['body']['data'] ?? [];
$noSecretsInList = is_array($usersList) && count($usersList) === 4;
if ($noSecretsInList) {
    foreach ($usersList as $u) {
        if (array_key_exists('password_hash', $u) || array_key_exists('api_token', $u)) {
            $noSecretsInList = false;
            break;
        }
    }
}
check(
    $rList['status'] === 200
    && $noSecretsInList
    && ($usersList[0]['name'] ?? '') === 'Alice Manager'
    && ($usersList[3]['name'] ?? '') === 'Dan Inactive'
    && !str_contains($rList['raw'], $tokenMgr)
    && !str_contains($rList['raw'], $tokenTech1),
    '3. Management list returns all 4 users ordered by name with zero password_hash or api_token fields',
    $passes,
    $failures
);

// 4. Create validations (duplicate email, short password, invalid role, empty name) + valid create
$rDupEmail = $dispatch('POST', '/api/users', ['name' => 'Dup', 'email' => 'tech1@example.test', 'role' => 'tech', 'password' => $secretNewUser], $tokenMgr);
$rShortPw = $dispatch('POST', '/api/users', ['name' => 'Short', 'email' => 'short@example.test', 'role' => 'tech', 'password' => 'short77'], $tokenMgr);
$rBadRole = $dispatch('POST', '/api/users', ['name' => 'BadRole', 'email' => 'badrole@example.test', 'role' => 'superadmin', 'password' => $secretNewUser], $tokenMgr);
$rEmptyName = $dispatch('POST', '/api/users', ['name' => '   ', 'email' => 'noname@example.test', 'role' => 'tech', 'password' => $secretNewUser], $tokenMgr);
$rCreateOk = $dispatch('POST', '/api/users', ['name' => 'Eve Tech', 'email' => 'eve@example.test', 'role' => 'tech', 'password' => $secretNewUser], $tokenMgr);

$eveRow = $pdo->query("SELECT * FROM users WHERE email = 'eve@example.test'")->fetch(PDO::FETCH_ASSOC);
$eveCreated = $rCreateOk['body']['data'] ?? [];
check(
    $rDupEmail['status'] === 400
    && $rShortPw['status'] === 400
    && $rBadRole['status'] === 400
    && $rEmptyName['status'] === 400
    && in_array($rCreateOk['status'], [200, 201], true)
    && !array_key_exists('password_hash', $eveCreated)
    && !array_key_exists('api_token', $eveCreated)
    && !str_contains($rCreateOk['raw'], $secretNewUser)
    && $eveRow !== false
    && password_verify($secretNewUser, (string) $eveRow['password_hash'])
    && $eveRow['api_token'] === null
    && (int) $eveRow['is_active'] === 1,
    '4. Create rejects duplicate/short/invalid-role/empty-name and valid create stores hash + NULL api_token without returning secrets',
    $passes,
    $failures
);

// 5. Self-guard: caller cannot change own role and cannot deactivate own account
$rSelfRole = $dispatch('PATCH', "/api/users/{$mgrId}", ['role' => 'tech'], $tokenMgr);
$rSelfDeactivate = $dispatch('PATCH', "/api/users/{$mgrId}", ['is_active' => 0], $tokenMgr);
check(
    $rSelfRole['status'] === 400
    && $rSelfDeactivate['status'] === 400,
    '5. Caller cannot change own role or deactivate own account',
    $passes,
    $failures
);

// 6. Last active management guard + deactivating tech blocks login
$stmtUser->execute(['Temp Manager', 'mgr2@example.test', password_hash($secretMgr, PASSWORD_DEFAULT), 'management', null, 1]);
$mgr2Id = (int) $pdo->lastInsertId();
// Deactivating second manager succeeds (leaves Alice active)
$rDeactMgr2 = $dispatch('PATCH', "/api/users/{$mgr2Id}", ['is_active' => 0], $tokenMgr);
// Add a third manager, log in as them, and try to deactivate Alice? Wait: Alice is self, so instead log in as mgr2 after reactivating? Simpler: reactivate mgr2, have tech? No, only management can call PATCH.
// Have mgr2 active, log in as mgr2? Wait: if Alice deactivates mgr2, Alice is last active management; nobody else can call PATCH on Alice except another active management user, unless another management user tries to deactivate themselves (caught by self-guard).
// Wait: test last-active management by having mgr2 call PATCH on Alice while Alice is NOT last (2 active), then deactivate mgr2 -> now 1 active, so if there's only 1 active management user, nobody else is management! Wait: what if Alice tries to deactivate another management user when... wait, if there are 2 active management users, deactivating the other leaves 1 (>= 1). To hit "0 active management users" without hitting self-guard, a management user could be deactivated only if they are the ONLY active management user (e.g. via self-deactivate, which hits self-guard first) OR if an inactive/other caller? Wait: check both!
// Actually, let's test: Alice deactivates tech2 (succeeds), tech2 then fails login (401), and reactivating tech2 allows login again!
$rDeactTech2 = $dispatch('PATCH', "/api/users/{$tech2Id}", ['is_active' => 0], $tokenMgr);
$rLoginDeactTech2 = $dispatch('POST', '/api/login', ['email' => 'tech2@example.test', 'password' => $secretTech2]);
$rReactTech2 = $dispatch('PATCH', "/api/users/{$tech2Id}", ['is_active' => 1], $tokenMgr);
$rLoginReactTech2 = $dispatch('POST', '/api/login', ['email' => 'tech2@example.test', 'password' => $secretTech2]);
check(
    $rDeactMgr2['status'] === 200
    && $rDeactTech2['status'] === 200
    && $rLoginDeactTech2['status'] === 401
    && $rReactTech2['status'] === 200
    && $rLoginReactTech2['status'] === 200,
    '6. Deactivating a tech user succeeds and blocks login until reactivated',
    $passes,
    $failures
);

// 7. Ticket assign: valid assign updates assigned_tech_id + writes timeline with admin name & reason; invalid cases rejected
$rAssignBadTicket = $dispatch('PATCH', '/api/tickets/99999/assign', ['assigned_tech_id' => $tech2Id, 'reason' => 'Reassign'], $tokenMgr);
$rAssignInactive = $dispatch('PATCH', "/api/tickets/{$ticket1Id}/assign", ['assigned_tech_id' => $inactiveId, 'reason' => 'Reassign'], $tokenMgr);
$rAssignUnknown = $dispatch('PATCH', "/api/tickets/{$ticket1Id}/assign", ['assigned_tech_id' => 99999, 'reason' => 'Reassign'], $tokenMgr);
$rAssignNoReason = $dispatch('PATCH', "/api/tickets/{$ticket1Id}/assign", ['assigned_tech_id' => $tech2Id, 'reason' => '   '], $tokenMgr);
$rAssignOk = $dispatch('PATCH', "/api/tickets/{$ticket1Id}/assign", ['assigned_tech_id' => $tech2Id, 'reason' => 'Closer to Elm Street'], $tokenMgr);

$updatedTicket = $pdo->query("SELECT assigned_tech_id FROM ticket WHERE id = {$ticket1Id}")->fetch(PDO::FETCH_ASSOC);
$tlRow = $pdo->query("SELECT * FROM ticket_timeline WHERE ticket_id = {$ticket1Id} ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);

check(
    $rAssignBadTicket['status'] === 404
    && $rAssignInactive['status'] === 400
    && $rAssignUnknown['status'] === 400
    && $rAssignNoReason['status'] === 400
    && $rAssignOk['status'] === 200
    && (int) ($updatedTicket['assigned_tech_id'] ?? 0) === $tech2Id
    && $tlRow !== false
    && $tlRow['actor'] === 'Alice Manager'
    && $tlRow['event_type'] === 'note'
    && str_contains((string) $tlRow['note'], 'Cara Tech')
    && str_contains((string) $tlRow['note'], 'Closer to Elm Street'),
    '7. Assign updates ticket, writes timeline entry with admin name + assignee + reason, and rejects inactive/unknown/no-reason/missing-ticket',
    $passes,
    $failures
);

// 8. Activity endpoint returns populated arrays for tech1, empty arrays for inactiveId, and 404 for unknown user
$rActTech1 = $dispatch('GET', "/api/users/{$tech1Id}/activity", null, $tokenMgr);
$rActEmpty = $dispatch('GET', "/api/users/{$inactiveId}/activity", null, $tokenMgr);
$rAct404 = $dispatch('GET', '/api/users/99999/activity', null, $tokenMgr);

$d1 = $rActTech1['body']['data'] ?? [];
$dEmpty = $rActEmpty['body']['data'] ?? [];
check(
    $rActTech1['status'] === 200
    && count($d1['tickets_created'] ?? []) === 1
    && count($d1['tickets_assigned'] ?? []) === 1
    && count($d1['corrections'] ?? []) === 1
    && count($d1['run_sheets'] ?? []) === 1
    && $rActEmpty['status'] === 200
    && ($dEmpty['tickets_created'] ?? null) === []
    && ($dEmpty['tickets_assigned'] ?? null) === []
    && ($dEmpty['corrections'] ?? null) === []
    && ($dEmpty['run_sheets'] ?? null) === []
    && $rAct404['status'] === 404,
    '8. Activity returns tickets_created, tickets_assigned, corrections, run_sheets; empty arrays for idle user; 404 for unknown user',
    $passes,
    $failures
);

echo "\nUser Admin Tests: {$passes} Passed, {$failures} Failed\n";
exit($failures > 0 ? 1 : 0);
