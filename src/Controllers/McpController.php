<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Db;
use App\Models\Correction;
use App\Models\Equipment;
use App\Models\Part;
use App\Models\RunSheet;
use App\Models\RunSheetBlock;
use App\Models\SOP;
use App\Models\Stockpile;
use App\Models\Supplier;
use App\Models\Ticket;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Throwable;

/**
 * McpController
 *
 * Implements HVACHome MCP Server v2.
 * Transport: Streamable HTTP over JSON-RPC 2.0.
 * Protocol specification: 2024-11-05.
 *
 * Protected endpoint mounted at POST /api/mcp.
 * Guarded by Auth::requireRole() (Bearer token).
 *
 * Read-only tools (7):
 * - list_tickets
 * - get_ticket
 * - list_buildings
 * - get_unit_appliances
 * - search_parts
 * - get_stockpile
 * - get_counts
 *
 * Write tools (v2):
 * - record_move
 * - log_part_use
 */
class McpController
{
    public const MCP_PROTOCOL_VERSION = '2024-11-05';
    public const SERVER_NAME = 'hvachome-mcp-server';
    public const SERVER_VERSION = '2.0.0';

    /**
     * Handle incoming JSON-RPC 2.0 POST requests.
     */
    public function handle(Request $request, Response $response): Response
    {
        $rawBody = (string) $request->getBody();
        $payload = json_decode($rawBody, true);

        if (!is_array($payload)) {
            return $this->jsonRpcError(null, -32700, 'Parse error: Invalid JSON');
        }

        // Handle single request vs notifications
        $id = $payload['id'] ?? null;
        $method = $payload['method'] ?? null;
        $params = $payload['params'] ?? [];

        if (!is_string($method)) {
            return $this->jsonRpcError($id, -32600, 'Invalid Request: Missing or non-string method');
        }

        try {
            switch ($method) {
                case 'initialize':
                    return $this->handleInitialize($id, $params);

                case 'notifications/initialized':
                    // Notifications do not return a result
                    $res = $response->withStatus(204);
                    return $res;

                case 'ping':
                    return $this->jsonRpcResult($id, new \stdClass());

                case 'tools/list':
                    return $this->handleToolsList($id);

                case 'tools/call':
                    return $this->handleToolsCall($id, $params, $request);

                default:
                    return $this->jsonRpcError($id, -32601, "Method not found: {$method}");
            }
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Internal error: ' . $e->getMessage());
        }
    }

    /**
     * MCP initialize method.
     */
    private function handleInitialize(mixed $id, array $params): Response
    {
        $clientProtocol = (string) ($params['protocolVersion'] ?? self::MCP_PROTOCOL_VERSION);

        $result = [
            'protocolVersion' => self::MCP_PROTOCOL_VERSION,
            'capabilities' => [
                'tools' => [
                    'listChanged' => false,
                ],
            ],
            'serverInfo' => [
                'name' => self::SERVER_NAME,
                'version' => self::SERVER_VERSION,
            ],
        ];

        return $this->jsonRpcResult($id, $result);
    }

