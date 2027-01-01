import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { DurationSelector } from '@/components/duration-selector';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DUTY_SHIFTS, dutyShiftHours, STATUS_HOURS, STATUS_LABELS } from '@/constants/status';
import { Spacing } from '@/constants/theme';
import { useStatusColors } from '@/hooks/use-status-colors';
import { emptyProfile } from '@/lib/day-status';
import { DEPARTMENTS, type Department } from '@/lib/departments';
import { activeBlock, normalizeBlocks, upsertBlock, type DutyBlock, type DutyShift } from '@/lib/duty-blocks';
import { expandCycle, MAX_DAYS, type Cycle, type Shift, type WeekendMode } from '@/lib/rotation';
import { commitDayChanges, loadProfile, POSITIONS, saveDutyBlock, type Position, type Profile } from '@/lib/schedule';
import { useSession } from '@/lib/session';

type Step = 'role' | 'department' | 'cycle' | 'weekend' | 'today' | 'shift' | 'end';

const WEEKEND_OPTIONS: { mode: WeekendMode; label: string }[] = [
  { mode: 'continuous', label: 'Yes, duty continues on weekends' },
  { mode: 'noSunday', label: 'Saturdays only, no Sunday duty' },
  { mode: 'noWeekend', label: 'No weekend duty' },
];
const GROUPS = [...new Set(DEPARTMENTS.map((d) => d.group))];

