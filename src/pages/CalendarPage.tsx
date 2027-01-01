import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
} from 'lucide-react';
import { getAdaptedTemplates } from '../data/program';
import { db } from '../db/database';
import {
  useActivePlanSetup,
  useCustomWorkouts,
  useProfile,
  useScheduleOverrides,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { getScheduledTemplateForDate } from '../services/metrics';
import {
  formatShortDate,
  getLocalDateString,
  getMonthGridDates,
} from '../utils/dates';
import { useToast } from '../components/ToastProvider';
import { Badge, Card, PageSkeleton, SectionHeader } from '../components/UiPrimitives';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const overrides = useScheduleOverrides();
  const customWorkouts = useCustomWorkouts();
  const activePlan = useActivePlanSetup(profile?.activePlanId);

  const todayStr = getLocalDateString();
  const todayDate = new Date();
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const completedByDate = useMemo(() => {
    const map = new Map<string, typeof sessions>();
    for (const s of sessions) {
      if (s.status !== 'completed') continue;
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [sessions]);

  const cells = useMemo(
    () => getMonthGridDates(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  if (!profile) return <PageSkeleton />;

  const templates = [
    ...getAdaptedTemplates(
      profile.availableEquipment,
      profile.intensityLevel ?? 'moderate'
    ),
    ...customWorkouts,
  ];
  const selectedTemplate = getScheduledTemplateForDate(
    selectedDate,
    profile,
    overrides,
    customWorkouts,
    activePlan
  );
  const selectedCompleted = completedByDate.get(selectedDate) ?? [];
  const selectedOverride = overrides.find((o) => o.date === selectedDate);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleReschedule = async (templateId: string, templateName: string) => {
    const prevOverride = selectedOverride;
    const overrideId = `ovr-${selectedDate}`;
    await db.scheduleOverrides.put({
      id: overrideId,
      date: selectedDate,
      templateId,
      reason: 'Rescheduled in Calendar',
      createdAt: new Date().toISOString(),
    });
    showToast({
      message: `${formatShortDate(selectedDate)} set to ${templateName}`,
      tone: 'lime',
      actionLabel: 'Undo',
      onAction: () => {
        if (prevOverride) {
          void db.scheduleOverrides.put(prevOverride);
        } else {
          void db.scheduleOverrides.delete(overrideId);
        }
      },
    });
  };

  const handleClearOverride = async () => {
    if (selectedOverride) {
      await db.scheduleOverrides.delete(selectedOverride.id);
      showToast({
        message: `Reset ${formatShortDate(selectedDate)} to default schedule`,
        tone: 'neutral',
      });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Calendar & Daily Planner"
        subtitle="View completed, upcoming, cardio, rest, and missed sessions. Reschedule any day cleanly—missed workouts are never doubled up onto the next day."
      />

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Monthly Calendar Grid */}
        <Card className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#A3E635]" />
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewYear(todayDate.getFullYear());
                  setViewMonth(todayDate.getMonth());
                  setSelectedDate(todayStr);
                }}
                className="pressable min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-xs font-semibold text-[#E5E7EB]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map(({ date, inMonth }) => {
              const tpl = getScheduledTemplateForDate(
                date,
                profile,
                overrides,
                customWorkouts,
                activePlan
              );
              const done = (completedByDate.get(date)?.length ?? 0) > 0;
              const isToday = date === todayStr;
              const isSelected = date === selectedDate;
              const isPast = date < todayStr && date >= profile.programStartDate;
              const isMissed =
                isPast && !done && (tpl.type === 'strength' || tpl.type === 'cardio');

              const shortTag =
                tpl.isCustom
                  ? 'AI'
                  : tpl.id === 'workout-a'
                    ? 'A'
                    : tpl.id === 'workout-b'
                      ? 'B'
                      : tpl.type === 'cardio'
                        ? 'Walk'
                        : tpl.type === 'recovery'
                          ? 'Rec'
                          : 'Rest';

              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`pressable min-h-[64px] rounded-xl p-2 text-left border flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#A3E635] bg-[#A3E635]/12'
                      : isToday
                        ? 'border-[#A3E635]/45 bg-[#191D25]'
                        : 'border-[#212630] bg-[#101216] hover:border-[#373E4D]'
                  } ${!inMonth ? 'opacity-35' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isToday ? 'text-[#A3E635] font-bold' : 'text-[#D1D5DB]'
                      }`}
                    >
                      {Number(date.slice(8))}
                    </span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#A3E635]" />}
                  </div>

                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded w-fit ${
                      done
                        ? 'bg-[#213600] text-[#D4FF94]'
                        : isMissed
                          ? 'bg-rose-500/15 text-rose-300'
                          : tpl.type === 'strength'
                            ? 'bg-[#16191E] text-white'
                            : tpl.type === 'cardio'
                              ? 'bg-[#1C2115] text-[#C4F970]'
                              : 'bg-[#121418] text-[#A5A5AA]'
                    }`}
                  >
                    {shortTag}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#262930] text-[11px] text-[#A5A5AA]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#9FE823]" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4A4E57]" /> Planned Strength (A/B)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C4F970]" /> Cardio
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" /> Missed
            </span>
          </div>
        </Card>

        {/* Selected Day Details & Reschedule */}
        <Card className="lg:col-span-4 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#A3E635]">
                {selectedDate === todayStr ? 'Today' : formatShortDate(selectedDate)}
              </p>
              {selectedOverride && (
                <button
                  type="button"
                  onClick={handleClearOverride}
                  className="pressable inline-flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset default
                </button>
              )}
            </div>
            <h3 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6] mt-1">
              {selectedTemplate.name}
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-1">{selectedTemplate.subtitle}</p>
          </div>

          {selectedCompleted.length > 0 && (
            <div className="rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/25 p-3 space-y-1">
              <p className="text-xs font-semibold text-[#BEF264]">
                Completed on this day:
              </p>
              {selectedCompleted.map((s) => (
                <p key={s.id} className="text-xs text-[#E5E7EB]">
                  ✓ {s.templateName}
                </p>
              ))}
            </div>
          )}

          {selectedTemplate.type !== 'rest' && (
            <button
              type="button"
              onClick={() => navigate(`/workouts?start=${selectedTemplate.id}`)}
              className="pressable btn-electric-lime w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full text-sm py-2.5"
            >
              <Play className="w-4 h-4 fill-current translate-x-[0.5px]" /> Start This Session
            </button>
          )}

          <div className="pt-3 border-t border-[#222731] space-y-2">
            <p className="text-xs font-semibold text-[#9CA3AF]">
              Reschedule {formatShortDate(selectedDate)} to:
            </p>
            <div className="space-y-1.5">
              {templates.map((tpl) => {
                const active = tpl.id === selectedTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleReschedule(tpl.id, tpl.name)}
                    className={`pressable w-full min-h-[44px] text-left rounded-xl px-3.5 py-2.5 border text-xs flex items-center justify-between ${
                      active
                        ? 'bg-[#A3E635]/12 border-[#A3E635]/40 text-[#BEF264] font-semibold'
                        : 'bg-[#101216] border-[#212630] text-[#D1D5DB] hover:border-[#373E4D]'
                    }`}
                  >
                    <span>{tpl.name}</span>
                    <Badge tone={active ? 'lime' : 'neutral'}>{tpl.type}</Badge>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
