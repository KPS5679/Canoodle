import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Flame, Minus, Plus, Trophy } from 'lucide-react-native';
import GoalRing from '@/components/health/GoalRing';
import PressableScale from '@/components/motion/PressableScale';
import { healthStyles } from '@/components/health/shared';
import { pastel, pinkTheme, type PastelName } from '@/constants/colors';
import { type } from '@/constants/design';
import { GOAL_LIMITS, type HealthGoals } from '@/lib/health-goals';

type GoalsCardProps = {
  goals: HealthGoals;
  onChange: (goals: HealthGoals) => void;
  sessionsThisWeek: number;
  /** Null when Apple Health isn't connected - the calorie goal is hidden. */
  caloriesThisWeek: number | null;
  streak: { current: number; best: number };
};

type GoalKey = keyof HealthGoals;

function Stepper({ goalKey, value, onChange }: { goalKey: GoalKey; value: number; onChange: (value: number) => void }) {
  const { min, max, step } = GOAL_LIMITS[goalKey];
  const change = (direction: -1 | 1) => {
    const next = Math.min(max, Math.max(min, value + direction * step));
    if (next === value) return;
    Haptics.selectionAsync();
    onChange(next);
  };
  return (
    <View style={styles.stepper}>
      <PressableScale activeScale={0.9} style={styles.stepperButton} onPress={() => change(-1)} disabled={value <= min} accessibilityLabel="Decrease goal">
        <Minus color={value <= min ? pinkTheme.textTertiary : pinkTheme.text} size={16} strokeWidth={2.5} />
      </PressableScale>
      <Text style={styles.stepperValue}>{value}</Text>
      <PressableScale activeScale={0.9} style={styles.stepperButton} onPress={() => change(1)} disabled={value >= max} accessibilityLabel="Increase goal">
        <Plus color={value >= max ? pinkTheme.textTertiary : pinkTheme.text} size={16} strokeWidth={2.5} />
      </PressableScale>
    </View>
  );
}

function Goal({
  tone,
  current,
  target,
  label,
  unit,
  editing,
  goalKey,
  onTargetChange,
}: {
  tone: PastelName;
  current: number;
  target: number;
  label: string;
  unit: string;
  editing: boolean;
  goalKey: GoalKey;
  onTargetChange: (value: number) => void;
}) {
  const done = current >= target;
  return (
    <View style={styles.goal}>
      <GoalRing progress={current / target} color={pastel[tone].fg} track={pastel[tone].bg}>
        <Text style={[styles.ringValue, { color: pastel[tone].fg }]}>{current}</Text>
        <Text style={styles.ringTarget}>of {target}</Text>
      </GoalRing>
      <Text style={styles.goalLabel}>{label}</Text>
      {editing ? (
        <Stepper goalKey={goalKey} value={target} onChange={onTargetChange} />
      ) : (
        <Text style={[styles.goalStatus, done && { color: pastel[tone].fg }]}>
          {done ? 'Goal reached' : `${target - current} ${unit} to go`}
        </Text>
      )}
    </View>
  );
}

/** This week's progress towards the user's own goals, as rings, plus a
 * streak of weeks where the sessions goal was met. */
export default function GoalsCard({ goals, onChange, sessionsThisWeek, caloriesThisWeek, streak }: GoalsCardProps) {
  const [editing, setEditing] = useState(false);

  return (
    <View style={healthStyles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>This Week</Text>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setEditing((e) => !e);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
        >
          <Text style={styles.editText}>{editing ? 'Done' : 'Edit Goals'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.goals}>
        <Goal
          tone="blush"
          current={sessionsThisWeek}
          target={goals.weeklySessions}
          label="Sessions"
          unit={goals.weeklySessions - sessionsThisWeek === 1 ? 'session' : 'sessions'}
          editing={editing}
          goalKey="weeklySessions"
          onTargetChange={(weeklySessions) => onChange({ ...goals, weeklySessions })}
        />
        {caloriesThisWeek !== null && (
          <Goal
            tone="peach"
            current={caloriesThisWeek}
            target={goals.weeklyCalories}
            label="Active Calories"
            unit="kcal"
            editing={editing}
            goalKey="weeklyCalories"
            onTargetChange={(weeklyCalories) => onChange({ ...goals, weeklyCalories })}
          />
        )}
      </View>

      <View style={styles.streak}>
        <View style={[styles.streakIcon, { backgroundColor: pastel.butter.bg }]}>
          {streak.current > 0 ? (
            <Flame color={pastel.butter.fg} size={16} strokeWidth={2.3} />
          ) : (
            <Trophy color={pastel.butter.fg} size={16} strokeWidth={2.3} />
          )}
        </View>
        <Text style={styles.streakText}>
          {streak.current > 0 ? (
            <>
              <Text style={styles.streakStrong}>{streak.current}-week streak</Text>
              {streak.best > streak.current ? ` · Best ${streak.best} weeks` : ' · Your best yet'}
            </>
          ) : streak.best > 0 ? (
            `Reach your sessions goal to start a new streak · Best ${streak.best} ${streak.best === 1 ? 'week' : 'weeks'}`
          ) : (
            'Reach your sessions goal to start a streak'
          )}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    ...type.headline,
    fontSize: 17,
    color: pinkTheme.text,
  },
  editText: {
    ...type.subhead,
    fontWeight: '600',
    color: pinkTheme.primary,
  },
  goals: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 12,
  },
  goal: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  ringValue: {
    ...type.title2,
    fontVariant: ['tabular-nums'],
  },
  ringTarget: {
    ...type.caption,
    fontWeight: '500',
    color: pinkTheme.textTertiary,
    marginTop: -2,
  },
  goalLabel: {
    ...type.subhead,
    fontWeight: '600',
    color: pinkTheme.text,
    marginTop: 4,
  },
  goalStatus: {
    ...type.caption,
    fontWeight: '500',
    color: pinkTheme.textSecondary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: pinkTheme.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    ...type.headline,
    color: pinkTheme.text,
    minWidth: 40,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: pinkTheme.hairline,
  },
  streakIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: {
    ...type.footnote,
    color: pinkTheme.textSecondary,
    flex: 1,
  },
  streakStrong: {
    fontWeight: '700',
    color: pinkTheme.text,
  },
});