    /**
     * MCP tools/list method: definitions for the 7 read-only tools.
     */
    private function handleToolsList(mixed $id): Response
    {
        $tools = [
            [
                'name' => 'list_tickets',
                'description' => 'List tickets with optional status, priority, and limit filters. Returns core ticket metadata including property and unit information.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'status' => [
                            'type' => 'string',
                            'description' => 'Filter by ticket status (e.g. new, in-progress, verified, blocked, done, closed, closed-elsewhere, archived-blocked)',
                        ],
                        'priority' => [
                            'type' => 'string',
                            'description' => 'Filter by ticket priority (urgent, high, medium, low)',
                        ],
                        'limit' => [
                            'type' => 'integer',
                            'description' => 'Maximum number of tickets to return (default 50)',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'get_ticket',
                'description' => 'Get full details for a single ticket by its ID, including timeline events, linked appliance, and rollup status.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => [
                            'type' => 'integer',
                            'description' => 'Unique numeric ID of the ticket',
                        ],
                    ],
                    'required' => ['id'],
                ],
            ],
            [
                'name' => 'list_buildings',
                'description' => 'List all buildings in the portfolio with unit counts, addresses, and complex assignments. Optionally filter by complex slug or numeric ID.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'complex_id' => [
                            'type' => 'string',
                            'description' => 'Filter by complex slug (e.g. "bd", "amherst", "elm-colborne") or numeric complex ID (1..10)',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'get_unit_appliances',
                'description' => 'Get installed/staged appliances for a specific unit resolved strictly by building and unit label. Returns appliance specs, status, and maintenance history.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'building' => [
                            'type' => 'string',
                            'description' => 'Building name or address (e.g. "1723 Bath Road", "511 Days Road", "18 Elm")',
                        ],
                        'unit' => [
                            'type' => 'string',
                            'description' => 'Unit number label (e.g. "266", "101", "411")',
                        ],
                    ],
                    'required' => ['building', 'unit'],
                ],
            ],
            [
                'name' => 'search_parts',
                'description' => 'Search parts catalog by exact appliance model number or part number. Returns verified fitment mappings and TBD category templates for the model.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'model' => [
                            'type' => 'string',
                            'description' => 'Exact appliance model number as found on rating plate (e.g. "FFCD2418US3A", "FFHT1826LS9", "HD663FWS", "JCBS250SM1SS")',
                        ],
                        'part_number' => [
                            'type' => 'string',
                            'description' => 'Exact part number (e.g. "A16944601", "240337103", "240338101", "WS01F11296")',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'get_stockpile',
                'description' => 'Get full inventory of a stockpile by ID, including allocated parts with quantities on hand, stored appliances, and equipment/tools.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => [
                            'type' => 'integer',
                            'description' => 'Numeric ID of the stockpile',
                        ],
                    ],
                    'required' => ['id'],
                ],
            ],
            [
                'name' => 'get_counts',
                'description' => 'Get live database row counts across all 13 canonical system tables (using canonical complexes table, plural).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => new \stdClass(),
                ],
            ],
            [
                'name' => 'get_server_errors',
                'description' => 'List recent server-side errors captured from the PHP error handler, newest first, with optional level/since/limit filters.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'level' => [
                            'type' => 'string',
                            'enum' => ['error', 'warning', 'fatal'],
                            'description' => 'Optional severity filter (error, warning, fatal)',
                        ],
                        'limit' => [
                            'type' => 'integer',
                            'description' => 'Maximum number of rows to return (1-100, default 20)',
                        ],
                        'since' => [
                            'type' => 'string',
                            'description' => 'Optional lower bound on created_at (YYYY-MM-DD or full datetime)',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'get_client_errors',
                'description' => 'List recent client-side errors captured from React ErrorBoundary and window handlers, newest first, with optional source/since/limit filters.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'source' => [
                            'type' => 'string',
                            'enum' => ['boundary', 'window', 'unhandledrejection'],
                            'description' => 'Optional source filter (boundary, window, unhandledrejection)',
                        ],
                        'limit' => [
                            'type' => 'integer',
                            'description' => 'Maximum number of rows to return (1-100, default 20)',
                        ],
                        'since' => [
                            'type' => 'string',
                            'description' => 'Optional lower bound on created_at (YYYY-MM-DD or full datetime)',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'get_slow_requests',
                'description' => 'List recent slow API requests (>= 1000ms by default), newest first, with optional route/min_duration_ms/limit/since filters.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'route' => [
                            'type' => 'string',
                            'description' => 'Optional substring match on the matched route pattern',
                        ],
                        'min_duration_ms' => [
                            'type' => 'integer',
                            'description' => 'Minimum duration in milliseconds (default 1000, min 0)',
                        ],
                        'limit' => [
                            'type' => 'integer',
                            'description' => 'Maximum number of rows to return (1-100, default 20)',
                        ],
                        'since' => [
                            'type' => 'string',
                            'description' => 'Optional lower bound on created_at (YYYY-MM-DD or full datetime)',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'record_move',
                'description' => "Record an appliance movement (install / store / stage) with the app's proven rules. Enforces existence of appliance and destination, exactly one destination (unit_id or stockpile_id), disallows future movement dates, and records an append-only audit trail.",
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'appliance_id' => [
                            'type' => 'integer',
                            'description' => 'Numeric ID of the appliance to move (must exist)',
                        ],
                        'unit_id' => [
                            'type' => 'integer',
                            'description' => 'Destination unit numeric ID (mutually exclusive with stockpile_id)',
                        ],
                        'stockpile_id' => [
                            'type' => 'integer',
                            'description' => 'Destination stockpile numeric ID (mutually exclusive with unit_id)',
                        ],
                        'movement_date' => [
                            'type' => 'string',
                            'description' => 'Move date in YYYY-MM-DD format (defaults to today; future dates are rejected, backdated moves write an audit note)',
                        ],
                        'disposition' => [
                            'type' => 'string',
                            'enum' => ['installed', 'stored', 'staged'],
                            'description' => 'Movement disposition: installed | stored | staged (defaults to "stored" for stockpile destination, "installed" for unit destination)',
                        ],
                        'notes' => [
                            'type' => 'string',
                            'description' => 'Optional contextual notes for the move',
                        ],
                    ],
                    'required' => ['appliance_id'],
                ],
            ],
            [
                'name' => 'log_part_use',
                'description' => 'Log part usage on a job: decrements stock (named stockpile, or first stockpile with stock), updates reorder flag, writes an append-only audit row, and records the usage against a job when given.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'part_id' => [
                            'type' => 'integer',
                            'description' => 'Numeric ID of the part (must exist)',
                        ],
                        'quantity' => [
                            'type' => 'integer',
                            'description' => 'Pieces used (must be > 0 and <= quantity_on_hand; defaults to 1)',
                        ],
                        'job_id' => [
                            'type' => 'integer',
                            'description' => 'Optional job ID the usage is recorded against (must exist if given)',
                        ],
                        'stockpile_id' => [
                            'type' => 'integer',
                            'description' => 'Optional stockpile to decrement (must exist and hold this part if given)',
                        ],
                        'reason' => [
                            'type' => 'string',
                            'description' => "Optional audit note (defaults to the model's 'Used N pcs on field job #J' / 'Manual stock consumption' text)",
                        ],
                    ],
                    'required' => ['part_id'],
                ],
            ],
            [
                'name' => 'add_to_buy_list',
                'description' => 'Add a manual item to the Buy List: part name and quantity, with optional part number, supplier, notes, and the ticket it is for.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'part_name' => [
                            'type' => 'string',
                            'description' => 'Part name (required, non-empty)',
                        ],
                        'quantity' => [
                            'type' => 'integer',
                            'description' => 'Pieces to buy (required, integer > 0)',
                        ],
                        'part_number' => [
                            'type' => 'string',
                            'description' => 'Optional manufacturer part number',
                        ],
                        'supplier' => [
                            'type' => 'string',
                            'description' => 'Optional supplier name (e.g. Dependable Appliances)',
                        ],
                        'notes' => [
                            'type' => 'string',
                            'description' => 'Optional note (e.g. which unit it is for)',
                        ],
                        'ticket_id' => [
                            'type' => 'integer',
                            'description' => 'Optional ticket ID the item is for (must exist if given)',
                        ],
                    ],
                    'required' => ['part_name', 'quantity'],
                ],
            ],
            [
                'name' => 'list_buy_list',
                'description' => 'List manual Buy List items, newest first.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'limit' => [
                            'type' => 'integer',
                            'description' => 'Optional max items to return (1-100, default 100)',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'list_harvest_candidates',
                'description' => 'List appliances in vacant units available for parts harvesting.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'q' => [
                            'type' => 'string',
                            'description' => 'Optional search string matching name, brand, type, category, or model number',
                        ],
                    ],
                ],
            ],
            [
                'name' => 'create_ticket',
                'description' => 'Create a ticket: title (or scope), building, optional unit/appliance/WO number, status, priority. Validates every reference before creating; writes the creation audit rows.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'title' => [
                            'type' => 'string',
                            'description' => 'Ticket title (required unless verified_scope or verbatim_text is given; derived from scope when missing)',
                        ],
                        'description' => [
                            'type' => 'string',
                            'description' => 'Optional free-text description',
                        ],
                        'verified_scope' => [
                            'type' => 'string',
                            'description' => 'Optional verified scope of work (also satisfies the title requirement)',
                        ],
                        'verbatim_text' => [
                            'type' => 'string',
                            'description' => 'Optional verbatim tenant/caller text (also satisfies the title requirement)',
                        ],
                        'building_id' => [
                            'type' => 'integer',
                            'description' => 'Building ID (required, must exist)',
                        ],
                        'unit_id' => [
                            'type' => 'integer',
                            'description' => 'Optional unit ID (must exist and belong to building_id when given; NULL = building-level ticket)',
                        ],
                        'appliance_id' => [
                            'type' => 'integer',
                            'description' => 'Optional appliance ID to link (must exist if given)',
                        ],
                        'wo_number' => [
                            'type' => 'string',
                            'description' => 'Optional Yardi WO number (must not already have a ticket)',
                        ],
                        'parent_ticket_id' => [
                            'type' => 'integer',
                            'description' => 'Optional parent ticket ID for a child ticket (must exist if given)',
                        ],
                        'status' => [
                            'type' => 'string',
                            'description' => 'Optional status: new (default), verified, in-progress, on-hold, blocked. Terminal states cannot be set at creation.',
                        ],
                        'priority' => [
                            'type' => 'string',
                            'description' => 'Optional priority: low, medium (default), high, urgent',
                        ],
                        'blocked_reason' => [
                            'type' => 'string',
                            'description' => 'Required when status is blocked (non-empty)',
                        ],
                        'assigned_tech_id' => [
                            'type' => 'integer',
                            'description' => 'Optional tech user ID (must exist if given)',
                        ],
                        'work_exposure' => [
                            'type' => 'string',
                            'description' => 'Optional: indoor (default), exterior, exterior_ladder',
                        ],
                    ],
                    'required' => ['building_id'],
                ],
            ],
            [
                'name' => 'list_run_sheets',
                'description' => 'List day-plan run sheets with block counts and minute rollups.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'run_date' => ['type' => 'string', 'description' => 'Optional YYYY-MM-DD filter'],
                        'tech_id' => ['type' => 'integer', 'description' => 'Optional technician user id'],
                        'status' => ['type' => 'string', 'description' => 'Optional status: draft, active, completed'],
                        'limit' => ['type' => 'integer', 'description' => 'Optional max rows (default 50)'],
                    ],
                ],
            ],
            [
                'name' => 'get_run_sheet',
                'description' => 'Fetch a single run sheet by id with ordered blocks and rollup.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => ['type' => 'integer', 'description' => 'Run sheet id'],
                    ],
                    'required' => ['id'],
                ],
            ],
            [
                'name' => 'create_run_sheet',
                'description' => 'Create a day-plan run sheet for a date (and optional initial blocks). Rejects duplicate run_date.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'run_date' => ['type' => 'string', 'description' => 'Required YYYY-MM-DD'],
                        'tech_id' => ['type' => 'integer', 'description' => 'Optional tech user id (defaults to caller)'],
                        'title' => ['type' => 'string', 'description' => 'Optional title (default: Day Plan — {run_date})'],
                        'status' => ['type' => 'string', 'description' => 'Optional status: draft, active (default), completed'],
                        'notes' => ['type' => 'string', 'description' => 'Optional sheet notes'],
                        'blocks' => ['type' => 'array', 'description' => 'Optional array of block payloads created in sequence'],
                    ],
                    'required' => ['run_date'],
                ],
            ],
            [
                'name' => 'add_run_sheet_block',
                'description' => 'Add a work block to an existing run sheet.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'run_sheet_id' => ['type' => 'integer', 'description' => 'Required existing run sheet id'],
                        'title' => ['type' => 'string', 'description' => 'Required non-empty block title'],
                        'ticket_id' => ['type' => 'integer', 'description' => 'Optional existing ticket id'],
                        'building_id' => ['type' => 'integer', 'description' => 'Optional existing building id'],
                        'unit_id' => ['type' => 'integer', 'description' => 'Optional existing unit id (must belong to building_id if both given)'],
                        'start_time' => ['type' => 'string', 'description' => 'Optional HH:MM'],
                        'end_time' => ['type' => 'string', 'description' => 'Optional HH:MM'],
                        'estimated_minutes' => ['type' => 'integer', 'description' => 'Optional estimated minutes (default 45)'],
                        'sort_order' => ['type' => 'integer', 'description' => 'Optional sort order (auto-assigned when omitted)'],
                        'notes' => ['type' => 'string', 'description' => 'Optional block notes'],
                        'required_tools' => ['description' => 'Optional string or array of tools'],
                        'required_parts' => ['description' => 'Optional string or array of parts'],
                    ],
                    'required' => ['run_sheet_id', 'title'],
                ],
            ],
            [
                'name' => 'update_run_sheet_block',
                'description' => 'Update fields or status on an existing run sheet block.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => ['type' => 'integer', 'description' => 'Required existing block id'],
                        'title' => ['type' => 'string'],
                        'notes' => ['type' => 'string'],
                        'sort_order' => ['type' => 'integer'],
                        'status' => ['type' => 'string', 'description' => 'pending, in_progress, completed, skipped'],
                        'start_time' => ['type' => 'string', 'description' => 'HH:MM'],
                        'end_time' => ['type' => 'string', 'description' => 'HH:MM'],
                        'estimated_minutes' => ['type' => 'integer'],
                        'actual_minutes' => ['type' => 'integer'],
                        'required_tools' => ['description' => 'String or array'],
                        'required_parts' => ['description' => 'String or array'],
                        'ticket_id' => ['type' => 'integer'],
                        'building_id' => ['type' => 'integer'],
                        'unit_id' => ['type' => 'integer'],
                        'reason' => ['type' => 'string', 'description' => 'Optional audit reason'],
                    ],
                    'required' => ['id'],
                ],
            ],
            [
                'name' => 'move_run_sheet_block',
                'description' => 'Move a block to another run sheet, appending it at the end.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'block_id' => ['type' => 'integer', 'description' => 'Required existing block id'],
                        'run_sheet_id' => ['type' => 'integer', 'description' => 'Required target run sheet id'],
                        'reason' => ['type' => 'string', 'description' => 'Optional audit reason'],
                    ],
                    'required' => ['block_id', 'run_sheet_id'],
                ],
            ],
            [
                'name' => 'update_ticket',
                'description' => 'Update an existing ticket (status, priority, wo_number, assignment, location, etc.).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => ['type' => 'integer', 'description' => 'Required existing ticket id'],
                        'status' => ['type' => 'string', 'description' => 'new, verified, in-progress, on-hold, blocked, done, closed, closed-elsewhere, archived, archived-blocked'],
                        'priority' => ['type' => 'string', 'description' => 'low, medium, high, urgent'],
                        'wo_number' => ['type' => 'string'],
                        'title' => ['type' => 'string'],
                        'description' => ['type' => 'string'],
                        'assigned_tech_id' => ['type' => 'integer'],
                        'building_id' => ['type' => 'integer'],
                        'unit_id' => ['type' => 'integer'],
                        'parent_ticket_id' => ['type' => 'integer'],
                        'blocked_reason' => ['type' => 'string'],
                        'reason' => ['type' => 'string', 'description' => 'Required when moving to a terminal status'],
                    ],
                    'required' => ['id'],
                ],
            ],
            [
                'name' => 'update_unit',
                'description' => 'Update a unit occupancy status (vacant or occupied), resolved strictly by building name/address and unit label.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'building' => ['type' => 'string', 'description' => 'Required building name or address'],
                        'unit' => ['type' => 'string', 'description' => 'Required unit label / number'],
                        'status' => ['type' => 'string', 'description' => 'Required new status: vacant or occupied'],
                        'reason' => ['type' => 'string', 'description' => 'Optional audit reason'],
                    ],
                    'required' => ['building', 'unit', 'status'],
                ],
            ],
            [
                'name' => 'list_stockpiles',
                'description' => 'List all stockpiles with id, name, location, building, and last_checked_at.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => new \stdClass(),
                ],
            ],
            [
                'name' => 'list_parts',
                'description' => 'Search parts by name, part_number, description, category, or compatible_models, optionally filtered by is_reorder or stockpile_id.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'q' => ['type' => 'string', 'description' => 'Optional substring search'],
                        'is_reorder' => ['type' => 'boolean', 'description' => 'Optional reorder flag filter'],
                        'stockpile_id' => ['type' => 'integer', 'description' => 'Optional stockpile id filter'],
                        'limit' => ['type' => 'integer', 'description' => 'Optional max rows (default 50, max 200)'],
                    ],
                ],
            ],
            [
                'name' => 'add_part',
                'description' => 'Create a new part (and optional stockpile allocation). Rejects duplicate part_number; creates placeholder allocation when stockpile_id is given with quantity 0.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'name' => ['type' => 'string', 'description' => 'Required non-empty part name'],
                        'part_number' => ['type' => 'string'],
                        'category' => ['type' => 'string'],
                        'description' => ['type' => 'string'],
                        'quantity' => ['type' => 'integer', 'description' => 'Initial quantity (>= 0)'],
                        'min_quantity' => ['type' => 'integer'],
                        'reorder_point' => ['type' => 'integer'],
                        'unit_cost' => ['type' => 'number'],
                        'compatible_models' => ['description' => 'Array or JSON string'],
                        'preferred_supplier_id' => ['type' => 'integer'],
                        'stockpile_id' => ['type' => 'integer'],
                        'location_notes' => ['type' => 'string'],
                    ],
                    'required' => ['name'],
                ],
            ],
            [
                'name' => 'update_part',
                'description' => 'Update part metadata (or allocation location_notes/minimum via allocation_id). Rejects quantity_on_hand (use adjust_stock). Enforces verified-part lock.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'part_id' => ['type' => 'integer', 'description' => 'Required existing part id'],
                        'reason' => ['type' => 'string', 'description' => 'Required audit reason'],
                        'name' => ['type' => 'string'],
                        'part_number' => ['type' => 'string'],
                        'category' => ['type' => 'string'],
                        'description' => ['type' => 'string'],
                        'min_quantity' => ['type' => 'integer'],
                        'reorder_point' => ['type' => 'integer'],
                        'unit_cost' => ['type' => 'number'],
                        'compatible_models' => ['description' => 'Array or JSON string'],
                        'price_history' => ['description' => 'Array or JSON string'],
                        'stockpile_id' => ['type' => 'integer'],
                        'preferred_supplier_id' => ['type' => 'integer'],
                        'is_reorder' => ['type' => 'boolean'],
                        'allocation_id' => ['type' => 'integer', 'description' => 'Optional allocation id to update location_notes/minimum'],
                        'location_notes' => ['type' => 'string'],
                        'minimum' => ['type' => 'integer'],
                    ],
                    'required' => ['part_id', 'reason'],
                ],
            ],
            [
                'name' => 'adjust_stock',
                'description' => 'Receive/restock (mode=add) or set counted figure (mode=set) on an allocation, recomputing part quantity_on_hand and is_reorder.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'allocation_id' => ['type' => 'integer', 'description' => 'Required existing allocation id'],
                        'mode' => ['type' => 'string', 'description' => 'Required: add or set (no default)'],
                        'quantity' => ['type' => 'integer', 'description' => 'Required integer >= 0'],
                        'reason' => ['type' => 'string', 'description' => 'Required audit reason'],
                    ],
                    'required' => ['allocation_id', 'mode', 'quantity', 'reason'],
                ],
            ],
            [
                'name' => 'move_part',
                'description' => 'Transfer stock between two stockpiles, recomputing part quantity_on_hand and transitioning destination placeholder to available.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'part_id' => ['type' => 'integer', 'description' => 'Required existing part id'],
                        'source_stockpile_id' => ['type' => 'integer', 'description' => 'Required source stockpile id'],
                        'destination_stockpile_id' => ['type' => 'integer', 'description' => 'Required destination stockpile id'],
                        'quantity' => ['type' => 'integer', 'description' => 'Quantity to move (default 1, > 0)'],
                        'notes' => ['type' => 'string'],
                        'ticket_id' => ['type' => 'integer'],
                    ],
                    'required' => ['part_id', 'source_stockpile_id', 'destination_stockpile_id'],
                ],
            ],
            [
                'name' => 'archive_part',
                'description' => 'Soft-archive a part (one-way in MCP; refuses if any stockpile has quantity > 0).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'part_id' => ['type' => 'integer', 'description' => 'Required existing part id'],
                        'reason' => ['type' => 'string', 'description' => 'Required audit reason'],
                    ],
                    'required' => ['part_id', 'reason'],
                ],
            ],
            [
                'name' => 'list_sops',
                'description' => 'List SOPs as lightweight summaries without steps (includes todo_verify and step_count).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'q' => ['type' => 'string', 'description' => 'Optional substring filter on title, category, or id'],
                        'category' => ['type' => 'string', 'description' => 'Optional exact category filter'],
                    ],
                ],
            ],
            [
                'name' => 'get_sop',
                'description' => 'Get one SOP by slug with full steps in position order, tools, parts, gates, and todo_verify flags.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'sop_id' => ['type' => 'string', 'description' => 'Required SOP slug id (e.g. sop-gas-furnace-service)'],
                    ],
                    'required' => ['sop_id'],
                ],
            ],
            [
                'name' => 'list_sop_runs',
                'description' => 'List insert-only SOP runs filtered by ticket_id, sop_id, or all (newest first).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'ticket_id' => ['type' => 'integer', 'description' => 'Optional ticket id filter'],
                        'sop_id' => ['type' => 'string', 'description' => 'Optional SOP slug filter'],
                        'limit' => ['type' => 'integer', 'description' => 'Optional max rows (default 50, max 200)'],
                    ],
                ],
            ],
            [
                'name' => 'create_sop_run',
                'description' => 'Record an insert-only timed SOP run against a verified SOP definition (and optional verified ticket).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'sop_id' => ['type' => 'string', 'description' => 'Required existing SOP slug id'],
                        'ticket_id' => ['type' => 'integer', 'description' => 'Optional existing ticket id'],
                        'technician' => ['type' => 'string', 'description' => 'Optional technician name (default Jose (Tech))'],
                        'started_at' => ['type' => 'string', 'description' => 'Optional ISO/SQL start timestamp'],
                        'finished_at' => ['type' => 'string', 'description' => 'Optional ISO/SQL finish timestamp'],
                        'total_seconds' => ['type' => 'integer', 'description' => 'Optional total duration in seconds (>= 0)'],
                        'notes' => ['type' => 'string', 'description' => 'Optional run notes'],
                        'acknowledged_gates' => ['type' => 'array', 'description' => 'Optional acknowledged compliance gate IDs/labels'],
                        'weather_warnings' => ['type' => 'array', 'description' => 'Optional weather warnings'],
                        'steps' => [
                            'type' => 'array',
                            'description' => 'Step timings/notes keyed by definition position (instruction text is always sourced from the SOP definition)',
                            'items' => [
                                'type' => 'object',
                                'properties' => [
                                    'position' => ['type' => 'integer'],
                                    'started_at' => ['type' => 'string'],
                                    'completed_at' => ['type' => 'string'],
                                    'duration_seconds' => ['type' => 'integer'],
                                    'note' => ['type' => 'string'],
                                    'deviation' => ['type' => 'boolean'],
                                ],
                                'required' => ['position'],
                            ],
                        ],
                    ],
                    'required' => ['sop_id'],
                ],
            ],
            [
                'name' => 'create_draft_sop',
                'description' => 'Create a new SOP strictly as a draft (forced version 1 and todo_verify = 1 on SOP and all steps).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'sop_id' => ['type' => 'string', 'description' => 'Required unique slug matching ^sop-[a-z0-9-]+$'],
                        'title' => ['type' => 'string', 'description' => 'Required non-empty SOP title'],
                        'steps' => [
                            'type' => 'array',
                            'description' => 'Required non-empty list of steps (positions assigned 1..n in array order)',
                            'items' => [
                                'type' => 'object',
                                'properties' => [
                                    'instruction' => ['type' => 'string'],
                                    'est_minutes' => ['type' => 'integer'],
                                    'phase' => ['type' => 'string'],
                                ],
                                'required' => ['instruction'],
                            ],
                        ],
                        'category' => ['type' => 'string', 'description' => 'Optional category (default Unassigned [JOSE: confirm])'],
                        'required_tools' => ['type' => 'array', 'items' => ['type' => 'string']],
                        'required_parts' => ['type' => 'array', 'items' => ['type' => 'string']],
                        'access_requirements' => ['type' => 'array', 'items' => ['type' => 'string']],
                        'compliance_gates' => [
                            'type' => 'array',
                            'items' => [
                                'type' => 'object',
                                'properties' => [
                                    'id' => ['type' => 'string'],
                                    'label' => ['type' => 'string'],
                                    'reference' => ['type' => 'string'],
                                    'requirement' => ['type' => 'string'],
                                ],
                                'required' => ['id', 'label'],
                            ],
                        ],
                        'weather_exposure' => ['type' => 'string', 'description' => 'Optional: indoor, exterior, or exterior_ladder'],
                        'two_person' => ['type' => 'integer', 'description' => 'Optional: 0 or 1'],
                        'source_note' => ['type' => 'string', 'description' => 'Optional provenance note appended after creation line'],
                        'technician' => ['type' => 'string', 'description' => 'Optional technician name (default Jose (Tech))'],
                    ],
                    'required' => ['sop_id', 'title', 'steps'],
                ],
            ],
            [
                'name' => 'append_sop_note',
                'description' => 'Append a dated note to an existing SOP source_note column only (never edits steps, title, version, or todo_verify).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'sop_id' => ['type' => 'string', 'description' => 'Required existing SOP slug id'],
                        'note' => ['type' => 'string', 'description' => 'Required non-empty note (max 2000 chars)'],
                        'technician' => ['type' => 'string', 'description' => 'Optional technician name (default Jose (Tech))'],
                    ],
                    'required' => ['sop_id', 'note'],
                ],
            ],
            [
                'name' => 'delete_run_sheet_block',
                'description' => 'Delete a pending run sheet block. Completed work is never deleted. Permanent hard delete with no restore path; the audit row is the only record left.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'block_id' => ['type' => 'integer', 'description' => 'Required existing run_sheet_block id'],
                        'reason' => ['type' => 'string', 'description' => 'Required non-empty reason (recorded in audit trail)'],
                    ],
                    'required' => ['block_id', 'reason'],
                ],
            ],
            [
                'name' => 'list_suppliers',
                'description' => 'List suppliers ordered by name with full fields and supplied_parts_count (optional q name filter).',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'q' => ['type' => 'string', 'description' => 'Optional case-insensitive substring filter on supplier name'],
                    ],
                ],
            ],
            [
                'name' => 'get_supplier',
                'description' => 'Get a single supplier by id with full fields and supplied_parts_count.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => ['type' => 'integer', 'description' => 'Required existing supplier id'],
                    ],
                    'required' => ['id'],
                ],
            ],
            [
                'name' => 'add_supplier',
                'description' => 'Create a new supplier (guards case-insensitive duplicate name) and write an audit row.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'name' => ['type' => 'string', 'description' => 'Required non-empty unique supplier name'],
                        'contact_name' => ['type' => 'string'],
                        'phone' => ['type' => 'string'],
                        'email' => ['type' => 'string'],
                        'address' => ['type' => 'string'],
                        'hours' => ['type' => 'string'],
                        'account_number' => ['type' => 'string'],
                        'reason' => ['type' => 'string', 'description' => 'Optional audit reason'],
                    ],
                    'required' => ['name'],
                ],
            ],
            [
                'name' => 'update_supplier',
                'description' => 'Update supplied fields on an existing supplier and write one audit row per changed field.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'id' => ['type' => 'integer', 'description' => 'Required existing supplier id'],
                        'name' => ['type' => 'string'],
                        'contact_name' => ['type' => 'string'],
                        'phone' => ['type' => 'string'],
                        'email' => ['type' => 'string'],
                        'address' => ['type' => 'string'],
                        'hours' => ['type' => 'string'],
                        'account_number' => ['type' => 'string'],
                        'reason' => ['type' => 'string', 'description' => 'Required non-empty audit reason'],
                    ],
                    'required' => ['id', 'reason'],
                ],
            ],
        ];

        return $this->jsonRpcResult($id, ['tools' => $tools]);
    }

    /**
     * MCP tools/call router.
     */
    private function handleToolsCall(mixed $id, array $params, Request $request): Response
    {
        $name = (string) ($params['name'] ?? '');
        $arguments = (array) ($params['arguments'] ?? []);

        switch ($name) {
            case 'list_tickets':
                return $this->toolListTickets($id, $arguments);

            case 'get_ticket':
                return $this->toolGetTicket($id, $arguments);

            case 'list_buildings':
                return $this->toolListBuildings($id, $arguments);

            case 'get_unit_appliances':
                return $this->toolGetUnitAppliances($id, $arguments);

            case 'search_parts':
                return $this->toolSearchParts($id, $arguments);

            case 'get_stockpile':
                return $this->toolGetStockpile($id, $arguments);

            case 'get_counts':
                return $this->toolGetCounts($id, $arguments);

            case 'get_server_errors':
                return $this->toolGetServerErrors($id, $arguments);

            case 'get_client_errors':
                return $this->toolGetClientErrors($id, $arguments);

            case 'get_slow_requests':
                return $this->toolGetSlowRequests($id, $arguments);

            case 'record_move':
                return $this->toolRecordMove($id, $arguments, $request);

            case 'log_part_use':
                return $this->toolLogPartUse($id, $arguments, $request);

            case 'add_to_buy_list':
                return $this->toolAddToBuyList($id, $arguments);

            case 'create_ticket':
                return $this->toolCreateTicket($id, $arguments, $request);

            case 'list_run_sheets':
                return $this->toolListRunSheets($id, $arguments);

            case 'get_run_sheet':
                return $this->toolGetRunSheet($id, $arguments);

            case 'create_run_sheet':
                return $this->toolCreateRunSheet($id, $arguments, $request);

            case 'add_run_sheet_block':
                return $this->toolAddRunSheetBlock($id, $arguments, $request);

            case 'update_run_sheet_block':
                return $this->toolUpdateRunSheetBlock($id, $arguments, $request);

            case 'move_run_sheet_block':
                return $this->toolMoveRunSheetBlock($id, $arguments, $request);

            case 'update_ticket':
                return $this->toolUpdateTicket($id, $arguments, $request);

            case 'update_unit':
                return $this->toolUpdateUnit($id, $arguments, $request);

            case 'list_buy_list':
                return $this->toolListBuyList($id, $arguments);

            case 'list_harvest_candidates':
                return $this->toolListHarvestCandidates($id, $arguments);

            case 'list_stockpiles':
                return $this->toolListStockpiles($id);

            case 'list_parts':
                return $this->toolListParts($id, $arguments);

            case 'add_part':
                return $this->toolAddPart($id, $arguments, $request);

            case 'update_part':
                return $this->toolUpdatePart($id, $arguments, $request);

            case 'adjust_stock':
                return $this->toolAdjustStock($id, $arguments, $request);

            case 'move_part':
                return $this->toolMovePart($id, $arguments, $request);

            case 'archive_part':
                return $this->toolArchivePart($id, $arguments, $request);

            case 'list_sops':
                return $this->toolListSops($id, $arguments);

            case 'get_sop':
                return $this->toolGetSop($id, $arguments);

            case 'list_sop_runs':
                return $this->toolListSopRuns($id, $arguments);

            case 'create_sop_run':
                return $this->toolCreateSopRun($id, $arguments);

            case 'create_draft_sop':
                return $this->toolCreateDraftSop($id, $arguments);

            case 'append_sop_note':
                return $this->toolAppendSopNote($id, $arguments);

            case 'delete_run_sheet_block':
                return $this->toolDeleteRunSheetBlock($id, $arguments, $request);

            case 'list_suppliers':
                return $this->toolListSuppliers($id, $arguments);

            case 'get_supplier':
                return $this->toolGetSupplier($id, $arguments);

            case 'add_supplier':
                return $this->toolAddSupplier($id, $arguments, $request);

            case 'update_supplier':
                return $this->toolUpdateSupplier($id, $arguments, $request);

            default:
                return $this->jsonRpcError($id, -32602, "Unknown tool: {$name}");
        }
    }

    /**
     * Tool 1: list_tickets
     */
    private function toolListTickets(mixed $id, array $args): Response
    {
        $filters = [];
        if (!empty($args['status'])) {
            $filters['status'] = trim((string) $args['status']);
        }
        if (!empty($args['priority'])) {
            $filters['priority'] = trim((string) $args['priority']);
        }
        if (!empty($args['limit'])) {
            $filters['limit'] = (int) $args['limit'];
        }

        $tickets = Ticket::findAll($filters);

        $results = [];
        foreach ($tickets as $t) {
            $results[] = [
                'id' => (int) $t['id'],
                'wo_number' => $t['wo_number'] ?? null,
                'title' => $t['title'] ?? '',
                'status' => $t['status'] ?? '',
                'priority' => $t['priority'] ?? 'medium',
                'building_id' => $t['building_id'] !== null ? (int) $t['building_id'] : null,
                'building' => $t['building_name'] ?? null,
                'unit_id' => $t['unit_id'] !== null ? (int) $t['unit_id'] : null,
                'unit' => $t['unit_number'] ?? null,
                'appliance_id' => $t['appliance_id'] ?? null,
                'created_at' => $t['created_at'] ?? null,
                'updated_at' => $t['updated_at'] ?? null,
            ];
        }

        return $this->jsonRpcToolContent($id, $results);
    }

    /**
     * Tool 2: get_ticket
     */
    private function toolGetTicket(mixed $id, array $args): Response
    {
        if (empty($args['id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: id');
        }

        $ticketId = (int) $args['id'];
        $ticket = Ticket::findWithChildren($ticketId);

        if (!$ticket) {
            return $this->jsonRpcToolContent($id, ['error' => "Ticket #{$ticketId} not found"]);
        }

        return $this->jsonRpcToolContent($id, $ticket);
    }

    /**
     * Tool 3: list_buildings
     */
    private function toolListBuildings(mixed $id, array $args): Response
    {
        $complexFilter = isset($args['complex_id']) ? trim((string) $args['complex_id']) : null;

        $complexMap = [];
        $complexSlugMap = [];
        try {
            $cRows = Db::fetchAll('SELECT id, name, slug FROM complexes ORDER BY id ASC');
            foreach ($cRows as $c) {
                $complexMap[(int) $c['id']] = $c['name'];
                $complexSlugMap[(int) $c['id']] = $c['slug'];
            }
        } catch (Throwable) {}

        $targetComplexId = null;
        if ($complexFilter !== null && $complexFilter !== '') {
            if (is_numeric($complexFilter)) {
                $targetComplexId = (int) $complexFilter;
            } else {
                foreach ($complexSlugMap as $cid => $slug) {
                    if (strcasecmp($slug, $complexFilter) === 0) {
                        $targetComplexId = $cid;
                        break;
                    }
                }
            }
        }

        if ($targetComplexId !== null) {
            $sql = 'SELECT b.*, (SELECT COUNT(*) FROM unit u WHERE u.building_id = b.id) as unit_count
                    FROM building b
                    WHERE b.complex_id = ?
                    ORDER BY b.id ASC';
            $rows = Db::fetchAll($sql, [$targetComplexId]);
        } else {
            $sql = 'SELECT b.*, (SELECT COUNT(*) FROM unit u WHERE u.building_id = b.id) as unit_count
                    FROM building b
                    ORDER BY b.id ASC';
            $rows = Db::fetchAll($sql);
        }

        $results = [];
        foreach ($rows as $b) {
            $cid = $b['complex_id'] !== null ? (int) $b['complex_id'] : null;
            $results[] = [
                'id' => (int) $b['id'],
                'name' => $b['name'],
                'address' => $b['address'],
                'complex_id' => $cid,
                'complex_name' => $cid !== null ? ($complexMap[$cid] ?? null) : null,
                'complex_slug' => $cid !== null ? ($complexSlugMap[$cid] ?? null) : null,
                'unit_count' => (int) ($b['unit_count'] ?? 0),
                'status' => $b['status'] ?? 'active',
            ];
        }

        return $this->jsonRpcToolContent($id, $results);
    }

    /**
     * Tool 4: get_unit_appliances
     * Resolves building and unit strictly by label (never hardcoded IDs).
     */
    private function toolGetUnitAppliances(mixed $id, array $args): Response
    {
        $buildingLabel = trim((string) ($args['building'] ?? ''));
        $unitLabel = trim((string) ($args['unit'] ?? ''));

        if ($buildingLabel === '' || $unitLabel === '') {
            return $this->jsonRpcError($id, -32602, 'Missing required arguments: building and unit are required labels');
        }

        // 1. Resolve building by label or address
        $bRow = Db::fetchOne(
            'SELECT id, name, address FROM building WHERE name LIKE ? OR address LIKE ? LIMIT 1',
            ["%{$buildingLabel}%", "%{$buildingLabel}%"]
        );

        if (!$bRow) {
            return $this->jsonRpcToolContent($id, [
                'error' => "Building not found matching label '{$buildingLabel}'",
                'building' => $buildingLabel,
                'unit' => $unitLabel,
                'appliances' => [],
            ]);
        }

        $buildingId = (int) $bRow['id'];

        // 2. Resolve unit by unit_number in that building
        $uRow = Db::fetchOne(
            'SELECT id, building_id, unit_number, occupancy_status, default_set_id FROM unit WHERE building_id = ? AND unit_number = ? LIMIT 1',
            [$buildingId, $unitLabel]
        );

        if (!$uRow) {
            return $this->jsonRpcToolContent($id, [
                'error' => "Unit '{$unitLabel}' not found in building '{$bRow['name']}'",
                'building' => $bRow['name'],
                'unit' => $unitLabel,
                'appliances' => [],
            ]);
        }

        $unitId = (int) $uRow['id'];

        // 3. Fetch appliances installed or staged at unit
        $appRows = Db::fetchAll(
            'SELECT a.* FROM appliance a WHERE a.unit_id = ? ORDER BY a.id ASC',
            [$unitId]
        );

        $appliances = [];
        foreach ($appRows as $a) {
            $appId = (int) $a['id'];

            // Movement history
            $movements = Stockpile::getApplianceMovements($appId);

            // Related tickets
            $tickets = Db::fetchAll(
                'SELECT id, wo_number, title, status, created_at FROM ticket WHERE appliance_id = ? ORDER BY id DESC',
                [$appId]
            );

            // Derive maintenance history
            $history = [];
            if (!empty($a['notes'])) {
                $history[] = [
                    'source' => 'appliance_note',
                    'date' => substr((string) ($a['updated_at'] ?? $a['created_at']), 0, 10),
                    'action' => $a['notes'],
                ];
            }
            foreach ($movements as $m) {
                $history[] = [
                    'source' => 'movement',
                    'date' => substr((string) ($m['movement_date'] ?? $m['created_at']), 0, 10),
                    'action' => "Appliance moved ({$m['disposition']}): " . ($m['notes'] ?? ''),
                    'ticket_id' => $m['ticket_id'] ?? null,
                ];
            }
            foreach ($tickets as $t) {
                $history[] = [
                    'source' => 'ticket',
                    'date' => substr((string) $t['created_at'], 0, 10),
                    'action' => "Ticket #{$t['id']} (" . ($t['wo_number'] ?? 'No WO') . "): {$t['title']} [{$t['status']}]",
                    'ticket_id' => (int) $t['id'],
                ];
            }

            $appliances[] = [
                'id' => $appId,
                'name' => $a['name'],
                'type' => $a['type'],
                'brand' => $a['brand'],
                'model_number' => $a['model_number'] ?? '',
                'serial_number' => $a['serial_number'] ?? '',
                'status' => $a['status'] ?? 'operational',
                'location' => $a['location'] ?? '',
                'notes' => $a['notes'] ?? '',
                'maintenance_history' => $history,
            ];
        }

        return $this->jsonRpcToolContent($id, [
            'building' => [
                'id' => $buildingId,
                'name' => $bRow['name'],
                'address' => $bRow['address'],
            ],
            'unit' => [
                'id' => $unitId,
                'unit_number' => $uRow['unit_number'],
                'occupancy_status' => $uRow['occupancy_status'],
                'default_set_id' => $uRow['default_set_id'],
            ],
            'appliances' => $appliances,
        ]);
    }

    /**
     * Tool 5: search_parts
     * Exact model matching or part number search. Returns verified fitments and TBD templates.
     */
    private function toolSearchParts(mixed $id, array $args): Response
    {
        $model = isset($args['model']) ? trim((string) $args['model']) : '';
        $partNumber = isset($args['part_number']) ? trim((string) $args['part_number']) : '';

        if ($model === '' && $partNumber === '') {
            return $this->jsonRpcError($id, -32602, 'At least one search parameter required: model or part_number');
        }

        $verifiedParts = [];

        if ($partNumber !== '') {
            $parts = Part::findAll(['q' => $partNumber]);
            foreach ($parts as $p) {
                if (strcasecmp((string) ($p['part_number'] ?? ''), $partNumber) === 0) {
                    $verifiedParts[] = $p;
                }
            }
        } elseif ($model !== '') {
            // Exact model search on compatible_models
            $allParts = Part::findAll();
            foreach ($allParts as $p) {
                $compat = $p['compatible_models'] ?? [];
                if (is_array($compat)) {
                    foreach ($compat as $cm) {
                        if (strcasecmp((string) $cm, $model) === 0) {
                            $verifiedParts[] = $p;
                            break;
                        }
                    }
                }
            }
        }

        // TBD Category templates reference for appliance models
        $tbdTemplatesByType = [
            'Dishwasher' => [
                'Drain pump',
                'Wash pump / motor',
                'Racks / trays',
                'Door latch',
                'Door gasket',
                'Hoses (inlet / drain)',
                'Spray arms',
                'Filters',
            ],
            'Refrigerator' => [
                'Crisper drawers',
                'Door shelves / bins',
                'Thermostat / cold control',
                'Defrost timer / control board',
                'Door gasket',
                'Evaporator fan motor',
                'Run capacitor / relay',
            ],
            'Range' => [
                'Bake element',
                'Broil element',
                'Surface element (6" / 8")',
                'Infinite switch',
                'Terminal block',
                'Oven door gasket',
                'Thermostat / sensor probe',
            ],
            'Heater' => [
                'Upper heating element',
                'Lower heating element',
                'Upper thermostat (ECO)',
                'Lower thermostat',
                'Temperature & Pressure (T&P) relief valve',
                'Drain valve',
                'Anode rod',
            ],
        ];

        return $this->jsonRpcToolContent($id, [
            'query' => [
                'model' => $model ?: null,
                'part_number' => $partNumber ?: null,
            ],
            'verified_parts' => $verifiedParts,
            'tbd_templates' => $tbdTemplatesByType,
        ]);
    }

    /**
     * Tool 6: get_stockpile
     */
    private function toolGetStockpile(mixed $id, array $args): Response
    {
        if (empty($args['id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: id');
        }

        $stockpileId = (int) $args['id'];
        $stockpile = Stockpile::findById($stockpileId);

        if (!$stockpile) {
            return $this->jsonRpcToolContent($id, ['error' => "Stockpile #{$stockpileId} not found"]);
        }

        $parts = Stockpile::getParts($stockpileId);
        $appliances = Stockpile::getAppliances($stockpileId);
        $equipment = Equipment::findByStockpile($stockpileId);

        return $this->jsonRpcToolContent($id, [
            'stockpile' => $stockpile,
            'parts_allocations' => $parts,
            'stored_appliances' => $appliances,
            'equipment' => $equipment,
        ]);
    }

    private function toolGetServerErrors($id, array $args): Response
    {
        $level = isset($args['level']) ? (string) $args['level'] : null;
        $since = isset($args['since']) ? (string) $args['since'] : null;

        $limit = 20;
        if (array_key_exists('limit', $args)) {
            if (!is_int($args['limit']) || $args['limit'] < 1 || $args['limit'] > 100) {
                return $this->jsonRpcError($id, -32602, 'Invalid limit: must be an integer between 1 and 100.');
            }
            $limit = $args['limit'];
        }

        try {
            $errors = \App\Models\ServerErrorLog::recent($level, $limit, $since);
            $total = \App\Models\ServerErrorLog::count($level, $since);
            return $this->jsonRpcToolContent($id, [
                'errors' => $errors,
                'total' => $total,
            ]);
        } catch (\InvalidArgumentException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (\Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to fetch server errors: ' . $e->getMessage());
        }
    }

    private function toolGetClientErrors($id, array $args): Response
    {
        $source = isset($args['source']) ? (string) $args['source'] : null;
        $since = isset($args['since']) ? (string) $args['since'] : null;

        $limit = 20;
        if (array_key_exists('limit', $args)) {
            if (!is_int($args['limit']) || $args['limit'] < 1 || $args['limit'] > 100) {
                return $this->jsonRpcError($id, -32602, 'Invalid limit: must be an integer between 1 and 100.');
            }
            $limit = $args['limit'];
        }

        try {
            $errors = \App\Models\ClientErrorLog::recent($source, $limit, $since);
            $total = \App\Models\ClientErrorLog::count($source, $since);
            return $this->jsonRpcToolContent($id, [
                'errors' => $errors,
                'total' => $total,
            ]);
        } catch (\InvalidArgumentException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (\Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to fetch client errors: ' . $e->getMessage());
        }
    }

    private function toolGetSlowRequests($id, array $args): Response
    {
        $route = isset($args['route']) ? (string) $args['route'] : null;
        $since = isset($args['since']) ? (string) $args['since'] : null;

        $minDurationMs = 1000;
        if (array_key_exists('min_duration_ms', $args)) {
            if (!is_int($args['min_duration_ms'])) {
                return $this->jsonRpcError($id, -32602, 'Invalid min_duration_ms: must be an integer >= 0.');
            }
            $minDurationMs = $args['min_duration_ms'];
        }

        $limit = 20;
        if (array_key_exists('limit', $args)) {
            if (!is_int($args['limit']) || $args['limit'] < 1 || $args['limit'] > 100) {
                return $this->jsonRpcError($id, -32602, 'Invalid limit: must be an integer between 1 and 100.');
            }
            $limit = $args['limit'];
        }

        try {
            $requests = \App\Models\SlowRequestLog::recent($route, $minDurationMs, $limit, $since);
            $total = \App\Models\SlowRequestLog::count($route, $minDurationMs, $since);
            return $this->jsonRpcToolContent($id, [
                'requests' => $requests,
                'total' => $total,
            ]);
        } catch (\InvalidArgumentException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (\Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to fetch slow requests: ' . $e->getMessage());
        }
    }

    /**
     * Tool 7: get_counts
     * Returns canonical counts across all 13 system tables (using canonical complexes table, plural).
     */
    private function toolGetCounts(mixed $id, array $args): Response
    {
        $counts = [
            'tickets' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM ticket')['c'],
            'timeline' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM ticket_timeline')['c'],
            'corrections' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM correction')['c'],
            'parts' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM part')['c'],
            'allocations' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM part_stockpile')['c'],
            'equipment' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM equipment')['c'],
            'appliances' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM appliance')['c'],
            'movements' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM appliance_movement')['c'],
            'stockpiles' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM stockpile')['c'],
            'units' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM unit')['c'],
            'default_sets' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM default_sets')['c'],
            'buildings' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM building')['c'],
            'complexes' => (int) Db::fetchOne('SELECT COUNT(*) as c FROM complexes')['c'],
        ];

        return $this->jsonRpcToolContent($id, $counts);
    }

    /**
     * Tool 8: record_move (Write tool)
     * Records an appliance movement (installed / stored / staged) with model validation.
     */
    private function toolRecordMove(mixed $id, array $args, Request $request): Response
    {
        // 1. Validate appliance_id
        if (!isset($args['appliance_id']) || !is_numeric($args['appliance_id'])) {
            return $this->jsonRpcError($id, -32602, 'appliance_id is required and must be an integer');
        }
        $applianceId = (int) $args['appliance_id'];
        if ($applianceId <= 0) {
            return $this->jsonRpcError($id, -32602, "Invalid appliance_id: {$applianceId}");
        }

        // Appliance must exist
        $appliance = Db::fetchOne('SELECT id, name, type, brand, model_number, status, location, stockpile_id, unit_id, building_id FROM appliance WHERE id = ?', [$applianceId]);
        if (!$appliance) {
            return $this->jsonRpcError($id, -32602, "Appliance #{$applianceId} not found");
        }

        // 2. Validate destination: exactly one of unit_id or stockpile_id
        $hasUnit = isset($args['unit_id']) && $args['unit_id'] !== '' && $args['unit_id'] !== null;
        $hasStockpile = isset($args['stockpile_id']) && $args['stockpile_id'] !== '' && $args['stockpile_id'] !== null;

        if (!$hasUnit && !$hasStockpile) {
            return $this->jsonRpcError($id, -32602, 'Exactly one destination required: provide either unit_id or stockpile_id, neither was provided');
        }
        if ($hasUnit && $hasStockpile) {
            return $this->jsonRpcError($id, -32602, 'Exactly one destination required: provide either unit_id or stockpile_id, not both');
        }

        $toUnitId = null;
        $toStockpileId = null;

        if ($hasUnit) {
            if (!is_numeric($args['unit_id']) || (int) $args['unit_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'unit_id must be a positive integer');
            }
            $toUnitId = (int) $args['unit_id'];
            $unitRow = Db::fetchOne('SELECT id, building_id, unit_number FROM unit WHERE id = ?', [$toUnitId]);
            if (!$unitRow) {
                return $this->jsonRpcError($id, -32602, "Destination unit #{$toUnitId} not found");
            }
        } else {
            if (!is_numeric($args['stockpile_id']) || (int) $args['stockpile_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'stockpile_id must be a positive integer');
            }
            $toStockpileId = (int) $args['stockpile_id'];
            $stockpileRow = Db::fetchOne('SELECT id, name, location FROM stockpile WHERE id = ?', [$toStockpileId]);
            if (!$stockpileRow) {
                return $this->jsonRpcError($id, -32602, "Destination stockpile #{$toStockpileId} not found");
            }
        }

        // 3. Movement date validation: default to today, reject future date
        $todayDate = gmdate('Y-m-d');
        $rawDate = isset($args['movement_date']) && trim((string) $args['movement_date']) !== ''
            ? trim((string) $args['movement_date'])
            : $todayDate;

        $dObj = \DateTimeImmutable::createFromFormat('Y-m-d', substr($rawDate, 0, 10));
        if (!$dObj || $dObj->format('Y-m-d') !== substr($rawDate, 0, 10)) {
            return $this->jsonRpcError($id, -32602, "Invalid movement_date format: '{$rawDate}'. Expected YYYY-MM-DD.");
        }
        $moveDateStr = $dObj->format('Y-m-d');
        if ($moveDateStr > $todayDate) {
            return $this->jsonRpcError($id, -32602, "Future move date rejected: cannot record moves in the future ({$moveDateStr}).");
        }

        // 4. Disposition resolution & validation
        // Defaults: 'stored' if stockpile destination; 'installed' if unit destination
        $disposition = isset($args['disposition']) && trim((string) $args['disposition']) !== ''
            ? trim((string) $args['disposition'])
            : ($hasStockpile ? 'stored' : 'installed');

        if (!in_array($disposition, ['installed', 'stored', 'staged'], true)) {
            return $this->jsonRpcError($id, -32602, "Invalid disposition: '{$disposition}'. Allowed values: installed, stored, staged");
        }

        if ($hasStockpile && $disposition !== 'stored') {
            return $this->jsonRpcError($id, -32602, "Invalid disposition for stockpile destination: must be 'stored' (got '{$disposition}')");
        }
        if ($hasUnit && !in_array($disposition, ['installed', 'staged'], true)) {
            return $this->jsonRpcError($id, -32602, "Invalid disposition for unit destination: must be 'installed' or 'staged' (got '{$disposition}')");
        }

        // 5. Auth context & moved_by
        $user = $request->getAttribute('user');
        $userId = isset($user['id']) ? (int) $user['id'] : null;
        $userName = isset($user['name']) ? trim((string) $user['name']) : 'Tech';
        $notes = isset($args['notes']) ? trim((string) $args['notes']) : '';

        // 6. Execute move through Model path (Stockpile::moveAppliance)
        $payload = [
            'to_unit_id' => $toUnitId,
            'to_stockpile_id' => $toStockpileId,
            'disposition' => $disposition,
            'movement_date' => $moveDateStr,
            'moved_by' => $userName !== '' ? $userName : 'Tech',
            'notes' => $notes,
        ];

        try {
            $moveResult = Stockpile::moveAppliance($applianceId, $payload, $userId);

            // Fetch updated appliance location and disposition
            $updatedAppliance = Db::fetchOne('SELECT id, status, location, stockpile_id, unit_id, building_id FROM appliance WHERE id = ?', [$applianceId]);

            $resultData = [
                'movement_id' => $moveResult['movement_id'],
                'appliance_id' => $applianceId,
                'disposition' => $disposition,
                'status' => $updatedAppliance['status'] ?? $disposition,
                'location' => $updatedAppliance['location'] ?? '',
                'to_unit_id' => $toUnitId,
                'to_stockpile_id' => $toStockpileId,
                'movement_date' => substr($moveResult['movement_date'], 0, 10),
                'is_backdated' => (bool) ($moveResult['is_backdated'] ?? false),
            ];

            return $this->jsonRpcToolContent($id, $resultData);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to record appliance movement: ' . $e->getMessage());
        }
    }

    /**
     * Tool 9: log_part_use (Write tool)
     * Decrements stock, updates reorder status, writes append-only audit, records job usage when given.
     */
    private function toolLogPartUse(mixed $id, array $args, Request $request): Response
    {
        // 1. Validate part_id
        if (!isset($args['part_id']) || !is_numeric($args['part_id'])) {
            return $this->jsonRpcError($id, -32602, 'part_id is required and must be an integer');
        }
        $partId = (int) $args['part_id'];
        if ($partId <= 0) {
            return $this->jsonRpcError($id, -32602, "Invalid part_id: {$partId}");
        }

        $part = Db::fetchOne('SELECT id, name, part_number, quantity_on_hand, reorder_point FROM part WHERE id = ?', [$partId]);
        if (!$part) {
            return $this->jsonRpcError($id, -32602, "Part #{$partId} not found");
        }
        $qoh = (int) ($part['quantity_on_hand'] ?? 0);

        // 2. Validate quantity (defaults to 1, must be integer > 0)
        $quantity = 1;
        if (isset($args['quantity'])) {
            if (!is_numeric($args['quantity']) || (int) $args['quantity'] != $args['quantity']) {
                return $this->jsonRpcError($id, -32602, 'Quantity used must be an integer greater than zero');
            }
            $quantity = (int) $args['quantity'];
            if ($quantity <= 0) {
                return $this->jsonRpcError($id, -32602, 'Quantity used must be greater than zero');
            }
        }

        // 3. Over-use check: quantity must be <= quantity_on_hand
        if ($quantity > $qoh) {
            return $this->jsonRpcError($id, -32602, "Cannot use more than current stock ({$qoh} pcs)");
        }

        // 4. Validate job_id (when given)
        $jobId = null;
        if (isset($args['job_id']) && $args['job_id'] !== '' && $args['job_id'] !== null) {
            if (!is_numeric($args['job_id']) || (int) $args['job_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'job_id must be a positive integer');
            }
            $jobId = (int) $args['job_id'];
            $job = Db::fetchOne('SELECT id FROM job WHERE id = ?', [$jobId]);
            if (!$job) {
                return $this->jsonRpcError($id, -32602, "Job #{$jobId} not found");
            }
        }

        // 5. Validate stockpile_id (when given)
        $stockpileId = null;
        if (isset($args['stockpile_id']) && $args['stockpile_id'] !== '' && $args['stockpile_id'] !== null) {
            if (!is_numeric($args['stockpile_id']) || (int) $args['stockpile_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'stockpile_id must be a positive integer');
            }
            $stockpileId = (int) $args['stockpile_id'];
            $stockpile = Db::fetchOne('SELECT id, name FROM stockpile WHERE id = ?', [$stockpileId]);
            if (!$stockpile) {
                return $this->jsonRpcError($id, -32602, "Stockpile #{$stockpileId} not found");
            }

            // Must hold this part
            $partStockpile = Db::fetchOne('SELECT id, quantity FROM part_stockpile WHERE part_id = ? AND stockpile_id = ? LIMIT 1', [$partId, $stockpileId]);
            if (!$partStockpile) {
                return $this->jsonRpcError($id, -32602, "Part #{$partId} has no allocation at stockpile #{$stockpileId}");
            }
        }

        // 6. User attribution & reason
        $user = $request->getAttribute('user');
        $userId = isset($user['id']) ? (int) $user['id'] : null;
        $reason = isset($args['reason']) && trim((string) $args['reason']) !== '' ? trim((string) $args['reason']) : null;

        // 7. Call Model method Part::usePart
        try {
            $result = Part::usePart($partId, $quantity, $jobId, $stockpileId, $userId, $reason);
            return $this->jsonRpcToolContent($id, $result);
        } catch (\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to log part usage: ' . $e->getMessage());
        }
    }

    /**
     * Build MCP tools/call standard content response.
     */
    /**
     * Tool 10: add_to_buy_list (Write tool)
     * Adds a manual item to buy_list_item via BuyListItem::create().
     */
    private function toolAddToBuyList(mixed $id, array $args): Response
    {
        $partName = isset($args['part_name']) ? trim((string) $args['part_name']) : '';
        if ($partName === '') {
            return $this->jsonRpcError($id, -32602, 'Part name is required');
        }

        if (!isset($args['quantity']) || !is_numeric($args['quantity']) || (int) $args['quantity'] != $args['quantity']) {
            return $this->jsonRpcError($id, -32602, 'Quantity must be an integer greater than zero');
        }
        $quantity = (int) $args['quantity'];
        if ($quantity <= 0) {
            return $this->jsonRpcError($id, -32602, 'Quantity must be greater than zero');
        }

        $ticketId = null;
        if (isset($args['ticket_id']) && $args['ticket_id'] !== '' && $args['ticket_id'] !== null) {
            if (!is_numeric($args['ticket_id']) || (int) $args['ticket_id'] != $args['ticket_id'] || (int) $args['ticket_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'ticket_id must be a positive integer');
            }
            $ticketId = (int) $args['ticket_id'];
            $ticket = Db::fetchOne('SELECT id FROM ticket WHERE id = ?', [$ticketId]);
            if (!$ticket) {
                return $this->jsonRpcError($id, -32602, "Ticket #{$ticketId} does not exist");
            }
        }

        $optStr = static function (string $key) use ($args): ?string {
            if (!isset($args[$key]) || $args[$key] === null) {
                return null;
            }
            $trimmed = trim((string) $args[$key]);
            return $trimmed === '' ? null : $trimmed;
        };

        try {
            $created = \App\Models\BuyListItem::create([
                'part_name' => $partName,
                'quantity' => $quantity,
                'part_number' => $optStr('part_number'),
                'supplier' => $optStr('supplier'),
                'notes' => $optStr('notes'),
                'ticket_id' => $ticketId,
            ]);
            return $this->jsonRpcToolContent($id, $created);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (\Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to add item to buy list: ' . $e->getMessage());
        }
    }

    /**
     * Tool 11: create_ticket (Write tool)
     * Validates all references and creates a ticket via Ticket::create().
     */
    private function toolCreateTicket(mixed $id, array $args, Request $request): Response
    {
        // 1. Title / scope rule
        $title = isset($args['title']) ? trim((string) $args['title']) : '';
        $verifiedScope = isset($args['verified_scope']) ? trim((string) $args['verified_scope']) : '';
        $verbatimText = isset($args['verbatim_text']) ? trim((string) $args['verbatim_text']) : '';

        if ($title === '' && $verifiedScope === '' && $verbatimText === '') {
            return $this->jsonRpcError($id, -32602, 'Title or scope description is required');
        }
        if ($title === '') {
            $sourceText = $verifiedScope !== '' ? $verifiedScope : $verbatimText;
            $title = mb_strimwidth($sourceText, 0, 80, '...');
        }

        // 2. building_id (required, must exist)
        if (!isset($args['building_id']) || !is_numeric($args['building_id']) || (int) $args['building_id'] != $args['building_id'] || (int) $args['building_id'] <= 0) {
            return $this->jsonRpcError($id, -32602, 'building_id is required and must be a positive integer');
        }
        $buildingId = (int) $args['building_id'];
        $building = Db::fetchOne('SELECT id FROM building WHERE id = ?', [$buildingId]);
        if (!$building) {
            return $this->jsonRpcError($id, -32602, "Building #{$buildingId} not found");
        }

        // 3. unit_id (optional; must exist and belong to building_id)
        $unitId = null;
        if (isset($args['unit_id']) && $args['unit_id'] !== '' && $args['unit_id'] !== null) {
            if (!is_numeric($args['unit_id']) || (int) $args['unit_id'] != $args['unit_id'] || (int) $args['unit_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'unit_id must be a positive integer');
            }
            $unitId = (int) $args['unit_id'];
            $unit = Db::fetchOne('SELECT id, building_id FROM unit WHERE id = ?', [$unitId]);
            if (!$unit) {
                return $this->jsonRpcError($id, -32602, "Unit #{$unitId} not found");
            }
            if ((int) $unit['building_id'] !== $buildingId) {
                return $this->jsonRpcError($id, -32602, "Unit #{$unitId} does not belong to building #{$buildingId}");
            }
        }

        // 4. appliance_id (optional; must exist)
        $applianceId = null;
        if (isset($args['appliance_id']) && $args['appliance_id'] !== '' && $args['appliance_id'] !== null) {
            if (!is_numeric($args['appliance_id']) || (int) $args['appliance_id'] != $args['appliance_id'] || (int) $args['appliance_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'appliance_id must be a positive integer');
            }
            $applianceId = (int) $args['appliance_id'];
            $appliance = Db::fetchOne('SELECT id FROM appliance WHERE id = ?', [$applianceId]);
            if (!$appliance) {
                return $this->jsonRpcError($id, -32602, "Appliance #{$applianceId} not found");
            }
        }

        // 5. parent_ticket_id (optional; must exist)
        $parentTicketId = null;
        if (isset($args['parent_ticket_id']) && $args['parent_ticket_id'] !== '' && $args['parent_ticket_id'] !== null) {
            if (!is_numeric($args['parent_ticket_id']) || (int) $args['parent_ticket_id'] != $args['parent_ticket_id'] || (int) $args['parent_ticket_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'parent_ticket_id must be a positive integer');
            }
            $parentTicketId = (int) $args['parent_ticket_id'];
            $parent = Db::fetchOne('SELECT id FROM ticket WHERE id = ?', [$parentTicketId]);
            if (!$parent) {
                return $this->jsonRpcError($id, -32602, "Parent ticket #{$parentTicketId} not found");
            }
        }

        // 6. assigned_tech_id (optional; must exist)
        $assignedTechId = null;
        if (isset($args['assigned_tech_id']) && $args['assigned_tech_id'] !== '' && $args['assigned_tech_id'] !== null) {
            if (!is_numeric($args['assigned_tech_id']) || (int) $args['assigned_tech_id'] != $args['assigned_tech_id'] || (int) $args['assigned_tech_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'assigned_tech_id must be a positive integer');
            }
            $assignedTechId = (int) $args['assigned_tech_id'];
            $tech = Db::fetchOne('SELECT id FROM users WHERE id = ?', [$assignedTechId]);
            if (!$tech) {
                return $this->jsonRpcError($id, -32602, "User #{$assignedTechId} not found");
            }
        }

        // 7. wo_number (optional; must not duplicate existing ticket)
        $woNumber = isset($args['wo_number']) ? trim((string) $args['wo_number']) : '';
        $woNumber = $woNumber === '' ? null : $woNumber;
        if ($woNumber !== null) {
            $existingWo = Db::fetchOne('SELECT id FROM ticket WHERE wo_number = ?', [$woNumber]);
            if ($existingWo) {
                return $this->jsonRpcError($id, -32602, "WO {$woNumber} already has ticket #{$existingWo['id']}");
            }
        }

        // 8. status (working states only)
        $allowedStatuses = ['new', 'verified', 'in-progress', 'on-hold', 'blocked'];
        $status = isset($args['status']) && trim((string) $args['status']) !== '' ? trim((string) $args['status']) : 'new';
        if (!in_array($status, $allowedStatuses, true)) {
            return $this->jsonRpcError($id, -32602, "Invalid status '{$status}'. Allowed at creation: " . implode(', ', $allowedStatuses));
        }

        // 9. blocked_reason required when status === 'blocked'
        $blockedReason = isset($args['blocked_reason']) ? trim((string) $args['blocked_reason']) : '';
        if ($status === 'blocked' && $blockedReason === '') {
            return $this->jsonRpcError($id, -32602, "A non-empty blocked_reason is required when status is 'blocked'");
        }

        // 10. priority
        $allowedPriorities = ['low', 'medium', 'high', 'urgent'];
        $priority = isset($args['priority']) && trim((string) $args['priority']) !== '' ? trim((string) $args['priority']) : 'medium';
        if (!in_array($priority, $allowedPriorities, true)) {
            return $this->jsonRpcError($id, -32602, "Invalid priority '{$priority}'. Allowed: " . implode(', ', $allowedPriorities));
        }

        $userId = $request->getAttribute('user_id');
        $payload = [
            'title' => $title,
            'description' => isset($args['description']) ? trim((string) $args['description']) : null,
            'verified_scope' => $verifiedScope !== '' ? $verifiedScope : null,
            'verbatim_text' => $verbatimText !== '' ? $verbatimText : null,
            'building_id' => $buildingId,
            'unit_id' => $unitId,
            'appliance_id' => $applianceId,
            'wo_number' => $woNumber,
            'parent_ticket_id' => $parentTicketId,
            'status' => $status,
            'priority' => $priority,
            'blocked_reason' => $blockedReason !== '' ? $blockedReason : null,
            'assigned_tech_id' => $assignedTechId,
            'work_exposure' => isset($args['work_exposure']) && trim((string) $args['work_exposure']) !== '' ? trim((string) $args['work_exposure']) : 'indoor',
        ];

        try {
            $created = \App\Models\Ticket::create($payload, $userId ? (int) $userId : null);
            return $this->jsonRpcToolContent($id, $created);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (\Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to create ticket: ' . $e->getMessage());
        }
    }

    /**
     * Tool 15: list_run_sheets
     */
    private function toolListRunSheets(mixed $id, array $args): Response
    {
        $filters = [];
        if (isset($args['run_date']) && trim((string) $args['run_date']) !== '') {
            $runDate = trim((string) $args['run_date']);
            if (!$this->isValidDateYmd($runDate)) {
                return $this->jsonRpcError($id, -32602, "Invalid run_date '{$runDate}'. Expected YYYY-MM-DD");
            }
            $filters['run_date'] = $runDate;
        }
        if (isset($args['tech_id']) && $args['tech_id'] !== '') {
            $filters['tech_id'] = (int) $args['tech_id'];
        }
        if (isset($args['status']) && trim((string) $args['status']) !== '') {
            $status = trim((string) $args['status']);
            $allowed = ['draft', 'active', 'completed'];
            if (!in_array($status, $allowed, true)) {
                return $this->jsonRpcError($id, -32602, "Invalid status '{$status}'. Allowed: " . implode(', ', $allowed));
            }
            $filters['status'] = $status;
        }

        $limit = isset($args['limit']) ? (int) $args['limit'] : 50;
        if ($limit < 1 || $limit > 200) {
            return $this->jsonRpcError($id, -32602, 'limit must be between 1 and 200');
        }

        $sheets = RunSheet::findAll($filters);
        if (count($sheets) > $limit) {
            $sheets = array_slice($sheets, 0, $limit);
        }

        return $this->jsonRpcToolContent($id, $sheets);
    }

    /**
     * Tool 16: get_run_sheet
     */
    private function toolGetRunSheet(mixed $id, array $args): Response
    {
        if (empty($args['id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: id');
        }

        $sheetId = (int) $args['id'];
        $sheet = RunSheet::findById($sheetId);
        if ($sheet === null) {
            return $this->jsonRpcError($id, -32602, "Run sheet #{$sheetId} not found");
        }

        return $this->jsonRpcToolContent($id, $sheet);
    }

    /**
     * Tool 17: create_run_sheet
     */
    private function toolCreateRunSheet(mixed $id, array $args, Request $request): Response
    {
        $runDate = isset($args['run_date']) ? trim((string) $args['run_date']) : '';
        if ($runDate === '' || !$this->isValidDateYmd($runDate)) {
            return $this->jsonRpcError($id, -32602, 'run_date is required in YYYY-MM-DD format');
        }

        $existing = RunSheet::findAll(['run_date' => $runDate]);
        if (!empty($existing)) {
            $existingId = (int) $existing[0]['id'];
            return $this->jsonRpcError($id, -32602, "Run sheet #{$existingId} already exists for {$runDate}; use add_run_sheet_block on it instead");
        }

        $status = isset($args['status']) && trim((string) $args['status']) !== '' ? trim((string) $args['status']) : 'active';
        $allowedStatuses = ['draft', 'active', 'completed'];
        if (!in_array($status, $allowedStatuses, true)) {
            return $this->jsonRpcError($id, -32602, "Invalid status '{$status}'. Allowed: " . implode(', ', $allowedStatuses));
        }

        $userId = $request->getAttribute('user_id');
        $techId = isset($args['tech_id']) && $args['tech_id'] !== '' ? (int) $args['tech_id'] : ($userId ? (int) $userId : null);
        if ($techId !== null) {
            $tech = Db::fetchOne('SELECT id FROM users WHERE id = ?', [$techId]);
            if (!$tech) {
                return $this->jsonRpcError($id, -32602, "User #{$techId} not found");
            }
        }

        $blocks = [];
        if (isset($args['blocks'])) {
            if (!is_array($args['blocks'])) {
                return $this->jsonRpcError($id, -32602, 'blocks must be an array');
            }
            foreach ($args['blocks'] as $idx => $b) {
                if (!is_array($b)) {
                    return $this->jsonRpcError($id, -32602, "Block at index {$idx} must be an object");
                }
                $err = $this->validateRunSheetBlockInput($b, true);
                if ($err !== null) {
                    return $this->jsonRpcError($id, -32602, $err);
                }
                $blocks[] = $b;
            }
        }

        $payload = [
            'run_date' => $runDate,
            'status' => $status,
            'notes' => isset($args['notes']) ? (string) $args['notes'] : null,
        ];
        if ($techId !== null) {
            $payload['tech_id'] = $techId;
        }
        if (isset($args['title']) && trim((string) $args['title']) !== '') {
            $payload['title'] = trim((string) $args['title']);
        }
        if (!empty($blocks)) {
            $payload['blocks'] = $blocks;
        }

        try {
            $created = RunSheet::create($payload, $userId ? (int) $userId : null);
            return $this->jsonRpcToolContent($id, $created);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to create run sheet: ' . $e->getMessage());
        }
    }

    /**
     * Tool 18: add_run_sheet_block
     */
    private function toolAddRunSheetBlock(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['run_sheet_id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: run_sheet_id');
        }
        $sheetId = (int) $args['run_sheet_id'];
        if (RunSheet::findById($sheetId) === null) {
            return $this->jsonRpcError($id, -32602, "Run sheet #{$sheetId} not found");
        }

        $err = $this->validateRunSheetBlockInput($args, true);
        if ($err !== null) {
            return $this->jsonRpcError($id, -32602, $err);
        }

        $userId = $request->getAttribute('user_id');
        try {
            $created = RunSheetBlock::create($sheetId, $args, $userId ? (int) $userId : null);
            return $this->jsonRpcToolContent($id, $created);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to add run sheet block: ' . $e->getMessage());
        }
    }

    /**
     * Tool 19: update_run_sheet_block
     */
    private function toolUpdateRunSheetBlock(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: id');
        }
        $blockId = (int) $args['id'];
        $existing = RunSheetBlock::findById($blockId);
        if ($existing === null) {
            return $this->jsonRpcError($id, -32602, "Run sheet block #{$blockId} not found");
        }

        $err = $this->validateRunSheetBlockInput($args, false);
        if ($err !== null) {
            return $this->jsonRpcError($id, -32602, $err);
        }

        $reason = isset($args['reason']) && trim((string) $args['reason']) !== '' ? trim((string) $args['reason']) : null;
        $userId = $request->getAttribute('user_id');

        try {
            $updated = RunSheetBlock::update($blockId, $args, $userId ? (int) $userId : null, $reason);
            return $this->jsonRpcToolContent($id, $updated);
        } catch (\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to update run sheet block: ' . $e->getMessage());
        }
    }

    /**
     * Tool 20: move_run_sheet_block
     */
    private function toolMoveRunSheetBlock(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['block_id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: block_id');
        }
        if (empty($args['run_sheet_id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: run_sheet_id');
        }

        $blockId = (int) $args['block_id'];
        $targetSheetId = (int) $args['run_sheet_id'];

        $existing = RunSheetBlock::findById($blockId);
        if ($existing === null) {
            return $this->jsonRpcError($id, -32602, "Run sheet block #{$blockId} not found");
        }

        if (RunSheet::findById($targetSheetId) === null) {
            return $this->jsonRpcError($id, -32602, "Run sheet #{$targetSheetId} not found");
        }

        if ((int) $existing['run_sheet_id'] === $targetSheetId) {
            return $this->jsonRpcError($id, -32602, "Block #{$blockId} is already on run sheet #{$targetSheetId}");
        }

        $maxRow = Db::fetchOne('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM run_sheet_block WHERE run_sheet_id = ?', [$targetSheetId]);
        $nextOrder = ((int) ($maxRow['max_order'] ?? 0)) + 1;

        $reason = isset($args['reason']) && trim((string) $args['reason']) !== '' ? trim((string) $args['reason']) : null;
        $userId = $request->getAttribute('user_id');

        try {
            $updated = RunSheetBlock::update(
                $blockId,
                ['run_sheet_id' => $targetSheetId, 'sort_order' => $nextOrder],
                $userId ? (int) $userId : null,
                $reason
            );
            return $this->jsonRpcToolContent($id, $updated);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to move run sheet block: ' . $e->getMessage());
        }
    }

    /**
     * Tool 21: update_ticket
     */
    private function toolUpdateTicket(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: id');
        }
        $ticketId = (int) $args['id'];
        $existing = Ticket::findById($ticketId);
        if ($existing === null) {
            return $this->jsonRpcError($id, -32602, "Ticket #{$ticketId} not found");
        }

        $allowedStatuses = ['new', 'verified', 'in-progress', 'on-hold', 'blocked', 'done', 'closed', 'closed-elsewhere', 'archived', 'archived-blocked'];
        $terminalStatuses = ['done', 'closed', 'closed-elsewhere', 'archived', 'archived-blocked'];
        $allowedPriorities = ['low', 'medium', 'high', 'urgent'];

        $reason = isset($args['reason']) ? trim((string) $args['reason']) : '';

        if (array_key_exists('status', $args)) {
            $status = trim((string) $args['status']);
            if (!in_array($status, $allowedStatuses, true)) {
                return $this->jsonRpcError($id, -32602, "Invalid status '{$status}'. Allowed: " . implode(', ', $allowedStatuses));
            }
            if ($status === 'blocked') {
                $br = array_key_exists('blocked_reason', $args)
                    ? trim((string) $args['blocked_reason'])
                    : trim((string) ($existing['blocked_reason'] ?? $existing['blocker_reason'] ?? ''));
                if ($br === '') {
                    return $this->jsonRpcError($id, -32602, "A non-empty blocked_reason is required when setting status to 'blocked'");
                }
            }
            if (in_array($status, $terminalStatuses, true) && $reason === '') {
                return $this->jsonRpcError($id, -32602, "A non-empty reason is required when moving ticket to terminal status '{$status}'");
            }
        }

        if (array_key_exists('priority', $args)) {
            $priority = trim((string) $args['priority']);
            if (!in_array($priority, $allowedPriorities, true)) {
                return $this->jsonRpcError($id, -32602, "Invalid priority '{$priority}'. Allowed: " . implode(', ', $allowedPriorities));
            }
        }

        if (array_key_exists('wo_number', $args)) {
            $wo = trim((string) $args['wo_number']);
            if ($wo !== '') {
                $dup = Db::fetchOne('SELECT id FROM ticket WHERE wo_number = ? AND id != ?', [$wo, $ticketId]);
                if ($dup) {
                    return $this->jsonRpcError($id, -32602, "WO {$wo} already has ticket #{$dup['id']}");
                }
            }
        }

        if (array_key_exists('assigned_tech_id', $args) && $args['assigned_tech_id'] !== null && $args['assigned_tech_id'] !== '') {
            $techId = (int) $args['assigned_tech_id'];
            if (!Db::fetchOne('SELECT id FROM users WHERE id = ?', [$techId])) {
                return $this->jsonRpcError($id, -32602, "User #{$techId} not found");
            }
        }

        $buildingId = null;
        if (array_key_exists('building_id', $args) && $args['building_id'] !== null && $args['building_id'] !== '') {
            $buildingId = (int) $args['building_id'];
            if (!Db::fetchOne('SELECT id FROM building WHERE id = ?', [$buildingId])) {
                return $this->jsonRpcError($id, -32602, "Building #{$buildingId} not found");
            }
        }

        if (array_key_exists('unit_id', $args) && $args['unit_id'] !== null && $args['unit_id'] !== '') {
            $unitId = (int) $args['unit_id'];
            $unit = Db::fetchOne('SELECT id, building_id FROM unit WHERE id = ?', [$unitId]);
            if (!$unit) {
                return $this->jsonRpcError($id, -32602, "Unit #{$unitId} not found");
            }
            $effectiveBuildingId = $buildingId ?? (isset($existing['building_id']) ? (int) $existing['building_id'] : null);
            if ($buildingId !== null && (int) $unit['building_id'] !== $buildingId) {
                return $this->jsonRpcError($id, -32602, "Unit #{$unitId} does not belong to building #{$buildingId}");
            }
            if ($buildingId === null && $effectiveBuildingId !== null && (int) $unit['building_id'] !== $effectiveBuildingId) {
                return $this->jsonRpcError($id, -32602, "Unit #{$unitId} does not belong to building #{$effectiveBuildingId}");
            }
        }

        if (array_key_exists('parent_ticket_id', $args) && $args['parent_ticket_id'] !== null && $args['parent_ticket_id'] !== '') {
            $parentId = (int) $args['parent_ticket_id'];
            if ($parentId === $ticketId) {
                return $this->jsonRpcError($id, -32602, 'Ticket cannot be its own parent');
            }
            if (!Db::fetchOne('SELECT id FROM ticket WHERE id = ?', [$parentId])) {
                return $this->jsonRpcError($id, -32602, "Parent ticket #{$parentId} not found");
            }
        }

        $userId = $request->getAttribute('user_id');
        try {
            $updated = Ticket::update($ticketId, $args, $userId ? (int) $userId : null, $reason !== '' ? $reason : null);
            return $this->jsonRpcToolContent($id, $updated);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to update ticket: ' . $e->getMessage());
        }
    }

    private function isValidDateYmd(string $date): bool
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            return false;
        }
        [$y, $m, $d] = array_map('intval', explode('-', $date));
        return checkdate($m, $d, $y);
    }

    private function isValidTimeHm(string $time): bool
    {
        if (!preg_match('/^\d{2}:\d{2}$/', $time)) {
            return false;
        }
        [$h, $m] = array_map('intval', explode(':', $time));
        return $h >= 0 && $h <= 23 && $m >= 0 && $m <= 59;
    }

    private function validateRunSheetBlockInput(array $args, bool $isCreate): ?string
    {
        if ($isCreate) {
            if (!isset($args['title']) || trim((string) $args['title']) === '') {
                return 'title is required and must be non-empty';
            }
        } elseif (array_key_exists('title', $args) && trim((string) $args['title']) === '') {
            return 'title must be non-empty';
        }

        if (array_key_exists('status', $args) && $args['status'] !== null && $args['status'] !== '') {
            $status = trim((string) $args['status']);
            $allowed = ['pending', 'in_progress', 'completed', 'skipped'];
            if (!in_array($status, $allowed, true)) {
                return "Invalid status '{$status}'. Allowed: " . implode(', ', $allowed);
            }
        }

        foreach (['start_time', 'end_time'] as $tf) {
            if (isset($args[$tf]) && trim((string) $args[$tf]) !== '') {
                $val = trim((string) $args[$tf]);
                if (!$this->isValidTimeHm($val)) {
                    return "Invalid {$tf} '{$val}'. Expected HH:MM";
                }
            }
        }

        if (!empty($args['ticket_id'])) {
            $tid = (int) $args['ticket_id'];
            if (!Db::fetchOne('SELECT id FROM ticket WHERE id = ?', [$tid])) {
                return "Ticket #{$tid} not found";
            }
        }

        $buildingId = null;
        if (!empty($args['building_id'])) {
            $buildingId = (int) $args['building_id'];
            if (!Db::fetchOne('SELECT id FROM building WHERE id = ?', [$buildingId])) {
                return "Building #{$buildingId} not found";
            }
        }

        if (!empty($args['unit_id'])) {
            $unitId = (int) $args['unit_id'];
            $unit = Db::fetchOne('SELECT id, building_id FROM unit WHERE id = ?', [$unitId]);
            if (!$unit) {
                return "Unit #{$unitId} not found";
            }
            if ($buildingId !== null && (int) $unit['building_id'] !== $buildingId) {
                return "Unit #{$unitId} does not belong to building #{$buildingId}";
            }
        }

        return null;
    }

    /**
     * Tool 22: update_unit
     */
    private function toolUpdateUnit(mixed $id, array $args, Request $request): Response
    {
        $buildingLabel = trim((string) ($args['building'] ?? ''));
        $unitLabel = trim((string) ($args['unit'] ?? ''));
        $status = trim((string) ($args['status'] ?? ''));

        if ($buildingLabel === '' || $unitLabel === '' || $status === '') {
            return $this->jsonRpcError($id, -32602, 'Missing required arguments: building, unit, and status are required');
        }

        $allowedStatuses = ['vacant', 'occupied'];
        if (!in_array($status, $allowedStatuses, true)) {
            return $this->jsonRpcError($id, -32602, "Invalid status '{$status}'. Allowed: " . implode(', ', $allowedStatuses));
        }

        $bRow = Db::fetchOne(
            'SELECT id, name, address FROM building WHERE name LIKE ? OR address LIKE ? LIMIT 1',
            ["%{$buildingLabel}%", "%{$buildingLabel}%"]
        );
        if (!$bRow) {
            return $this->jsonRpcError($id, -32602, "Building not found matching label '{$buildingLabel}'");
        }

        $buildingId = (int) $bRow['id'];
        $uRow = Db::fetchOne(
            'SELECT id, building_id, unit_number, occupancy_status FROM unit WHERE building_id = ? AND unit_number = ? LIMIT 1',
            [$buildingId, $unitLabel]
        );
        if (!$uRow) {
            return $this->jsonRpcError($id, -32602, "Unit '{$unitLabel}' not found in building '{$bRow['name']}'");
        }

        $unitId = (int) $uRow['id'];
        $oldStatus = $uRow['occupancy_status'] !== null ? (string) $uRow['occupancy_status'] : null;
        $reason = isset($args['reason']) && trim((string) $args['reason']) !== ''
            ? trim((string) $args['reason'])
            : 'Updated occupancy_status via MCP update_unit';
        $userId = $request->getAttribute('user_id');

        try {
            if ($oldStatus !== $status) {
                \App\Models\Correction::record(
                    'unit',
                    $unitId,
                    'occupancy_status',
                    $oldStatus,
                    $status,
                    $userId ? (int) $userId : null,
                    $reason
                );
                Db::execute('UPDATE unit SET occupancy_status = ? WHERE id = ?', [$status, $unitId]);
            }

            return $this->jsonRpcToolContent($id, [
                'building' => $bRow['name'],
                'unit' => $uRow['unit_number'],
                'status' => $status,
                'occupancy_status' => $status,
            ]);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to update unit: ' . $e->getMessage());
        }
    }

    /**
     * Tool 23: list_buy_list
     */
    private function toolListBuyList(mixed $id, array $args): Response
    {
        $limit = 100;
        if (array_key_exists('limit', $args) && $args['limit'] !== null) {
            if (!is_numeric($args['limit']) || (int) $args['limit'] != $args['limit']) {
                return $this->jsonRpcError($id, -32602, 'limit must be an integer between 1 and 100');
            }
            $limit = (int) $args['limit'];
            if ($limit < 1 || $limit > 100) {
                return $this->jsonRpcError($id, -32602, 'limit must be between 1 and 100');
            }
        }

        try {
            $rows = \App\Models\BuyListItem::findAll();
            if (count($rows) > $limit) {
                $rows = array_slice($rows, 0, $limit);
            }
            return $this->jsonRpcToolContent($id, $rows);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list buy list: ' . $e->getMessage());
        }
    }

    /**
     * Tool 24: list_harvest_candidates
     */
    private function toolListHarvestCandidates(mixed $id, array $args): Response
    {
        $query = null;
        if (array_key_exists('q', $args) && $args['q'] !== null) {
            if (!is_string($args['q'])) {
                return $this->jsonRpcError($id, -32602, 'q must be a string');
            }
            $query = $args['q'];
        }

        try {
            $rows = \App\Models\PartWorkflow::searchHarvestCandidates($query);
            return $this->jsonRpcToolContent($id, $rows);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list harvest candidates: ' . $e->getMessage());
        }
    }

    /**
     * Tool 25: list_stockpiles
     */
    private function toolListStockpiles(mixed $id): Response
    {
        try {
            $rows = Stockpile::findAll();
            return $this->jsonRpcToolContent($id, $rows);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list stockpiles: ' . $e->getMessage());
        }
    }

    /**
     * Tool 26: list_parts
     */
    private function toolListParts(mixed $id, array $args): Response
    {
        $filters = [];
        if (isset($args['q']) && trim((string) $args['q']) !== '') {
            $filters['q'] = trim((string) $args['q']);
        }
        if (array_key_exists('is_reorder', $args) && $args['is_reorder'] !== null) {
            $filters['is_reorder'] = (bool) $args['is_reorder'];
        }
        if (isset($args['stockpile_id']) && $args['stockpile_id'] !== '' && $args['stockpile_id'] !== null) {
            $spId = (int) $args['stockpile_id'];
            if (Stockpile::findById($spId) === null) {
                return $this->jsonRpcError($id, -32602, "Stockpile #{$spId} not found");
            }
            $filters['stockpile_id'] = $spId;
        }

        $limit = isset($args['limit']) ? (int) $args['limit'] : 50;
        if ($limit < 1 || $limit > 200) {
            return $this->jsonRpcError($id, -32602, 'limit must be between 1 and 200');
        }

        try {
            $rows = Part::findAll($filters);
            if (count($rows) > $limit) {
                $rows = array_slice($rows, 0, $limit);
            }
            return $this->jsonRpcToolContent($id, $rows);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list parts: ' . $e->getMessage());
        }
    }

    /**
     * Tool 27: add_part
     */
    private function toolAddPart(mixed $id, array $args, Request $request): Response
    {
        $name = trim((string) ($args['name'] ?? ''));
        if ($name === '') {
            return $this->jsonRpcError($id, -32602, 'Part name is required');
        }

        $partNumber = isset($args['part_number']) ? trim((string) $args['part_number']) : '';
        if ($partNumber !== '') {
            $existing = Part::findByPartNumber($partNumber);
            if ($existing !== null) {
                return $this->jsonRpcError($id, -32602, "Part number '{$partNumber}' already exists (part #{$existing['id']})");
            }
        }

        $stockpileId = null;
        if (isset($args['stockpile_id']) && $args['stockpile_id'] !== '' && $args['stockpile_id'] !== null) {
            $stockpileId = (int) $args['stockpile_id'];
            if (Stockpile::findById($stockpileId) === null) {
                return $this->jsonRpcError($id, -32602, "Stockpile #{$stockpileId} not found");
            }
        }

        $quantity = isset($args['quantity']) && $args['quantity'] !== '' && $args['quantity'] !== null ? (int) $args['quantity'] : 0;
        if ($quantity < 0) {
            return $this->jsonRpcError($id, -32602, 'quantity must be >= 0');
        }

        if (isset($args['preferred_supplier_id']) && $args['preferred_supplier_id'] !== '' && $args['preferred_supplier_id'] !== null) {
            $supId = (int) $args['preferred_supplier_id'];
            if (!Db::fetchOne('SELECT id FROM supplier WHERE id = ?', [$supId])) {
                return $this->jsonRpcError($id, -32602, "Supplier #{$supId} not found");
            }
        }

        $userId = $request->getAttribute('user_id');
        $payload = [
            'name' => $name,
            'part_number' => $partNumber !== '' ? $partNumber : null,
            'category' => $args['category'] ?? null,
            'description' => $args['description'] ?? null,
            'quantity_on_hand' => $quantity,
            'min_quantity' => isset($args['min_quantity']) ? (int) $args['min_quantity'] : 1,
            'reorder_point' => isset($args['reorder_point']) ? (int) $args['reorder_point'] : (isset($args['min_quantity']) ? (int) $args['min_quantity'] : 1),
            'unit_cost' => isset($args['unit_cost']) ? (float) $args['unit_cost'] : null,
            'compatible_models' => $args['compatible_models'] ?? [],
            'preferred_supplier_id' => $args['preferred_supplier_id'] ?? null,
            'stockpile_id' => $stockpileId,
            'location_notes' => $args['location_notes'] ?? null,
            'reject_duplicate' => true,
            'create_placeholder' => ($stockpileId !== null && $quantity === 0),
            'user_id' => $userId ? (int) $userId : null,
        ];

        try {
            $created = Part::create($payload);
            $alloc = null;
            if ($stockpileId !== null) {
                $alloc = Db::fetchOne(
                    'SELECT * FROM part_stockpile WHERE part_id = ? AND stockpile_id = ? ORDER BY id DESC LIMIT 1',
                    [(int) $created['id'], $stockpileId]
                );
            }
            return $this->jsonRpcToolContent($id, ['part' => $created, 'allocation' => $alloc]);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to add part: ' . $e->getMessage());
        }
    }

    /**
     * Tool 28: update_part
     */
    private function toolUpdatePart(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['part_id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: part_id');
        }
        $partId = (int) $args['part_id'];
        $existing = Part::findById($partId);
        if ($existing === null) {
            return $this->jsonRpcError($id, -32602, "Part #{$partId} not found");
        }

        $reason = isset($args['reason']) ? trim((string) $args['reason']) : '';
        if ($reason === '') {
            return $this->jsonRpcError($id, -32602, 'A non-empty reason is required');
        }

        if (array_key_exists('quantity_on_hand', $args)) {
            return $this->jsonRpcError($id, -32602, 'quantity_on_hand cannot be edited via update_part; use adjust_stock instead');
        }

        $allocId = null;
        $allocRow = null;
        if (isset($args['allocation_id']) && $args['allocation_id'] !== '' && $args['allocation_id'] !== null) {
            $allocId = (int) $args['allocation_id'];
            $allocRow = Db::fetchOne('SELECT * FROM part_stockpile WHERE id = ? AND part_id = ?', [$allocId, $partId]);
            if (!$allocRow) {
                return $this->jsonRpcError($id, -32602, "Allocation #{$allocId} not found for part #{$partId}");
            }
        }

        if (isset($args['stockpile_id']) && $args['stockpile_id'] !== '' && $args['stockpile_id'] !== null) {
            $spId = (int) $args['stockpile_id'];
            if (Stockpile::findById($spId) === null) {
                return $this->jsonRpcError($id, -32602, "Stockpile #{$spId} not found");
            }
        }

        if (isset($args['preferred_supplier_id']) && $args['preferred_supplier_id'] !== '' && $args['preferred_supplier_id'] !== null) {
            $supId = (int) $args['preferred_supplier_id'];
            if (!Db::fetchOne('SELECT id FROM supplier WHERE id = ?', [$supId])) {
                return $this->jsonRpcError($id, -32602, "Supplier #{$supId} not found");
            }
        }

        $userId = $request->getAttribute('user_id');
        try {
            $updatedPart = Part::update($partId, $args, $userId ? (int) $userId : null, $reason);

            $updatedAlloc = null;
            if ($allocRow !== null) {
                $allocFields = ['location_notes', 'minimum'];
                [$changedAlloc, $normAlloc] = \App\Models\AuditHelper::diffAndRecord(
                    'part_stockpile',
                    $allocId,
                    $allocRow,
                    $args,
                    $allocFields,
                    $userId ? (int) $userId : null,
                    $reason
                );
                if (!empty($normAlloc)) {
                    $sets = [];
                    $params = [];
                    foreach ($normAlloc as $f => $v) {
                        $sets[] = "`{$f}` = ?";
                        $params[] = $v;
                    }
                    $sets[] = '`updated_at` = CURRENT_TIMESTAMP';
                    $params[] = $allocId;
                    Db::execute('UPDATE part_stockpile SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
                }
                $updatedAlloc = Db::fetchOne('SELECT * FROM part_stockpile WHERE id = ?', [$allocId]);
            }

            return $this->jsonRpcToolContent($id, ['part' => $updatedPart, 'allocation' => $updatedAlloc]);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to update part: ' . $e->getMessage());
        }
    }

    /**
     * Tool 29: adjust_stock
     */
    private function toolAdjustStock(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['allocation_id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: allocation_id');
        }
        $allocId = (int) $args['allocation_id'];
        $alloc = Db::fetchOne('SELECT * FROM part_stockpile WHERE id = ?', [$allocId]);
        if (!$alloc) {
            return $this->jsonRpcError($id, -32602, "Allocation #{$allocId} not found");
        }

        $mode = isset($args['mode']) ? trim((string) $args['mode']) : '';
        if (!in_array($mode, ['add', 'set'], true)) {
            return $this->jsonRpcError($id, -32602, "mode is required and must be 'add' or 'set'");
        }

        if (!array_key_exists('quantity', $args) || !is_numeric($args['quantity']) || (int) $args['quantity'] != $args['quantity']) {
            return $this->jsonRpcError($id, -32602, 'quantity is required and must be an integer >= 0');
        }
        $qty = (int) $args['quantity'];
        if ($qty < 0) {
            return $this->jsonRpcError($id, -32602, 'quantity must be >= 0');
        }

        $reason = isset($args['reason']) ? trim((string) $args['reason']) : '';
        if ($reason === '') {
            return $this->jsonRpcError($id, -32602, 'A non-empty reason is required');
        }

        $oldQty = (int) $alloc['quantity'];
        $oldStatus = (string) ($alloc['status'] ?? 'available');
        $newQty = $mode === 'add' ? ($oldQty + $qty) : $qty;
        $newStatus = $oldStatus;
        if ($oldStatus === 'placeholder' && $newQty > 0) {
            $newStatus = 'available';
        }

        $partId = (int) $alloc['part_id'];
        $userId = $request->getAttribute('user_id');
        $now = gmdate('Y-m-d H:i:s');

        try {
            Db::execute(
                'UPDATE part_stockpile SET quantity = ?, status = ?, updated_at = ? WHERE id = ?',
                [$newQty, $newStatus, $now, $allocId]
            );
            \App\Models\Correction::record(
                'part_stockpile',
                $allocId,
                'quantity',
                (string) $oldQty,
                (string) $newQty,
                $userId ? (int) $userId : null,
                $reason
            );

            $sumRow = Db::fetchOne('SELECT COALESCE(SUM(quantity), 0) AS total_sum FROM part_stockpile WHERE part_id = ?', [$partId]);
            $newTotalQoh = (int) ($sumRow['total_sum'] ?? 0);
            $partRow = Part::findById($partId);
            $reorderPoint = (int) ($partRow['reorder_point'] ?? 1);
            $isReorder = ($newTotalQoh <= $reorderPoint) ? 1 : 0;
            Db::execute(
                'UPDATE part SET quantity_on_hand = ?, is_reorder = ?, updated_at = ? WHERE id = ?',
                [$newTotalQoh, $isReorder, $now, $partId]
            );

            $updatedAlloc = Db::fetchOne('SELECT * FROM part_stockpile WHERE id = ?', [$allocId]);
            $updatedPart = Part::findById($partId);
            return $this->jsonRpcToolContent($id, ['allocation' => $updatedAlloc, 'part' => $updatedPart]);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to adjust stock: ' . $e->getMessage());
        }
    }

    /**
     * Tool 30: move_part
     */
    private function toolMovePart(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['part_id']) || empty($args['source_stockpile_id']) || empty($args['destination_stockpile_id'])) {
            return $this->jsonRpcError($id, -32602, 'part_id, source_stockpile_id, and destination_stockpile_id are required');
        }

        $partId = (int) $args['part_id'];
        $sourceId = (int) $args['source_stockpile_id'];
        $destId = (int) $args['destination_stockpile_id'];
        $qty = isset($args['quantity']) ? (int) $args['quantity'] : 1;

        if ($qty <= 0) {
            return $this->jsonRpcError($id, -32602, 'quantity must be > 0');
        }
        if (Part::findById($partId) === null) {
            return $this->jsonRpcError($id, -32602, "Part #{$partId} not found");
        }
        if (Stockpile::findById($sourceId) === null) {
            return $this->jsonRpcError($id, -32602, "Source stockpile #{$sourceId} not found");
        }
        if (Stockpile::findById($destId) === null) {
            return $this->jsonRpcError($id, -32602, "Destination stockpile #{$destId} not found");
        }
        if ($sourceId === $destId) {
            return $this->jsonRpcError($id, -32602, 'Source and destination stockpiles cannot be identical');
        }

        $userId = $request->getAttribute('user_id');
        try {
            $res = \App\Models\PartWorkflow::transferStock([
                'source_type' => 'stockpile',
                'part_id' => $partId,
                'source_stockpile_id' => $sourceId,
                'destination_stockpile_id' => $destId,
                'quantity' => $qty,
                'notes' => $args['notes'] ?? null,
                'ticket_id' => $args['ticket_id'] ?? null,
            ], $userId ? (int) $userId : null);
            return $this->jsonRpcToolContent($id, $res);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to move part: ' . $e->getMessage());
        }
    }

    /**
     * Tool 31: archive_part
     */
    private function toolArchivePart(mixed $id, array $args, Request $request): Response
    {
        if (empty($args['part_id'])) {
            return $this->jsonRpcError($id, -32602, 'Missing required argument: part_id');
        }
        $partId = (int) $args['part_id'];
        $reason = isset($args['reason']) ? trim((string) $args['reason']) : '';
        if ($reason === '') {
            return $this->jsonRpcError($id, -32602, 'A non-empty reason is required');
        }

        $userId = $request->getAttribute('user_id');
        try {
            $archived = Part::archive($partId, $userId ? (int) $userId : null, $reason);
            return $this->jsonRpcToolContent($id, $archived);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to archive part: ' . $e->getMessage());
        }
    }

    /**
     * Tool 32: list_sops
     */
    private function toolListSops(mixed $id, array $args): Response
    {
        $filters = [];
        if (array_key_exists('q', $args) && $args['q'] !== null) {
            if (!is_string($args['q'])) {
                return $this->jsonRpcError($id, -32602, 'Invalid q: must be a string');
            }
            $q = trim($args['q']);
            if ($q !== '') {
                $filters['q'] = $q;
            }
        }
        if (array_key_exists('category', $args) && $args['category'] !== null) {
            if (!is_string($args['category'])) {
                return $this->jsonRpcError($id, -32602, 'Invalid category: must be a string');
            }
            $category = trim($args['category']);
            if ($category !== '') {
                $filters['category'] = $category;
            }
        }

        try {
            $sops = SOP::findAll($filters);
            $summaries = array_map(static function (array $sop): array {
                return [
                    'id' => $sop['id'],
                    'title' => $sop['title'],
                    'category' => $sop['category'],
                    'version' => (int) $sop['version'],
                    'todo_verify' => (int) $sop['todo_verify'],
                    'step_count' => count($sop['steps'] ?? []),
                ];
            }, $sops);
            return $this->jsonRpcToolContent($id, $summaries);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list SOPs: ' . $e->getMessage());
        }
    }

    /**
     * Tool 33: get_sop
     */
    private function toolGetSop(mixed $id, array $args): Response
    {
        if (!isset($args['sop_id']) || !is_string($args['sop_id']) || trim($args['sop_id']) === '') {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: sop_id');
        }
        $sopId = trim($args['sop_id']);

        try {
            $sop = SOP::findById($sopId);
            if (!$sop) {
                return $this->jsonRpcError($id, -32602, "Unknown sop_id: {$sopId}");
            }
            return $this->jsonRpcToolContent($id, $sop);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to get SOP: ' . $e->getMessage());
        }
    }

    /**
     * Tool 34: list_sop_runs
     */
    private function toolListSopRuns(mixed $id, array $args): Response
    {
        $ticketId = null;
        if (array_key_exists('ticket_id', $args) && $args['ticket_id'] !== null) {
            if (!is_int($args['ticket_id']) || $args['ticket_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'Invalid ticket_id: must be a positive integer');
            }
            $ticketId = $args['ticket_id'];
        }

        $sopId = null;
        if (array_key_exists('sop_id', $args) && $args['sop_id'] !== null) {
            if (!is_string($args['sop_id']) || trim($args['sop_id']) === '') {
                return $this->jsonRpcError($id, -32602, 'Invalid sop_id: must be a non-empty string');
            }
            $sopId = trim($args['sop_id']);
        }

        $limit = 50;
        if (array_key_exists('limit', $args) && $args['limit'] !== null) {
            if (!is_int($args['limit']) || $args['limit'] <= 0 || $args['limit'] > 200) {
                return $this->jsonRpcError($id, -32602, 'Invalid limit: must be an integer between 1 and 200');
            }
            $limit = $args['limit'];
        }

        try {
            $runs = SOP::getRuns($ticketId, $sopId);
            $runs = array_slice($runs, 0, $limit);
            foreach ($runs as &$run) {
                $deviations = 0;
                foreach ($run['steps'] ?? [] as $step) {
                    if (!empty($step['deviation'])) {
                        $deviations++;
                    }
                }
                $run['deviations_count'] = $deviations;
            }
            unset($run);
            return $this->jsonRpcToolContent($id, $runs);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list SOP runs: ' . $e->getMessage());
        }
    }

    /**
     * Tool 35: create_sop_run
     */
    private function toolCreateSopRun(mixed $id, array $args): Response
    {
        if (!isset($args['sop_id']) || !is_string($args['sop_id']) || trim($args['sop_id']) === '') {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: sop_id');
        }
        $sopId = trim($args['sop_id']);

        $sop = SOP::findById($sopId);
        if (!$sop) {
            return $this->jsonRpcError($id, -32602, "Unknown sop_id: {$sopId}");
        }

        $ticketId = null;
        if (array_key_exists('ticket_id', $args) && $args['ticket_id'] !== null) {
            if (!is_int($args['ticket_id']) || $args['ticket_id'] <= 0) {
                return $this->jsonRpcError($id, -32602, 'Invalid ticket_id: must be a positive integer');
            }
            $ticketId = $args['ticket_id'];
            if (!Ticket::findById($ticketId)) {
                return $this->jsonRpcError($id, -32602, "Unknown ticket_id: #{$ticketId}");
            }
        }

        $totalSeconds = 0;
        if (array_key_exists('total_seconds', $args) && $args['total_seconds'] !== null) {
            if (!is_int($args['total_seconds']) || $args['total_seconds'] < 0) {
                return $this->jsonRpcError($id, -32602, 'Invalid total_seconds: must be a non-negative integer');
            }
            $totalSeconds = $args['total_seconds'];
        }

        $defStepsByPos = [];
        foreach ($sop['steps'] ?? [] as $defStep) {
            $defStepsByPos[(int) $defStep['position']] = $defStep;
        }

        $inputSteps = $args['steps'] ?? null;
        if (!is_array($inputSteps)) {
            $inputSteps = [];
        }
        if (count($defStepsByPos) > 0 && count($inputSteps) === 0) {
            return $this->jsonRpcError($id, -32602, 'Invalid steps: SOP has steps, so at least one step is required');
        }

        $sanitizedSteps = [];
        foreach ($inputSteps as $idx => $st) {
            if (!is_array($st) || !isset($st['position']) || !is_int($st['position'])) {
                return $this->jsonRpcError($id, -32602, "Invalid steps[{$idx}].position: must be an integer");
            }
            $pos = $st['position'];
            if (!isset($defStepsByPos[$pos])) {
                return $this->jsonRpcError($id, -32602, "Invalid position {$pos}: not found in SOP {$sopId}");
            }
            $dur = 0;
            if (array_key_exists('duration_seconds', $st) && $st['duration_seconds'] !== null) {
                if (!is_int($st['duration_seconds']) || $st['duration_seconds'] < 0) {
                    return $this->jsonRpcError($id, -32602, "Invalid duration_seconds at position {$pos}: must be a non-negative integer");
                }
                $dur = $st['duration_seconds'];
            }
            $sanitizedSteps[] = [
                'position' => $pos,
                'instruction' => $defStepsByPos[$pos]['instruction'],
                'started_at' => $st['started_at'] ?? null,
                'completed_at' => $st['completed_at'] ?? null,
                'duration_seconds' => $dur,
                'note' => isset($st['note']) ? (string) $st['note'] : null,
                'deviation' => !empty($st['deviation']),
            ];
        }

        $payload = [
            'sop_id' => $sopId,
            'ticket_id' => $ticketId,
            'technician' => isset($args['technician']) && is_string($args['technician']) && trim($args['technician']) !== ''
                ? trim($args['technician'])
                : 'Jose (Tech)',
            'started_at' => $args['started_at'] ?? null,
            'finished_at' => $args['finished_at'] ?? null,
            'total_seconds' => $totalSeconds,
            'notes' => isset($args['notes']) ? (string) $args['notes'] : null,
            'acknowledged_gates' => is_array($args['acknowledged_gates'] ?? null) ? $args['acknowledged_gates'] : [],
            'weather_warnings' => is_array($args['weather_warnings'] ?? null) ? $args['weather_warnings'] : [],
            'steps' => $sanitizedSteps,
        ];

        try {
            $run = SOP::createRun($payload);
            return $this->jsonRpcToolContent($id, $run);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to create SOP run: ' . $e->getMessage());
        }
    }

    /**
     * Tool 36: create_draft_sop
     */
    private function toolCreateDraftSop(mixed $id, array $args): Response
    {
        try {
            $sop = SOP::createDraft($args);
            return $this->jsonRpcToolContent($id, $sop);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to create draft SOP: ' . $e->getMessage());
        }
    }

    /**
     * Tool 37: append_sop_note
     */
    private function toolAppendSopNote(mixed $id, array $args): Response
    {
        if (!isset($args['sop_id']) || !is_string($args['sop_id']) || trim($args['sop_id']) === '') {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: sop_id');
        }
        if (!isset($args['note']) || !is_string($args['note'])) {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: note');
        }
        $technician = isset($args['technician']) && is_string($args['technician']) && trim($args['technician']) !== ''
            ? trim($args['technician'])
            : 'Jose (Tech)';

        try {
            $sop = SOP::appendNote($args['sop_id'], $args['note'], $technician);
            return $this->jsonRpcToolContent($id, $sop);
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to append SOP note: ' . $e->getMessage());
        }
    }

    /**
     * Tool 38: delete_run_sheet_block
     */
    private function toolDeleteRunSheetBlock(mixed $id, array $args, Request $request): Response
    {
        if (!isset($args['block_id']) || !is_int($args['block_id']) || $args['block_id'] <= 0) {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: block_id (must be a positive integer)');
        }
        $blockId = $args['block_id'];

        if (!isset($args['reason']) || !is_string($args['reason']) || trim($args['reason']) === '') {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: reason (must be a non-empty string)');
        }
        $reason = trim($args['reason']);

        $existing = RunSheetBlock::findById($blockId);
        if (!$existing) {
            return $this->jsonRpcError($id, -32602, "Unknown block_id: #{$blockId}");
        }

        $userId = $request->getAttribute('user_id');
        try {
            $deleted = RunSheetBlock::delete($blockId, $userId ? (int) $userId : null, $reason);
            if (!$deleted) {
                return $this->jsonRpcError($id, -32602, "Unknown block_id: #{$blockId}");
            }
            return $this->jsonRpcToolContent($id, [
                'deleted' => true,
                'block_id' => (int) $existing['id'],
                'run_sheet_id' => (int) $existing['run_sheet_id'],
                'title' => $existing['title'],
                'status' => $existing['status'],
            ]);
        } catch (\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to delete run sheet block: ' . $e->getMessage());
        }
    }

    /**
     * Tool 39: list_suppliers
     */
    private function toolListSuppliers(mixed $id, array $args): Response
    {
        $q = null;
        if (array_key_exists('q', $args) && $args['q'] !== null) {
            if (!is_string($args['q'])) {
                return $this->jsonRpcError($id, -32602, 'Invalid q: must be a string');
            }
            $qTrim = trim($args['q']);
            if ($qTrim !== '') {
                $q = $qTrim;
            }
        }

        try {
            $rows = Supplier::findAll();
            if ($q !== null) {
                $rows = array_values(array_filter($rows, static function (array $row) use ($q): bool {
                    return mb_stripos((string) ($row['name'] ?? ''), $q) !== false;
                }));
            }
            return $this->jsonRpcToolContent($id, $rows);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to list suppliers: ' . $e->getMessage());
        }
    }

    /**
     * Tool 40: get_supplier
     */
    private function toolGetSupplier(mixed $id, array $args): Response
    {
        if (!isset($args['id']) || !is_int($args['id']) || $args['id'] <= 0) {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: id (must be a positive integer)');
        }
        $supplierId = $args['id'];

        try {
            $row = Supplier::findById($supplierId);
            if ($row === null) {
                return $this->jsonRpcError($id, -32602, "Unknown supplier id: #{$supplierId}");
            }
            $cntRow = Db::fetchOne('SELECT COUNT(*) AS cnt FROM part WHERE preferred_supplier_id = ?', [$supplierId]);
            $row['supplied_parts_count'] = (int) ($cntRow['cnt'] ?? 0);
            return $this->jsonRpcToolContent($id, $row);
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to get supplier: ' . $e->getMessage());
        }
    }

    /**
     * Tool 41: add_supplier
     */
    private function toolAddSupplier(mixed $id, array $args, Request $request): Response
    {
        if (!isset($args['name']) || !is_string($args['name']) || trim($args['name']) === '') {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: name (must be a non-empty string)');
        }
        $name = trim($args['name']);

        $existing = Db::fetchOne(
            'SELECT id, name FROM supplier WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1',
            [$name]
        );
        if ($existing !== null) {
            return $this->jsonRpcError(
                $id,
                -32602,
                "Duplicate supplier name '{$name}': already exists as supplier #{$existing['id']} ({$existing['name']})"
            );
        }

        $optionalFields = ['contact_name', 'phone', 'email', 'address', 'hours', 'account_number'];
        $createData = ['name' => $name];
        foreach ($optionalFields as $field) {
            if (array_key_exists($field, $args)) {
                if ($args[$field] !== null && !is_string($args[$field])) {
                    return $this->jsonRpcError($id, -32602, "Invalid {$field}: must be a string or null");
                }
                $createData[$field] = $args[$field];
            }
        }

        $reason = null;
        if (array_key_exists('reason', $args) && $args['reason'] !== null) {
            if (!is_string($args['reason'])) {
                return $this->jsonRpcError($id, -32602, 'Invalid reason: must be a string');
            }
            $rTrim = trim($args['reason']);
            $reason = $rTrim !== '' ? $rTrim : null;
        }

        try {
            $created = Supplier::create($createData);
        } catch (\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to create supplier: ' . $e->getMessage());
        }

        $userId = $request->getAttribute('user_id');
        try {
            Correction::record(
                'supplier',
                (int) $created['id'],
                'name',
                null,
                (string) $created['name'],
                $userId ? (int) $userId : null,
                $reason
            );
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Supplier created but audit failed: ' . $e->getMessage());
        }

        return $this->jsonRpcToolContent($id, $created);
    }

    /**
     * Tool 42: update_supplier
     */
    private function toolUpdateSupplier(mixed $id, array $args, Request $request): Response
    {
        if (!isset($args['id']) || !is_int($args['id']) || $args['id'] <= 0) {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: id (must be a positive integer)');
        }
        $supplierId = $args['id'];

        if (!isset($args['reason']) || !is_string($args['reason']) || trim($args['reason']) === '') {
            return $this->jsonRpcError($id, -32602, 'Missing or invalid required argument: reason (must be a non-empty string)');
        }
        $reason = trim($args['reason']);

        $current = Supplier::findById($supplierId);
        if ($current === null) {
            return $this->jsonRpcError($id, -32602, "Unknown supplier id: #{$supplierId}");
        }

        $fields = ['name', 'contact_name', 'phone', 'email', 'address', 'hours', 'account_number'];
        $updateData = [];
        foreach ($fields as $field) {
            if (array_key_exists($field, $args)) {
                if ($field === 'name') {
                    if (!is_string($args['name']) || trim($args['name']) === '') {
                        return $this->jsonRpcError($id, -32602, 'Invalid name: must be a non-empty string');
                    }
                    $updateData['name'] = trim($args['name']);
                } else {
                    if ($args[$field] !== null && !is_string($args[$field])) {
                        return $this->jsonRpcError($id, -32602, "Invalid {$field}: must be a string or null");
                    }
                    $updateData[$field] = $args[$field];
                }
            }
        }

        if (empty($updateData)) {
            return $this->jsonRpcError($id, -32602, 'No supplier fields supplied to update');
        }

        if (array_key_exists('name', $updateData)) {
            $collision = Db::fetchOne(
                'SELECT id, name FROM supplier WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND id != ? LIMIT 1',
                [$updateData['name'], $supplierId]
            );
            if ($collision !== null) {
                return $this->jsonRpcError(
                    $id,
                    -32602,
                    "Duplicate supplier name '{$updateData['name']}': already held by supplier #{$collision['id']} ({$collision['name']})"
                );
            }
        }

        try {
            $updated = Supplier::update($supplierId, $updateData);
        } catch (\RuntimeException $e) {
            return $this->jsonRpcError($id, -32602, $e->getMessage());
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Failed to update supplier: ' . $e->getMessage());
        }

        $userId = $request->getAttribute('user_id');
        try {
            foreach ($updateData as $field => $newVal) {
                $oldVal = $current[$field] ?? null;
                if (((string) ($oldVal ?? '')) !== ((string) ($newVal ?? ''))) {
                    Correction::record(
                        'supplier',
                        $supplierId,
                        $field,
                        $oldVal !== null ? (string) $oldVal : null,
                        $newVal !== null ? (string) $newVal : null,
                        $userId ? (int) $userId : null,
                        $reason
                    );
                }
            }
        } catch (Throwable $e) {
            return $this->jsonRpcError($id, -32603, 'Supplier updated but audit failed: ' . $e->getMessage());
        }

        return $this->jsonRpcToolContent($id, $updated);
    }

    private function jsonRpcToolContent(mixed $id, mixed $data): Response
    {
        return $this->jsonRpcResult($id, [
            'content' => [
                [
                    'type' => 'text',
                    'text' => json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
                ],
            ],
            'isError' => false,
        ]);
    }

    /**
     * Build JSON-RPC success response.
     * Emits raw JSON-RPC 2.0 object ({jsonrpc: '2.0', id, result}) directly
     * to satisfy strict MCP wire format specification (bypassing {data: ...} envelope).
     */
    private function jsonRpcResult(mixed $id, mixed $result): Response
    {
        $payload = [
            'jsonrpc' => '2.0',
            'id' => $id,
            'result' => $result,
        ];

        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_SLASHES));
        return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
    }

    /**
     * Build JSON-RPC error response.
     */
    private function jsonRpcError(mixed $id, int $code, string $message, mixed $data = null): Response
    {
        $error = [
            'code' => $code,
            'message' => $message,
        ];
        if ($data !== null) {
            $error['data'] = $data;
        }

        $payload = [
            'jsonrpc' => '2.0',
            'id' => $id,
            'error' => $error,
        ];

        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_SLASHES));
        return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
    }
}
