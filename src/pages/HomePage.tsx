import { useEffect, useState, useMemo, useCallback } from 'react';
import { Plus, ArrowLeft, ArrowRight, CalendarDays, List, CalendarRange } from 'lucide-react';
import toast from 'react-hot-toast';
import { getTimesheets, deleteTimesheet } from '../api/timesheets';
import { fetchRefs, buildMaps, type LookupMaps } from '../api/reference';
import { TimesheetTable } from '../components/TimesheetTable';
import { CalendarView } from '../components/CalendarView';
import { WeekView } from '../components/WeekView';
import { CreateTimesheetModal } from '../components/CreateTimesheetModal';
import { EditTimesheetModal } from '../components/EditTimesheetModal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { todayDateStr, formatDuration, formatTime } from '../utils/time';
import { addDays, subDays, addWeeks, subWeeks, startOfWeek, parse, format, isSameDay, startOfMonth, addMonths, subMonths } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { useOutletContext } from 'react-router-dom';
import type { SidebarOutletContext, PresetSelection } from '../components/sidebar/sidebarTypes';
import type { Timesheet } from '../types';

interface OutletCtx extends SidebarOutletContext {
  selectedPreset?: PresetSelection | null;
  onClearSelectedPreset?: () => void;
  setAllTimesheetsForSidebar?: (timesheets: Timesheet[]) => void;
}

const TZ = 'Asia/Jakarta';
// Batches at or above this size require typing the entry count to confirm deletion.
const BULK_DELETE_CONFIRM_THRESHOLD = 5;

