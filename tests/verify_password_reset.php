<?php

declare(strict_types=1);

$tmpDb = sys_get_temp_dir() . '/hvachome_pw_reset_' . bin2hex(random_bytes(4)) . '.sqlite';
putenv('APP_ENV=testing');
putenv('DB_CONNECTION=sqlite');
putenv('DB_DATABASE=' . $tmpDb);
putenv('APP_URL=https://mediumturquoise-gazelle-912925.hostingersite.com/');

require __DIR__ . '/../vendor/autoload.php';

use App\Config;
use App\Db;
use App\Routes;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;

register_shutdown_function(static function () use ($tmpDb): void {
    if (file_exists($tmpDb)) {
        @unlink($tmpDb);
    }
});

$passes = 0;
$failures = 0;

function check(bool $condition, string $label, int &$p, int &$f): void
{
    if ($condition) {
        $p++;
        echo "  [PASS] {$label}\n";
    } else {
        $f++;
        echo "  [FAIL] {$label}\n";
    }
}

echo "=== Password Reset Verification Suite ===\n";

Config::load();
$pdo = Db::get();
$app = AppFactory::create();
Routes::register($app);

$capturedMail = [];
if (class_exists(\App\Mailer::class)) {
    \App\Mailer::setTestTransport(static function (string $to, string $subject, string $body) use (&$capturedMail): bool {
        $capturedMail[] = ['to' => $to, 'subject' => $subject, 'body' => $body];
        return true;
    });
}

// Seed an active user and an inactive user in local SQLite test DB
$oldSecretA = 'OldSecretPass!1';
$oldSecretB = 'InactiveSecret!1';
$newSecretA = 'NewSecretPass!2';
$activeEmail = 'active.tech@example.test';
$inactiveEmail = 'inactive.tech@example.test';

$stmtInsert = $pdo->prepare('INSERT INTO users (name, email, password_hash, role, api_token, is_active) VALUES (?, ?, ?, ?, ?, ?)');
$stmtInsert->execute(['Active Tech', $activeEmail, password_hash($oldSecretA, PASSWORD_DEFAULT), 'tech', bin2hex(random_bytes(32)), 1]);
$activeUserId = (int) $pdo->lastInsertId();
$stmtInsert->execute(['Inactive Tech', $inactiveEmail, password_hash($oldSecretB, PASSWORD_DEFAULT), 'tech', bin2hex(random_bytes(32)), 0]);
$inactiveUserId = (int) $pdo->lastInsertId();

$dispatch = static function (string $method, string $path, ?array $body = null) use ($app): array {
    $factory = new ServerRequestFactory();
    $req = $factory->createServerRequest($method, $path);
    if ($body !== null) {
        $req = $req->withHeader('Content-Type', 'application/json')
            ->withParsedBody($body);
    }
    $res = $app->handle($req);
    $raw = (string) $res->getBody();
    return [
        'status' => $res->getStatusCode(),
        'body' => json_decode($raw, true),
        'raw' => $raw,
    ];
};

$hasResetTable = (bool) $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='password_resets'")->fetchColumn();
check($hasResetTable, '1. password_resets table exists in SQLite test schema', $passes, $failures);

// 2. Unknown email returns generic success and creates no row
$capturedMail = [];
$rUnknown = $dispatch('POST', '/api/forgot-password', ['email' => 'nobody@example.test']);
$unknownRows = $hasResetTable ? (int) $pdo->query('SELECT COUNT(*) FROM password_resets')->fetchColumn() : -1;
check(
    $rUnknown['status'] === 200
    && is_array($rUnknown['body'])
    && array_key_exists('error', $rUnknown['body'])
    && $rUnknown['body']['error'] === null
    && count($capturedMail) === 0
    && $unknownRows === 0,
    '2. Unknown email returns generic success, sends no mail, creates 0 password_resets rows',
    $passes,
    $failures
);

