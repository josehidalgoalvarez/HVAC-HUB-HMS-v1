import type { ChangeLogEntry } from './service';
export interface Complex {
  id: string;
  name: string;
  slug?: string;
  code?: string;
  notes?: string;
  description?: string;
  address?: string;
  buildingCount?: number;
}

export interface ApplianceDefaultItem {
  id?: string;
  category: string;
  type: string;
  name: string;
  label?: string;
  brand?: string;
  isDefault?: boolean;
  notes?: string;
  model?: string;
  manualUrl?: string;
  specs?: ApplianceSpecs;
}

export interface ApplianceDefaultSet {
  id: string;
  complexSlug: 'bd' | 'elm-colborne' | string;
  complexId?: string;
  name: string;
  unitType: 'apartment' | 'townhouse' | string;
  isDefault?: boolean;
  bedrooms?: number;
  bathrooms?: number;
  washrooms?: number;
  stories?: number;
  storeys?: number;
  hasUnitWaterHeater?: boolean;
  appliances: ApplianceDefaultItem[];
  notes?: string;
}

export interface SharedSystem {
  type: 'mechanical' | 'electrical' | 'water_heating' | 'laundry' | 'storage' | string;
  locationBuildingId: string;
  locationName: string;
  description: string;
  notes?: string;
}

export interface BuildingCluster {
  id: string;
  name: string;
  complexId: string;
  buildingIds: string[];
  sharedSystems: SharedSystem[];
  notes?: string;
}

export interface StorageItem {
  id: string;
  name: string;
  category: 'parts' | 'appliances' | 'tools' | 'supplies' | 'equipment';
  quantity?: number;
  notes?: string;
  flags?: string[];
  provenance?: 'verified' | 'pattern';
}

