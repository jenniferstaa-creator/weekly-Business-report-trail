import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'

export type HabitId = 'dont_open_chat' | 'dont_scroll' | 'write_evidence' | 'turn_back'

export type Habit = {
  id: HabitId
  name: string
  done: boolean
}

export type DependencyState = {
  dependencyIndex: number // 0 - 100
  sobrietyMoments: number // counts “清醒时刻”
  habits: Habit[]
  yesterdayDependencyIndex: number // for UI trend
  dayKey: string // YYYY-MM-DD
  lastExerciseCompletedAt?: number
}

export type DependencyActions = {
  toggleHabit: (id: HabitId) => void
  pullAttention: () => void
  startExercise: () => void
  completeExercise: () => void
  nudgeDependency: (delta: number) => void
  resetDemo: () => void
}

type DependencyContextValue = DependencyState & DependencyActions

const STORAGE_KEY = 'edg_dependency_state_v1'

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

const makeDayKey = (d = new Date()) => {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const DEFAULT_HABITS: Habit[] = [
  { id: 'dont_open_chat', name: 'Did not open his chat box', done: true },
  { id: 'dont_scroll', name: 'Did not keep checking social media', done: true },
  { id: 'write_evidence', name: 'Wrote one grounded reality note', done: false },
  { id: 'turn_back', name: 'Brought attention gently back to myself', done: false },
]

const defaultState = (): DependencyState => {
  const todayKey = makeDayKey()
  // 让 UI “比昨天下降 8%” 一开始就有感觉（后续会随你的点击而变化）
  return {
    dependencyIndex: 63,
    sobrietyMoments: 4,
    habits: DEFAULT_HABITS,
    yesterdayDependencyIndex: 68,
    dayKey: todayKey,
  }
}

const DependencyContext = createContext<DependencyContextValue | null>(null)

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function DependencyProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DependencyState>(() => {
    const parsed = safeParse<DependencyState>(localStorage.getItem(STORAGE_KEY))
    const todayKey = makeDayKey()
    if (!parsed) return defaultState()

    const normalized: DependencyState = {
      ...parsed,
      dependencyIndex: clamp(Number(parsed.dependencyIndex ?? 63), 0, 100),
      sobrietyMoments: Math.max(0, Number(parsed.sobrietyMoments ?? 0)),
      habits: Array.isArray(parsed.habits) ? (parsed.habits as Habit[]) : DEFAULT_HABITS,
      yesterdayDependencyIndex: Number(parsed.yesterdayDependencyIndex ?? 68),
      dayKey: String(parsed.dayKey ?? todayKey),
      lastExerciseCompletedAt: parsed.lastExerciseCompletedAt,
    }

    if (normalized.dayKey !== todayKey) {
      // 新的一天：把昨天基线更新为“当前值”
      return {
        ...normalized,
        yesterdayDependencyIndex: normalized.dependencyIndex,
        dayKey: todayKey,
      }
    }

    return normalized
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  const actions = useMemo<DependencyActions>(
    () => ({
      toggleHabit: (id) => {
        setState((prev) => {
          const habits = prev.habits.map((h) => {
            if (h.id !== id) return h
            return { ...h, done: !h.done }
          })
          const changed = prev.habits.find((h) => h.id === id)
          if (!changed) return prev
          const nowDone = !changed.done

          const deltaDependency = nowDone ? -6 : 6
          const deltaMoments = nowDone ? 1 : -1

          return {
            ...prev,
            habits,
            dependencyIndex: clamp(prev.dependencyIndex + deltaDependency, 0, 100),
            sobrietyMoments: Math.max(0, prev.sobrietyMoments + deltaMoments),
          }
        })
      },
      pullAttention: () => {
        setState((prev) => ({
          ...prev,
          dependencyIndex: clamp(prev.dependencyIndex - 2, 0, 100),
          sobrietyMoments: prev.sobrietyMoments + 1,
        }))
      },
      startExercise: () => {
        setState((prev) => ({
          ...prev,
          dependencyIndex: clamp(prev.dependencyIndex - 3, 0, 100),
        }))
      },
      completeExercise: () => {
        setState((prev) => ({
          ...prev,
          dependencyIndex: clamp(prev.dependencyIndex - 7, 0, 100),
          sobrietyMoments: prev.sobrietyMoments + 1,
          lastExerciseCompletedAt: Date.now(),
        }))
      },
      nudgeDependency: (delta) => {
        setState((prev) => ({
          ...prev,
          dependencyIndex: clamp(prev.dependencyIndex + delta, 0, 100),
        }))
      },
      resetDemo: () => {
        setState(defaultState())
        localStorage.removeItem(STORAGE_KEY)
      },
    }),
    []
  )

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions])

  return <DependencyContext.Provider value={value}>{children}</DependencyContext.Provider>
}

export function useDependency() {
  const ctx = useContext(DependencyContext)
  if (!ctx) throw new Error('useDependency must be used within DependencyProvider')
  return ctx
}

