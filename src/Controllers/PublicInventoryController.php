<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Db;
use App\Models\Equipment;
use App\Models\Part;
use App\Models\PartWorkflow;
use App\Models\Stockpile;
use App\Models\Supplier;
use App\Models\TicketVisit;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Psr7\Response as SlimResponse;
use Throwable;

/**
 * PublicInventoryController
 * Read-only, unauthenticated endpoints under /api/public/* for Properties,
 * Parts, Stockpiles, Equipment, Stored Appliances, Count History, and Suppliers.
 * Every handler applies a trimmed public projection that strips sensitive/private fields.
 */
class PublicInventoryController extends BaseController
{
    /**
     * GET /api/public/inventory
     * Live portfolio projection (properties, appliances, complexes, defaultSets, units, logs: []).
     */
    public function inventory(Request $request, Response $response): Response
    {
        $etagSpecs = [
            ['complexes', 'id'],
            ['default_sets', 'id'],
            ['ticket_visit', 'id'],
            ['building', 'updated_at'],
            ['unit', 'updated_at'],
            ['appliance', 'updated_at'],
            ['photo', 'id'],
        ];
        $etagParts = ['public'];
        foreach ($etagSpecs as [$tbl, $maxCol]) {
            try {
                $row = Db::fetchOne("SELECT COUNT(*) AS c, MAX({$maxCol}) AS m, MAX(id) AS mid FROM {$tbl}");
                $etagParts[] = $tbl . ':' . ($row['c'] ?? 0) . ':' . ($row['m'] ?? '') . ':' . ($row['mid'] ?? 0);
            } catch (Throwable) {
                $etagParts[] = $tbl . ':err';
            }
        }
        $etag = '"' . md5(implode('|', $etagParts)) . '"';
        $ifNoneMatch = trim($request->getHeaderLine('If-None-Match'));
        if ($ifNoneMatch !== '' && ($ifNoneMatch === $etag || $ifNoneMatch === 'W/' . $etag)) {
            return $response
                ->withStatus(304)
                ->withHeader('ETag', $etag)
                ->withHeader('Cache-Control', 'private, no-cache');
        }

        try {
            $complexRows = Db::fetchAll('SELECT c.*, (SELECT COUNT(*) FROM building b WHERE b.complex_id = c.id) as building_count FROM complexes c ORDER BY c.id ASC');
        } catch (Throwable) {
            $complexRows = Db::fetchAll('SELECT * FROM complexes ORDER BY id ASC');
        }

        $complexMap = [];
        $complexSlugMap = [];
        $complexes = [];
        foreach ($complexRows as $c) {
            $complexMap[$c['id']] = $c['name'];
            $complexSlugMap[$c['id']] = $c['slug'];
            $complexes[] = [
                'id' => $c['slug'] ?? (string) $c['id'],
                'code' => strtoupper($c['slug'] ?? 'BD'),
                'slug' => $c['slug'] ?? '',
                'db_id' => (int) $c['id'],
                'name' => $c['name'],
                'address' => '',
                'buildingCount' => (int) ($c['building_count'] ?? 0),
            ];
        }

        $defaultSetRows = Db::fetchAll('SELECT * FROM default_sets ORDER BY id ASC');
        $defaultSets = [];
        foreach ($defaultSetRows as $ds) {
            $defaultSets[] = [
                'id' => $ds['id'],
                'complexSlug' => $ds['complex_slug'],
                'complexId' => $ds['complex_slug'] ?? ($ds['complex_id'] ? (string) $ds['complex_id'] : null),
                'name' => $ds['name'],
                'unitType' => $ds['unit_type'],
                'isDefault' => (bool) $ds['is_default'],
                'bedrooms' => $ds['bedrooms'] !== null ? (int) $ds['bedrooms'] : null,
                'bathrooms' => $ds['bathrooms'] !== null ? (float) $ds['bathrooms'] : null,
                'stories' => $ds['stories'] !== null ? (int) $ds['stories'] : null,
                'hasUnitWaterHeater' => (bool) ($ds['has_unit_water_heater'] ?? false),
                'appliances' => !empty($ds['appliances_json']) ? json_decode($ds['appliances_json'], true) : [],
            ];
        }

        $buildingFailedCounts = TicketVisit::getBuildingFailedVisitCounts();
        $unitFailedCountsRows = Db::fetchAll('SELECT unit_id, COUNT(*) as failed_count FROM ticket_visit WHERE outcome = "failed_access" AND unit_id IS NOT NULL GROUP BY unit_id');
        $unitFailedMap = [];
        foreach ($unitFailedCountsRows as $uf) {
            $unitFailedMap[(int) $uf['unit_id']] = (int) $uf['failed_count'];
        }

        $buildings = Db::fetchAll('SELECT * FROM building ORDER BY id ASC');
        $properties = [];
        $allUnits = [];
        foreach ($buildings as $b) {
            $units = Db::fetchAll('SELECT * FROM unit WHERE building_id = ? ORDER BY unit_number ASC', [$b['id']]);
            foreach ($units as $u) {
                $failedCount = $unitFailedMap[(int) $u['id']] ?? 0;
                $allUnits[] = self::projectPortfolioUnit($u, $failedCount);
            }
            $unitNumbers = array_column($units, 'unit_number');
            $applianceCount = (int) (Db::fetchOne('SELECT COUNT(*) as c FROM appliance WHERE building_id = ?', [$b['id']])['c'] ?? 0);
            $cId = $b['complex_id'] !== null ? (int) $b['complex_id'] : null;
            $cName = $cId !== null ? ($complexMap[$cId] ?? null) : null;
            $cSlug = $cId !== null ? ($complexSlugMap[$cId] ?? null) : null;
            $bFailedCount = $buildingFailedCounts[(int) $b['id']] ?? 0;
            $properties[] = [
                'id' => (string) $b['id'],
                'complexId' => $cSlug ?? ($cId !== null ? (string) $cId : null),
                'complexSlug' => $cSlug,
                'complexName' => $cName,
                'clusterId' => $b['cluster_id'] ?? null,
                'status' => $b['status'] ?? 'active',
                'name' => $b['name'],
                'address' => $b['address'],
                'type' => $b['type'] ?? 'residential',
                'units' => count($units),
                'applianceCount' => $applianceCount,
                'rooms' => !empty($unitNumbers) ? array_map(fn($u) => "Unit {$u}", $unitNumbers) : ['Basement', 'Mechanical Room'],
                'imageUrl' => $b['image_url'] ?? '/uploads/photo_8715a9f0bd2e11cfe611.jpg',
                'role' => $b['role'] ?? 'standard',
                'responsibility' => $b['responsibility'] ?? 'internal',
                'failedVisitsCount' => $bFailedCount,
                'createdAt' => $b['created_at'],
            ];
        }

        $applianceRows = Db::fetchAll('SELECT a.*, b.name as building_name, b.address as building_address, u.unit_number FROM appliance a LEFT JOIN building b ON a.building_id = b.id LEFT JOIN unit u ON a.unit_id = u.id ORDER BY a.id ASC');
        $appliances = [];
        foreach ($applianceRows as $a) {
            $photos = Db::fetchAll('SELECT file_path FROM photo WHERE entity_type = "appliance" AND entity_id = ?', [$a['id']]);
            $photoUrls = array_column($photos, 'file_path');
            $imgUrl = !empty($a['image_url']) ? $a['image_url'] : (!empty($photoUrls) ? $photoUrls[0] : '');
            $appliances[] = self::projectPortfolioAppliance($a, $imgUrl);
        }

        return Auth::jsonSuccess([
            'complexes' => $complexes,
            'defaultSets' => $defaultSets,
            'properties' => $properties,
            'appliances' => $appliances,
            'units' => $allUnits,
            'logs' => [],
        ])
            ->withHeader('ETag', $etag)
            ->withHeader('Cache-Control', 'private, no-cache');
    }