export interface Building {
  id: string;
  external_id?: string | null;
  externalId?: string | null;
  complexId?: string | null;
  complexName?: string | null;
  complex_id?: string | number | null;
  complex_name?: string | null;
  clusterId?: string;
  name: string;
  address: string;
  code?: string;
  aliases?: string[];
  addressAliases?: string[];
  externalIds?: string[];
  yardiCodes?: string[];
  imageUrl?: string;
  comments?: string;
  role?: 'standard' | 'storage' | 'mechanical' | 'office';
  responsibility?: 'internal' | 'external';
  status?: 'active' | 'inactive' | 'permanently_out_of_order';
  definedRooms?: string[];
  spaces?: Array<{ name: string; type: string; notes?: string }>;
  floors?: string[];
  isStorageNode?: boolean;
  storageInventory?: StorageItem[];
  laundryConfig?: {
    hasSink: boolean;
    hasTimer?: boolean;
    notes?: string;
  };
  sharedSystemsNotes?: string;
  provenance?: 'verified' | 'pattern';
  failedVisitsCount?: number;
  failed_visits_count?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type OccupancyStatus = 'occupied' | 'vacant' | 'unknown';

export interface Unit {
  id: string;
  external_id?: string | null;
  externalId?: string | null;
  buildingId: string;
  unitNumber: string;
  floor?: string;
  comments?: string;
  unitType?: 'apartment' | 'townhouse' | 'common' | 'storage' | string;
  ownership?: 'patry' | 'external' | string;
  bedrooms?: number | null;
  washrooms?: number | null;
  bathrooms?: number | null;
  storeys?: number | null;
  stories?: number | null;
  defaultSetId?: string;
  washerDryerState?: 'building_installed' | 'tenant_owned' | 'none';
  applianceOverrides?: Record<string, Appliance>;
  renovated?: boolean | null;
  renovated_date?: string | null;
  renovatedDate?: string | null;
  move_in_date?: string | null;
  moveInDate?: string | null;
  occupancy_status?: OccupancyStatus;
  occupancyStatus?: OccupancyStatus;
  vacant_since?: string | null;
  vacantSince?: string | null;
  tenancyDate?: string | null;
  provenance?: 'verified' | 'pattern' | 'verified — Yardi extract 2026-10-22' | string;
  failedVisitsCount?: number;
  failed_visits_count?: number;
  last90DaysFailedVisits?: number;
  repeatAccessProblem?: boolean;
  repeat_access_problem?: boolean;
  has_repeat_access_problem?: boolean;
  lastFailure?: {
    visited_at: string;
    failure_reason: string;
    is_our_miss: boolean;
    notes?: string | null;
  } | null;
  visits?: TicketVisit[];
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Property maintains backward compatibility with v1 while extending Building
 */
export interface Property extends Building {
  imageUrl: string;
  applianceCount: number;
  sqFt?: string;
  yearBuilt?: string;
  lotSize?: string;
}

export interface ApplianceSpecs {
  brand?: string;
  btuInput?: string;
  btuOutput?: string;
  kw?: string;
  fuelType?: string;
  volts?: string;
  watts?: string;
  phase?: string;
  hertz?: string;
  amps?: string;
  motorAmps?: string;
  otherAmps?: string;
  operatingAmps?: string;
  heaterAmps?: string;
  maxCurrent?: string;
  power?: string;
  power208?: string;
  inputPower?: string;
  outputPower?: string;
  totalPower?: string;
  defrostPower?: string;
  frequency?: string;
  powerSupply?: string;
  wiring?: string;
  elements?: string;
  maxLoad?: string;
  pressure?: string;
  cooling?: string;
  heating?: string;
  seer2?: string;
  refrigerant?: string;
  motor?: string;
  motorSpeed?: string;
  other?: string;
  type?: string;
  modelType?: string;
  manufactured?: string;
  standard?: string;
  noise?: string;
  illumination?: string;
  lamp?: string;
  airTempRise?: string;
  capacity?: string;
  installDate?: string;
  location?: string;
  room?: string;
  breakerRating?: string;
  panelSlot?: string;
  motorHp?: string;
  maxUnitAmp?: string;
  filterSize?: string;
  refrigerantType?: string;
  efficiency?: string;
  model?: string;
  color?: string;
  manualUrl?: string;
  notes?: string;
  // Dashboard Specific Specs
  returnTemp?: string;
  supplyTemp?: string;
  staticPressure?: string;
  fanSpeed?: string;
  waterTemp?: string;
  systemPressure?: string;
  flowRate?: string;
  gasValve?: string; // 'OPEN' or 'CLOSED' usually
}

export interface Appliance {
  id: string;
  external_id?: string | null;
  externalId?: string | null;
  name: string;
  brand?: string;
  propertyId?: string;
  stockpileId?: number | string | null;
  stockpile_id?: number | string | null;
  status: 'operational' | 'needs_service' | 'error' | 'idle' | 'connected' | 'donor' | 'valved_off' | 'disconnected' | 'stored' | 'staged' | 'harvested' | 'disposed' | 'installed';
  lastService: string;
  type: string;
  category?: string;
  imageUrl?: string;
  location?: string;
  room?: string;
  unitId?: string;
  unitNumber?: string;
  serialNumber?: string;
  modelNumber?: string;
  alert?: string;
  meta?: string;
  specs?: ApplianceSpecs;
  maintenanceHistory?: MaintenanceRecord[];
  manualUrl?: string;
  warrantyUrl?: string;
  installationUrl?: string;
  ratingPlateUrl?: string;
  connectedToId?: string;
  notes?: string;
  flags?: string[];
  provenance?: 'verified' | 'pattern';
  isDefault?: boolean;
  isOverride?: boolean;
  overrideForType?: string;
}

export interface ApplianceMovement {
  id: number;
  appliance_id: number;
  from_stockpile_id?: number | null;
  from_unit_id?: number | null;
  to_stockpile_id?: number | null;
  to_unit_id?: number | null;
  disposition: 'stored' | 'installed' | 'harvested' | 'disposed';
  movement_date: string;
  ticket_id?: number | null;
  moved_by?: string;
  notes?: string;
  created_at: string;
  from_stockpile_name?: string | null;
  to_stockpile_name?: string | null;
  to_unit_number?: string | null;
  to_building_name?: string | null;
}

export interface MaintenanceRecord {
  date: string;
  type: string;
  notes: string;
  technician: string;
}

// --- v2 Domain Entities ---

export type TicketState =
  | 'new'
  | 'verified'
  | 'in-progress'
  | 'blocked'
  | 'archived-blocked'
  | 'archived'
  | 'on-hold'
  | 'on_hold'
  | 'done'
  | 'closed'
  | 'closed-elsewhere'
  | 'open'
  | 'in_progress'
  | 'pending_parts'
  | 'resolved';

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface TicketRollup {
  total: number;
  done: number;
  blocked: number;
  inProgress: number;
  states: Record<string, number>;
}

export type ClosedByParty = 'coworker';

export interface Ticket {
  id: string;
  wo_number: string | null;           // nullable per spec (unnumbered jobs allowed, linkable later)
  parent_ticket_id: string | null;    // nullable per spec (1 parent -> N children)
  buildingId: string;
  building_id?: string | number;
  propertyId?: string | number;
  unitId?: string | null;
  unit_id?: string | number | null;
  applianceId?: string | null;
  appliance_id?: string | number | null;
  applianceName?: string;
  appliance_name?: string;
  applianceBrand?: string;
  appliance_brand?: string;
  applianceModel?: string;
  appliance_model?: string;
  buildingName?: string;
  building_name?: string;
  propertyName?: string;
  address?: string;
  unitNumber?: string;
  unit_number?: string;
  title: string;
  description?: string;
  verbatim_text?: string | null;      // raw screenshot text from Yardi/tenant
  verified_scope?: string | null;     // technician confirmed job description
  photo_url?: string | null;          // screenshot photo url
  state: TicketState;
  status?: TicketState;               // API compatibility alias
  priority: TicketPriority;
  blocker_reason?: string | null;
  blocked_reason?: string | null;
  blocked_at?: string | null;
  closed_by_party?: ClosedByParty | null;
  last_seen_in_yardi?: string | null; // null = not yet verified in Yardi; >=7d = stale warning
  is_stale_yardi?: boolean;
  yardi_warning?: string | null;
  children?: Ticket[];
  related_tickets?: Ticket[];
  childrenCount?: number;
  childrenRollup?: TicketRollup;
  created_at?: string;
  assigned_tech?: string;
  assigned_tech_id?: number | string | null;
  assignedTechId?: string | null;
  assigned_tech_name?: string | null;
  notice?: Notice;
  notice_id?: number | string | null;
  notice_status?: NoticeStatus | null;
  notice_gate_status?: NoticeGateStatus | null;
  createdByUserId?: string | null;
  work_exposure?: 'indoor' | 'exterior' | 'exterior_ladder';
  exterior_work?: boolean;
  rain_expected?: boolean;
  notice_needed?: boolean;
  notice_sent_at?: string | null;
  notice_confirmed_by?: string | null;
  unit?: Unit;
  unit_renovated?: boolean | null;
  unit_renovated_date?: string | null;
  unit_move_in_date?: string | null;
  unit_occupancy_status?: OccupancyStatus;
  unit_vacant_since?: string | null;
  has_repeat_access_problem?: boolean;
  repeat_access_problem?: boolean;
  unit_failed_visits_count?: number;
  timeline?: TicketTimelineEvent[];
  visits?: TicketVisit[];
  parts?: TicketPart[];
  scheduled_date?: string | null;
  scheduled_at?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type RunSheetStatus = 'draft' | 'active' | 'completed';
export type BlockStatus = 'pending' | 'in_progress' | 'completed' | 'skipped';

export interface RunSheetBlock {
  id: string | number;
  run_sheet_id?: string | number;
  ticket_id?: string | number | null;
  wo_number?: string | null;
  title: string;
  notes?: string | null;
  building_id?: string | number | null;
  building_name?: string | null;
  building_address?: string | null;
  unit_id?: string | number | null;
  unit_number?: string | null;
  appliance_id?: string | number | null;
  sort_order: number;
  status: BlockStatus;
  start_time?: string | null;
  end_time?: string | null;
  estimated_minutes: number;
  actual_minutes?: number | null;
  variance_minutes?: number | null;
  required_tools?: string | null;
  required_tools_list?: string[];
  required_parts?: string | null;
  required_parts_list?: string[];
  exceeds_carry_capacity?: boolean;
  carry_warning?: string | null;
  carry_reason?: string | null;
  estimated_weight_lbs?: number;
  notice_id?: string | number | null;
  notice_status?: NoticeStatus | null;
  notice_gate_status?: NoticeGateStatus;
  notice_is_cleared?: boolean;
  notice_gate_reason?: string | null;
  work_exposure?: 'indoor' | 'exterior' | 'exterior_ladder';
  rain_expected?: boolean;
  travel_buffer_before_minutes?: number;
  is_site_transition?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface RunSheetRollup {
  total_blocks: number;
  completed_blocks: number;
  pending_blocks: number;
  progress_percentage: number;
  total_estimated_minutes: number;
  total_actual_minutes: number;
  variance_minutes: number;
  red_gate_count: number;
  amber_gate_count: number;
  green_gate_count: number;
  exceeds_capacity_count: number;
}

export interface RunSheet {
  id: string | number;
  techId?: string;
  tech_id?: string | number;
  tech_name?: string;
  runDate?: string;
  run_date: string; // YYYY-MM-DD
  status: RunSheetStatus;
  routeOrder?: string[];
  route_order?: any;
  ticketIds?: string[];
  notes?: string;
  blocks?: RunSheetBlock[];
  title?: string;
  blocks_count?: number;
  completed_blocks_count?: number;
  skipped_blocks_count?: number;
  total_estimated_minutes?: number;
  total_actual_minutes?: number;
  rollup?: RunSheetRollup;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

export interface BatchSuggestionResult {
  total_tickets: number;
  total_sites: number;
  estimated_work_minutes: number;
  estimated_travel_minutes: number;
  estimated_total_minutes: number;
  blocks: RunSheetBlock[];
}

export type NoticeStatus = 'drafted' | 'handed_off' | 'sent' | 'scheduled' | 'served' | 'verified';
export type NoticeGateStatus = 'green' | 'amber' | 'red';
export type NoticeType = 'entry' | 'maintenance' | 'inspection' | 'general';

export interface Notice {
  id: string;
  ticketId?: string | null;
  ticket_id?: string | number | null;
  buildingId: string;
  building_id?: string | number;
  buildingName?: string;
  building_name?: string;
  unitId?: string | null;
  unit_id?: string | number | null;
  unitNumber?: string;
  unit_number?: string;
  woNumber?: string | null;
  wo_number?: string | null;
  ticketTitle?: string | null;
  ticket_title?: string | null;
  title: string;
  content: string;
  status: NoticeStatus;
  noticeType: NoticeType;
  notice_type?: NoticeType;
  entryDate?: string | null;
  entry_date?: string | null;
  entryStart?: string | null;
  entry_start?: string | null;
  entryEnd?: string | null;
  entry_end?: string | null;
  serveByDeadline?: string | null;
  serve_by_deadline?: string | null;
  draftedAt?: string | null;
  drafted_at?: string | null;
  handedOffAt?: string | null;
  handed_off_at?: string | null;
  handedOffTo?: string | null;
  handed_off_to?: string | null;
  sentAt?: string | null;
  sent_at?: string | null;
  scheduledAt?: string | null;
  scheduled_at?: string | null;
  servedAt?: string | null;
  served_at?: string | null;
  verifiedAt?: string | null;
  verified_at?: string | null;
  servedMethod?: string | null;
  served_method?: string | null;
  verifiedByUserId?: string | null;
  verified_by_user_id?: string | number | null;
  gateStatus?: NoticeGateStatus;
  gate_status?: NoticeGateStatus;
  isCleared?: boolean;
  is_cleared?: boolean;
  gateReason?: string;
  gate_reason?: string;
  createdBy?: string;
  created_by?: string | number;
  createdAt: string;
  created_at?: string;
  updatedAt?: string;
}

export interface Watch {
  id: string;
  userId: string;
  entityType: 'ticket' | 'part' | 'appliance' | 'building' | 'unit';
  entityId: string;
  triggerCondition: string;
  isActive: boolean;
  lastCheckedAt?: string | null;
  lastTriggeredAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface Stockpile {
  id: string | number;
  name: string;
  location: string;
  buildingId?: string | number | null;
  building_id?: number | null;
  building_name?: string | null;
  notes?: string | null;
  distinct_parts_count?: number;
  total_units_count?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface StockpileAllocation {
  id: number;
  part_id: number;
  stockpile_id: number;
  stockpile_name: string;
  stockpile_location: string;
  quantity: number;
  minimum?: number;
  status: 'available' | 'on_hold' | 'in_use' | 'placeholder';
  location_notes?: string | null;
}

export interface StockpilePartItem {
  allocation_id: number;
  stockpile_id: number;
  part_id: number;
  quantity: number;
  minimum: number;
  status: 'available' | 'on_hold' | 'in_use' | 'placeholder';
  location_notes?: string | null;
  allocation_updated_at?: string;
  part_name: string;
  part_number?: string | null;
  category?: string | null;
  description?: string | null;
  unit_cost?: number | null;
  total_quantity_on_hand: number;
  reorder_point: number;
  compatible_models?: string[];
  stockpile_name: string;
  stockpile_location: string;
  building_id?: number | null;
  is_below_minimum: boolean;
}

export interface PriceHistoryEntry {
  date: string;
  price: number;
  supplier?: string;
}

export interface SupplierRecord {
  id: number;
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  hours?: string | null;
  account_number?: string | null;
  supplied_parts_count?: number;
  created_at?: string;
}

export interface Part {
  id: string | number;
  name: string;
  partNumber?: string | null;
  part_number?: string | null;
  category?: string | null;
  description?: string | null;
  quantityOnHand: number;
  quantity_on_hand?: number;
  minQuantity: number;
  min_quantity?: number;
  reorder_point?: number;
  reorderPoint?: number;
  unitCost?: number | null;
  unit_cost?: number | null;
  stockpileId?: string | number | null;
  stockpile_id?: number | null;
  compatible_models?: string[];
  compatibleModels?: string[];
  price_history?: PriceHistoryEntry[];
  priceHistory?: PriceHistoryEntry[];
  preferred_supplier_id?: number | null;
  preferred_supplier?: SupplierRecord | null;
  is_reorder?: boolean;
  stockpiles?: StockpileAllocation[];
  stock_summary?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PartRecord extends Part {
  id: number;
  part_number: string;
  compatible_models: string[];
  price_history: PriceHistoryEntry[];
  is_reorder: boolean;
  quantity_on_hand: number;
  reorder_point: number;
}

export interface ShoppingListItem {
  part_number: string;
  part_name: string;
  part_id?: number | null;
  description?: string | null;
  category?: string | null;
  total_needed: number;
  ticket_count: number;
  ticket_ids: number[];
  tickets_meta: Array<{ ticket_id: number; wo_number?: string | null; title?: string | null; quantity?: number }>;
  available_in_stock: number;
  harvest_quantity: number;
  buy_quantity: number;
  source: 'harvest' | 'buy';
  harvest_tag?: string | null;
  buy_tag?: string | null;
  stockpile_id?: number | null;
  stockpile_name?: string | null;
  stockpile_location?: string | null;
  preferred_supplier?: {
    name: string;
    phone?: string | null;
    hours?: string | null;
  };
  unit_cost?: number;
  compatible_models?: string[];
}

export interface ShoppingListResponse {
  items: ShoppingListItem[];
  total_parts_count: number;
  total_items_needed: number;
  harvest_count: number;
  buy_count: number;
}

export interface ManualBuyItem {
  id: number | string;
  part_name: string;
  quantity: number;
  part_number?: string | null;
  supplier?: string | null;
  notes?: string | null;
  ticket_id?: number | null;
  created_at: string;
  updated_at?: string;
}

export interface Correction {
  id: string;
  entityType: string;
  entityId: string;
  fieldName: string;
  oldValue?: string | null;
  newValue?: string | null;
  changedBy?: string | null;
  reason?: string | null;
  createdAt: string;
}

export type JobStatus = 'in_progress' | 'completed' | 'canceled';

export interface JobPart {
  id?: number;
  job_id?: number;
  part_name: string;
  quantity: number;
  unit?: string;
  notes?: string;
  created_at?: string;
}

export interface JobNote {
  id?: number;
  job_id?: number;
  tech_id?: number;
  note_text: string;
  created_at?: string;
  author_name?: string;
}

export interface JobPhoto {
  id?: number;
  file_path: string;
  file_size_bytes?: number;
  caption?: string;
  created_at?: string;
}

export interface Job {
  id: number;
  ticket_id?: number | null;
  run_sheet_block_id?: number | null;
  building_id?: number | null;
  unit_id?: number | null;
  appliance_id?: number | null;
  appliance_name?: string | null;
  appliance_model?: string | null;
  tech_id?: number | null;
  title: string;
  status: JobStatus;
  start_time?: string | null;
  end_time?: string | null;
  estimated_minutes: number;
  actual_minutes?: number | null;
  notes?: string | null;
  parts_used?: JobPart[];
  notes_list?: JobNote[];
  photos?: JobPhoto[];
  variance_minutes?: number | null;
  wo_number?: string | null;
  ticket_title?: string | null;
  ticket_status?: string | null;
  ticket_priority?: string | null;
  building_name?: string | null;
  building_address?: string | null;
  unit_number?: string | null;
  tech_name?: string | null;
  parts_count?: number;
  notes_count?: number;
  photos_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface JobCloseoutPayload {
  actual_minutes: number;
  notes?: string;
  parts_used?: Array<{
    part_name: string;
    quantity?: number;
    unit?: string;
    notes?: string;
  }>;
  photos?: Array<{
    file_path: string;
    caption?: string;
    file_size_bytes?: number;
  }>;
}

export type OutboxMutationType =
  | 'create_job'
  | 'add_note'
  | 'add_part_used'
  | 'add_photo'
  | 'close_job'
  | 'update_ticket'
  | 'custom';

export interface OutboxItem {
  id: string;
  idempotency_key: string;
  type: OutboxMutationType;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'PUT';
  payload: Record<string, unknown>;
  job_id?: number | string;
  createdAt: number;
  retries: number;
  status: 'pending' | 'syncing' | 'failed' | 'unsupported';
  error?: string;
}

// --- Proactive Watch Engine (Phase 6) ---
export type WatchType = 'reply_waiting' | 'part_wait' | 'scheduled_task' | 'notice_deadline' | 'low_stock';
export type WatchState = 'active' | 'triggered' | 'acknowledged' | 'snoozed' | 'resolved';

export interface WatchRecord {
  id: number;
  user_id?: number | null;
  watch_type: WatchType;
  title: string;
  description?: string | null;
  target_type?: string | null;
  target_id?: number | null;
  state: WatchState;
  config?: Record<string, any>;
  snoozed_until?: string | null;
  last_evaluated_at?: string | null;
  last_triggered_at?: string | null;
  acknowledged_at?: string | null;
  resolved_at?: string | null;
  latest_trigger_reason?: string | null;
  latest_trigger_data?: Record<string, any>;
  quiet_hours_delayed?: boolean;
  batched_for_morning?: boolean;
  batch_message?: string;
  is_snoozed_active?: boolean;
  created_at: string;
  updated_at: string;
}

export interface WatchDigestResponse {
  date: string;
  current_time: string;
  is_quiet_hours: boolean;
  items: WatchRecord[];
  total_active_alerts: number;
  morning_batch: WatchRecord[];
  morning_batch_count: number;
  snoozed_count: number;
}

export interface WatchEvaluateResponse {
  evaluated_at: string;
  evaluated_count: number;
  triggered_count: number;
  quiet_hours_active: boolean;
  quiet_hours_delayed_count: number;
  triggered_watches: WatchRecord[];
  message: string;
}

// ==========================================
// Field Workflow Layer Types (Timeline, Visits, Parts, Harvest)
// ==========================================

export type TicketTimelineEventType =
  | 'submitted'
  | 'visit_logged'
  | 'appliance_identified'
  | 'part_needed'
  | 'part_ordered'
  | 'part_arrived'
  | 'return_visit'
  | 'completed'
  | 'sop_run_completed'
  | 'note'
  | 'status_change';

export interface TicketTimelineEvent {
  id: number | string;
  ticket_id: number | string;
  event_type: TicketTimelineEventType;
  actor: string;
  note?: string | null;
  metadata?: Record<string, any> | null;
  created_at: string;
}

export type TicketVisitOutcome = 'completed' | 'partial' | 'failed_access';

export type TicketVisitReason =
  | 'tenant_absent'
  | 'no_answer'
  | 'refused_entry'
  | 'key_or_lock_issue'
  | 'access_blocked'
  | 'unsafe'
  | 'other';

export interface TicketVisit {
  id: number | string;
  ticket_id: number | string;
  building_id: number | string;
  unit_id?: number | string | null;
  tech_id?: number | string | null;
  tech_name: string;
  visited_at: string;
  outcome: TicketVisitOutcome;
  failure_reason?: TicketVisitReason | null;
  notes?: string | null;
  notice_needed_snapshot: boolean;
  notice_sent_at_snapshot?: string | null;
  notice_confirmed_by_snapshot?: string | null;
  is_our_miss: boolean;
  created_at: string;
  ticket_wo_number?: string | null;
  ticket_title?: string | null;
}

export interface UnitFailedVisitsSummary {
  unit_id: number | string;
  total_failed_visits: number;
  last_90_days_failed_visits: number;
  repeat_access_problem: boolean;
  last_failure?: {
    visited_at: string;
    failure_reason: TicketVisitReason | string;
    is_our_miss: boolean;
    notes?: string | null;
  } | null;
  visits?: TicketVisit[];
}

export interface TicketPart {
  id: number | string;
  ticket_id: number | string;
  building_id?: number | string | null;
  unit_id?: number | string | null;
  appliance_id?: number | string | null;
  appliance_type?: string | null;
  part_number?: string | null;
  part_name: string;
  quantity: number;
  supplier: 'Dependable' | 'Home Depot Gardiners Rd' | 'other' | string;
  order_ref?: string | null;
  status: 'needed' | 'ordered' | 'arrived' | 'installed' | string;
  watch_id?: number | string | null;
  ordered_at?: string | null;
  arrived_at?: string | null;
  unit_cost?: number | null;
  notes?: string | null;
  created_at: string;
}

export interface HarvestCandidate {
  id: number | string;
  appliance_id: number | string;
  name: string;
  brand: string;
  type: string;
  category?: string;
  model_number?: string;
  serial_number?: string;
  building_id: number | string;
  building_name: string;
  unit_id: number | string;
  unit_number: string;
  occupancy_status: 'vacant' | string;
  occupancy_label: 'Vacant unit' | string;
  source: 'harvest';
  source_type: 'vacant_unit';
  status?: string;
  image_url?: string;
  rating_plate_url?: string;
  manual_url?: string;
  harvest_first_rank: number;
}

export interface StockTransfer {
  id?: number | string;
  transfer_id?: number | string;
  source_type: 'vacant_unit' | 'stockpile' | string;
  source_unit_id?: number | string | null;
  source_building_id?: number | string | null;
  source_stockpile_id?: number | string | null;
  destination_type: 'unit' | 'stockpile' | string;
  destination_unit_id?: number | string | null;
  destination_building_id?: number | string | null;
  destination_stockpile_id?: number | string | null;
  appliance_id?: number | string | null;
  part_id?: number | string | null;
  item_name?: string;
  quantity?: number;
  transferred_by?: string;
  notes?: string | null;
  ticket_id?: number | string | null;
  created_at?: string;
}

// ==========================================
// SOP Library & Timed Checklist Runs
// ==========================================

export interface SOPComplianceGate {
  id: string;
  label: string;
  reference: string;
  requirement: string;
}

export interface SOPStep {
  id?: number;
  sop_id: string;
  position: number;
  instruction: string;
  est_minutes?: number | null;
  phase?: string | null;
  todo_verify: number | boolean;
}

export interface SOP {
  id: string;
  title: string;
  category: string;
  version: number;
  required_tools: string[];
  required_parts: string[];
  access_requirements: string[];
  compliance_gates: SOPComplianceGate[];
  weather_exposure?: 'indoor' | 'exterior' | 'exterior_ladder' | null;
  two_person?: boolean | null;
  todo_verify: number | boolean;
  source_note?: string | null;
  created_at?: string;
  steps?: SOPStep[];
}

export interface SOPRunStep {
  id?: number;
  run_id?: number;
  position: number;
  instruction: string;
  started_at: string;
  completed_at: string;
  duration_seconds: number;
  note?: string | null;
  deviation: boolean;
}

export interface SOPRun {
  id?: number;
  sop_id: string;
  sop_version: number;
  sop_title: string;
  ticket_id?: number | null;
  technician: string;
  started_at: string;
  finished_at: string;
  total_seconds: number;
  notes?: string | null;
  acknowledged_gates: string[];
  weather_warnings: string[];
  created_at?: string;
  steps?: SOPRunStep[];
}

export interface FieldNote {
  id: string;
  title: string;
  applies_to: string;
  symptoms: string[];
  checks: string[];
  wo_citations: string[];
  todo_verify: number | boolean;
  source_note?: string | null;
}

export type EquipmentStatus = 'available' | 'needs_service' | 'out_of_service' | 'unknown';

export interface InventoryResponse {
  complexes: Complex[];
  defaultSets: ApplianceDefaultSet[];
  properties: Property[];
  buildings?: Property[];
  appliances: Appliance[];
  units: Unit[];
  logs?: ChangeLogEntry[];
}

export interface EquipmentItem {
  id: number;
  name: string;
  category?: string | null;
  brand?: string | null;
  modelNumber?: string | null;
  serialNumber?: string | null;
  stockpile_id?: number | null;
  stockpile_name?: string | null;
  status: EquipmentStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