// 3. Inactive user returns generic success and creates no row
$capturedMail = [];
$rInactive = $dispatch('POST', '/api/forgot-password', ['email' => $inactiveEmail]);
$inactiveRows = $hasResetTable ? (int) $pdo->query('SELECT COUNT(*) FROM password_resets')->fetchColumn() : -1;
check(
    $rInactive['status'] === 200
    && is_array($rInactive['body'])
    && array_key_exists('error', $rInactive['body'])
    && $rInactive['body']['error'] === null
    && count($capturedMail) === 0
    && $inactiveRows === 0,
    '3. Inactive user returns generic success, sends no mail, creates 0 password_resets rows',
    $passes,
    $failures
);

// 4. Active user creates exactly 1 row, stores SHA-256 hash only, captures 1 email with ?view=reset-password&token=
$capturedMail = [];
$rActive = $dispatch('POST', '/api/forgot-password', ['email' => $activeEmail]);
$rowsAfterFirst = $hasResetTable ? $pdo->query('SELECT * FROM password_resets')->fetchAll(PDO::FETCH_ASSOC) : [];
$capturedToken = null;
if (count($capturedMail) === 1 && preg_match('/\?view=reset-password&token=([a-f0-9]{64})/', $capturedMail[0]['body'], $m)) {
    $capturedToken = $m[1];
}
$rowJson = count($rowsAfterFirst) === 1 ? json_encode($rowsAfterFirst[0]) : '';
check(
    $rActive['status'] === 200
    && is_array($rActive['body'])
    && array_key_exists('error', $rActive['body'])
    && $rActive['body']['error'] === null
    && ($rActive['body']['data']['message'] ?? '') === ($rUnknown['body']['data']['message'] ?? null)
    && count($rowsAfterFirst) === 1
    && count($capturedMail) === 1
    && $capturedMail[0]['to'] === $activeEmail
    && $capturedToken !== null
    && hash('sha256', $capturedToken) === ($rowsAfterFirst[0]['token_hash'] ?? '')
    && !str_contains($rowJson, $capturedToken)
    && !str_contains($rActive['raw'], $capturedToken),
    '4. Active user creates 1 hashed row (no plaintext token in DB or response) and captures 1 reset email',
    $passes,
    $failures
);

// 5. Rate limit: 5 requests/hour allowed; 6th request creates no new row and returns same generic message
for ($i = 2; $i <= 5; $i++) {
    $dispatch('POST', '/api/forgot-password', ['email' => $activeEmail]);
}
$countAt5 = $hasResetTable ? (int) $pdo->query("SELECT COUNT(*) FROM password_resets WHERE user_id = {$activeUserId}")->fetchColumn() : -1;
$capturedMail = [];
$rSixth = $dispatch('POST', '/api/forgot-password', ['email' => $activeEmail]);
$countAt6 = $hasResetTable ? (int) $pdo->query("SELECT COUNT(*) FROM password_resets WHERE user_id = {$activeUserId}")->fetchColumn() : -1;
check(
    $countAt5 === 5
    && $countAt6 === 5
    && count($capturedMail) === 0
    && $rSixth['status'] === 200
    && ($rSixth['body']['data']['message'] ?? '') === ($rActive['body']['data']['message'] ?? null),
    '5. Rate limit caps at 5 requests/hour per user and 6th request creates no row or mail',
    $passes,
    $failures
);

// 6. Validate accepts live token and rejects expired, used, and random tokens without returning user info
$rValLive = $capturedToken ? $dispatch('GET', '/api/reset-password/validate?token=' . $capturedToken) : ['status' => 0, 'body' => []];
$rValRandom = $dispatch('GET', '/api/reset-password/validate?token=' . str_repeat('a', 64));

$expiredPlain = bin2hex(random_bytes(32));
$usedPlain = bin2hex(random_bytes(32));
if ($hasResetTable) {
    $stmtRow = $pdo->prepare('INSERT INTO password_resets (user_id, token_hash, expires_at, used_at) VALUES (?, ?, ?, ?)');
    $stmtRow->execute([$activeUserId, hash('sha256', $expiredPlain), gmdate('Y-m-d H:i:s', time() - 3600), null]);
    $stmtRow->execute([$activeUserId, hash('sha256', $usedPlain), gmdate('Y-m-d H:i:s', time() + 3600), gmdate('Y-m-d H:i:s', time() - 60)]);
}
$rValExpired = $dispatch('GET', '/api/reset-password/validate?token=' . $expiredPlain);
$rValUsed = $dispatch('GET', '/api/reset-password/validate?token=' . $usedPlain);

