import React, { useState, useRef, useCallback } from 'react';
import { apiClient } from '../../src/api/client';
import { appCache } from '../../src/offline/cache';
import { useSWRData } from '../../src/offline/useSWRData';
import { PullToRefresh } from '../common/PullToRefresh';
import { EmptyState } from '../common/EmptyState';
import { LoadingState } from '../common/LoadingState';
import { BatchBuilderModal } from './BatchBuilderModal';
import { CloseBlockModal } from './CloseBlockModal';
import { Modal } from '../ui/Modal';
import Button from '../ui/Button';
import type { RunSheet, RunSheetBlock, Ticket } from '../../types/domain';
import { ExplainableTerm } from '../common/ExplainableTerm';

interface DayPlanViewProps {
  onBack?: () => void;
  onOpenTicket?: (ticketId: string) => void;
  onOpenQuickLog?: (block: RunSheetBlock) => void;
}

export const DayPlanView: React.FC<DayPlanViewProps> = ({
  onBack,
  onOpenTicket,
  onOpenQuickLog,
}) => {
  const [currentDate, setCurrentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals
  const [isBatchBuilderOpen, setIsBatchBuilderOpen] = useState(false);
  const [closingBlock, setClosingBlock] = useState<RunSheetBlock | null>(null);
  const [removingBlock, setRemovingBlock] = useState<RunSheetBlock | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [linkingBlock, setLinkingBlock] = useState<RunSheetBlock | null>(null);
  const [linkMode, setLinkMode] = useState<'create' | 'existing'>('create');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkWoNumber, setLinkWoNumber] = useState('');
  const [linkSearch, setLinkSearch] = useState('');
  const [existingTickets, setExistingTickets] = useState<Ticket[]>([]);
  const [loadingExistingTickets, setLoadingExistingTickets] = useState(false);
  const [isLinkingTicket, setIsLinkingTicket] = useState(false);
  const [linkModalError, setLinkModalError] = useState<string | null>(null);
  const [editingTimeBlock, setEditingTimeBlock] = useState<RunSheetBlock | null>(null);
  const [editMinutesInput, setEditMinutesInput] = useState('');
  const [isSavingTime, setIsSavingTime] = useState(false);
  const [editTimeError, setEditTimeError] = useState<string | null>(null);
  const [showDeleteShellModal, setShowDeleteShellModal] = useState(false);
  const [isDeletingShell, setIsDeletingShell] = useState(false);
  const [showClearPlanModal, setShowClearPlanModal] = useState(false);
  const [isClearingPlan, setIsClearingPlan] = useState(false);
  const [pastSheets, setPastSheets] = useState<RunSheet[] | null>(null);
  const [loadingPastSheets, setLoadingPastSheets] = useState(false);
  const [pastSheetsError, setPastSheetsError] = useState<string | null>(null);

  const loadPastSheets = async () => {
    setLoadingPastSheets(true);
    setPastSheetsError(null);
    try {
      const list = await apiClient.getRunSheets();
      setPastSheets(Array.isArray(list) ? list : []);
    } catch (err) {
      setPastSheetsError(err instanceof Error ? err.message : 'Unable to load past day plans.');
    } finally {
      setLoadingPastSheets(false);
    }
  };

  // Date picker ref
  const datePickerInputRef = useRef<HTMLInputElement>(null);

  const handleOpenDatePicker = () => {
    if (datePickerInputRef.current) {
      if (typeof datePickerInputRef.current.showPicker === 'function') {
        datePickerInputRef.current.showPicker();
      } else {
        datePickerInputRef.current.focus();
      }
    }
  };

  const fetchDayPlan = useCallback(async (): Promise<RunSheet | null> => {
    const sheets = await apiClient.getRunSheets({ run_date: currentDate });
    if (sheets && sheets.length > 0) {
      return await apiClient.getRunSheet(sheets[0].id);
    }
    return null;
  }, [currentDate]);

  const {
    data: activeRunSheet,
    setData: setActiveRunSheet,
    isLoading: loading,
    isUpdated,
    error,
    refresh: refreshSheet,
  } = useSWRData<RunSheet | null>(`runsheet_${currentDate}`, fetchDayPlan);

  const changeDate = (days: number) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + days);
    setCurrentDate(d.toISOString().split('T')[0]);
  };

  const handleBlockUpdated = (updatedBlock: RunSheetBlock) => {
    if (!activeRunSheet) return;
    setActiveRunSheet((prev) => {
      if (!prev || !prev.blocks) return prev;
      const updatedBlocks = prev.blocks.map((b) =>
        b.id === updatedBlock.id ? { ...b, ...updatedBlock } : b
      );
      return {
        ...prev,
        blocks: updatedBlocks,
      };
    });
    setClosingBlock(null);
  };

  const openLinkTicketModal = async (block: RunSheetBlock) => {
    setLinkingBlock(block);
    setLinkMode('create');
    setLinkTitle(block.title || '');
    setLinkWoNumber('');
    setLinkSearch('');
    setLinkModalError(null);
    setActionError(null);
    setLoadingExistingTickets(true);
    try {
      const list = await apiClient.getTickets();
      setExistingTickets(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      setLinkModalError(err instanceof Error ? err.message : 'Unable to load existing tickets.');
      setExistingTickets([]);
    } finally {
      setLoadingExistingTickets(false);
    }
  };

  const handleCreateAndLinkTicket = async () => {
    if (!activeRunSheet || !linkingBlock) return;
    const trimmedTitle = linkTitle.trim() || linkingBlock.title;
    setIsLinkingTicket(true);
    setLinkModalError(null);
    setActionError(null);

    let createdTicketId: string | number | null = null;
    try {
      const created = await apiClient.createTicket({
        title: trimmedTitle,
        building_id: linkingBlock.building_id,
        unit_id: linkingBlock.unit_id,
        wo_number: linkWoNumber.trim() || null,
        description: linkingBlock.notes || undefined,
      });
      createdTicketId = created.id;
      const ticketLabel = created.wo_number || `Ticket #${createdTicketId}`;

      await apiClient.updateRunSheetBlock(activeRunSheet.id, linkingBlock.id, {
        ticket_id: createdTicketId,
        reason: `Linked ${ticketLabel} from Day Plan block`,
      });
      await refreshSheet();

      setLinkingBlock(null);
      setFeedbackMessage(`Linked ${ticketLabel} to "${linkingBlock.title}".`);
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err: unknown) {
      const baseMsg = err instanceof Error ? err.message : 'Failed to link ticket.';
      const linkMsg = createdTicketId !== null
        ? `Created Ticket #${createdTicketId}, but failed to link it to this block: ${baseMsg}. Switch to "Link existing" to attach Ticket #${createdTicketId}.`
        : baseMsg;
      setLinkModalError(linkMsg);
      setActionError(linkMsg);
    } finally {
      setIsLinkingTicket(false);
    }
  };

  const handleLinkExistingTicket = async (ticket: Ticket) => {
    if (!activeRunSheet || !linkingBlock) return;
    setIsLinkingTicket(true);
    setLinkModalError(null);
    setActionError(null);
    const ticketLabel = ticket.wo_number || `Ticket #${ticket.id}`;

    try {
      await apiClient.updateRunSheetBlock(activeRunSheet.id, linkingBlock.id, {
        ticket_id: ticket.id,
        reason: `Linked ${ticketLabel} from Day Plan block`,
      });
      await refreshSheet();

      setLinkingBlock(null);
      setFeedbackMessage(`Linked ${ticketLabel} to "${linkingBlock.title}".`);
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to link existing ticket.';
      setLinkModalError(errMsg);
      setActionError(errMsg);
    } finally {
      setIsLinkingTicket(false);
    }
  };

  const filteredLinkableTickets = existingTickets.filter((t) => {
    const status = String(t.status || '').toLowerCase();
    if (status === 'closed' || status === 'done' || status === 'archived') {
      return false;
    }
    const q = linkSearch.trim().toLowerCase();
    if (!q) return true;
    const label = `${t.wo_number || ''} ticket #${t.id} ${t.id} ${t.title || ''} ${t.building_name || t.buildingName || ''} ${t.unit_number || t.unitNumber || ''}`.toLowerCase();
    return label.includes(q);
  });

  const openEditTimeModal = (block: RunSheetBlock) => {
    setEditingTimeBlock(block);
    setEditMinutesInput(
      block.actual_minutes !== null && block.actual_minutes !== undefined
        ? String(block.actual_minutes)
        : ''
    );
    setEditTimeError(null);
    setActionError(null);
  };

  const handleSaveEditTime = async () => {
    if (!activeRunSheet || !editingTimeBlock) return;
    const trimmed = editMinutesInput.trim();
    let nextMinutes: number | null = null;
    if (trimmed !== '') {
      if (!/^\d+$/.test(trimmed)) {
        setEditTimeError('Enter a whole number of minutes between 0 and 1440, or leave blank to clear.');
        return;
      }
      const parsed = Number(trimmed);
      if (parsed < 0 || parsed > 1440) {
        setEditTimeError('Minutes must be between 0 and 1440.');
        return;
      }
      nextMinutes = parsed;
    }

    setIsSavingTime(true);
    setEditTimeError(null);
    setActionError(null);
    try {
      await apiClient.updateRunSheetBlock(activeRunSheet.id, editingTimeBlock.id, {
        actual_minutes: nextMinutes,
        reason: 'Edited in Day Plan',
      });
      await refreshSheet();
      const targetTitle = editingTimeBlock.title;
      setEditingTimeBlock(null);
      setFeedbackMessage(`Updated actual minutes for "${targetTitle}".`);
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err: unknown) {
      const timeErrMsg = err instanceof Error ? err.message : 'Failed to update actual minutes.';
      setEditTimeError(timeErrMsg);
      setActionError(timeErrMsg);
    } finally {
      setIsSavingTime(false);
    }
  };

  const handleConfirmRemoveBlock = async () => {
    if (!activeRunSheet || !removingBlock) return;
    const targetBlock = removingBlock;
    setIsRemoving(true);
    setActionError(null);

    try {
      await apiClient.deleteRunSheetBlock(activeRunSheet.id, targetBlock.id);
      await refreshSheet();

      setRemovingBlock(null);
      setFeedbackMessage(`Job removed from Day Plan`);
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to remove job from Day Plan';
      setActionError(msg);
      setRemovingBlock(null);
    } finally {
      setIsRemoving(false);
    }
  };

  const isEmptyShell = !!(activeRunSheet && (!activeRunSheet.blocks || activeRunSheet.blocks.length === 0));
  const hasBlocks = !!(activeRunSheet && activeRunSheet.blocks && activeRunSheet.blocks.length > 0);
  const blockCount = activeRunSheet?.blocks?.length || 0;

  const handleConfirmClearPlan = async () => {
    if (!activeRunSheet || !activeRunSheet.blocks || activeRunSheet.blocks.length === 0) return;
    setIsClearingPlan(true);
    setActionError(null);

    try {
      const runSheetId = activeRunSheet.id;
      // Delete all blocks sequentially
      for (const block of activeRunSheet.blocks) {
        await apiClient.deleteRunSheetBlock(runSheetId, block.id);
      }

      await refreshSheet();

      setShowClearPlanModal(false);
      setFeedbackMessage(`Cleared all jobs from ${currentDate} plan`);
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to clear day plan';
      setActionError(msg);
      setShowClearPlanModal(false);
    } finally {
      setIsClearingPlan(false);
    }
  };

  const handleConfirmDeleteShell = async () => {
    if (!activeRunSheet || !isEmptyShell) return;
    setIsDeletingShell(true);
    setActionError(null);

    try {
      await apiClient.deleteRunSheet(activeRunSheet.id);
      const cacheKey = `runsheet_${currentDate}`;
      await appCache.set(cacheKey, null);
      setActiveRunSheet(null);
      setShowDeleteShellModal(false);
      setFeedbackMessage('Empty day plan deleted');
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete empty day plan';
      setActionError(msg);
      setShowDeleteShellModal(false);
    } finally {
      setIsDeletingShell(false);
    }
  };

  const getGateBadge = (gate?: string) => {
    switch (gate) {
      case 'green':
        return (
          <span className="px-2 py-0.5 text-xs font-bold rounded-lg bg-emerald-500 text-white flex items-center gap-1 shadow-xs">
            <span aria-hidden="true" className="material-symbols-outlined text-[13px]">check_circle</span>
            CLEARED
          </span>
        );
      case 'red':
        return (
          <span className="px-2 py-0.5 text-xs font-bold rounded-lg bg-brand-red text-white flex items-center gap-1 shadow-xs animate-pulse">
            <span aria-hidden="true" className="material-symbols-outlined text-[13px]">gavel</span>
            OVERDUE / BLOCKED
          </span>
        );
      case 'amber':
      default:
        return (
          <span className="px-2 py-0.5 text-xs font-bold rounded-lg bg-amber-500 text-white flex items-center gap-1 shadow-xs">
            <span aria-hidden="true" className="material-symbols-outlined text-[13px]">timer</span>
            PENDING 24H
          </span>
        );
    }
  };

  const rollup = activeRunSheet?.rollup;

  return (
    <div className="pb-safe pb-24 max-w-xl mx-auto px-4 py-4 space-y-4 animate-fadeIn">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 text-brand-black dark:text-white"
             aria-label="Back">
              <span aria-hidden="true" className="material-symbols-outlined">arrow_back</span>
            </button>
          )}
          <div className="border-l-4 border-primary pl-2.5 py-0.5">
            <h1 className="text-xl font-extrabold text-brand-black dark:text-white flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-primary text-2xl">schedule</span>
              Day Plan
            </h1>
            <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
              Route order & legal entry gates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasBlocks && (
            <Button
              variant="danger"
              onClick={() => setShowClearPlanModal(true)}
              className="py-2 px-3 text-xs shadow-xs shrink-0 flex items-center gap-1 min-h-[44px]"
              icon="clear_all"
            >
              Clear Plan
            </Button>
          )}
          {isEmptyShell && (
            <Button
              variant="danger"
              onClick={() => setShowDeleteShellModal(true)}
              className="py-2 px-3 text-xs shadow-xs shrink-0 flex items-center gap-1 min-h-[44px]"
              icon="delete"
            >
              Delete Plan
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => setIsBatchBuilderOpen(true)}
            className="py-2 px-3 text-xs shadow-md shrink-0 flex items-center gap-1 min-h-[44px]"
            icon="alt_route"
          >
            Plan Day
          </Button>
        </div>
      </div>

      {/* Date Navigation Strip */}
      <div className="p-3 bg-white dark:bg-card-dark rounded-2xl border border-gray-100 dark:border-gray-800 flex items-center justify-between shadow-xs relative">
        <button
          onClick={() => changeDate(-1)}
          aria-label="Previous day"
          className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 shrink-0"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">chevron_left</span>
        </button>

        <button
          type="button"
          onClick={handleOpenDatePicker}
          aria-label="Choose date"
          className="text-center group px-3 py-1 -my-1 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/60 active:scale-95 transition-all flex flex-col items-center cursor-pointer min-h-[44px] justify-center"
        >
          <span className="text-xs uppercase font-bold text-gray-400 group-hover:text-primary transition-colors block">
            {new Date(currentDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' })}
          </span>
          <span className="text-sm font-extrabold text-brand-black dark:text-white font-mono flex items-center gap-1.5 group-hover:text-primary transition-colors">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-gray-400 group-hover:text-primary transition-colors">
              calendar_month
            </span>
            {currentDate}
          </span>
        </button>

        {/* Hidden native date input for OS date picker */}
        <input
          ref={datePickerInputRef}
          type="date"
          value={currentDate}
          onChange={(e) => {
            if (e.target.value) {
              setCurrentDate(e.target.value);
            }
          }}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />

        <button
          onClick={() => changeDate(1)}
          aria-label="Next day"
          className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 shrink-0"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-sm">chevron_right</span>
        </button>
      </div>

      {/* Rollup Summary Card */}
      {rollup && (
        <div className="p-3.5 bg-primary/5 dark:bg-card-dark border border-primary/20 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-brand-black dark:text-white">
              {rollup.completed_blocks} of {rollup.total_blocks} blocks completed ({rollup.progress_percentage}%)
            </span>
            <span className="font-mono text-gray-500 font-bold">
              Est: {rollup.total_estimated_minutes}m
              {rollup.total_actual_minutes > 0 ? ` | Act: ${rollup.total_actual_minutes}m` : ''}
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${rollup.progress_percentage}%` }}
            ></div>
          </div>

          {/* Alert Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
            {rollup.red_gate_count > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-red-100 text-brand-red font-bold flex items-center gap-1 border border-red-200">
                <span aria-hidden="true" className="material-symbols-outlined text-xs">gavel</span>
                {rollup.red_gate_count} Overdue
              </span>
            )}
            {rollup.amber_gate_count > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-bold flex items-center gap-1 border border-amber-200">
                <span aria-hidden="true" className="material-symbols-outlined text-xs">timer</span>
                {rollup.amber_gate_count} Pending
              </span>
            )}
            {rollup.exceeds_capacity_count > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white font-bold flex items-center gap-1">
                <span aria-hidden="true" className="material-symbols-outlined text-xs">warning</span>
                {rollup.exceeds_capacity_count} Overload
              </span>
            )}
          </div>
        </div>
      )}

      {/* Subtle background updated indicator */}
      {isUpdated && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-full shadow-lg animate-fadeIn flex items-center gap-1.5 pointer-events-none">
          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">check_circle</span>
          <span>Day Plan updated</span>
        </div>
      )}

      {/* Confirmation feedback toast */}
      {feedbackMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-full shadow-lg animate-fadeIn flex items-center gap-1.5 pointer-events-none">
          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">check</span>
          <span>{feedbackMessage}</span>
        </div>
      )}

      {/* Error alert banner */}
      {(error || actionError) && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-2xl text-xs text-brand-red font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true" className="material-symbols-outlined text-base">error</span>
            <span>{error || actionError}</span>
          </div>
          <button
            onClick={() => setActionError(null)}
            className="text-gray-400 hover:text-brand-red text-sm font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Blocks List */}
      <PullToRefresh onRefresh={refreshSheet}>
        {loading && !activeRunSheet ? (
          <LoadingState message="Loading day-plan route blocks..." tone="muted" />
        ) : !activeRunSheet || !activeRunSheet.blocks || activeRunSheet.blocks.length === 0 ? (
          <EmptyState
            icon="event_busy"
            title={<>No day plan scheduled for {currentDate}</>}
            subtitle="Plan a daily route from open tickets grouped by site."
            subtitleClassName="text-xs text-text-sub-light dark:text-text-sub-dark max-w-sm mx-auto"
            spacing="normal"
            action={
              <Button
                variant="primary"
                onClick={() => setIsBatchBuilderOpen(true)}
                className="py-2.5 px-4 text-xs mx-auto shadow-sm"
                icon="alt_route"
              >
                Plan Day
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
          {activeRunSheet.blocks.map((block) => {
            const isCompleted = block.status === 'completed';
            const exceedsCarry = !!block.exceeds_carry_capacity;
            const gate = block.notice_gate_status || 'green';

            return (
              <div key={block.id} className="space-y-1">
                {/* Site Transition Indicator */}
                {block.is_site_transition && (
                  <div className="px-3 py-1 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 my-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-[15px]">directions_bike</span>
                    Travel transit to {block.building_name} (+{block.travel_buffer_before_minutes || 20}m buffer)
                  </div>
                )}

                {/* Block Card */}
                <div
                  className={`rounded-2xl p-4 border transition-all shadow-xs ${
                    isCompleted
                      ? 'bg-emerald-500/15 dark:bg-emerald-950/60 border-2 border-emerald-500 dark:border-emerald-400'
                      : exceedsCarry
                      ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                      : 'bg-white dark:bg-card-dark border-gray-100 dark:border-gray-800'
                  }`}
                >
                  {/* Row 1: Time Window + Order + Notice Gate Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {block.sort_order}
                      </span>
                      <span className="font-mono text-xs font-bold text-primary">
                        {block.start_time ? `${block.start_time} - ${block.end_time || ''}` : 'Time Pending'}
                      </span>
                      <span className="text-xs text-gray-400">• {block.estimated_minutes} min est.</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Work Exposure Chip */}
                      {block.work_exposure === 'exterior_ladder' ? (
                        <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                          <span aria-hidden="true" className="material-symbols-outlined text-[12px]">stairs</span>
                          Ladder
                        </span>
                      ) : block.work_exposure === 'exterior' ? (
                        <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300 dark:border-sky-800 flex items-center gap-1">
                          <span aria-hidden="true" className="material-symbols-outlined text-[12px]">wb_sunny</span>
                          Exterior
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-xs font-semibold rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                          <span aria-hidden="true" className="material-symbols-outlined text-[12px]">roofing</span>
                          Indoor
                        </span>
                      )}

                      {/* Rain Badge: ONLY when exterior or ladder AND rain expected */}
                      {(block.work_exposure === 'exterior' || block.work_exposure === 'exterior_ladder') && block.rain_expected && (
                        <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-blue-500 text-white flex items-center gap-1 shadow-sm">
                          <span>🌧️</span>
                          Rain Expected
                        </span>
                      )}

                      {getGateBadge(gate)}
                    </div>
                  </div>

                  {/* Row 2: Title & Ticket Link */}
                  <div className="mt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {block.ticket_id ? (
                        <button
                          onClick={() => onOpenTicket?.(String(block.ticket_id))}
                          title={block.wo_number ? `Open ${block.wo_number}` : 'No Yardi WO number assigned'}
                          aria-label={block.wo_number ? `Open ${block.wo_number}` : `Ticket #${block.ticket_id} — No Yardi WO number assigned`}
                          className={`px-2 py-0.5 text-xs font-mono font-bold rounded-lg border flex items-center gap-1 shrink-0 ${
                            block.wo_number
                              ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
                              : 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800'
                          }`}
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[12px]">link</span>
                          {block.wo_number || `Ticket #${block.ticket_id}`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openLinkTicketModal(block)}
                          className="px-2 py-0.5 text-xs font-mono font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-primary/10 hover:text-primary hover:border-primary/30 flex items-center gap-1 shrink-0"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[12px]">add_link</span>
                          Link ticket
                        </button>
                      )}
                      <h3 className="text-sm font-bold text-brand-black dark:text-white truncate flex-1 min-w-[140px]">
                        {block.title}
                      </h3>
                    </div>

                    {/* Site Location */}
                    <div className="mt-1 flex items-center gap-1 text-xs text-text-sub-light dark:text-text-sub-dark">
                      <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-gray-400">location_on</span>
                      <span className="font-semibold text-brand-black dark:text-white">
                        {block.building_name || 'Site'}
                      </span>
                      {block.unit_number && <span>• Unit {block.unit_number}</span>}
                    </div>
                  </div>

                  {/* E-Bike Carry Capacity Alert Flag */}
                  {exceedsCarry && (
                    <div className="mt-2.5 p-2.5 bg-amber-500/10 border border-amber-400/40 rounded-xl text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-lg">warning</span>
                        <span className="uppercase text-xs tracking-wide">
                          {block.carry_warning || 'exceeds carry capacity — split or reschedule'}
                        </span>
                      </div>
                      <p className="text-xs text-amber-800 dark:text-amber-300 pl-6">
                        {block.carry_reason || 'Requires Ladder + Drain Auger + Parts on e-bike. Exceeds single-trip cargo allowance.'}
                      </p>
                    </div>
                  )}

                  {/* Tools and Parts Pills */}
                  <div className="mt-2.5 flex flex-wrap gap-1 text-xs">
                    {block.required_tools_list?.map((t, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium inline-flex items-center"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[13px] mr-1 text-gray-500">build</span>
                        {t}
                      </span>
                    ))}
                    {block.required_parts_list?.map((p, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary font-medium inline-flex items-center"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[13px] mr-1 text-primary">inventory_2</span>
                        {p}
                      </span>
                    ))}
                  </div>

                  {/* Footer / Actions */}
                  <div className={`mt-3 pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 ${
                    isCompleted ? 'border-emerald-500/30 dark:border-emerald-500/40' : 'border-gray-100 dark:border-gray-800'
                  }`}>
                    {isCompleted ? (
                      <div className="flex items-center gap-2 text-xs min-w-0">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 shadow-2xs shrink-0 whitespace-nowrap">
                          <span aria-hidden="true" className="material-symbols-outlined text-sm">done_all</span>
                          <ExplainableTerm term="completed">Completed</ExplainableTerm>
                        </span>
                        <span className="font-mono font-bold text-emerald-950 dark:text-emerald-100 whitespace-nowrap">
                          Est: {block.estimated_minutes}m
                          {block.actual_minutes && block.actual_minutes > 0 ? ` | Act: ${block.actual_minutes}m` : ''}
                          {block.variance_minutes !== null && (
                            <span
                              className={`ml-1 font-bold ${
                                block.variance_minutes > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              ({block.variance_minutes > 0 ? `+${block.variance_minutes}m` : `${block.variance_minutes}m`})
                            </span>
                          )}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-gray-400">
                        Status: <span className="uppercase font-semibold text-gray-500">
                          <ExplainableTerm term={block.status}>{block.status}</ExplainableTerm>
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto">
                      {/* Remove block button (one per job/block, asks confirmation) */}
                      <button
                        onClick={() => setRemovingBlock(block)}
                        className="py-1.5 px-3 min-h-[44px] text-xs font-bold text-brand-red hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-all"
                        title="Remove this job from the Day Plan"
                        aria-label={`Remove ${block.title} from Day Plan`}
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">delete</span>
                        Remove
                      </button>

                      {isCompleted && (
                        <button
                          type="button"
                          onClick={() => openEditTimeModal(block)}
                          className="py-1.5 px-3 min-h-[44px] text-xs font-bold bg-gray-100 dark:bg-card-dark text-text-main-light dark:text-text-main-dark border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-200 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-all"
                          title="Edit actual minutes"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-sm text-primary">schedule</span>
                          Edit time
                        </button>
                      )}
                      {!isCompleted && onOpenQuickLog && (
                        <button
                          onClick={() => onOpenQuickLog(block)}
                          className="py-1.5 px-3 min-h-[44px] text-xs font-bold bg-gray-100 dark:bg-card-dark text-text-main-light dark:text-text-main-dark border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-200 dark:hover:bg-neutral-800 flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-all"
                          title="Open quick field logging session (<60s)"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-sm text-primary">bolt</span>
                          Quick Log
                        </button>
                      )}
                      {!isCompleted && (
                        <button
                          onClick={() => setClosingBlock(block)}
                          className="py-1.5 px-3 min-h-[44px] text-xs font-bold bg-primary text-white rounded-xl shadow-xs hover:bg-primary/90 flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-all"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-sm">check_circle</span>
                          Close Block
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </PullToRefresh>

      {/* Past Days History */}
      <section className="px-4 pb-6 pt-2 max-w-2xl mx-auto space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-brand-black dark:text-white uppercase tracking-wider">
            Past days
          </h2>
          <button
            type="button"
            onClick={loadPastSheets}
            disabled={loadingPastSheets}
            className="h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-neutral-800 disabled:opacity-50"
          >
            {loadingPastSheets ? 'Loading...' : pastSheets === null ? 'Load past days' : 'Refresh'}
          </button>
        </div>

        {pastSheetsError && (
          <p role="alert" className="text-xs font-semibold text-brand-red">
            {pastSheetsError}
          </p>
        )}

        {pastSheets !== null && (
          pastSheets.length === 0 ? (
            <div className="p-4 text-center rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-xs text-gray-400">
              No day plans yet.
            </div>
          ) : (
            <div className="space-y-2">
              {pastSheets.map((sheet) => {
                const total = sheet.blocks_count ?? 0;
                const completed = sheet.completed_blocks_count ?? 0;
                const skipped = sheet.skipped_blocks_count ?? 0;
                return (
                  <button
                    key={sheet.id}
                    type="button"
                    onClick={() => {
                      if (sheet.run_date) {
                        setCurrentDate(sheet.run_date);
                        window.scrollTo(0, 0);
                      }
                    }}
                    className="w-full text-left bg-white dark:bg-card-dark rounded-2xl p-3.5 border border-gray-100 dark:border-gray-800 shadow-xs hover:border-primary/40 transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-primary">
                          {sheet.run_date}
                        </span>
                        <span className="text-sm font-semibold text-brand-black dark:text-white truncate">
                          {sheet.title || `Day Plan - ${sheet.run_date}`}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-xs text-gray-600 dark:text-gray-300">
                      <span className="font-semibold">
                        {completed} / {total} completed
                      </span>
                      <span className="block text-gray-400">
                        {skipped} skipped
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        )}
      </section>

      {/* Batch Builder Modal */}
      {isBatchBuilderOpen && (
        <BatchBuilderModal
          defaultRunDate={currentDate}
          onClose={() => setIsBatchBuilderOpen(false)}
          onSuccess={(sheet) => {
            setIsBatchBuilderOpen(false);
            setActiveRunSheet(sheet);
            if (sheet.run_date) {
              setCurrentDate(sheet.run_date);
            }
          }}
        />
      )}

      {/* Close Block Modal */}
      {closingBlock && activeRunSheet && (
        <CloseBlockModal
          runSheetId={activeRunSheet.id}
          block={closingBlock}
          onClose={() => setClosingBlock(null)}
          onSuccess={handleBlockUpdated}
        />
      )}

      {/* Clear Whole Plan Confirmation Modal */}
      {showClearPlanModal && hasBlocks && (
        <Modal title="Clear Plan" onClose={() => !isClearingPlan && setShowClearPlanModal(false)} className="max-w-sm">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-brand-red mb-1">
              <span aria-hidden="true" className="material-symbols-outlined text-[32px]">clear_all</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-brand-black dark:text-white">
                Clear all jobs from plan?
              </h3>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-2">
                This will remove all <span className="font-bold text-brand-black dark:text-white">{blockCount} job{blockCount === 1 ? '' : 's'}</span> from the Day Plan for <span className="font-mono font-bold text-brand-black dark:text-white">{currentDate}</span>.
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                The tickets themselves are untouched — they will remain open and selectable for future plans. Any work logged stays recorded on the tickets.
              </p>
            </div>
            <div className="flex gap-3 w-full mt-2">
              <Button
                onClick={() => setShowClearPlanModal(false)}
                variant="secondary"
                disabled={isClearingPlan}
                fullWidth
                className="min-h-[44px]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmClearPlan}
                variant="danger"
                disabled={isClearingPlan}
                fullWidth
                className="min-h-[44px]"
              >
                {isClearingPlan ? 'Clearing...' : 'Clear All Jobs'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Empty Shell Confirmation Modal */}
      {showDeleteShellModal && isEmptyShell && (
        <Modal title="Delete Empty Plan" onClose={() => !isDeletingShell && setShowDeleteShellModal(false)} className="max-w-sm">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-brand-red mb-1">
              <span aria-hidden="true" className="material-symbols-outlined text-[32px]">delete</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-brand-black dark:text-white">
                Delete this empty plan?
              </h3>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-2">
                Empty plan shell for <span className="font-mono font-bold text-brand-black dark:text-white">{currentDate}</span> has no scheduled jobs or logged work.
              </p>
              <p className="text-xs text-gray-400 mt-2">
                No tickets, jobs, or corrections will be deleted.
              </p>
            </div>
            <div className="flex gap-3 w-full mt-2">
              <Button
                onClick={() => setShowDeleteShellModal(false)}
                variant="secondary"
                disabled={isDeletingShell}
                fullWidth
                className="min-h-[44px]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmDeleteShell}
                variant="danger"
                disabled={isDeletingShell}
                fullWidth
                className="min-h-[44px]"
              >
                {isDeletingShell ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Remove Block Confirmation Modal */}
      {removingBlock && (
        <Modal title="Remove Job from Day Plan" onClose={() => !isRemoving && setRemovingBlock(null)} className="max-w-sm">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-brand-red mb-1">
              <span aria-hidden="true" className="material-symbols-outlined text-[32px]">delete</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-brand-black dark:text-white">
                Remove this job from the Day Plan?
              </h3>
              <p className="text-xs text-text-sub-light dark:text-text-sub-dark mt-2">
                <span className="font-bold text-brand-black dark:text-white block mb-1">
                  {removingBlock.title}
                </span>
                {removingBlock.building_name}
                {removingBlock.unit_number ? ` • Unit ${removingBlock.unit_number}` : ''}
              </p>
              <p className="text-xs text-gray-400 mt-2">
                The underlying ticket will remain open and untouched.
              </p>
            </div>
            <div className="flex gap-3 w-full mt-2">
              <Button
                onClick={() => setRemovingBlock(null)}
                variant="secondary"
                disabled={isRemoving}
                fullWidth
                className="min-h-[44px]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmRemoveBlock}
                variant="danger"
                disabled={isRemoving}
                fullWidth
                className="min-h-[44px]"
              >
                {isRemoving ? 'Removing...' : 'Remove'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Link or Create Ticket Modal */}
      {linkingBlock && (
        <Modal
          title={linkingBlock.title || 'Link ticket'}
          onClose={() => !isLinkingTicket && setLinkingBlock(null)}
          className="max-w-md"
        >
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLinkMode('create')}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  linkMode === 'create'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700'
                }`}
              >
                Create ticket
              </button>
              <button
                type="button"
                onClick={() => setLinkMode('existing')}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  linkMode === 'existing'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700'
                }`}
              >
                Link existing
              </button>
            </div>

            {linkModalError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {linkModalError}
              </div>
            )}

            {linkMode === 'create' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    Ticket title
                  </label>
                  <input
                    type="text"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm text-brand-black dark:text-white"
                  />
                </div>
                <div className="text-xs text-text-sub-light dark:text-text-sub-dark">
                  Location: <span className="font-semibold text-brand-black dark:text-white">{linkingBlock.building_name || 'Site'}</span>
                  {linkingBlock.unit_number ? ` • Unit ${linkingBlock.unit_number}` : ''}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    WO number (optional)
                  </label>
                  <input
                    type="text"
                    value={linkWoNumber}
                    onChange={(e) => setLinkWoNumber(e.target.value)}
                    placeholder="Leave blank if no Yardi WO yet"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm text-brand-black dark:text-white"
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <Button
                    onClick={() => setLinkingBlock(null)}
                    variant="secondary"
                    disabled={isLinkingTicket}
                    fullWidth
                    className="min-h-[44px]"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCreateAndLinkTicket}
                    variant="primary"
                    disabled={isLinkingTicket}
                    fullWidth
                    className="min-h-[44px]"
                  >
                    {isLinkingTicket ? 'Creating...' : 'Create & link'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  value={linkSearch}
                  onChange={(e) => setLinkSearch(e.target.value)}
                  placeholder="Search by WO, Ticket #, title, building, unit..."
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm text-brand-black dark:text-white"
                />
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {loadingExistingTickets ? (
                    <p className="text-xs text-gray-500 text-center py-4">Loading tickets...</p>
                  ) : filteredLinkableTickets.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-4">No matching open tickets.</p>
                  ) : (
                    filteredLinkableTickets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={isLinkingTicket}
                        onClick={() => handleLinkExistingTicket(t)}
                        className="w-full min-h-[44px] text-left p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-primary/40 hover:bg-primary/5 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-primary shrink-0">
                            {t.wo_number || `Ticket #${t.id}`}
                          </span>
                          <span className="text-xs font-semibold text-brand-black dark:text-white truncate">
                            {t.title}
                          </span>
                        </div>
                        <div className="text-xs text-text-sub-light dark:text-text-sub-dark mt-0.5 truncate">
                          {t.building_name || t.buildingName || 'Site'}
                          {(t.unit_number || t.unitNumber) ? ` • Unit ${t.unit_number || t.unitNumber}` : ''}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Edit Actual Minutes Modal */}
      {editingTimeBlock && (
        <Modal
          title={editingTimeBlock.title || 'Edit actual minutes'}
          onClose={() => !isSavingTime && setEditingTimeBlock(null)}
          className="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-text-sub-light dark:text-text-sub-dark">
              Estimated: <span className="font-mono font-bold text-brand-black dark:text-white">{editingTimeBlock.estimated_minutes}m</span>
            </p>
            {editTimeError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {editTimeError}
              </div>
            )}
            <div>
              <label htmlFor="edit-actual-minutes" className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                Actual minutes (0–1440, blank to clear)
              </label>
              <input
                id="edit-actual-minutes"
                type="number"
                inputMode="numeric"
                min={0}
                max={1440}
                step={5}
                value={editMinutesInput}
                onChange={(e) => setEditMinutesInput(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm font-mono text-brand-black dark:text-white"
              />
            </div>
            <div className="flex gap-3 pt-1">
              <Button
                onClick={() => setEditingTimeBlock(null)}
                variant="secondary"
                disabled={isSavingTime}
                fullWidth
                className="min-h-[44px]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveEditTime}
                variant="primary"
                disabled={isSavingTime}
                fullWidth
                className="min-h-[44px]"
              >
                {isSavingTime ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

