import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { db } from '../db/database';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useAppData';
import {
  createBackupPayload,
  downloadJsonFile,
  importBackupPayload,
  validateBackupPayload,
} from '../services/backup';
import { calculateBmi, calculateProteinTarget } from '../services/metrics';
import type { BackupPayload, EquipmentItem, ExperienceLevel } from '../types';
import { formatShortDate } from '../utils/dates';
import {
  getVoiceCoachEnabled,
  setVoiceCoachEnabled,
  speakCoach,
} from '../utils/voiceCoach';
import { CloudSyncCard } from '../components/CloudSyncCard';
import { HoldToConfirmButton, SquashToggle } from '../components/MicroInteractions';
import { VoiceCoachPicker } from '../components/VoiceCoachPicker';
import { useToast } from '../components/ToastProvider';
import {
  Badge,
  Card,
  Modal,
  PageSkeleton,
  SectionHeader,
} from '../components/UiPrimitives';

const EQUIPMENT_OPTIONS: { id: EquipmentItem; label: string; impact: string }[] = [
  {
    id: 'pull_up_bar',
    label: 'Pull-up Bar',
    impact: 'Unlocks Pull-ups & Chin-ups in Workouts A & B',
  },
  {
    id: 'gymnastic_rings',
    label: 'Gymnastic Rings',
    impact: 'Unlocks Inverted Rows and ring progressions',
  },
  {
    id: 'parallettes',
    label: 'Parallettes',
    impact: 'Supports deeper L-sit and push-up range',
  },
  {
    id: 'resistance_bands',
    label: 'Resistance Bands',
    impact: 'Assists warm-ups and pulling regressions',
  },
  {
    id: 'jump_rope',
    label: 'Jump Rope',
    impact: 'Optional conditioning tool',
  },
];

const DAY_LABELS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
];