check(
    $rValLive['status'] === 200
    && ($rValLive['body']['data']['valid'] ?? false) === true
    && !isset($rValLive['body']['data']['email'])
    && !isset($rValLive['body']['data']['user_id'])
    && ($rValRandom['body']['data']['valid'] ?? true) === false
    && ($rValExpired['body']['data']['valid'] ?? true) === false
    && ($rValUsed['body']['data']['valid'] ?? true) === false,
    '6. Validate accepts live token (no user info) and rejects random, expired, and used tokens',
    $passes,
    $failures
);

// 7. Mismatched passwords rejected and password hash unchanged
$hashBeforeMismatch = (string) $pdo->query("SELECT password_hash FROM users WHERE id = {$activeUserId}")->fetchColumn();
$rMismatch = $dispatch('POST', '/api/reset-password', [
    'token' => $capturedToken ?? '',
    'password' => $newSecretA,
    'password_confirm' => $newSecretA . 'x',
]);
$hashAfterMismatch = (string) $pdo->query("SELECT password_hash FROM users WHERE id = {$activeUserId}")->fetchColumn();
check(
    $rMismatch['status'] === 400
    && $hashBeforeMismatch === $hashAfterMismatch,
    '7. Reset with mismatched passwords is rejected (400) and password is unchanged',
    $passes,
    $failures
);

// 8. Short password (< 8 chars) rejected and password hash unchanged
$rShort = $dispatch('POST', '/api/reset-password', [
    'token' => $capturedToken ?? '',
    'password' => 'short77',
    'password_confirm' => 'short77',
]);
$hashAfterShort = (string) $pdo->query("SELECT password_hash FROM users WHERE id = {$activeUserId}")->fetchColumn();
check(
    $rShort['status'] === 400
    && $hashBeforeMismatch === $hashAfterShort,
    '8. Reset with password shorter than 8 characters is rejected (400) and password is unchanged',
    $passes,
    $failures
);

// 9. Valid reset changes password (old fails login, new passes login), marks used_at, clears api_token, rejects reuse
$rResetOk = $dispatch('POST', '/api/reset-password', [
    'token' => $capturedToken ?? '',
    'password' => $newSecretA,
    'password_confirm' => $newSecretA,
]);
$userAfterReset = $pdo->query("SELECT password_hash, api_token FROM users WHERE id = {$activeUserId}")->fetch(PDO::FETCH_ASSOC);
$usedAtAfterReset = $hasResetTable && $capturedToken
    ? $pdo->query("SELECT used_at FROM password_resets WHERE token_hash = '" . hash('sha256', $capturedToken) . "'")->fetchColumn()
    : null;

$rLoginOld = $dispatch('POST', '/api/login', ['email' => $activeEmail, 'password' => $oldSecretA]);
$rLoginNew = $dispatch('POST', '/api/login', ['email' => $activeEmail, 'password' => $newSecretA]);
$rReuse = $dispatch('POST', '/api/reset-password', [
    'token' => $capturedToken ?? '',
    'password' => 'AnotherPass!3',
    'password_confirm' => 'AnotherPass!3',
]);

check(
    $rResetOk['status'] === 200
    && is_array($rResetOk['body'])
    && array_key_exists('error', $rResetOk['body'])
    && $rResetOk['body']['error'] === null
    && $userAfterReset !== false
    && $userAfterReset['api_token'] === null
    && !empty($usedAtAfterReset)
    && $rLoginOld['status'] === 401
    && $rLoginNew['status'] === 200
    && !empty($rLoginNew['body']['data']['token'])
    && $rReuse['status'] === 400,
    '9. Valid reset updates password, marks used_at, clears api_token, updates login, and rejects token reuse',
    $passes,
    $failures
);

echo "\nPassword Reset Tests: {$passes} Passed, {$failures} Failed\n";
exit($failures > 0 ? 1 : 0);