    /**
     * GET /api/public/parts
     */
    public function parts(Request $request, Response $response): Response
    {
        $params = $request->getQueryParams();
        $filters = [];

        if (!empty($params['q'])) {
            $filters['q'] = trim((string) $params['q']);
        }
        if (isset($params['is_reorder'])) {
            $filters['is_reorder'] = filter_var($params['is_reorder'], FILTER_VALIDATE_BOOLEAN);
        }
        if (!empty($params['since'])) {
            $filters['since'] = trim((string) $params['since']);
        }

        try {
            $parts = Part::findAll($filters);
            $projected = array_map([self::class, 'projectPart'], $parts);
            return $this->respondWithEtag($request, $projected);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/parts/{id}
     */
    public function partShow(Request $request, Response $response, array $args): Response
    {
        $id = (int) ($args['id'] ?? 0);
        $part = Part::findById($id);

        if ($part === null) {
            return $this->fail('not_found', "Part #{$id} not found", 404);
        }

        return $this->respond(self::projectPart($part));
    }

    /**
     * GET /api/public/parts/harvest-candidates
     */
    public function harvestCandidates(Request $request, Response $response): Response
    {
        $params = $request->getQueryParams();
        $query = isset($params['q']) ? (string) $params['q'] : null;

        try {
            $candidates = PartWorkflow::searchHarvestCandidates($query);
            $projected = array_map([self::class, 'projectHarvestCandidate'], $candidates);
            return $this->respond($projected);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/stockpiles
     */
    public function stockpiles(Request $request, Response $response): Response
    {
        try {
            $stockpiles = Stockpile::findAll();
            return $this->respondWithEtag($request, $stockpiles);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/stockpiles/{id}/parts
     */
    public function stockpileParts(Request $request, Response $response, array $args): Response
    {
        $id = (int) ($args['id'] ?? 0);
        if ($id <= 0) {
            return $this->fail('not_found', 'Stockpile not found', 404);
        }

        try {
            $stockpile = Stockpile::findById($id);
            if ($stockpile === null) {
                return $this->fail('not_found', 'Stockpile not found', 404);
            }

            $parts = Stockpile::getParts($id);
            $projected = array_map([self::class, 'projectStockpilePart'], $parts);
            return $this->respondWithEtag($request, $projected);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/stockpiles/{id}/appliances
     */
    public function stockpileAppliances(Request $request, Response $response, array $args): Response
    {
        $id = (int) ($args['id'] ?? 0);
        if ($id <= 0) {
            return $this->fail('not_found', 'Stockpile not found', 404);
        }

        try {
            $stockpile = Stockpile::findById($id);
            if ($stockpile === null) {
                return $this->fail('not_found', 'Stockpile not found', 404);
            }

            $appliances = Stockpile::getAppliances($id);
            $projected = array_map([self::class, 'projectStoredAppliance'], $appliances);
            return $this->respondWithEtag($request, $projected);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/stockpiles/{id}/equipment
     */
    public function stockpileEquipment(Request $request, Response $response, array $args): Response
    {
        $stockpileId = (int) ($args['id'] ?? 0);
        if ($stockpileId <= 0) {
            return $this->fail('not_found', 'Stockpile not found', 404);
        }

        $stockpile = Stockpile::findById($stockpileId);
        if (!$stockpile) {
            return $this->fail('not_found', "Stockpile #{$stockpileId} not found", 404);
        }

        try {
            $items = Equipment::findByStockpile($stockpileId);
            $projected = array_map([self::class, 'projectEquipment'], $items);
            return $this->respond($projected);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/stockpiles/{id}/count-history
     */
    public function stockpileCountHistory(Request $request, Response $response, array $args): Response
    {
        $id = (int) ($args['id'] ?? 0);
        if ($id <= 0) {
            return $this->fail('not_found', 'Stockpile not found', 404);
        }

        $params = $request->getQueryParams();
        $allocationId = isset($params['allocation_id']) ? (int) $params['allocation_id'] : null;

        try {
            $stockpile = Stockpile::findById($id);
            if ($stockpile === null) {
                return $this->fail('not_found', 'Stockpile not found', 404);
            }

            $history = Stockpile::getAuditHistory($id, $allocationId);
            return $this->respondWithEtag($request, $history);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    /**
     * GET /api/public/suppliers
     */
    public function suppliers(Request $request, Response $response): Response
    {
        try {
            $suppliers = Supplier::findAll();
            $projected = array_map([self::class, 'projectSupplier'], $suppliers);
            return $this->respondWithEtag($request, $projected);
        } catch (Throwable $e) {
            return $this->fail('server_error', $e->getMessage(), 500);
        }
    }

    // --- Public Projection Helpers ---

    public static function projectPart(array $part): array
    {
        unset(
            $part['price_history'],
            $part['unit_cost'],
            $part['preferred_supplier_phone'],
            $part['preferred_supplier_hours']
        );
        if (isset($part['preferred_supplier']) && is_array($part['preferred_supplier'])) {
            $part['preferred_supplier'] = [
                'id' => $part['preferred_supplier']['id'] ?? null,
                'name' => $part['preferred_supplier']['name'] ?? null,
            ];
        }
        return $part;
    }

    public static function projectStockpilePart(array $row): array
    {
        unset($row['unit_cost']);
        return $row;
    }

    public static function projectSupplier(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
        ];
    }

    public static function projectEquipment(array $row): array
    {
        unset($row['serialNumber'], $row['serial_number']);
        return $row;
    }

    public static function projectStoredAppliance(array $row): array
    {
        unset($row['serial_number'], $row['serialNumber'], $row['notes']);
        return $row;
    }

    public static function projectHarvestCandidate(array $row): array
    {
        unset(
            $row['serial_number'],
            $row['serialNumber'],
            $row['rating_plate_url'],
            $row['ratingPlateUrl'],
            $row['notes']
        );
        return $row;
    }

    public static function projectPortfolioAppliance(array $a, string $imgUrl): array
    {
        return [
            'id' => (string) $a['id'],
            'propertyId' => (string) $a['building_id'],
            'unitId' => $a['unit_id'] ? (string) $a['unit_id'] : null,
            'name' => $a['name'],
            'type' => $a['type'],
            'brand' => $a['brand'],
            'modelNumber' => $a['model_number'] ?? '',
            'location' => $a['location'] ?? '',
            'room' => $a['room'] ?? '',
            'status' => $a['status'] ?? 'operational',
            'imageUrl' => $imgUrl,
            'images' => !empty($imgUrl) ? [$imgUrl] : [],
            'specs' => !empty($a['specs']) ? (json_decode($a['specs'], true) ?: new \stdClass()) : new \stdClass(),
        ];
    }

    public static function projectPortfolioUnit(array $u, int $failedCount): array
    {
        return [
            'id' => (string) $u['id'],
            'buildingId' => (string) $u['building_id'],
            'unitNumber' => $u['unit_number'],
            'floor' => $u['floor'],
            'unitType' => $u['unit_type'] ?? 'apartment',
            'defaultSetId' => $u['default_set_id'] ?? null,
            'bedrooms' => $u['bedrooms'] !== null ? (int) $u['bedrooms'] : null,
            'washrooms' => $u['washrooms'] !== null ? (int) $u['washrooms'] : null,
            'storeys' => $u['storeys'] !== null ? (int) $u['storeys'] : null,
            'washerDryerState' => $u['washer_dryer_state'] ?? null,
            'occupancyStatus' => $u['occupancy_status'] ?? 'unknown',
            'failedVisitsCount' => $failedCount,
        ];
    }

    private function respondWithEtag(Request $request, mixed $data): Response
    {
        $payload = json_encode([
            'data' => $data,
            'error' => null,
        ], JSON_UNESCAPED_SLASHES);
        $etag = '"' . md5((string) $payload) . '"';
        $ifNoneMatch = $request->getHeaderLine('If-None-Match');
        if ($ifNoneMatch !== '' && ($ifNoneMatch === $etag || trim($ifNoneMatch, '"') === trim($etag, '"'))) {
            $res = new SlimResponse(304);
            return $res->withHeader('ETag', $etag);
        }
        $response = new SlimResponse(200);
        $response->getBody()->write((string) $payload);
        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withHeader('ETag', $etag)
            ->withHeader('Cache-Control', 'no-cache');
    }
}