export const SettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const { user, demoDataActive, loadDemoData, resetDemoData } = useAuth();
  const profile = useProfile();

  const [name, setName] = useState('');
  const [age, setAge] = useState(21);
  const [heightCm, setHeightCm] = useState(167);
  const [weightKg, setWeightKg] = useState(55);
  const [goal, setGoal] = useState('');
  const [experience, setExperience] = useState<ExperienceLevel>('Beginner');
  const [trainingLocation, setTrainingLocation] = useState('Home');
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [workoutDays, setWorkoutDays] = useState<number[]>([1, 3, 5]);
  const [preferredDuration, setPreferredDuration] = useState(35);
  const [unitSystem, setUnitSystem] = useState<'metric' | 'imperial'>('metric');
  const [calorieTarget, setCalorieTarget] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [voiceCoachOn, setVoiceCoachOn] = useState<boolean>(() => getVoiceCoachEnabled());
  const [appearance, setAppearance] = useState<'dark' | 'oled'>('dark');

  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const [pendingImport, setPendingImport] = useState<{
    payload: BackupPayload;
    summary: {
      sessions: number;
      setLogs: number;
      measurements: number;
      nutrition: number;
      recovery: number;
    };
  } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setAge(profile.age);
    setHeightCm(profile.heightCm);
    setWeightKg(profile.weightKg);
    setGoal(profile.goal);
    setExperience(profile.experience);
    setTrainingLocation(profile.trainingLocation);
    setEquipment(profile.availableEquipment);
    setWorkoutDays(profile.availableWorkoutDays);
    setPreferredDuration(profile.preferredWorkoutDurationMin);
    setUnitSystem(profile.unitSystem);
    setCalorieTarget(profile.calorieTarget ? String(profile.calorieTarget) : '');
    setNotificationsEnabled(profile.notificationsEnabled);
    setAppearance(profile.appearance);
  }, [profile]);

  if (!profile) return <PageSkeleton />;

  const bmi = calculateBmi(heightCm, weightKg);
  const proteinTarget = calculateProteinTarget(weightKg);

  const toggleEquipment = (item: EquipmentItem) => {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const toggleWorkoutDay = (day: number) => {
    setWorkoutDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasPullUpBar = equipment.includes('pull_up_bar');
    await db.profile.update('default', {
      name: name.trim() || 'Kean',
      age: Math.max(13, Math.min(100, Number(age) || 21)),
      heightCm: Math.max(100, Math.min(240, Number(heightCm) || 167)),
      weightKg: Math.max(30, Math.min(250, Number(weightKg) || 55)),
      goal: goal.trim() || 'Overall fitness and athletic physique',
      experience,
      trainingLocation: trainingLocation.trim() || 'Home',
      availableEquipment: equipment,
      pullupBaseline: {
        ...profile.pullupBaseline,
        currentEquipmentAccess: hasPullUpBar,
      },
      availableWorkoutDays: workoutDays.length > 0 ? workoutDays : [1, 3, 5],
      preferredWorkoutDurationMin: Math.max(15, Math.min(120, Number(preferredDuration) || 35)),
      unitSystem,
      calorieTarget: calorieTarget !== '' ? Math.max(1200, Number(calorieTarget)) : null,
      notificationsEnabled,
      appearance,
      updatedAt: new Date().toISOString(),
    });

    showToast({
      message: 'Preferences saved · workout history preserved',
      tone: 'lime',
    });
  };

  const handleExport = async () => {
    setBackupError(null);
    const payload = await createBackupPayload();
    downloadJsonFile(payload);
    setBackupMessage('JSON backup downloaded successfully.');
    showToast({ message: 'JSON backup exported to your device', tone: 'lime' });
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupError(null);
    setBackupMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const check = validateBackupPayload(parsed);
        if (!check.valid || !check.payload || !check.summary) {
          setBackupError(check.error ?? 'Invalid backup file.');
          return;
        }
        setPendingImport({ payload: check.payload, summary: check.summary });
      } catch {
        setBackupError(
          'Could not parse JSON file. Ensure you selected a valid Calisthenics 365 backup.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = async (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    await importBackupPayload(pendingImport.payload, mode);
    setPendingImport(null);
    const msg =
      mode === 'replace'
        ? 'Backup restored (existing data replaced).'
        : 'Backup merged cleanly with duplicate prevention.';
    setBackupMessage(msg);
    showToast({ message: msg, tone: 'lime' });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings & Personalization"
        subtitle="Update your profile, equipment, weekly training days, optional cloud sync, and local JSON backups. Updating profile details never deletes your workout history."
      />

      <form onSubmit={handleSaveProfile} className="space-y-6">
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Personal Profile */}
          <Card className="lg:col-span-7 space-y-4">
            <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
              Personal Profile
            </h2>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Age</label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Height (cm)</label>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>

            <div className="surface-inset rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#9CA3AF]">Calculated BMI (informational only): </span>
                <strong className="text-[#F3F4F6] font-mono">{bmi.value}</strong>
                <span className="text-[#6B7280]"> · {bmi.label}</span>
              </div>
              <div>
                <span className="text-[#9CA3AF]">Protein Range: </span>
                <strong className="text-[#A3E635] font-mono">
                  {proteinTarget.min}–{proteinTarget.max}g/day
                </strong>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Fitness Objective</label>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Training Level</label>
                <select
                  value={experience}
                  onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Location</label>
                <input
                  type="text"
                  value={trainingLocation}
                  onChange={(e) => setTrainingLocation(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">
                  Target Duration (min)
                </label>
                <input
                  type="number"
                  value={preferredDuration}
                  onChange={(e) => setPreferredDuration(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>
          </Card>

          {/* Equipment & Schedule */}
          <Card className="lg:col-span-5 space-y-5">
            <div>
              <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Available Equipment
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Adding equipment automatically updates compatible workouts and substitutions.
              </p>
              <div className="mt-3 space-y-2">
                {EQUIPMENT_OPTIONS.map((opt) => (
                  <SquashToggle
                    key={opt.id}
                    checked={equipment.includes(opt.id)}
                    onChange={() => toggleEquipment(opt.id)}
                    label={opt.label}
                    description={opt.impact}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#F3F4F6] mb-2">
                Strength Training Days
              </p>
              <div className="grid grid-cols-7 gap-1.5">
                {DAY_LABELS.map((d) => {
                  const active = workoutDays.includes(d.day);
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => toggleWorkoutDay(d.day)}
                      className={`pressable min-h-[40px] py-2 rounded-xl text-xs font-semibold border ${
                        active
                          ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C]'
                          : 'bg-[#060709] border-[#262930] text-[#A5A5AA]'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>

        {/* Preferences Row */}
        <Card className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Display Units</label>
            <select
              value={unitSystem}
              onChange={(e) => setUnitSystem(e.target.value as 'metric' | 'imperial')}
              className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
            >
              <option value="metric">Metric (kg, cm)</option>
              <option value="imperial">Imperial (lb, ft/in)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">
              Optional Calorie Target (kcal)
            </label>
            <input
              type="number"
              value={calorieTarget}
              onChange={(e) => setCalorieTarget(e.target.value)}
              placeholder="Maintenance (unset)"
              className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Appearance</label>
            <select
              value={appearance}
              onChange={(e) => setAppearance(e.target.value as 'dark' | 'oled')}
              className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
            >
              <option value="dark">Charcoal Dark (Default)</option>
              <option value="oled">Deep OLED Black</option>
            </select>
          </div>
          <SquashToggle
            checked={notificationsEnabled}
            onChange={setNotificationsEnabled}
            label="Local workout reminders"
          />
          <div className="sm:col-span-2 lg:col-span-4 space-y-4 pt-3 border-t border-[#262930]">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px]">
                <SquashToggle
                  checked={voiceCoachOn}
                  onChange={(next) => {
                    setVoiceCoachOn(next);
                    setVoiceCoachEnabled(next);
                    if (next) {
                      speakCoach('Voice coach ready. Two seconds down, one second pause, one second press.', {
                        interrupt: true,
                        force: true,
                      });
                    }
                  }}
                  label="Voice Coach (Spoken Tempo & Rest Countdowns)"
                  description="Offline Web Speech cues for rep tempo, 30s/10s/3-2-1 rest countdowns, isometric holds, and completions."
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  speakCoach(
                    'Standard push-ups. Two seconds down, one second pause, one second press. Rest countdown: 3, 2, 1, Time!',
                    { interrupt: true, force: true }
                  )
                }
                className="pressable min-h-[46px] px-4 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-[#D4FF94] inline-flex items-center gap-2"
              >
                <Volume2 className="w-4 h-4 text-[#9FE823]" /> Quick Test
              </button>
            </div>

            {voiceCoachOn && <VoiceCoachPicker />}
          </div>
        </Card>

        <div className="flex justify-end">
          <button
            type="submit"
            className="pressable btn-electric-lime min-h-[48px] inline-flex items-center gap-2 rounded-full text-sm px-6 py-3"
          >
            <Save className="w-4 h-4" /> Save Preferences
          </button>
        </div>
      </form>

      {/* Optional Supabase Cloud Sync */}
      <CloudSyncCard />

      {/* Local Data Safety & JSON Backups */}
      <Card className="space-y-4 border-[#2C323F]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#A3E635]" />
              Local-First Data &amp; JSON Backups
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
              All personal fitness records live locally in your browser&apos;s IndexedDB and are
              never sent to external servers unless you opt in to Cloud Sync above. Export a JSON
              backup periodically to keep your 365-day history safe across devices.
            </p>
          </div>
          <Badge tone={profile.lastBackupAt ? 'lime' : 'amber'}>
            {profile.lastBackupAt
              ? `Last backup: ${formatShortDate(profile.lastBackupAt.slice(0, 10))}`
              : 'Reminder: No backup exported yet'}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="pressable min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#F3F4F6] font-semibold text-sm px-4 py-2.5"
          >
            <Download className="w-4 h-4 text-[#A3E635]" /> Export JSON Backup
          </button>

          <label className="pressable min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#101216] hover:bg-[#1A1E25] border border-[#2C323F] text-[#E5E7EB] font-semibold text-sm px-4 py-2.5 cursor-pointer">
            <Upload className="w-4 h-4 text-[#A3E635]" /> Import JSON Backup
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="hidden"
            />
          </label>

          <Link
            to="/workouts?tab=ai"
            className="pressable min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#213600]/80 hover:bg-[#213600] border border-[#9FE823]/35 text-[#D4FF94] font-semibold text-sm px-4 py-2.5"
          >
            <Sparkles className="w-4 h-4 text-[#9FE823]" /> AI Coach Bridge (ChatGPT)
          </Link>

          {!user && (
            <button
              type="button"
              onClick={async () => {
                if (demoDataActive) {
                  await resetDemoData();
                  showToast({
                    message: 'Cleared preview data — fresh Day 1 (0 XP) workspace ready.',
                    tone: 'neutral',
                  });
                } else {
                  await loadDemoData();
                  showToast({
                    message: 'Loaded 4-week interactive preview dataset!',
                    tone: 'lime',
                  });
                }
              }}
              className="pressable min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white font-semibold text-sm px-4 py-2.5"
            >
              <Sparkles className="w-4 h-4 text-[#9FE823]" />
              {demoDataActive ? 'Reset Preview Data (0 XP)' : 'Load 4-Week Preview Data'}
            </button>
          )}
        </div>

        {backupMessage && (
          <p className="text-xs text-[#BEF264] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {backupMessage}
          </p>
        )}
        {backupError && (
          <p className="text-xs text-rose-400 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            {backupError}
          </p>
        )}
      </Card>

      {/* Install PWA & Offline Readiness Guide */}
      <Card className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#A3E635]" />
            Install as Offline App (PWA)
          </h2>
          <p className="text-xs text-[#9CA3AF] max-w-2xl leading-relaxed">
            Calisthenics 365 caches all assets and workouts for offline use. On{' '}
            <strong className="text-[#E5E7EB]">iPhone/iPad (Safari)</strong>, tap{' '}
            <em>Share → Add to Home Screen</em>. On{' '}
            <strong className="text-[#E5E7EB]">Android / Chrome / Edge</strong>, tap{' '}
            <em>Install App</em> from the top banner or browser menu.
          </p>
        </div>
        <Badge tone="lime">Offline Ready</Badge>
      </Card>

      {/* Import Confirmation Modal */}
      <Modal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        title="Confirm JSON Backup Import"
        subtitle="Review the validated backup contents before updating your local database."
      >
        {pendingImport && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Workouts</span>
                <strong className="text-base font-mono text-[#F3F4F6]">
                  {pendingImport.summary.sessions}
                </strong>
              </div>
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Set Logs</span>
                <strong className="text-base font-mono text-[#F3F4F6]">
                  {pendingImport.summary.setLogs}
                </strong>
              </div>
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Body Logs</span>
                <strong className="text-base font-mono text-[#F3F4F6]">
                  {pendingImport.summary.measurements}
                </strong>
              </div>
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Nutrition</span>
                <strong className="text-base font-mono text-[#F3F4F6]">
                  {pendingImport.summary.nutrition}
                </strong>
              </div>
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Recovery</span>
                <strong className="text-base font-mono text-[#F3F4F6]">
                  {pendingImport.summary.recovery}
                </strong>
              </div>
            </div>

            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Choose <strong>Merge</strong> to add backup records without duplicating existing
              IDs, or <strong>Replace All Data</strong> to restore an exact snapshot.
            </p>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-[#1F242D] text-sm text-[#D1D5DB]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmImport('merge')}
                className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-[#A3E635] text-[#0E1013] font-semibold text-sm"
              >
                Merge (Safe)
              </button>
              <HoldToConfirmButton
                label="Hold to Replace All"
                holdingLabel="Replacing Data..."
                onConfirm={() => handleConfirmImport('replace')}
                tone="rose"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