export function HomePage() {
  const outletCtx = useOutletContext<OutletCtx | null>();
  const [allTimesheets, setAllTimesheets] = useState<Timesheet[]>([]);
  const [lookups, setLookups] = useState<LookupMaps | null>(null);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(todayDateStr());
  const [createOpen, setCreateOpen] = useState(false);
  const [initialPreset, setInitialPreset] = useState<PresetSelection | null>(null);
  const [editTarget, setEditTarget] = useState<Timesheet | null>(null);
  const [view, setView] = useState<'day' | 'week' | 'month'>('day');

  useEffect(() => {
    if (outletCtx?.selectedPreset) {
      setInitialPreset(outletCtx.selectedPreset);
      setCreateOpen(true);
      outletCtx.onClearSelectedPreset?.();
    }
  }, [outletCtx?.selectedPreset]);

  const refetchTimesheets = useCallback(async () => {
    try {
      const data = await getTimesheets();
      setAllTimesheets(data);
      outletCtx?.setAllTimesheetsForSidebar?.(data);
    } catch {
      setAllTimesheets([]);
    }
  }, [outletCtx]);

  useEffect(() => {
    Promise.all([
      getTimesheets(),
      fetchRefs().then(buildMaps),
    ])
      .then(([data, maps]) => {
        setAllTimesheets(data);
        outletCtx?.setAllTimesheetsForSidebar?.(data);
        setLookups(maps);
      })
      .catch(() => setAllTimesheets([]))
      .finally(() => setLoading(false));
  }, []);

  const timesheets = useMemo(() => {
    const d = parse(date, 'yyyy-MM-dd', new Date());
    return allTimesheets.filter(t => isSameDay(toZonedTime(new Date(t.begin), TZ), d));
  }, [allTimesheets, date]);

  const prevDay = useCallback(() => {
    setDate(d => format(subDays(parse(d, 'yyyy-MM-dd', new Date()), 1), 'yyyy-MM-dd'));
  }, []);

  const nextDay = useCallback(() => {
    setDate(d => format(addDays(parse(d, 'yyyy-MM-dd', new Date()), 1), 'yyyy-MM-dd'));
  }, []);

  const prevMonth = useCallback(() => {
    setDate(d => format(startOfMonth(subMonths(parse(d, 'yyyy-MM-dd', new Date()), 1)), 'yyyy-MM-dd'));
  }, []);

  const nextMonth = useCallback(() => {
    setDate(d => format(startOfMonth(addMonths(parse(d, 'yyyy-MM-dd', new Date()), 1)), 'yyyy-MM-dd'));
  }, []);

  const prevWeek = useCallback(() => {
    setDate(d => format(subWeeks(parse(d, 'yyyy-MM-dd', new Date()), 1), 'yyyy-MM-dd'));
  }, []);

  const nextWeek = useCallback(() => {
    setDate(d => format(addWeeks(parse(d, 'yyyy-MM-dd', new Date()), 1), 'yyyy-MM-dd'));
  }, []);

  const displayDate = useMemo(() => {
    try {
      return format(parse(date, 'yyyy-MM-dd', new Date()), 'EEEE, dd MMM yyyy');
    } catch {
      return date;
    }
  }, [date]);

  const displayMonth = useMemo(() => {
    try {
      return format(parse(date, 'yyyy-MM-dd', new Date()), 'MMMM yyyy');
    } catch {
      return date;
    }
  }, [date]);

  const displayWeek = useMemo(() => {
    try {
      const d = parse(date, 'yyyy-MM-dd', new Date());
      const start = startOfWeek(d, { weekStartsOn: 1 });
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return `${format(start, 'dd MMM')} – ${format(end, 'dd MMM yyyy')}`;
    } catch {
      return date;
    }
  }, [date]);

  const handleDelete = useCallback(async (t: Timesheet) => {
    if (!window.confirm('Delete this timesheet entry?')) return;
    try {
      await deleteTimesheet(t.id);
      toast.success('Timesheet deleted');
      refetchTimesheets();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete timesheet');
    }
  }, [refetchTimesheets]);

  const handleDeleteMany = useCallback(async (list: Timesheet[]) => {
    if (list.length === 0) return;
    const noun = `timesheet entr${list.length === 1 ? 'y' : 'ies'}`;
    if (list.length >= BULK_DELETE_CONFIRM_THRESHOLD) {
      const answer = window.prompt(
        `This permanently deletes ${list.length} ${noun}. Type the number of entries to confirm.`,
      );
      if (answer?.trim() !== String(list.length)) return;
    } else if (!window.confirm(`Delete ${list.length} ${noun}?`)) {
      return;
    }

    const failed: string[] = [];
    for (const t of list) {
      try {
        await deleteTimesheet(t.id);
      } catch {
        failed.push(`${formatTime(t.begin)} · ${t.id}`);
      }
    }
    if (failed.length === 0) {
      toast.success(`${list.length} ${noun} deleted`);
    } else {
      toast.error(
        `${failed.length} of ${list.length} failed to delete:\n${failed.join('\n')}`,
        { duration: 8000 },
      );
    }
    refetchTimesheets();
  }, [refetchTimesheets]);

  const totalSeconds = useMemo(
    () => timesheets.reduce((sum, t) => sum + t.duration, 0),
    [timesheets],
  );

  const monthTotalSeconds = useMemo(() => {
    const d = parse(date, 'yyyy-MM-dd', new Date());
    const y = d.getFullYear(), m = d.getMonth();
    return allTimesheets
      .filter(t => { const td = toZonedTime(new Date(t.begin), TZ); return td.getFullYear() === y && td.getMonth() === m; })
      .reduce((sum, t) => sum + t.duration, 0);
  }, [allTimesheets, date]);

  // Press 'N' to open Add Activity (ignore when typing in inputs)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        setCreateOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-10 -mx-4 px-4 py-2 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            onClick={view === 'day' ? prevDay : view === 'week' ? prevWeek : prevMonth}
            variant="ghost" size="icon" className="h-8 w-8"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h2 className="flex-1 sm:flex-none text-base sm:text-lg font-semibold sm:min-w-[200px] text-center truncate">
            {view === 'day' ? displayDate : view === 'week' ? displayWeek : displayMonth}
          </h2>
          <Button
            onClick={view === 'day' ? nextDay : view === 'week' ? nextWeek : nextMonth}
            variant="ghost" size="icon" className="h-8 w-8"
          >
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center rounded-md border p-0.5 gap-0.5">
            <Button
              variant="ghost"
              size="sm"
              className={cn('h-7 gap-1.5 rounded-sm px-2.5 sm:px-4', view === 'day' ? 'bg-foreground text-background hover:bg-foreground/90' : 'text-muted-foreground')}
              onClick={() => setView('day')}
            >
              <List className="w-3.5 h-3.5" />
              Day
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('h-7 gap-1.5 rounded-sm px-2.5 sm:px-4', view === 'week' ? 'bg-foreground text-background hover:bg-foreground/90' : 'text-muted-foreground')}
              onClick={() => setView('week')}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              Week
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn('h-7 gap-1.5 rounded-sm px-2.5 sm:px-4', view === 'month' ? 'bg-foreground text-background hover:bg-foreground/90' : 'text-muted-foreground')}
              onClick={() => setView('month')}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Month
            </Button>
          </div>
          <Button size="sm" className="gap-1.5" onClick={() => { setInitialPreset(null); setCreateOpen(true); }}>
            <Plus className="w-4 h-4" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Activity</span>
            <kbd className="hidden sm:inline-flex items-center justify-center h-4 px-1 rounded border border-current/30 text-[10px] font-mono opacity-60 ml-0.5">N</kbd>
          </Button>
        </div>
      </div>

      {view === 'month' ? (
        <>
          <CalendarView
            allTimesheets={allTimesheets}
            date={date}
            onSelectDay={(d) => { setDate(d); setView('day'); }}
          />
          {monthTotalSeconds > 0 && (
            <div className="flex items-center justify-end text-sm text-muted-foreground">
              Month total: <span className="font-semibold text-foreground ml-1.5">{formatDuration(monthTotalSeconds)}</span>
            </div>
          )}
        </>
      ) : view === 'week' ? (
        <WeekView
          allTimesheets={allTimesheets}
          date={date}
          lookups={lookups}
          onSelectDay={(d) => { setDate(d); setView('day'); }}
          onEdit={setEditTarget}
        />
      ) : (
        <>
          <TimesheetTable
            timesheets={timesheets}
            lookups={lookups}
            loading={loading}
            onEdit={setEditTarget}
            onDelete={handleDelete}
            onDeleteMany={handleDeleteMany}
            onAdd={() => { setInitialPreset(null); setCreateOpen(true); }}
          />
          <div className="flex items-center justify-end text-sm text-muted-foreground">
            Total: <span className="font-semibold text-foreground ml-1.5">{formatDuration(totalSeconds)}</span>
          </div>
        </>
      )}

      <CreateTimesheetModal
        open={createOpen}
        date={date}
        initialPreset={initialPreset}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) setInitialPreset(null);
        }}
        lookups={lookups}
        onSubmitted={refetchTimesheets}
      />

      <EditTimesheetModal
        timesheet={editTarget}
        onOpenChange={(o) => { if (!o) setEditTarget(null); }}
        lookups={lookups}
        onSubmitted={refetchTimesheets}
      />
    </div>
  );
}
