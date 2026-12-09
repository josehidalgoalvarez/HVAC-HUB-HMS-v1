<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Db;
use App\Models\TicketTimeline;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

class UserController extends BaseController
{
    private const VALID_ROLES = [Auth::ROLE_TECH, Auth::ROLE_MANAGEMENT];

    /**
     * GET /api/users
     * List all users without secrets, ordered by name.
     */
    public function index(Request $request, Response $response): Response
    {
        $rows = Db::fetchAll(
            'SELECT id, name, email, role, is_active, created_at FROM users ORDER BY name ASC'
        );

        $users = array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'name' => (string) $row['name'],
                'email' => (string) $row['email'],
                'role' => (string) $row['role'],
                'is_active' => (int) $row['is_active'],
                'created_at' => $row['created_at'] ?? null,
            ];
        }, $rows);

        return $this->respond($users);
    }

    /**
     * POST /api/users
     * Create a new user account with a temporary password.
     */
    public function create(Request $request, Response $response): Response
    {
        $body = (array) ($request->getParsedBody() ?? []);
        $name = trim((string) ($body['name'] ?? ''));
        $email = trim((string) ($body['email'] ?? ''));
        $role = trim((string) ($body['role'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if ($name === '') {
            return $this->fail('invalid_input', 'Name is required.', 400);
        }
        if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            return $this->fail('invalid_input', 'A valid email address is required.', 400);
        }
        if (!in_array($role, self::VALID_ROLES, true)) {
            return $this->fail('invalid_input', 'Role must be tech or management.', 400);
        }
        if (strlen($password) < 8) {
            return $this->fail('invalid_input', 'Password must be at least 8 characters.', 400);
        }

        $existing = Db::fetchOne('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [$email]);
        if ($existing !== null) {
            return $this->fail('duplicate_email', 'An account with that email already exists.', 400);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $now = gmdate('Y-m-d H:i:s');
        Db::execute(
            'INSERT INTO users (name, email, password_hash, role, api_token, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, 1, ?, ?)',
            [$name, $email, $hash, $role, $now, $now]
        );
        $newId = (int) Db::lastInsertId();

        $created = Db::fetchOne(
            'SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ?',
            [$newId]
        );

        return $this->respond([
            'id' => (int) $created['id'],
            'name' => (string) $created['name'],
            'email' => (string) $created['email'],
            'role' => (string) $created['role'],
            'is_active' => (int) $created['is_active'],
            'created_at' => $created['created_at'] ?? null,
        ], 201);
    }

    /**
     * PATCH /api/users/{id}
     * Update a user's role and/or is_active status with self and last-admin guards.
     */
    public function update(Request $request, Response $response, array $args): Response
    {
        $targetId = (int) ($args['id'] ?? 0);
        $target = Db::fetchOne(
            'SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ?',
            [$targetId]
        );
        if ($target === null) {
            return $this->fail('not_found', 'User not found.', 404);
        }

        $callerId = $this->userId($request);
        $body = (array) ($request->getParsedBody() ?? []);

        $newRole = array_key_exists('role', $body) ? trim((string) $body['role']) : (string) $target['role'];
        if (array_key_exists('role', $body) && !in_array($newRole, self::VALID_ROLES, true)) {
            return $this->fail('invalid_input', 'Role must be tech or management.', 400);
        }

        $newActive = array_key_exists('is_active', $body)
            ? ((int) (bool) $body['is_active'])
            : (int) $target['is_active'];

        if ($callerId !== null && $callerId === $targetId) {
            if (array_key_exists('role', $body) && $newRole !== (string) $target['role']) {
                return $this->fail('self_role_change', 'You cannot change your own role.', 400);
            }
            if (array_key_exists('is_active', $body) && $newActive === 0) {
                return $this->fail('self_deactivate', 'You cannot deactivate your own account.', 400);
            }
        }

        $wasActiveMgmt = ((string) $target['role'] === Auth::ROLE_MANAGEMENT) && ((int) $target['is_active'] === 1);
        $willBeActiveMgmt = ($newRole === Auth::ROLE_MANAGEMENT) && ($newActive === 1);
        if ($wasActiveMgmt && !$willBeActiveMgmt) {
            $activeMgmtRow = Db::fetchOne(
                "SELECT COUNT(*) AS cnt FROM users WHERE role = 'management' AND is_active = 1 AND id != ?",
                [$targetId]
            );
            if (((int) ($activeMgmtRow['cnt'] ?? 0)) === 0) {
                return $this->fail('last_management', 'At least one active management account must remain.', 400);
            }
        }

        Db::execute(
            'UPDATE users SET role = ?, is_active = ?, updated_at = ? WHERE id = ?',
            [$newRole, $newActive, gmdate('Y-m-d H:i:s'), $targetId]
        );

        $updated = Db::fetchOne(
            'SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ?',
            [$targetId]
        );

        return $this->respond([
            'id' => (int) $updated['id'],
            'name' => (string) $updated['name'],
            'email' => (string) $updated['email'],
            'role' => (string) $updated['role'],
            'is_active' => (int) $updated['is_active'],
            'created_at' => $updated['created_at'] ?? null,
        ]);
    }

    /**
     * GET /api/users/{id}/activity
     * Return tickets_created, tickets_assigned, corrections, and run_sheets for a user.
     */
    public function activity(Request $request, Response $response, array $args): Response
    {
        $targetId = (int) ($args['id'] ?? 0);
        $target = Db::fetchOne('SELECT id FROM users WHERE id = ?', [$targetId]);
        if ($target === null) {
            return $this->fail('not_found', 'User not found.', 404);
        }

        $ticketSql = 'SELECT t.id, t.title, t.status, b.name AS building, u.unit_number AS unit '
            . 'FROM ticket t '
            . 'LEFT JOIN building b ON b.id = t.building_id '
            . 'LEFT JOIN unit u ON u.id = t.unit_id ';

        $ticketsCreated = Db::fetchAll(
            $ticketSql . 'WHERE t.created_by_user_id = ? ORDER BY t.id DESC LIMIT 50',
            [$targetId]
        );
        $ticketsAssigned = Db::fetchAll(
            $ticketSql . 'WHERE t.assigned_tech_id = ? ORDER BY t.id DESC LIMIT 50',
            [$targetId]
        );

        $correctionRows = Db::fetchAll(
            'SELECT entity_type, entity_id, field_name, old_value, new_value, reason, created_at '
            . 'FROM correction WHERE changed_by_user_id = ? ORDER BY id DESC LIMIT 50',
            [$targetId]
        );
        $corrections = array_map(static function (array $row): array {
            return [
                'entity' => trim(((string) $row['entity_type']) . ' #' . ((string) $row['entity_id'])),
                'field' => (string) $row['field_name'],
                'old_value' => $row['old_value'] ?? null,
                'new_value' => $row['new_value'] ?? null,
                'reason' => $row['reason'] ?? null,
                'created_at' => $row['created_at'] ?? null,
            ];
        }, $correctionRows);

        $runSheetRows = Db::fetchAll(
            'SELECT id, run_date AS date, status FROM run_sheet WHERE tech_id = ? ORDER BY id DESC LIMIT 20',
            [$targetId]
        );
        $runSheets = array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'date' => $row['date'] ?? null,
                'status' => (string) $row['status'],
            ];
        }, $runSheetRows);

        return $this->respond([
            'tickets_created' => $ticketsCreated,
            'tickets_assigned' => $ticketsAssigned,
            'corrections' => $corrections,
            'run_sheets' => $runSheets,
        ]);
    }

    /**
     * PATCH /api/tickets/{id}/assign
     * Reassign a ticket to an active user with a required reason and timeline entry.
     */
    public function assignTicket(Request $request, Response $response, array $args): Response
    {
        $ticketId = (int) ($args['id'] ?? 0);
        $ticket = Db::fetchOne('SELECT id, title, assigned_tech_id FROM ticket WHERE id = ?', [$ticketId]);
        if ($ticket === null) {
            return $this->fail('not_found', 'Ticket not found.', 404);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $assigneeId = (int) ($body['assigned_tech_id'] ?? 0);
        $reason = trim((string) ($body['reason'] ?? ''));

        if ($reason === '') {
            return $this->fail('missing_reason', 'A reason is required to reassign a ticket.', 400);
        }

        $assignee = Db::fetchOne(
            'SELECT id, name, role, is_active FROM users WHERE id = ?',
            [$assigneeId]
        );
        if (
            $assignee === null
            || (int) $assignee['is_active'] !== 1
            || !in_array((string) $assignee['role'], self::VALID_ROLES, true)
        ) {
            return $this->fail('invalid_assignee', 'Selected user is not an active technician or manager.', 400);
        }

        Db::execute(
            'UPDATE ticket SET assigned_tech_id = ?, updated_at = ? WHERE id = ?',
            [$assigneeId, gmdate('Y-m-d H:i:s'), $ticketId]
        );

        $caller = $request->getAttribute('user');
        $actorName = is_array($caller) && !empty($caller['name']) ? (string) $caller['name'] : 'Management';
        $note = 'Reassigned ticket to ' . (string) $assignee['name'] . '. Reason: ' . $reason;
        TicketTimeline::append($ticketId, TicketTimeline::EVENT_NOTE, $actorName, $note);

        return $this->respond([
            'id' => $ticketId,
            'assigned_tech_id' => $assigneeId,
            'assigned_tech_name' => (string) $assignee['name'],
        ]);
    }
}
