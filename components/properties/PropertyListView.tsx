import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../../hooks/useData';
import { Property, Unit, ApplianceDefaultSet, Appliance, ApplianceDefaultItem } from '../../types';
import {
  TRADE_APPLIANCE_TYPES,
  getVisibleSpecFields
} from '../../utils/applianceDefaultsUtils';
import {
  getUnitContextChips,
  getUnitContextDetail
} from '../../utils/unitContextUtils';
import { apiClient } from '../../src/api/client';
import { formatDate } from '../../utils/dateUtils';
import type { UnitFailedVisitsSummary, Stockpile, PartRecord } from '../../types/domain';
import { McKayStorageMenuView } from '../parts/McKayStorageMenuView';
import { normalizeMatchString, resolveBuildingStockpile } from '../../utils/stockpileMatching';
import { appCache } from '../../src/offline/cache';
import { SEED_PARTS, SEED_STOCKPILES } from '../parts/partsSeedData';
import {
  computeInventorySearchResults,
  InventorySearchResultsPanel
} from './InventorySearchSection';
import {
  MOVED_BUILDING_REFERENCES,
  EMPTY_COMPLEX_REFERENCES,
  BuildingMoveReference,
  EmptyComplexReference
} from '../../residential_constants';
import { BuildingMoveReferenceSheet } from './BuildingMoveReferenceSheet';
import { PropertyRootLevel } from './PropertyRootLevel';
import { PropertyComplexLevel } from './PropertyComplexLevel';
import { PropertyHeader } from './PropertyHeader';
import { PropertyBuildingLevel } from './PropertyBuildingLevel';
import { PropertyUnitLevel } from './PropertyUnitLevel';
import { PropertyListModals } from './PropertyListModals';
import { SyncStatusIndicator } from '../common/SyncStatusIndicator';

interface PropertyListViewProps {
  onPropertyClick: (id: string) => void;
  onAddProperty: () => void;
  isEditMode: boolean;
  initialNavLevel?: ViewNavLevel;
  initialComplexId?: string | null;
  initialBuildingId?: string | null;
  initialUnitId?: string | null;
  initialDefaultsFilter?: string;
  onPropertiesNavChange?: (nav: {
    navLevel: ViewNavLevel;
    selectedComplexId: string | null;
    selectedBuildingId: string | null;
    selectedUnitId: string | null;
    defaultsSectionFilter?: string;
  }) => void;
  onNavLevelChange?: (level: ViewNavLevel) => void;
  onOpenStockpileInventory?: (stockpileId: number | string) => void;
  onApplianceClick?: (id: string) => void;
}

export type ViewNavLevel = 'root' | 'complex' | 'building' | 'unit' | 'defaults';