export default function OnboardingScreen() {
  const { user, profile, reloadProfile } = useSession();
  const statusColors = useStatusColors();
  const today = format(new Date(), 'yyyy-MM-dd');
  const lastAllowed = format(addDays(new Date(), MAX_DAYS - 1), 'yyyy-MM-dd');

  // Editing an existing rotation pre-fills everything except today's status.
  const [step, setStep] = useState<Step>('role');
  const [position, setPosition] = useState<Position | null>(profile?.position ?? null);
  const [dept, setDept] = useState<Department | null>(DEPARTMENTS.find((d) => d.code === profile?.departmentCode) ?? null);
  const [cycle, setCycle] = useState<Cycle>(profile?.cycle ?? { pre: 1, duty: 1, post: 1 });
  const [saved] = useState(() => (profile ? activeBlock(normalizeBlocks(profile), today) : undefined));
  const [pattern, setPattern] = useState<DutyBlock['pattern']>(saved?.pattern);
  const [dutyShift, setDutyShift] = useState<DutyShift | undefined>(saved?.dutyShift);
  const office = pattern === 'office';
  const [weekendMode, setWeekendMode] = useState<WeekendMode>(profile?.weekendMode ?? 'continuous');
  const [anchorIndex, setAnchorIndex] = useState<number | null>(null);
  const [anchorShift, setAnchorShift] = useState<Shift | null>(profile?.anchorShift ?? null);
  const [endDate, setEndDate] = useState(profile?.rotationEnd ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps: Step[] = dept?.shiftMode
    ? ['role', 'department', 'shift', 'end']
    : dept && !dept.autoCycle
      ? ['role', 'department', 'end']
      : office
        ? ['role', 'department', 'cycle', 'end'] // office hours: weekday rule, no weekend or "today" step
        : ['role', 'department', 'cycle', 'weekend', 'today', 'end'];
  const stepIndex = steps.indexOf(step);
  const seq = expandCycle(cycle);

  const end = parseISO(endDate);
  const span = isValid(end) ? differenceInCalendarDays(end, parseISO(today)) : -1;
  const endOk = /^\d{4}-\d{2}-\d{2}$/.test(endDate) && span >= 0 && span < MAX_DAYS;

  const canNext: Record<Step, boolean> = {
    role: !!position,
    department: !!dept,
    cycle: seq.length > 0,
    weekend: true,
    today: anchorIndex !== null && anchorIndex < seq.length,
    shift: anchorShift !== null,
    end: endOk,
  };

  const pickDept = (d: Department) => {
    setDept(d);
    changeCycle(d.defaultCycle);
    setWeekendMode(d.weekendMode);
  };
  // Any cycle change invalidates the chosen "today" position.
  const changeCycle = (c: Cycle) => {
    setCycle(c);
    setPattern(undefined);
    setAnchorIndex(null);
  };
  const setCycleField = (field: keyof Cycle, value: number) => changeCycle({ ...cycle, [field]: value });

  const save = async () => {
    if (!user || !position || !dept) return;
    setBusy(true);
    setError(null);
    try {
      const base: Profile = {
        position,
        departmentCode: dept.code,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        reminderTime: profile?.reminderTime ?? '23:55',
        rotationEnd: endDate,
        weekendMode,
        cycle,
        anchorDate: today,
        anchorIndex: anchorIndex ?? 0,
        ...(dept.shiftMode ? { anchorShift: anchorShift ?? 'AM' } : {}),
        ...(profile?.statusColors ? { statusColors: profile.statusColors } : {}),
      };
      // Editing the active rotation updates only the current block; history stays.
      const existing = profile ? normalizeBlocks(profile) : [];
      const current = activeBlock(existing, today);
      const next: DutyBlock = {
        id: current?.id ?? `duty-${today}`,
        departmentCode: dept.code,
        startDate: current?.startDate ?? today,
        endDate,
        cycle,
        weekendMode,
        anchorDate: today,
        anchorIndex: anchorIndex ?? 0,
        ...(dept.shiftMode ? { anchorShift: anchorShift ?? 'AM' } : {}),
        ...(pattern && !dept.shiftMode ? { pattern } : {}),
        ...(dutyShift && !office && !dept.shiftMode ? { dutyShift } : {}),
        ...(dutyShift === '12H' && !office && !dept.shiftMode && current?.dutyStart ? { dutyStart: current.dutyStart } : {}),
        ...(current?.preStart ? { preStart: current.preStart } : {}),
      };
      await saveDutyBlock(user.uid, upsertBlock(existing, next), base);
      await reloadProfile();
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // First-time setup only. A failed profile load also lands here, so check again before writing an empty one.
  const skip = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      if (!(await loadProfile(user.uid))) {
        await commitDayChanges(user.uid, emptyProfile(today, Intl.DateTimeFormat().resolvedOptions().timeZone), [], []);
      }
      await reloadProfile();
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const next = () => (stepIndex === steps.length - 1 ? save() : setStep(steps[stepIndex + 1]));

  const stepper = (field: keyof Cycle, label: string, options: number[]) => (
    <View style={styles.row}>
      <ThemedText style={styles.stepperLabel}>{label}</ThemedText>
      {options.map((n) => (
        <Choice key={n} label={String(n)} selected={cycle[field] === n} onPress={() => setCycleField(field, n)} />
      ))}
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="small" themeColor="textSecondary">
            Step {stepIndex + 1} of {steps.length}
          </ThemedText>

          {step === 'role' && (
            <>
              <ThemedText type="subtitle">What is your position?</ThemedText>
              <View style={styles.wrap}>
                {POSITIONS.map((p) => (
                  <Choice key={p} label={p} selected={position === p} onPress={() => setPosition(p)} />
                ))}
              </View>
            </>
          )}

          {step === 'department' && (
            <>
              <ThemedText type="subtitle">Which department are you rotating in?</ThemedText>
              {GROUPS.map((g) => (
                <View key={g} style={styles.group}>
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {g}
                  </ThemedText>
                  <View style={styles.wrap}>
                    {DEPARTMENTS.filter((d) => d.group === g).map((d) => (
                      <Choice key={d.code} label={d.name} selected={dept?.code === d.code} onPress={() => pickDept(d)} />
                    ))}
                  </View>
                </View>
              ))}
              {dept && !dept.autoCycle && (
                <ThemedText type="small">
                  {dept.name} uses shifts, so no automatic cycle. You will add your duties by hand.
                </ThemedText>
              )}
            </>
          )}

          {step === 'cycle' && (
            <>
              <ThemedText type="subtitle">How long does each status last?</ThemedText>
              <View style={styles.wrap}>
                <Choice label="Every 3 days" selected={!pattern && cycle.pre === 1 && cycle.duty === 1 && cycle.post === 1} onPress={() => changeCycle({ pre: 1, duty: 1, post: 1 })} />
                <Choice label="Every 4 days" selected={!pattern && cycle.pre === 2 && cycle.duty === 1 && cycle.post === 1} onPress={() => changeCycle({ pre: 2, duty: 1, post: 1 })} />
                <Choice label="Office hours" selected={office} onPress={() => setPattern('office')} />
              </View>
              {office ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Mon–Fri · 8 AM–5 PM · Sat & Sun OFF
                </ThemedText>
              ) : (
                <>
                  {stepper('pre', 'Pre-Duty days', [1, 2, 3])}
                  {stepper('duty', 'Duty days', [1, 2])}
                  {stepper('post', 'From-Duty days', [0, 1, 2])}
                  <ThemedText type="small" themeColor="textSecondary">
                    Cycle: {seq.join(' → ')}
                  </ThemedText>
                  <ThemedText type="smallBold">Duty shift</ThemedText>
                  <View style={styles.wrap}>
                    {DUTY_SHIFTS.map((o) => (
                      <Choice key={o.label} label={o.label} selected={dutyShift === o.shift} onPress={() => setDutyShift(o.shift)} />
                    ))}
                  </View>
                  <ThemedText type="small" themeColor="textSecondary">
                    {dutyShiftHours(dutyShift, saved?.dutyStart)}
                  </ThemedText>
                </>
              )}
            </>
          )}

          {step === 'weekend' && (
            <>
              <ThemedText type="subtitle">Does your department have weekend duty?</ThemedText>
              {WEEKEND_OPTIONS.map((o) => (
                <Choice key={o.mode} label={o.label} selected={weekendMode === o.mode} onPress={() => setWeekendMode(o.mode)} />
              ))}
            </>
          )}

          {step === 'today' && (
            <>
              <ThemedText type="subtitle">What is your status today?</ThemedText>
              <View style={styles.wrap}>
                {seq.map((s, i) => {
                  const nth = seq.slice(0, i + 1).filter((x) => x === s).length;
                  const count = seq.filter((x) => x === s).length;
                  return (
                    <Choice
                      key={i}
                      label={count > 1 ? `${s} (day ${nth} of ${count})` : s}
                      color={statusColors[s]}
                      selected={anchorIndex === i}
                      onPress={() => setAnchorIndex(i)}
                    />
                  );
                })}
              </View>
            </>
          )}

          {step === 'shift' && (
            <>
              <ThemedText type="subtitle">Which 12-hour shift are you on today?</ThemedText>
              <View style={styles.wrap}>
                {(['AM', 'PM'] as Shift[]).map((s) => (
                  <Choice
                    key={s}
                    label={`${STATUS_LABELS[s]} · ${STATUS_HOURS[s]}`}
                    color={statusColors[s]}
                    selected={anchorShift === s}
                    onPress={() => setAnchorShift(s)}
                  />
                ))}
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Shifts alternate every day, including weekends and holidays.
              </ThemedText>
            </>
          )}

          {step === 'end' && (
            <>
              <ThemedText type="subtitle">When will your duty end?</ThemedText>
              <DurationSelector startDate={today} endDate={endDate} onChange={setEndDate} min={today} max={lastAllowed} />
              {endDate !== '' && !endOk && (
                <ThemedText type="small">Pick a date from today up to 2 years ahead. Past dates are not allowed.</ThemedText>
              )}
            </>
          )}

          {error && <ThemedText type="small">{error}</ThemedText>}

          <View style={styles.nav}>
            {stepIndex > 0 && <Choice label="Back" onPress={() => setStep(steps[stepIndex - 1])} disabled={busy} />}
            <Choice
              label={stepIndex === steps.length - 1 ? (busy ? 'Saving…' : 'Save') : 'Next'}
              selected
              disabled={!canNext[step] || busy}
              onPress={next}
            />
            {!profile && <Choice label="Skip for now" onPress={skip} disabled={busy} />}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: 640 },
  content: { padding: Spacing.four, gap: Spacing.three },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  stepperLabel: { width: 130 },
  group: { gap: Spacing.two },
  nav: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
});
