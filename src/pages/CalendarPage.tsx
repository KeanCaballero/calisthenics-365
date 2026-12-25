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
import { Badge, Card, SectionHeader } from '../components/UiPrimitives';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const overrides = useScheduleOverrides();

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

  if (!profile) return null;

  const templates = getAdaptedTemplates(profile.availableEquipment);
  const selectedTemplate = getScheduledTemplateForDate(selectedDate, profile, overrides);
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

  const handleReschedule = async (templateId: string) => {
    await db.scheduleOverrides.put({
      id: `ovr-${selectedDate}`,
      date: selectedDate,
      templateId,
      reason: 'Rescheduled in Calendar',
      createdAt: new Date().toISOString(),
    });
  };

  const handleClearOverride = async () => {
    if (selectedOverride) {
      await db.scheduleOverrides.delete(selectedOverride.id);
    }
  };

  return (
    <div className="space-y-6 panel-enter">
      <SectionHeader
        title="Calendar & Daily Planner"
        subtitle="View completed, upcoming, cardio, rest, and missed sessions. Reschedule any day cleanly—missed workouts are never doubled up onto the next day."
      />

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Monthly Calendar Grid */}
        <Card className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#F3F4F6] flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#A3E635]" />
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="pressable p-2 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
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
                className="pressable px-3 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-xs font-medium text-[#E5E7EB]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="pressable p-2 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-[#9CA3AF]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map(({ date, inMonth }) => {
              const tpl = getScheduledTemplateForDate(date, profile, overrides);
              const done = (completedByDate.get(date)?.length ?? 0) > 0;
              const isToday = date === todayStr;
              const isSelected = date === selectedDate;
              const isPast = date < todayStr && date >= profile.programStartDate;
              const isMissed =
                isPast && !done && (tpl.type === 'strength' || tpl.type === 'cardio');

              const shortTag =
                tpl.id === 'workout-a'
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
                  className={`pressable min-h-[64px] rounded-xl p-2 text-left border flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-[#A3E635] bg-[#A3E635]/12'
                      : isToday
                        ? 'border-[#A3E635]/45 bg-[#1D2129]'
                        : 'border-[#242830] bg-[#14161A] hover:border-[#353B47]'
                  } ${!inMonth ? 'opacity-40' : ''}`}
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
                        ? 'bg-[#A3E635]/20 text-[#BEF264]'
                        : isMissed
                          ? 'bg-rose-500/15 text-rose-300'
                          : tpl.type === 'strength'
                            ? 'bg-[#232730] text-[#E5E7EB]'
                            : tpl.type === 'cardio'
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'bg-[#1D2026] text-[#9CA3AF]'
                    }`}
                  >
                    {shortTag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#242830] text-[11px] text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A3E635]" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3A404D]" /> Planned Strength (A/B)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Cardio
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
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A3E635]">
                {selectedDate === todayStr ? 'Today' : formatShortDate(selectedDate)}
              </p>
              {selectedOverride && (
                <button
                  type="button"
                  onClick={handleClearOverride}
                  className="inline-flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset default
                </button>
              )}
            </div>
            <h3 className="text-xl font-bold text-[#F3F4F6] mt-1">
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
              className="pressable w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm py-2.5"
            >
              <Play className="w-4 h-4 fill-current" /> Start This Session
            </button>
          )}

          <div className="pt-3 border-t border-[#242830] space-y-2">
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
                    onClick={() => handleReschedule(tpl.id)}
                    className={`pressable w-full text-left rounded-xl px-3 py-2.5 border text-xs flex items-center justify-between ${
                      active
                        ? 'bg-[#A3E635]/12 border-[#A3E635]/40 text-[#BEF264] font-semibold'
                        : 'bg-[#14161A] border-[#242830] text-[#D1D5DB] hover:border-[#3A404D]'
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