const PropertyListView: React.FC<PropertyListViewProps> = ({
  onPropertyClick,
  onAddProperty,
  isEditMode,
  initialNavLevel,
  initialComplexId,
  initialBuildingId,
  initialUnitId,
  initialDefaultsFilter,
  onPropertiesNavChange,
  onNavLevelChange,
  onOpenStockpileInventory,
  onApplianceClick,
}) => {
  const {
    properties,
    units,
    complexes,
    defaultSets,
    appliances,
    getUnitAppliances,
    overrideUnitAppliance,
    resetUnitToDefault,
    applyDefaultSetToUnit,
    updateDefaultSet,
    updateUnit,
    hydrateUnit
  } = useData();

  // Navigation State
  const [navLevel, setNavLevelState] = useState<ViewNavLevel>(initialNavLevel || 'root');
  const [selectedComplexId, setSelectedComplexIdState] = useState<string | null>(initialComplexId ?? null);
  const [selectedBuildingId, setSelectedBuildingIdState] = useState<string | null>(initialBuildingId ?? null);
  const [selectedUnitId, setSelectedUnitIdState] = useState<string | null>(initialUnitId ?? null);

  // Move Reference Sheet State
  const [isMoveSheetOpen, setIsMoveSheetOpen] = useState(false);
  const [moveSheetEntries, setMoveSheetEntries] = useState<BuildingMoveReference[]>([]);

  // Sync state transitions to parent Router callback
  const updateNav = (
    nextLevel: ViewNavLevel,
    nextComplex: string | null,
    nextBuilding: string | null,
    nextUnit: string | null,
    nextDefaultsFilter?: string
  ) => {
    setNavLevelState(nextLevel);
    setSelectedComplexIdState(nextComplex);
    setSelectedBuildingIdState(nextBuilding);
    setSelectedUnitIdState(nextUnit);
    onNavLevelChange?.(nextLevel);
    onPropertiesNavChange?.({
      navLevel: nextLevel,
      selectedComplexId: nextComplex,
      selectedBuildingId: nextBuilding,
      selectedUnitId: nextUnit,
      defaultsSectionFilter: nextDefaultsFilter ?? defaultsSectionFilter
    });
  };

  // Sync if initial props change from outside (e.g. Profile -> Appliance Defaults)
  React.useEffect(() => {
    if (initialNavLevel && initialNavLevel !== navLevel) {
      setNavLevelState(initialNavLevel);
    }
    if (initialComplexId !== undefined && initialComplexId !== selectedComplexId) {
      setSelectedComplexIdState(initialComplexId);
    }
    if (initialBuildingId !== undefined && initialBuildingId !== selectedBuildingId) {
      setSelectedBuildingIdState(initialBuildingId);
    }
    if (initialUnitId !== undefined && initialUnitId !== selectedUnitId) {
      setSelectedUnitIdState(initialUnitId);
    }
  }, [initialNavLevel, initialComplexId, initialBuildingId, initialUnitId]);

  // Global Search
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // STALE-ID GUARD & ANCESTOR FALLBACK
  // Asynchronously loaded data guard: validate restored IDs once data arrives
  React.useEffect(() => {
    // If complexes/properties/units are not loaded yet, wait for them to load
    if (properties.length === 0) return;

    if (navLevel === 'unit') {
      if (!selectedUnitId) {
        // Fall back to building if available, else complex, else root
        if (selectedBuildingId && properties.some(p => p.id === selectedBuildingId)) {
          updateNav('building', selectedComplexId, selectedBuildingId, null);
        } else if (selectedComplexId && (selectedComplexId === 'ungrouped' || complexes.some(c => c.id === selectedComplexId || c.slug === selectedComplexId))) {
          updateNav('complex', selectedComplexId, null, null);
        } else {
          updateNav('root', null, null, null);
        }
      } else if (units.length > 0) {
        const foundUnit = units.find(u => u.id === selectedUnitId);
        if (!foundUnit) {
          // Unit no longer resolves: fall back to building or complex or root
          if (selectedBuildingId && properties.some(p => p.id === selectedBuildingId)) {
            updateNav('building', selectedComplexId, selectedBuildingId, null);
          } else if (selectedComplexId && (selectedComplexId === 'ungrouped' || complexes.some(c => c.id === selectedComplexId || c.slug === selectedComplexId))) {
            updateNav('complex', selectedComplexId, null, null);
          } else {
            updateNav('root', null, null, null);
          }
        }
      }
    } else if (navLevel === 'building') {
      if (!selectedBuildingId || !properties.some(p => p.id === selectedBuildingId)) {
        if (selectedComplexId && (selectedComplexId === 'ungrouped' || complexes.some(c => c.id === selectedComplexId || c.slug === selectedComplexId))) {
          updateNav('complex', selectedComplexId, null, null);
        } else {
          updateNav('root', null, null, null);
        }
      }
    } else if (navLevel === 'complex') {
      if (!selectedComplexId || (selectedComplexId !== 'ungrouped' && !complexes.some(c => c.id === selectedComplexId || c.slug === selectedComplexId))) {
        updateNav('root', null, null, null);
      }
    }
  }, [navLevel, selectedComplexId, selectedBuildingId, selectedUnitId, properties, units, complexes]);

  // Unit Access History & Failed Visits
  const [unitVisitsSummary, setUnitVisitsSummary] = useState<UnitFailedVisitsSummary | null>(null);
  const [unitTickets, setUnitTickets] = useState<any[]>([]);

  React.useEffect(() => {
    if (selectedUnitId) {
      apiClient.getUnitVisits(selectedUnitId)
        .then(res => setUnitVisitsSummary(res))
        .catch(() => setUnitVisitsSummary(null));

      apiClient.getTickets()
        .then(res => {
          if (Array.isArray(res)) {
            const matched = res.filter((t: any) => String(t.unitId || t.unit_id) === String(selectedUnitId));
            setUnitTickets(matched);
          }
        })
        .catch(() => setUnitTickets([]));
    } else {
      setUnitVisitsSummary(null);
      setUnitTickets([]);
    }
  }, [selectedUnitId]);

  // Stockpiles & cached Parts for read-only inventory search & location navigation (no new API endpoints)
  const [stockpilesList, setStockpilesList] = useState<Stockpile[]>(
    () => appCache.getSync<Stockpile[]>('stockpiles') || SEED_STOCKPILES
  );
  const [loadedParts, setLoadedParts] = useState<PartRecord[]>(
    () => appCache.getSync<PartRecord[]>('parts') || SEED_PARTS
  );
  const [showMcKayMenu, setShowMcKayMenu] = useState(false);

  React.useEffect(() => {
    apiClient.getStockpiles()
      .then(res => {
        if (Array.isArray(res) && res.length > 0) setStockpilesList(res);
      })
      .catch(() => {});

    appCache.get<PartRecord[]>('parts')
      .then(cached => {
        if (Array.isArray(cached) && cached.length > 0) setLoadedParts(cached);
      })
      .catch(() => {});
  }, []);

  // Modals
  const [historyModalAppliance, setHistoryModalAppliance] = useState<Appliance | null>(null);
  const [overrideModalAppliance, setOverrideModalAppliance] = useState<Appliance | null>(null);
  const [overrideForm, setOverrideForm] = useState({ brand: '', model: '', serial: '', notes: '' });

  const [applySetModalSet, setApplySetModalSet] = useState<ApplianceDefaultSet | null>(null);
  const [applyTargetUnitId, setApplyTargetUnitId] = useState('');
  const [showOverrideWarningModal, setShowOverrideWarningModal] = useState(false);
  const [pendingApplyData, setPendingApplyData] = useState<{ unitId: string; defaultSetId: string; overrideCount: number } | null>(null);

  const [editSetModalSet, setEditSetModalSet] = useState<ApplianceDefaultSet | null>(null);
  const [editSetForm, setEditSetForm] = useState({ name: '', bedrooms: 2, bathrooms: 1, stories: 1, notes: '' });

  // Accordion expansion states (default: all collapsed)
  const [expandedSetIds, setExpandedSetIds] = useState<Set<string>>(new Set());
  const [expandedApplianceKeys, setExpandedApplianceKeys] = useState<Set<string>>(new Set());

  // Add Appliance to Set Modal State
  const [addApplianceModalSet, setAddApplianceModalSet] = useState<ApplianceDefaultSet | null>(null);
  const [selectedAddTradeType, setSelectedAddTradeType] = useState<string>('Gas Furnace');
  const [customAddApplianceLabel, setCustomAddApplianceLabel] = useState<string>('');

  const [editSpecModalData, setEditSpecModalData] = useState<{
    set: ApplianceDefaultSet;
    applianceIndex: number;
  } | null>(null);
  const [editSpecForm, setEditSpecForm] = useState({
    type: '',
    label: '',
    model: '',
    manualUrl: '',
    fuelType: '',
    volts: '',
    capacity: '',
    btuInput: '',
    btuOutput: '',
    filterSize: '',
    refrigerantType: '',
    efficiency: '',
    notes: '',
    showAllFields: false
  });

  const [defaultsSectionFilter, setDefaultsSectionFilterState] = useState<string>(initialDefaultsFilter || 'all');
  const setDefaultsSectionFilter = (filter: string) => {
    setDefaultsSectionFilterState(filter);
    onPropertiesNavChange?.({
      navLevel,
      selectedComplexId,
      selectedBuildingId,
      selectedUnitId,
      defaultsSectionFilter: filter
    });
  };

  // 1. Group buildings into complexes by complexId (reads complexId from data, zero address matching)
  const { complexCards, ungroupedProperties } = useMemo(() => {
    const map = new Map<string, Property[]>();
    complexes.forEach(c => {
      map.set(c.id, []);
      if (c.slug && c.slug !== c.id) map.set(c.slug, map.get(c.id)!);
    });

    const ungrouped: Property[] = [];

    properties.forEach(p => {
      if (p.name.includes('Pool')) return; // ignore virtual pool entry
      if (p.complexId && map.has(p.complexId)) {
        map.get(p.complexId)!.push(p);
      } else {
        ungrouped.push(p);
      }
    });

    const cards = complexes.map(c => ({
      ...c,
      buildings: map.get(c.id) || []
    }));

    return { complexCards: cards, ungroupedProperties: ungrouped };
  }, [complexes, properties]);

  // Selected entities
  const activeComplex = useMemo(() => {
    if (!selectedComplexId) return null;
    if (selectedComplexId === 'ungrouped') {
      return {
        id: 'ungrouped',
        name: 'Ungrouped',
        slug: 'ungrouped',
        notes: 'Single rental homes, commercial storefronts, and office.'
      };
    }
    return complexes.find(c => c.id === selectedComplexId || c.slug === selectedComplexId) || null;
  }, [selectedComplexId, complexes]);

  const isPrincessTrioBuildingId = (bId?: string | number | null): boolean => {
    if (!bId) return false;
    const str = String(bId);
    return str === 'prop-princess-563' || str === 'prop-princess-565' || str === 'prop-princess-567' ||
      str === '59' || str === '60' || str === '61';
  };

  const getPrincessOriginPrefix = (bId?: string | number | null, unitNum?: string | number): string => {
    if (!bId) return '';
    const str = String(bId);
    // House unit 1 under 563 is the single commercial storefront
    if ((str === 'prop-princess-563' || str === '59') && String(unitNum) === '1') return '563-';
    // All apartment units as built are 565-
    if (str === 'prop-princess-563' || str === '59' || str === 'prop-princess-565' || str === '60') return '565-';
    if (str === 'prop-princess-567' || str === '61') return '565-';
    return '';
  };

  const activeComplexProperties = useMemo(() => {
    if (!selectedComplexId) return [];
    if (selectedComplexId === 'ungrouped') return ungroupedProperties;
    const match = complexes.find(c => c.id === selectedComplexId || c.slug === selectedComplexId);
    if (!match) return [];

    const isFA = match.id === 'frontenac-alfred' || match.slug === 'frontenac-alfred' || String(match.id) === '9';
    const isPrincess = match.id === 'princess' || match.slug === 'princess' || String(match.id) === '4';

    const raw = properties.filter(p => !p.name.includes('Pool') && (p.complexId === match.id || p.complexId === match.slug));

    if (isFA) {
      // 565 Princess St represents the merged Princess Trio in Frontenac-Alfred
      // Ensure 565 Princess is present, and 563/567 do not appear as separate cards
      return raw.filter(p => {
        const str = String(p.id);
        return str !== 'prop-princess-563' && str !== 'prop-princess-567' && str !== '59' && str !== '61';
      });
    }

    if (isPrincess) {
      // 563 & 567 are merged into 565 Princess St in Frontenac-Alfred, so they leave Princess complex display
      return raw.filter(p => {
        const str = String(p.id);
        return str !== 'prop-princess-563' && str !== 'prop-princess-565' && str !== 'prop-princess-567' &&
          str !== '59' && str !== '60' && str !== '61' &&
          !p.name.includes('563 Princess') && !p.name.includes('565 Princess') && !p.name.includes('567 Princess');
      });
    }

    return raw;
  }, [selectedComplexId, ungroupedProperties, complexes, properties]);

  const activeBuilding = useMemo(() => {
    if (!selectedBuildingId) return null;
    return properties.find(p => p.id === selectedBuildingId) || null;
  }, [selectedBuildingId, properties]);

  const isTrioMergedGroup = useMemo(() => {
    return isPrincessTrioBuildingId(selectedBuildingId);
  }, [selectedBuildingId]);

  const activeBuildingUnits = useMemo(() => {
    if (!selectedBuildingId) return [];
    if (isPrincessTrioBuildingId(selectedBuildingId)) {
      // Return all units across the 563, 565, and 567 Princess trio
      return units.filter(u => isPrincessTrioBuildingId(u.buildingId));
    }
    return units.filter(u => u.buildingId === selectedBuildingId);
  }, [selectedBuildingId, units]);

  const activeUnit = useMemo(() => {
    if (!selectedUnitId) return null;
    return units.find(u => u.id === selectedUnitId) || null;
  }, [selectedUnitId, units]);

  useEffect(() => {
    if (selectedUnitId) {
      void hydrateUnit(selectedUnitId);
    }
  }, [selectedUnitId]);

  const activeUnitAppliances = useMemo(() => {
    if (!activeUnit) return [];
    return getUnitAppliances(activeUnit);
  }, [activeUnit, getUnitAppliances]);

  const activeDefaultSet = useMemo(() => {
    if (!activeUnit) return null;
    if (activeUnit.defaultSetId) {
      return defaultSets.find(s => s.id === activeUnit.defaultSetId) || null;
    }
    const bld = properties.find(p => p.id === activeUnit.buildingId);
    if (bld?.complexId) {
      return defaultSets.find(s => (s.complexId === bld.complexId || s.complexSlug === bld.complexId) && s.unitType === (activeUnit.unitType || 'apartment') && s.isDefault) || null;
    }
    return defaultSets.find(s => s.unitType === (activeUnit.unitType || 'apartment') && s.isDefault) || null;
  }, [activeUnit, defaultSets, properties]);

  const activeComplexDefaultSets = useMemo(() => {
    if (!selectedComplexId || selectedComplexId === 'ungrouped') {
      return defaultSets;
    }
    return defaultSets.filter(s => s.complexId === selectedComplexId || s.complexSlug === selectedComplexId);
  }, [selectedComplexId, defaultSets]);

  const mapComplexIdToSection = (cId?: string): string => {
    if (!cId) return 'all';
    const lower = cId.toLowerCase();
    if (lower.includes('bd') || lower.includes('bath') || lower.includes('days')) return 'bd';
    if (lower.includes('elm') || lower.includes('colborne')) return 'elm-colborne';
    if (lower.includes('amherst')) return 'amherst';
    if (lower.includes('manitou')) return 'manitou';
    if (lower.includes('frontenac')) return 'frontenac';
    if (lower.includes('princess') || lower.includes('alfred') || lower.includes('quadrant')) return 'princess-quadrant';
    if (lower.includes('skyfall') || lower.includes('sante') || lower.includes('armstrong')) return 'armstrong-skyfall';
    if (lower.includes('single')) return 'singles';
    return 'all';
  };

  const getApplianceIcon = (type: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('fridge') || t.includes('refrigerator')) return 'kitchen';
    if (t.includes('stove') || t.includes('range') || t.includes('cooktop') || t.includes('oven')) return 'soup_kitchen';
    if (t.includes('dish')) return 'countertops';
    if (t.includes('water heater') || t.includes('hwt') || t.includes('tank')) return 'water_drop';
    if (t.includes('ac') || t.includes('air condition') || t.includes('heat pump')) return 'ac_unit';
    if (t.includes('furnace') || t.includes('heating')) return 'local_fire_department';
    if (t.includes('thermostat')) return 'thermostat';
    if (t.includes('hood') || t.includes('fan')) return 'air';
    if (t.includes('wash') || t.includes('dryer') || t.includes('laundry')) return 'local_laundry_service';
    if (t.includes('fireplace')) return 'fireplace';
    return 'devices';
  };

  const groupedDefaultSets = useMemo(() => {
    const complexGroups: { id: string; title: string; subtitle: string; icon: string; sets: ApplianceDefaultSet[] }[] = [
      { id: 'bd', title: 'Bath Road & Days Road (BD)', subtitle: 'BD Apartments & Townhouses', icon: 'apartment', sets: [] },
      { id: 'elm-colborne', title: 'Elm + Colborne', subtitle: '18 Elm, 24 Elm & 203 Colborne', icon: 'home_work', sets: [] },
      { id: 'amherst', title: 'Amherstview', subtitle: 'Amherst Apartments & Townhouses', icon: 'domain', sets: [] },
      { id: 'manitou', title: 'Manitou Crescent', subtitle: 'Manitou Townhouses & Apartments', icon: 'holiday_village', sets: [] },
      { id: 'princess-quadrant', title: 'Princess Trio & Quadrant', subtitle: 'Alfred, Victoria, Frontenac & Princess multi-unit properties', icon: 'location_city', sets: [] },
      { id: 'frontenac', title: 'Frontenac Condo', subtitle: 'Frontenac single condo building', icon: 'domain_add', sets: [] },
      { id: 'armstrong-skyfall', title: 'Skyfall & Le Santé (Uniform Building)', subtitle: '2274 Princess St / Uniform specifications', icon: 'stars', sets: [] },
      { id: 'singles', title: 'Singles & Standalone', subtitle: 'Single rental homes, commercial storefronts & office', icon: 'cottage', sets: [] },
    ];

    const groupMap = new Map<string, { id: string; title: string; subtitle: string; icon: string; sets: ApplianceDefaultSet[] }>();
    complexGroups.forEach(g => groupMap.set(g.id, g));

    const otherSets: ApplianceDefaultSet[] = [];

    defaultSets.forEach(s => {
      const slug = (s.complexSlug || s.complexId || '').toLowerCase();
      if (slug === 'bd') {
        groupMap.get('bd')!.sets.push(s);
      } else if (slug === 'elm-colborne' || slug === 'elm') {
        groupMap.get('elm-colborne')!.sets.push(s);
      } else if (slug === 'amherst') {
        groupMap.get('amherst')!.sets.push(s);
      } else if (slug === 'manitou') {
        groupMap.get('manitou')!.sets.push(s);
      } else if (slug === 'alfred' || slug === 'princess' || slug === 'princess-trio' || slug === 'quadrant') {
        groupMap.get('princess-quadrant')!.sets.push(s);
      } else if (slug === 'frontenac') {
        groupMap.get('frontenac')!.sets.push(s);
      } else if (slug === 'armstrong-skyfall' || slug === 'skyfall') {
        groupMap.get('armstrong-skyfall')!.sets.push(s);
      } else if (slug === 'singles') {
        groupMap.get('singles')!.sets.push(s);
      } else {
        otherSets.push(s);
      }
    });

    const result = complexGroups.filter(g => g.sets.length > 0);
    if (otherSets.length > 0) {
      result.push({
        id: 'other',
        title: 'Other Default Sets',
        subtitle: 'Additional specifications',
        icon: 'devices_other',
        sets: otherSets
      });
    }

    return result;
  }, [defaultSets]);

  // Unified Read-Only Inventory Search (client-side over already-loaded session data)
  const searchResults = useMemo(
    () =>
      computeInventorySearchResults(searchQuery, {
        properties,
        units,
        complexes,
        defaultSets,
        appliances,
        parts: loadedParts,
        stockpiles: stockpilesList
      }),
    [searchQuery, properties, units, complexes, defaultSets, appliances, loadedParts, stockpilesList]
  );

  // Navigation Handlers
  const handleNavRoot = () => {
    updateNav('root', null, null, null);
    setSearchQuery('');
  };

  const handleNavComplex = (cId: string) => {
    updateNav('complex', cId, null, null);
    setSearchQuery('');
  };

  const handleNavBuilding = (bId: string) => {
    const bld = properties.find(p => p.id === bId);
    const cId = bld ? (bld.complexId || 'ungrouped') : (selectedComplexId || 'ungrouped');
    updateNav('building', cId, bId, null);
    setSearchQuery('');
  };

  const handleNavUnit = (uId: string) => {
    const u = units.find(unit => unit.id === uId);
    let cId = selectedComplexId;
    let bId = selectedBuildingId;
    if (u) {
      const bld = properties.find(p => p.id === u.buildingId);
      if (bld) cId = bld.complexId || 'ungrouped';
      bId = u.buildingId;
    }
    updateNav('unit', cId, bId, uId);
    setSearchQuery('');
  };

  const handleNavDefaults = (cId?: string) => {
    const nextFilter = cId ? mapComplexIdToSection(cId) : 'all';
    updateNav('defaults', cId || null, null, null, nextFilter);
    setSearchQuery('');
  };

  const handleOpenMoveSheet = (entries: BuildingMoveReference[]) => {
    setMoveSheetEntries(entries);
    setIsMoveSheetOpen(true);
  };

  const handleNavBackToComplex = () => handleNavComplex(selectedComplexId || 'ungrouped');
  const handleShowMcKayMenu = () => setShowMcKayMenu(true);
  const handleHideMcKayMenu = () => setShowMcKayMenu(false);
  const handleOpenHistory = (app: Appliance) => {
    setHistoryModalAppliance(app);
  };
  const handleOpenOverride = (app: Appliance) => {
    setOverrideModalAppliance(app);
    setOverrideForm({
      brand: app.brand === 'Standard / Default' ? '' : (app.brand || ''),
      model: app.modelNumber || '',
      serial: app.serialNumber || '',
      notes: app.notes || ''
    });
  };

  // Actions
  const handleSaveApplianceOverride = () => {
    if (!selectedUnitId || !overrideModalAppliance) return;
    overrideUnitAppliance(selectedUnitId, {
      ...overrideModalAppliance,
      brand: overrideForm.brand || overrideModalAppliance.brand,
      modelNumber: overrideForm.model || overrideModalAppliance.modelNumber,
      serialNumber: overrideForm.serial || overrideModalAppliance.serialNumber,
      notes: overrideForm.notes || overrideModalAppliance.notes,
      isOverride: true,
      isDefault: false
    });
    setOverrideModalAppliance(null);
  };

  const handleStartApplyDefaultSet = (set: ApplianceDefaultSet) => {
    setApplySetModalSet(set);
    if (activeBuildingUnits.length > 0) {
      setApplyTargetUnitId(activeBuildingUnits[0].id);
    } else {
      const firstBld = activeComplexProperties[0];
      const firstUnit = units.find(u => u.buildingId === firstBld?.id);
      setApplyTargetUnitId(firstUnit?.id || '');
    }
  };

  const handleExecuteApplyDefaultSet = (force = false) => {
    if (!applySetModalSet || !applyTargetUnitId) return;

    const result = applyDefaultSetToUnit(applyTargetUnitId, applySetModalSet.id, force);
    if (!result.success && result.overwrittenCount > 0) {
      setPendingApplyData({
        unitId: applyTargetUnitId,
        defaultSetId: applySetModalSet.id,
        overrideCount: result.overwrittenCount
      });
      setShowOverrideWarningModal(true);
      return;
    }

    setApplySetModalSet(null);
    setShowOverrideWarningModal(false);
    setPendingApplyData(null);
  };

  const handleConfirmOverwriteApply = () => {
    if (!pendingApplyData) return;
    applyDefaultSetToUnit(pendingApplyData.unitId, pendingApplyData.defaultSetId, true);
    setShowOverrideWarningModal(false);
    setPendingApplyData(null);
    setApplySetModalSet(null);
  };

  const handleStartEditSet = (set: ApplianceDefaultSet) => {
    setEditSetModalSet(set);
    setEditSetForm({
      name: set.name,
      bedrooms: set.bedrooms ?? 2,
      bathrooms: set.bathrooms ?? 1,
      stories: set.stories ?? 1,
      notes: set.notes || ''
    });
  };

  const handleSaveEditSet = () => {
    if (!editSetModalSet) return;
    updateDefaultSet({
      ...editSetModalSet,
      name: editSetForm.name,
      bedrooms: Number(editSetForm.bedrooms),
      bathrooms: Number(editSetForm.bathrooms),
      stories: Number(editSetForm.stories),
      notes: editSetForm.notes
    });
    setEditSetModalSet(null);
  };

  // Accordion Toggle Handlers
  const toggleSetExpanded = (setId: string) => {
    setExpandedSetIds(prev => {
      const next = new Set(prev);
      if (next.has(setId)) {
        next.delete(setId);
      } else {
        next.add(setId);
      }
      return next;
    });
  };

  const toggleApplianceExpanded = (key: string) => {
    setExpandedApplianceKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleExpandAllSets = () => {
    setExpandedSetIds(new Set(defaultSets.map(s => s.id)));
  };

  const handleCollapseAllSets = () => {
    setExpandedSetIds(new Set());
    setExpandedApplianceKeys(new Set());
  };

  // Add Appliance to Set Handlers
  const handleStartAddAppliance = (set: ApplianceDefaultSet) => {
    setAddApplianceModalSet(set);
    setSelectedAddTradeType('Gas Furnace');
    setCustomAddApplianceLabel('');
  };

  const handleConfirmAddAppliance = () => {
    if (!addApplianceModalSet) return;
    const tradeOption = TRADE_APPLIANCE_TYPES.find(t => t.type === selectedAddTradeType) || TRADE_APPLIANCE_TYPES[0];
    const label = customAddApplianceLabel.trim() || tradeOption.label;
    const newApp: ApplianceDefaultItem = {
      category: tradeOption.category,
      type: tradeOption.type,
      name: `${label} (default)`,
      label: label,
      isDefault: true,
      model: '',
      manualUrl: '',
      notes: 'Specification pending (TODO)',
      specs: {
        fuelType: tradeOption.defaultFuelType || '',
        volts: tradeOption.defaultVolts || '',
        capacity: '',
        btuInput: '',
        btuOutput: '',
        filterSize: '',
        refrigerantType: '',
        efficiency: '',
        notes: ''
      }
    };

    const updatedAppliances = [...addApplianceModalSet.appliances, newApp];
    const newIndex = updatedAppliances.length - 1;
    const updatedSet: ApplianceDefaultSet = {
      ...addApplianceModalSet,
      appliances: updatedAppliances
    };

    updateDefaultSet(updatedSet);
    // Expand the set so the user sees the newly added appliance
    setExpandedSetIds(prev => new Set(prev).add(addApplianceModalSet.id));
    // Expand the appliance specs
    setExpandedApplianceKeys(prev => new Set(prev).add(`${addApplianceModalSet.id}_${newIndex}`));
    // Close add modal
    setAddApplianceModalSet(null);
    setCustomAddApplianceLabel('');
    // Open the edit spec modal right away so Jose can fill in model/specs
    handleStartEditApplianceSpec(updatedSet, newIndex);
  };

  const handleRemoveApplianceFromSet = (set: ApplianceDefaultSet, applianceIndex: number) => {
    const appItem = set.appliances[applianceIndex];
    const label = appItem?.label || appItem?.name || 'appliance';
    if (!window.confirm(`Remove ${label} from default set "${set.name}"?`)) return;
    const updatedAppliances = set.appliances.filter((_, idx) => idx !== applianceIndex);
    updateDefaultSet({
      ...set,
      appliances: updatedAppliances
    });
  };

  const handleStartEditApplianceSpec = (set: ApplianceDefaultSet, applianceIndex: number) => {
    const appItem = set.appliances[applianceIndex];
    if (!appItem) return;
    setEditSpecModalData({ set, applianceIndex });
    setEditSpecForm({
      type: appItem.type || '',
      label: appItem.label || appItem.name || '',
      model: appItem.model || appItem.specs?.model || '',
      manualUrl: appItem.manualUrl || appItem.specs?.manualUrl || '',
      fuelType: appItem.specs?.fuelType || '',
      volts: appItem.specs?.volts || '',
      capacity: appItem.specs?.capacity || '',
      btuInput: appItem.specs?.btuInput || '',
      btuOutput: appItem.specs?.btuOutput || '',
      filterSize: appItem.specs?.filterSize || '',
      refrigerantType: appItem.specs?.refrigerantType || '',
      efficiency: appItem.specs?.efficiency || '',
      notes: appItem.notes || appItem.specs?.notes || '',
      showAllFields: false
    });
  };

  const handleSaveApplianceSpec = () => {
    if (!editSpecModalData) return;
    const { set, applianceIndex } = editSpecModalData;
    const updatedAppliances = set.appliances.map((app, idx) => {
      if (idx !== applianceIndex) return app;
      const modelVal = editSpecForm.model.trim();
      const manualUrlVal = editSpecForm.manualUrl.trim();
      const notesVal = editSpecForm.notes.trim();
      const labelVal = editSpecForm.label.trim();
      const typeVal = editSpecForm.type.trim() || app.type;
      return {
        ...app,
        type: typeVal,
        label: labelVal || app.label || app.name,
        name: labelVal ? `${labelVal} (default)` : app.name,
        model: modelVal || undefined,
        manualUrl: manualUrlVal || undefined,
        notes: notesVal || undefined,
        specs: {
          ...app.specs,
          model: modelVal || undefined,
          manualUrl: manualUrlVal || undefined,
          fuelType: editSpecForm.fuelType.trim() || undefined,
          volts: editSpecForm.volts.trim() || undefined,
          capacity: editSpecForm.capacity.trim() || undefined,
          btuInput: editSpecForm.btuInput.trim() || undefined,
          btuOutput: editSpecForm.btuOutput.trim() || undefined,
          filterSize: editSpecForm.filterSize.trim() || undefined,
          refrigerantType: editSpecForm.refrigerantType.trim() || undefined,
          efficiency: editSpecForm.efficiency.trim() || undefined,
          notes: notesVal || undefined,
        }
      };
    });
    updateDefaultSet({
      ...set,
      appliances: updatedAppliances
    });
    setEditSpecModalData(null);
  };

  const handleUpdateUnitAttribute = (field: keyof Unit, value: any) => {
    if (!activeUnit) return;
    const updatedUnit: Unit = {
      ...activeUnit,
      [field]: value
    };
    if (field === 'washrooms') {
      updatedUnit.bathrooms = value;
    } else if (field === 'bathrooms') {
      updatedUnit.washrooms = value;
    } else if (field === 'storeys') {
      updatedUnit.stories = value;
    } else if (field === 'stories') {
      updatedUnit.storeys = value;
    } else if (field === 'renovated_date') {
      updatedUnit.renovatedDate = value;
    } else if (field === 'renovatedDate') {
      updatedUnit.renovated_date = value;
    } else if (field === 'move_in_date') {
      updatedUnit.moveInDate = value;
    } else if (field === 'moveInDate') {
      updatedUnit.move_in_date = value;
    } else if (field === 'occupancy_status') {
      updatedUnit.occupancyStatus = value;
    } else if (field === 'occupancyStatus') {
      updatedUnit.occupancy_status = value;
    } else if (field === 'vacant_since') {
      updatedUnit.vacantSince = value;
    } else if (field === 'vacantSince') {
      updatedUnit.vacant_since = value;
    }
    updateUnit(updatedUnit);
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50/50 dark:bg-background-dark text-text-main-light dark:text-text-main-dark font-sans pb-32">
      <PropertyHeader
        navLevel={navLevel}
        activeComplex={activeComplex}
        activeBuilding={activeBuilding}
        activeUnit={activeUnit}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchInputRef={searchInputRef}
        onNavRoot={handleNavRoot}
        onNavComplex={handleNavComplex}
        onNavBuilding={handleNavBuilding}
        isPrincessTrioBuildingId={isPrincessTrioBuildingId}
        getPrincessOriginPrefix={getPrincessOriginPrefix}
      />

      <div className="max-w-4xl mx-auto w-full px-4 pt-4">
        {/* READ-ONLY INVENTORY SEARCH RESULTS PANEL */}
        {searchResults ? (
          <InventorySearchResultsPanel
            results={searchResults}
            properties={properties}
            units={units}
            defaultSets={defaultSets}
            stockpilesList={stockpilesList}
            onSelectUnit={(unitId) => handleNavUnit(unitId)}
            onSelectBuilding={(buildingId) => handleNavBuilding(buildingId)}
            onSelectDirectAppliance={(app) => {
              const targetUnit =
                (app.unitId && units.find((u) => String(u.id) === String(app.unitId))) ||
                (app.unitNumber &&
                  app.unitNumber !== 'Common' &&
                  units.find(
                    (u) =>
                      String(u.buildingId) === String(app.propertyId) &&
                      String(u.unitNumber) === String(app.unitNumber)
                  ));
              if (targetUnit) {
                handleNavUnit(targetUnit.id);
                setHistoryModalAppliance(app);
              } else if (onApplianceClick) {
                setSearchQuery('');
                onApplianceClick(app.id);
              } else if (app.propertyId) {
                handleNavBuilding(app.propertyId);
              }
            }}
            onSelectDefaultPattern={(setId) => {
              const targetSet = defaultSets.find((s) => s.id === setId);
              handleNavDefaults(targetSet?.complexId || targetSet?.complexSlug);
              setExpandedSetIds((prev) => new Set(prev).add(setId));
            }}
            onOpenStockpileInventory={onOpenStockpileInventory}
            onOpenMcKayStorageMenu={(buildingId) => {
              handleNavBuilding(buildingId);
              setShowMcKayMenu(true);
            }}
          />
        ) : (
          /* REGULAR HIERARCHY NAVIGATION */
          <div>
            {navLevel === 'root' && (
              <PropertyRootLevel
                propertiesCount={properties.length}
                complexCards={complexCards}
                ungroupedProperties={ungroupedProperties}
                units={units}
                isEditMode={isEditMode}
                onAddProperty={onAddProperty}
                onNavComplex={handleNavComplex}
                onNavDefaults={handleNavDefaults}
              />
            )}

            {navLevel === 'complex' && activeComplex && (
              <PropertyComplexLevel
                activeComplex={activeComplex}
                activeComplexProperties={activeComplexProperties}
                units={units}
                stockpilesList={stockpilesList}
                onOpenStockpileInventory={onOpenStockpileInventory}
                onNavRoot={handleNavRoot}
                onNavComplex={handleNavComplex}
                onNavBuilding={handleNavBuilding}
                onNavDefaults={handleNavDefaults}
                onOpenMoveSheet={handleOpenMoveSheet}
                onShowMcKayMenu={handleShowMcKayMenu}
                isPrincessTrioBuildingId={isPrincessTrioBuildingId}
              />
            )}

            {navLevel === 'building' && activeBuilding && (
              <PropertyBuildingLevel
                activeBuilding={activeBuilding}
                activeBuildingUnits={activeBuildingUnits}
                isTrioMergedGroup={isTrioMergedGroup}
                showMcKayMenu={showMcKayMenu}
                stockpilesList={stockpilesList}
                defaultSets={defaultSets}
                onOpenStockpileInventory={onOpenStockpileInventory}
                onPropertyClick={onPropertyClick}
                onNavBackToComplex={handleNavBackToComplex}
                onNavUnit={handleNavUnit}
                onOpenMoveSheet={handleOpenMoveSheet}
                onShowMcKayMenu={handleShowMcKayMenu}
                onHideMcKayMenu={handleHideMcKayMenu}
                getPrincessOriginPrefix={getPrincessOriginPrefix}
                getUnitAppliances={getUnitAppliances}
              />
            )}

            {navLevel === 'unit' && activeUnit && (
              <PropertyUnitLevel
                activeUnit={activeUnit}
                activeBuilding={activeBuilding}
                activeDefaultSet={activeDefaultSet}
                activeUnitAppliances={activeUnitAppliances}
                unitVisitsSummary={unitVisitsSummary}
                unitTickets={unitTickets}
                defaultSets={defaultSets}
                onApplianceClick={onApplianceClick}
                onNavBuilding={handleNavBuilding}
                onResetUnitToDefault={resetUnitToDefault}
                onUpdateUnitAttribute={handleUpdateUnitAttribute}
                onOpenHistory={handleOpenHistory}
                onOpenOverride={handleOpenOverride}
                isPrincessTrioBuildingId={isPrincessTrioBuildingId}
                getPrincessOriginPrefix={getPrincessOriginPrefix}
              />
            )}

            {/* LEVEL 4: APPLIANCE DEFAULTS LIBRARY */}
            {navLevel === 'defaults' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => (selectedComplexId ? handleNavComplex(selectedComplexId) : handleNavRoot())}
                        className="p-2 rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
                        title="Back to navigation"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_back</span>
                      </button>
                      <div>
                        <h2 className="text-lg font-bold text-brand-black dark:text-white flex items-center gap-2">
                          <span>{selectedComplexId && selectedComplexId !== 'ungrouped' ? `${complexes.find(c => c.id === selectedComplexId)?.name || 'Complex'} Appliances` : 'Appliance Defaults Library'}</span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            {defaultsSectionFilter === 'all' ? defaultSets.length : (groupedDefaultSets.find(g => g.id === defaultsSectionFilter)?.sets.length ?? defaultSets.length)} Sets
                          </span>
                        </h2>
                        <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-0.5">
                          Standard specifications inherited by reference across all units. Edits propagate automatically.
                        </p>
                      </div>
                    </div>

                    {/* Accordion Expand / Collapse All Controls */}
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        onClick={handleExpandAllSets}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary transition-colors flex items-center gap-1.5"
                        title="Expand all specification sets and appliances"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[15px]">unfold_more</span>
                        <span>Expand All</span>
                      </button>
                      <button
                        onClick={handleCollapseAllSets}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-neutral-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary transition-colors flex items-center gap-1.5"
                        title="Collapse all specification sets"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[15px]">unfold_less</span>
                        <span>Collapse All</span>
                      </button>
                    </div>
                  </div>

                  {/* Section Filter Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                    <button
                      onClick={() => setDefaultsSectionFilter('all')}
                      className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors ${
                        defaultsSectionFilter === 'all'
                          ? 'bg-primary text-white shadow-xs'
                          : 'bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary'
                      }`}
                    >
                      All Sections ({defaultSets.length})
                    </button>
                    {groupedDefaultSets.map(group => (
                      <button
                        key={group.id}
                        onClick={() => setDefaultsSectionFilter(group.id)}
                        className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                          defaultsSectionFilter === group.id
                            ? 'bg-primary text-white shadow-xs'
                            : 'bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 text-text-sub-light dark:text-text-sub-dark hover:text-primary'
                        }`}
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[15px]">{group.icon}</span>
                        <span>{group.title.split(' (')[0]}</span>
                        <span className="text-xs opacity-75">({group.sets.length})</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grouped Default Sets */}
                <div className="space-y-8">
                  {groupedDefaultSets
                    .filter(group => defaultsSectionFilter === 'all' || group.id === defaultsSectionFilter)
                    .map(group => (
                      <div key={group.id} className="space-y-4">
                        <div className="flex items-center justify-between pb-1 border-b border-gray-200/60 dark:border-gray-800">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{group.icon}</span>
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-brand-black dark:text-white">
                                {group.title}
                              </h3>
                              <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
                                {group.subtitle}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                            {group.sets.length} {group.sets.length === 1 ? 'Specification Set' : 'Specification Sets'}
                          </span>
                        </div>

                        <div className="space-y-4">
                          {group.sets.map(set => {
                            const isSetExpanded = expandedSetIds.has(set.id);
                            return (
                              <div
                                key={set.id}
                                className={`rounded-2xl bg-white dark:bg-card-dark border transition-all ${
                                  isSetExpanded
                                    ? 'border-primary/50 dark:border-primary/40 shadow-sm'
                                    : 'border-gray-200/80 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                                }`}
                              >
                                {/* Set Header - Accordion Toggle */}
                                <div
                                  onClick={() => toggleSetExpanded(set.id)}
                                  className="p-4 sm:p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none"
                                >
                                  <div className="flex items-start gap-3 min-w-0">
                                    <button
                                      type="button"
                                      className="mt-0.5 w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-primary/10 hover:text-primary text-gray-500 flex items-center justify-center shrink-0 transition-transform duration-200"
                                      aria-label={isSetExpanded ? 'Collapse set' : 'Expand set'}
                                    >
                                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                                          isSetExpanded ? 'rotate-180' : ''
                                        }`}
                                      >
                                        expand_more
                                      </span>
                                    </button>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <h4 className="text-base font-bold text-brand-black dark:text-white truncate">
                                          {set.name}
                                        </h4>
                                        {set.isDefault && (
                                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                                            Primary Default
                                          </span>
                                        )}
                                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 capitalize shrink-0">
                                          {set.unitType}
                                        </span>
                                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 shrink-0">
                                          {set.appliances.length} {set.appliances.length === 1 ? 'Appliance' : 'Appliances'}
                                        </span>
                                      </div>

                                      {/* Scannable layout summary row */}
                                      <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-1 flex flex-wrap items-center gap-1.5">
                                        <span>{set.bedrooms ?? 2} Bed</span>
                                        <span>·</span>
                                        <span>{set.washrooms ?? set.bathrooms ?? 1} Washroom</span>
                                        <span>·</span>
                                        <span>{set.storeys ?? set.stories ?? 1} Storey{((set.storeys ?? set.stories ?? 1) > 1) ? 's' : ''}</span>
                                        <span>·</span>
                                        <span className="font-medium text-brand-black dark:text-white">
                                          {set.hasUnitWaterHeater ? 'Dedicated Tank' : 'Building Mechanical Room'}
                                        </span>
                                      </p>

                                      {/* Quick preview badges when collapsed so user can scan appliances without scrolling */}
                                      {!isSetExpanded && (
                                        <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-800/60">
                                          {set.appliances.map((app, aIdx) => (
                                            <span
                                              key={aIdx}
                                              className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-gray-50 dark:bg-gray-800/80 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700/60"
                                            >
                                              <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-primary">
                                                {getApplianceIcon(app.type || app.name)}
                                              </span>
                                              <span>{app.label || app.name.replace(' (default)', '')}</span>
                                              {(app.model || app.specs?.model) && (
                                                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-mono">
                                                  ({app.model || app.specs?.model})
                                                </span>
                                              )}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Action Buttons in Set Header */}
                                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        handleStartAddAppliance(set);
                                      }}
                                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                                      title="Add an appliance to this default set"
                                    >
                                      <span aria-hidden="true" className="material-symbols-outlined text-[15px]">add</span>
                                      <span>Add Appliance</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        handleStartEditSet(set);
                                      }}
                                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white dark:bg-card-dark border border-gray-200 dark:border-gray-800 hover:border-primary transition-colors flex items-center gap-1.5"
                                      title="Edit set layout metadata"
                                    >
                                      <span aria-hidden="true" className="material-symbols-outlined text-[15px]">edit</span>
                                      <span className="hidden md:inline">Edit Set</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        handleStartApplyDefaultSet(set);
                                      }}
                                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-primary text-white hover:bg-primary-hover transition-colors shadow-xs flex items-center gap-1.5"
                                      title="Apply this default template to a unit"
                                    >
                                      <span aria-hidden="true" className="material-symbols-outlined text-[15px]">input</span>
                                      <span className="hidden md:inline">Apply to Unit</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Expanded Set Content */}
                                {isSetExpanded && (
                                  <div className="px-4 pb-5 sm:px-5 sm:pb-5 pt-0 space-y-4 border-t border-gray-100 dark:border-gray-800">
                                    {/* Layout Summary Grid */}
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs p-3 rounded-xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 mt-4">
                                      <div>
                                        <span className="text-gray-400 block text-xs uppercase font-semibold">Bedrooms</span>
                                        <span className="font-semibold">{set.bedrooms ?? 2} <span className="text-xs text-gray-400 font-normal">(overridable per unit)</span></span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block text-xs uppercase font-semibold">Washrooms</span>
                                        <span className="font-semibold">{set.washrooms ?? set.bathrooms ?? 1}</span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block text-xs uppercase font-semibold">Storeys (Floors)</span>
                                        <span className="font-semibold">{set.storeys ?? set.stories ?? 1}</span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block text-xs uppercase font-semibold">Water Heater Node</span>
                                        <span className="font-semibold">{set.hasUnitWaterHeater ? 'In-Unit Tank' : 'Shared / Central'}</span>
                                      </div>
                                    </div>

                                    {set.notes && (
                                      <p className="text-xs italic text-gray-500 bg-gray-50/50 dark:bg-gray-900/30 p-2.5 rounded-lg border border-gray-100 dark:border-gray-800">
                                        Set Notes: {set.notes}
                                      </p>
                                    )}

                                    {/* Appliances Accordion Section */}
                                    <div className="space-y-3 pt-2">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-brand-black dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                                          <span aria-hidden="true" className="material-symbols-outlined text-primary text-[16px]">tune</span>
                                          <span>Standard Appliances &amp; Specifications ({set.appliances.length})</span>
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleStartAddAppliance(set)}
                                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white transition-colors flex items-center gap-1"
                                          >
                                            <span aria-hidden="true" className="material-symbols-outlined text-[14px]">add</span>
                                            <span>Add Appliance</span>
                                          </button>
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-1 gap-2.5">
                                        {set.appliances.map((appItem, idx) => {
                                          const appKey = `${set.id}_${idx}`;
                                          const isAppExpanded = expandedApplianceKeys.has(appKey);
                                          const appModel = appItem.model || appItem.specs?.model;
                                          const manualUrl = appItem.manualUrl || appItem.specs?.manualUrl;
                                          const iconName = getApplianceIcon(appItem.type || appItem.name);
                                          const visibleSpecs = getVisibleSpecFields(appItem);

                                          return (
                                            <div
                                              key={idx}
                                              className={`rounded-xl border transition-all ${
                                                isAppExpanded
                                                  ? 'border-primary/40 dark:border-primary/40 bg-white dark:bg-gray-900/60 shadow-xs'
                                                  : 'border-gray-200/70 dark:border-gray-800 bg-white dark:bg-gray-900/30 hover:border-gray-300 dark:hover:border-gray-700'
                                              }`}
                                            >
                                              {/* Appliance Accordion Row / Header */}
                                              <div
                                                onClick={() => toggleApplianceExpanded(appKey)}
                                                className="p-3 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 select-none"
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  <button
                                                    type="button"
                                                    className="w-6 h-6 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-500 flex items-center justify-center shrink-0"
                                                    aria-label={isAppExpanded ? 'Collapse specs' : 'Expand specs'}
                                                  >
                                                    <span aria-hidden="true" className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${
                                                        isAppExpanded ? 'rotate-180' : ''
                                                      }`}
                                                    >
                                                      expand_more
                                                    </span>
                                                  </button>
                                                  <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 text-primary flex items-center justify-center shrink-0">
                                                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                                                      {iconName}
                                                    </span>
                                                  </div>
                                                  <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                      <h5 className="font-bold text-xs sm:text-sm text-brand-black dark:text-white truncate">
                                                        {appItem.label || appItem.name}
                                                      </h5>
                                                      <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 uppercase shrink-0">
                                                        {appItem.category}
                                                      </span>
                                                      <span className="text-xs text-text-sub-light dark:text-text-sub-dark shrink-0">
                                                        ({appItem.type || 'Standard'})
                                                      </span>
                                                    </div>
                                                  </div>
                                                </div>

                                                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                                  {/* Model Badge */}
                                                  {appModel ? (
                                                    <span className="px-2 py-0.5 text-xs font-mono font-bold rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                                                      <span aria-hidden="true" className="material-symbols-outlined text-[12px]">verified</span>
                                                      <span>{appModel}</span>
                                                    </span>
                                                  ) : (
                                                    <span className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/60 font-medium">
                                                      Specs Pending
                                                    </span>
                                                  )}

                                                  {/* Manual Link in View Mode */}
                                                  {manualUrl && (
                                                    <a
                                                      href={manualUrl}
                                                      target="_blank"
                                                      rel="noopener noreferrer"
                                                      onClick={e => e.stopPropagation()}
                                                      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 hover:underline"
                                                      title="Open manufacturer manual"
                                                    >
                                                      <span aria-hidden="true" className="material-symbols-outlined text-[12px]">menu_book</span>
                                                      <span>Manual</span>
                                                      <span aria-hidden="true" className="material-symbols-outlined text-xs">open_in_new</span>
                                                    </a>
                                                  )}

                                                  {/* Edit Spec Button */}
                                                  <button
                                                    type="button"
                                                    onClick={e => {
                                                      e.stopPropagation();
                                                      handleStartEditApplianceSpec(set, idx);
                                                    }}
                                                    className="px-2 py-1 text-xs font-semibold rounded-lg bg-gray-50 hover:bg-primary/10 hover:text-primary dark:bg-gray-800 dark:hover:bg-primary/20 border border-gray-200 dark:border-gray-700 transition-colors flex items-center gap-1"
                                                    title="Edit specification for this default set"
                                                  >
                                                    <span aria-hidden="true" className="material-symbols-outlined text-[13px]">edit</span>
                                                    <span>Edit</span>
                                                  </button>

                                                  {/* Remove from set button */}
                                                  <button
                                                    type="button"
                                                    onClick={e => {
                                                      e.stopPropagation();
                                                      handleRemoveApplianceFromSet(set, idx);
                                                    }}
                                                    className="p-1 rounded-lg hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 text-gray-400 transition-colors"
                                                    title="Remove appliance from set"
                                                  >
                                                    <span aria-hidden="true" className="material-symbols-outlined text-[15px]">delete</span>
                                                  </button>
                                                </div>
                                              </div>

                                              {/* EXPANDED SPECIFICATION VIEW */}
                                              {isAppExpanded && (
                                                <div className="px-3 pb-3 pt-2 border-t border-gray-100 dark:border-gray-800/80">
                                                  {visibleSpecs.length === 0 ? (
                                                    <div className="py-2 text-center text-xs text-gray-400 italic">
                                                      No specifications entered yet (TODO). Click &quot;Edit&quot; to define model and specs.
                                                    </div>
                                                  ) : (
                                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                                                      {visibleSpecs.map(field => (
                                                        <div
                                                          key={field.key}
                                                          className={field.key === 'notes' ? 'col-span-2 sm:col-span-4' : ''}
                                                        >
                                                          <span className="text-gray-400 block text-xs uppercase font-semibold">
                                                            {field.label}
                                                          </span>
                                                          {field.isUrl ? (
                                                            <a
                                                              href={field.value}
                                                              target="_blank"
                                                              rel="noopener noreferrer"
                                                              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline mt-0.5"
                                                            >
                                                              <span aria-hidden="true" className="material-symbols-outlined text-[13px]">menu_book</span>
                                                              <span>Manual Reference</span>
                                                              <span aria-hidden="true" className="material-symbols-outlined text-xs">open_in_new</span>
                                                            </a>
                                                          ) : (
                                                            <span className="font-medium text-brand-black dark:text-white block mt-0.5">
                                                              {field.value}
                                                            </span>
                                                          )}
                                                        </div>
                                                      ))}
                                                    </div>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <PropertyListModals
        overrideModalAppliance={overrideModalAppliance}
        overrideForm={overrideForm}
        applySetModalSet={applySetModalSet}
        applyTargetUnitId={applyTargetUnitId}
        showOverrideWarningModal={showOverrideWarningModal}
        pendingApplyData={pendingApplyData}
        editSetModalSet={editSetModalSet}
        editSetForm={editSetForm}
        editSpecModalData={editSpecModalData}
        editSpecForm={editSpecForm}
        addApplianceModalSet={addApplianceModalSet}
        selectedAddTradeType={selectedAddTradeType}
        customAddApplianceLabel={customAddApplianceLabel}
        historyModalAppliance={historyModalAppliance}
        setOverrideModalAppliance={setOverrideModalAppliance}
        setOverrideForm={setOverrideForm}
        setApplySetModalSet={setApplySetModalSet}
        setApplyTargetUnitId={setApplyTargetUnitId}
        setShowOverrideWarningModal={setShowOverrideWarningModal}
        setPendingApplyData={setPendingApplyData}
        setEditSetModalSet={setEditSetModalSet}
        setEditSetForm={setEditSetForm}
        setEditSpecModalData={setEditSpecModalData}
        setEditSpecForm={setEditSpecForm}
        setAddApplianceModalSet={setAddApplianceModalSet}
        setSelectedAddTradeType={setSelectedAddTradeType}
        setCustomAddApplianceLabel={setCustomAddApplianceLabel}
        setHistoryModalAppliance={setHistoryModalAppliance}
        onSaveApplianceOverride={handleSaveApplianceOverride}
        onExecuteApplyDefaultSet={handleExecuteApplyDefaultSet}
        onConfirmOverwriteApply={handleConfirmOverwriteApply}
        onSaveEditSet={handleSaveEditSet}
        onSaveApplianceSpec={handleSaveApplianceSpec}
        onConfirmAddAppliance={handleConfirmAddAppliance}
        units={units}
        properties={properties}
        activeBuilding={activeBuilding}
        activeUnit={activeUnit}
        onApplianceClick={onApplianceClick}
      />

      {/* Building Move / Merged Reference Sheet */}
      <BuildingMoveReferenceSheet
        isOpen={isMoveSheetOpen}
        onClose={() => setIsMoveSheetOpen(false)}
        entries={moveSheetEntries}
        onNavigateComplex={(complexSlug) => {
          setIsMoveSheetOpen(false);
          updateNav('complex', complexSlug, null, null);
        }}
      />
    </div>
  );
};

export default PropertyListView;
