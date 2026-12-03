<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Models\Correction;
use App\Models\Ticket;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Throwable;

/**
 * TicketController
 * Handles work order operations, parent/child linking, state transitions,
 * audit corrections, and Yardi sightings.
 */
class TicketController extends BaseController
{
    /**
     * GET /api/tickets
     * Prioritized list: safety first -> closable today -> rest
     */
    public function index(Request $request, Response $response): Response
    {
        $params = $request->getQueryParams();
        try {
            // Lazy evaluation: trigger 30-day aging evaluation on ticket fetch
            Ticket::evaluateAgingBlockedTickets();

            $tickets = Ticket::findAll($params);
            return $this->respond($tickets);
        } catch (Throwable $e) {
            return $this->fail('server_error', 'Failed to fetch tickets: ' . $e->getMessage(), 500);
        }
    }

    /**
     * POST /api/tickets
     * Creates a new ticket. wo_number is NULLABLE.
     */
    public function create(Request $request, Response $response): Response
    {
        $body = (array) ($request->getParsedBody() ?? []);
        $userId = $this->userId($request);

        if (empty($body['title']) && empty($body['verbatim_text']) && empty($body['verified_scope'])) {
            return $this->fail('validation_error', 'Title or scope description is required', 400);
        }

        // Auto-generate title if missing but scope or verbatim provided
        if (empty($body['title'])) {
            $text = !empty($body['verified_scope']) ? (string) $body['verified_scope'] : (string) ($body['verbatim_text'] ?? 'New Work Order');
            $body['title'] = mb_strimwidth($text, 0, 80, '...');
        }

        try {
            $ticket = Ticket::create($body, $userId);
            return $this->respond($ticket, 201);
        } catch (Throwable $e) {
            return $this->fail('create_failed', 'Failed to create ticket: ' . $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/tickets/{id}
     * Returns ticket detail including children list and parent rollup summary.
     */
    public function show(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        if (!$id) {
            return $this->fail('bad_request', 'Missing ticket ID', 400);
        }

        try {
            $ticket = Ticket::findWithChildren($id);
            if ($ticket === null) {
                return $this->fail('not_found', "Ticket #{$id} not found", 404);
            }
            return $this->respond($ticket);
        } catch (Throwable $e) {
            return $this->fail('server_error', 'Error fetching ticket: ' . $e->getMessage(), 500);
        }
    }

    /**
     * PATCH /api/tickets/{id}
     * Edits any field; writes an append-only correction row for every change.
     */
    public function update(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        if (!$id) {
            return $this->fail('bad_request', 'Missing ticket ID', 400);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $userId = $this->userId($request);
        $reason = isset($body['reason']) ? trim((string) $body['reason']) : null;
        unset($body['reason']);

        try {
            $updated = Ticket::update($id, $body, $userId, $reason);
            return $this->respond($updated);
        } catch (Throwable $e) {
            return $this->fail('update_failed', 'Failed to update ticket: ' . $e->getMessage(), 400);
        }
    }

    /**
     * POST /api/tickets/{id}/children
     * Creates a child ticket linked to this parent (1 parent -> N children pattern).
     */
    public function createChild(Request $request, Response $response, array $args): Response
    {
        $parentId = $args['id'] ?? null;
        if (!$parentId) {
            return $this->fail('bad_request', 'Missing parent ticket ID', 400);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $userId = $this->userId($request);

        if (empty($body['title'])) {
            $body['title'] = 'Child Work Order';
        }

        try {
            $child = Ticket::createChild($parentId, $body, $userId);
            return $this->respond($child, 201);
        } catch (Throwable $e) {
            return $this->fail('child_creation_failed', 'Failed to create child ticket: ' . $e->getMessage(), 400);
        }
    }

    /**
     * POST /api/tickets/{id}/related
     * Links two tickets as related (bidirectional).
     */
    public function linkRelated(Request $request, Response $response, array $args): Response
    {
        $ticketId = (int) ($args['id'] ?? 0);
        if ($ticketId <= 0) {
            return $this->fail('not_found', 'Ticket not found', 404);
        }

        if (Ticket::findById($ticketId) === null) {
            return $this->fail('not_found', "Ticket #{$ticketId} not found", 404);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $relatedId = (int) ($body['related_ticket_id'] ?? 0);
        if ($relatedId <= 0) {
            return $this->fail('bad_request', 'related_ticket_id is required', 400);
        }

        if (Ticket::findById($relatedId) === null) {
            return $this->fail('not_found', "Related ticket #{$relatedId} not found", 404);
        }

        $userId = $this->userId($request);
        $reason = isset($body['reason']) ? (string) $body['reason'] : null;

        try {
            $rel = Ticket::linkRelated($ticketId, $relatedId, $userId, $reason);
            return $this->respond($rel, 201);
        } catch (Throwable $e) {
            return $this->fail('bad_request', $e->getMessage(), 400);
        }
    }

    /**
     * DELETE /api/tickets/{id}/related/{relatedId}
     * Unlinks two related tickets.
     */
    public function unlinkRelated(Request $request, Response $response, array $args): Response
    {
        $ticketId = (int) ($args['id'] ?? 0);
        $relatedId = (int) ($args['relatedId'] ?? 0);
        if ($ticketId <= 0 || $relatedId <= 0) {
            return $this->fail('not_found', 'Ticket not found', 404);
        }

        if (Ticket::findById($ticketId) === null) {
            return $this->fail('not_found', "Ticket #{$ticketId} not found", 404);
        }

        $userId = $this->userId($request);

        try {
            Ticket::unlinkRelated($ticketId, $relatedId, $userId);
            return $this->respond(['unlinked' => true, 'ticket_id' => $ticketId, 'related_ticket_id' => $relatedId]);
        } catch (Throwable $e) {
            return $this->fail('bad_request', $e->getMessage(), 400);
        }
    }

    /**
     * GET /api/tickets/{id}/corrections
     * Returns full append-only audit trail for this ticket.
     */
    public function corrections(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        if (!$id) {
            return $this->fail('bad_request', 'Missing ticket ID', 400);
        }

        try {
            $log = Correction::getForEntity('ticket', $id);
            return $this->respond($log);
        } catch (Throwable $e) {
            return $this->fail('server_error', 'Failed to load corrections: ' . $e->getMessage(), 500);
        }
    }

    /**
     * POST /api/tickets/{id}/sighting
     * Stamps Yardi sightings mirror and updates last_seen_in_yardi.
     * READ-ONLY: never auto-deletes, never writes back to Yardi.
     */
    public function sighting(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        if (!$id) {
            return $this->fail('bad_request', 'Missing ticket ID', 400);
        }

        $body = (array) ($request->getParsedBody() ?? []);

        try {
            $result = Ticket::recordSighting($id, $body);
            return $this->respond($result);
        } catch (Throwable $e) {
            return $this->fail('sighting_failed', 'Failed to record Yardi sighting: ' . $e->getMessage(), 400);
        }
    }

    /**
     * POST /api/tickets/{id}/prune
     * Prunes a blocked ticket to unit history and moves it to archived-blocked status.
     */
    public function prune(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        if (!$id) {
            return $this->fail('bad_request', 'Missing ticket ID', 400);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $actor = trim((string) ($body['actor'] ?? 'Jose (Tech)'));
        $reason = trim((string) ($body['reason'] ?? 'Manual prune to unit history'));
        $userId = $this->userId($request);

        try {
            $ticket = Ticket::pruneToUnitHistory($id, $actor, $userId, $reason);
            return $this->respond($ticket);
        } catch (Throwable $e) {
            return $this->fail('prune_failed', $e->getMessage(), 400);
        }
    }
}
