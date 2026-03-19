import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GardenLayout from '../components/GardenLayout'
import { useDependency } from '../state/DependencyContext'

const feed = [
  {
    title: 'You are not just missing him, you are waiting for a reward',
    desc: 'When someone is inconsistent, the brain can treat occasional replies as rewards.',
    tag: 'Grounding reminder',
  },
  {
    title: 'Do not replay his attitude today',
    desc: 'Bring attention from “what he thinks” back to “how I live today.”',
    tag: 'Gentle boundary',
  },
] as const

function getTrendPercent(yesterday: number, today: number) {
  if (!Number.isFinite(yesterday) || yesterday <= 0) return null
  const diff = yesterday - today
  const pct = (diff / yesterday) * 100
  return pct
}

export default function Home() {
  const navigate = useNavigate()
  const {
    dependencyIndex,
    sobrietyMoments,
    habits,
    toggleHabit,
    pullAttention,
    startExercise,
    yesterdayDependencyIndex,
  } = useDependency()

  const doneCount = habits.filter((h) => h.done).length
  const recommendTotal = habits.length
  const progressPct = Math.round((doneCount / habits.length) * 100)
  const trendPct = useMemo(() => getTrendPercent(yesterdayDependencyIndex, dependencyIndex), [
    yesterdayDependencyIndex,
    dependencyIndex,
  ])

  const makeDayKey = (d = new Date()) => {
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  type MyTask = {
    id: string
    name: string
    done: boolean
    createdAt: number
    updatedAt?: number
  }

  const TASKS_KEY = `edg_daily_tasks_${makeDayKey()}_v1`

  const [myTasks, setMyTasks] = useState<MyTask[]>(() => {
    try {
      const raw = localStorage.getItem(TASKS_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      return parsed
        .map((t: unknown) => {
          if (typeof t !== 'object' || t === null) return null
          const obj = t as Record<string, unknown>

          const id = String(obj.id ?? '')
          const name = String(obj.name ?? '').trim()
          const done = Boolean(obj.done)

          const createdAtRaw = obj.createdAt
          const createdAtCandidate =
            typeof createdAtRaw === 'number' ? createdAtRaw : Number(createdAtRaw)
          const createdAt = Number.isFinite(createdAtCandidate) ? createdAtCandidate : Date.now()

          const updatedAtRaw = obj.updatedAt
          const updatedAtCandidate =
            updatedAtRaw === undefined
              ? undefined
              : typeof updatedAtRaw === 'number'
                ? updatedAtRaw
                : Number(updatedAtRaw)
          const updatedAt =
            updatedAtCandidate !== undefined && Number.isFinite(updatedAtCandidate)
              ? updatedAtCandidate
              : undefined

          const task: MyTask = { id, name, done, createdAt, updatedAt }
          return task
        })
        .filter((t: MyTask | null): t is MyTask => Boolean(t?.id) && Boolean(t?.name))
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(TASKS_KEY, JSON.stringify(myTasks))
  }, [myTasks, TASKS_KEY])

  const [showAddMine, setShowAddMine] = useState(false)
  const [newTaskName, setNewTaskName] = useState('')
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState('')

  const mineDoneCount = myTasks.filter((t) => t.done).length

  const toastTimerRef = useRef<number | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToastMsg(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200)
  }

  const trendLabel = useMemo(() => {
    if (trendPct === null) return 'You are grounding yourself today'
    const rounded = Math.round(Math.abs(trendPct))
    if (trendPct >= 0) return `${rounded}% lower than yesterday`
    return `${rounded}% higher than yesterday`
  }, [trendPct])

  const onStart = () => {
    startExercise()
    navigate('/exercise')
  }

  return (
    <GardenLayout showTabs>
      <div className="space-y-3">
        {/* brand banner */}
        <div className="rounded-[24px] bg-white/75 border border-[#f3d7e3] shadow-[0_18px_40px_rgba(214,92,145,0.10)] p-5 relative overflow-hidden">
          <div className="text-[11px] uppercase tracking-[0.34em] text-[#c08aa8] font-medium flex items-center gap-2">
            <span className="inline-flex h-7 w-7 rounded-[18px] bg-[#ffe7ef] items-center justify-center">
              ✿
            </span>
            Today
          </div>
          <div className="mt-3 text-[#5d3d4f] text-[18px] font-semibold leading-tight">
            Do not rush to prove whether he loves you.<br />
            Protect your heart first.
          </div>
          <button
            type="button"
            className="mt-4 rounded-full bg-[#ffd6e8] text-[#a64a78] px-4 py-2.5 text-sm font-semibold shadow-[0_16px_35px_rgba(214,92,145,0.18)] border border-white/70 inline-flex items-center justify-center gap-2 relative overflow-hidden"
            onClick={onStart}
          >
            <span className="relative z-10">Start 3-minute reset</span>
          </button>
          <div className="mt-2 text-xs text-[#a78aa0]">
            A tiny practice to bring attention back to you.
          </div>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={pullAttention}
            className="rounded-[20px] bg-white/75 p-4 shadow-[0_10px_22px_rgba(214,92,145,0.08)] border border-[#f3d7e3] text-left transition-shadow"
            aria-label="Tap to become more grounded"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-[22px] bg-[#ffe7ef] border border-[#ffdce9] flex items-center justify-center">
                  🫧
                </div>
                <div className="text-sm font-medium text-[#bb7f9b]">
                  Dependency index today
                </div>
              </div>
              <div className="inline-flex items-center rounded-full bg-white/60 border border-white/70 px-2 py-1 text-[11px] text-[#c08aa8]">
                gentle tap
              </div>
            </div>

            <div className="mt-3 text-[34px] font-semibold leading-none text-[#d07097]">
              {dependencyIndex}
            </div>
            <div className="mt-1 text-[12px] text-[#a78aa0] font-medium">
              {trendLabel}
            </div>
          </button>

          <div className="rounded-[20px] bg-white/75 p-4 shadow-[0_10px_22px_rgba(214,92,145,0.08)] border border-[#f3d7e3]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-[22px] bg-[#ffe7ef] border border-[#ffdce9] flex items-center justify-center">
                  🌷
                </div>
                <div className="text-sm font-medium text-[#bb7f9b]">
                  Grounded moments
                </div>
              </div>
              <div className="inline-flex items-center rounded-full bg-white/60 border border-white/70 px-2 py-1 text-[11px] text-[#c08aa8]">
                collected
              </div>
            </div>

            <div className="mt-3 text-[34px] font-semibold leading-none text-[#d07097]">
              {sobrietyMoments}
            </div>
            <div className="mt-1 text-[12px] text-[#a78aa0] font-medium">
              You are reclaiming your power
            </div>
          </div>
        </div>

        {/* task card */}
        <div className="rounded-[20px] bg-white/75 p-4 shadow-[0_12px_28px_rgba(214,92,145,0.07)] border border-[#f3d7e3]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[14px] text-[#3b1f31]">Today’s gentle tasks</h2>
              <div className="text-[12px] text-[#7a6372] mt-1">Suggested tasks + your custom tasks</div>
            </div>

            {/* add mine task */}
            <button
              type="button"
              onClick={() => setShowAddMine(true)}
              className="h-10 w-10 rounded-[18px] bg-gradient-to-r from-[#d9467a] to-[#ea6b97] border border-white/20 shadow-[0_18px_45px_rgba(217,70,125,0.22)] text-white flex items-center justify-center"
              aria-label="Add task"
            >
              <span className="text-[18px] leading-none">+</span>
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {/* recommended */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[13px] font-semibold text-[#3b1f31]">Suggested tasks</div>
                <div className="inline-flex items-center rounded-full bg-white/60 border border-white/70 px-3 py-1 text-[11px] text-[#6f2b4a] font-semibold">
                  {doneCount} / {recommendTotal} done
                </div>
              </div>

              <div className="h-2 rounded-full bg-white/55 border border-white/70 overflow-hidden mb-3">
                <div
                  className="h-full bg-gradient-to-r from-[#f7b8cd] to-[#fff4b7]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="space-y-2">
                {habits.map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => {
                      if (!habit.done) showToast('You just reduced one emotional dependency impulse')
                      toggleHabit(habit.id)
                    }}
                    className="w-full rounded-[18px] bg-white/70 px-3 py-3 flex items-center gap-3 text-left border border-transparent hover:border-[#f1c6d9] transition-colors"
                  >
                    <div
                      className={`h-9 w-9 rounded-[20px] flex items-center justify-center text-xs border transition-colors ${
                        habit.done
                          ? 'bg-gradient-to-br from-[#f7b8cd] to-[#ffd0e4] border-[#f1c6d9] text-white shadow-[0_12px_28px_rgba(214,92,145,0.16)]'
                          : 'bg-white/60 text-[#cc96ad] border-[#efd6e1]'
                      }`}
                    >
                      {habit.done ? '✓' : '○'}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-[#3b1f31]">{habit.name}</div>
                      <div className="text-[12px] mt-1 text-[#7a6372]">
                        {habit.done ? 'Done, keep going' : 'Tap to support yourself'}
                      </div>
                    </div>
                    <div
                      className={`h-7 min-w-14 rounded-full px-2 flex items-center justify-center text-[11px] border ${
                        habit.done
                          ? 'bg-[#ffe7ef] text-[#d17d9f] border-[#ffdce9]'
                          : 'bg-white/60 text-[#ca8ba7] border-white/70'
                      }`}
                    >
                      {habit.done ? 'Done' : 'Not yet'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* mine */}
            <div className="pt-3 border-t border-[#f3d7e3]">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[13px] font-semibold text-[#3b1f31]">
                  Today’s tasks (editable)
                </div>
                <div className="inline-flex items-center rounded-full bg-white/60 border border-white/70 px-3 py-1 text-[11px] text-[#6f2b4a] font-semibold">
                  {mineDoneCount} / {myTasks.length || 0} done
                </div>
              </div>

              {!showAddMine ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTaskId(null)
                    setEditingDraft('')
                    setShowAddMine(true)
                  }}
                  className="w-full rounded-[20px] bg-gradient-to-r from-[#d9467a] to-[#ea6b97] border border-white/20 px-4 py-3 flex items-center justify-center gap-2 text-white font-semibold text-[14px] shadow-[0_18px_45px_rgba(217,70,125,0.22)]"
                >
                  <span className="text-[18px] leading-none">+</span>
                  Add task
                </button>
              ) : (
                <div className="rounded-[20px] bg-white/75 border border-[#f3d7e3] p-3">
                  <div className="text-[12px] text-[#3b1f31] font-semibold mb-2">
                    Enter your task
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newTaskName}
                      onChange={(e) => setNewTaskName(e.target.value)}
                      placeholder="e.g. write one grounded reality note"
                      className="flex-1 rounded-full bg-white/90 border border-[#f3d7e3] px-3 py-2 text-[13px] outline-none text-[#3b1f31] placeholder:text-[#9a7a8c] focus:border-[#f1b8d1] focus:shadow-[0_0_0_4px_rgba(241,184,209,0.25)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newTaskName.trim()
                        if (!trimmed) return
                        const id =
                          typeof crypto !== 'undefined' && 'randomUUID' in crypto
                            ? crypto.randomUUID()
                            : `${Date.now()}_${Math.random().toString(16).slice(2)}`
                        const t: MyTask = {
                          id,
                          name: trimmed,
                          done: false,
                          createdAt: Date.now(),
                        }
                        setMyTasks((prev) => [t, ...prev])
                        setNewTaskName('')
                        setEditingTaskId(null)
                        setEditingDraft('')
                        setShowAddMine(false)
                      }}
                      className="rounded-full bg-[#ffd6e8] border border-[#f3b6d0] px-4 py-2 text-[13px] font-semibold text-[#6f2b4a] shadow-[0_12px_28px_rgba(214,92,145,0.10)]"
                    >
                      Add
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMine(false)
                      setNewTaskName('')
                      setEditingTaskId(null)
                      setEditingDraft('')
                    }}
                    className="mt-2 w-full text-center text-[12px] text-[#7a6372] font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {myTasks.length === 0 && !showAddMine ? (
                <div className="mt-3 rounded-[18px] bg-white/75 border border-[#f3d7e3] p-4">
                  <div className="text-[13px] font-semibold text-[#3b1f31]">
                    No custom tasks yet. Add one gently.
                  </div>
                </div>
              ) : null}

              {myTasks.length > 0 ? (
                <div className="space-y-2 mt-3">
                  {myTasks.map((t) => {
                    if (editingTaskId === t.id) {
                      return (
                        <div
                          key={t.id}
                          className="rounded-[18px] bg-white/75 border border-[#f3d7e3] p-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div
                              className={`h-9 w-9 rounded-[20px] flex items-center justify-center text-xs border transition-colors ${
                                t.done
                                  ? 'bg-gradient-to-br from-[#f7b8cd] to-[#ffd0e4] border-[#f1c6d9] text-white shadow-[0_12px_28px_rgba(214,92,145,0.16)]'
                                  : 'bg-white/60 text-[#cc96ad] border-[#efd6e1]'
                              }`}
                            >
                              {t.done ? '✓' : '○'}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="text-[12px] text-[#7a6372] font-semibold mb-2">
                                Edit task
                              </div>
                              <input
                                value={editingDraft}
                                autoFocus
                                onChange={(e) => setEditingDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key !== 'Enter') return
                                  const trimmed = editingDraft.trim()
                                  if (!trimmed) return
                                  setMyTasks((prev) =>
                                    prev.map((x) => {
                                      if (x.id !== t.id) return x
                                      return { ...x, name: trimmed, updatedAt: Date.now() }
                                    }),
                                  )
                                  setEditingTaskId(null)
                                  setEditingDraft('')
                                  showToast('Task updated')
                                }}
                                className="w-full rounded-full bg-white/90 border border-[#f3d7e3] px-3 py-2 text-[13px] outline-none text-[#3b1f31] placeholder:text-[#9a7a8c] focus:border-[#f1b8d1] focus:shadow-[0_0_0_4px_rgba(241,184,209,0.25)]"
                                placeholder="Task name"
                              />
                            </div>
                          </div>

                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = editingDraft.trim()
                                if (!trimmed) return
                                setMyTasks((prev) =>
                                  prev.map((x) => {
                                    if (x.id !== t.id) return x
                                    return { ...x, name: trimmed, updatedAt: Date.now() }
                                  }),
                                )
                                setEditingTaskId(null)
                                setEditingDraft('')
                                showToast('Task updated')
                              }}
                              className="flex-1 rounded-full bg-[#ffd6e8] border border-[#f3b6d0] px-4 py-2 text-[13px] font-semibold text-[#6f2b4a]"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTaskId(null)
                                setEditingDraft('')
                              }}
                              className="flex-1 rounded-full bg-white/70 border border-[#f3d7e3] px-4 py-2 text-[13px] font-semibold text-[#7a6372]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMyTasks((prev) => prev.filter((x) => x.id !== t.id))
                                setEditingTaskId(null)
                                setEditingDraft('')
                                showToast('Task deleted')
                              }}
                              className="h-11 w-11 rounded-full bg-white/70 border border-[#f3d7e3] text-[#bb7f9b] flex items-center justify-center text-[18px]"
                              aria-label="Delete task"
                              title="Delete"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      )
                    }

                    return (
                      <div
                        key={t.id}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setMyTasks((prev) =>
                              prev.map((x) => {
                                if (x.id !== t.id) return x
                                const willDone = !x.done
                                if (willDone) showToast('You just reduced one emotional dependency impulse')
                                return { ...x, done: willDone }
                              }),
                            )
                          }
                        }}
                        onClick={() => {
                          setMyTasks((prev) =>
                            prev.map((x) => {
                              if (x.id !== t.id) return x
                              const willDone = !x.done
                              if (willDone) showToast('You just reduced one emotional dependency impulse')
                              return { ...x, done: willDone }
                            }),
                          )
                        }}
                        className="rounded-[18px] bg-white/70 px-3 py-3 flex items-center gap-3 border border-transparent hover:border-[#f1c6d9] transition-colors"
                        aria-label={`Task: ${t.name}`}
                        aria-pressed={t.done}
                      >
                        <div
                          className={`h-9 w-9 rounded-[20px] flex items-center justify-center text-xs border transition-colors ${
                            t.done
                              ? 'bg-gradient-to-br from-[#f7b8cd] to-[#ffd0e4] border-[#f1c6d9] text-white shadow-[0_12px_28px_rgba(214,92,145,0.16)]'
                              : 'bg-white/60 text-[#cc96ad] border-[#efd6e1]'
                          }`}
                        >
                          {t.done ? '✓' : '○'}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-[#3b1f31] truncate">
                            {t.name}
                          </div>
                          <div className="text-[12px] mt-1 text-[#7a6372]">
                            {t.done ? 'Completed, keep going' : 'Tap to complete'}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingTaskId(t.id)
                              setEditingDraft(t.name)
                            }}
                            className="h-9 w-9 rounded-[20px] bg-white/60 border border-[#f3d7e3] text-[#bb7f9b] flex items-center justify-center"
                            aria-label="Edit task"
                            title="Edit"
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setMyTasks((prev) => prev.filter((x) => x.id !== t.id))
                            }}
                            className="h-9 w-9 rounded-[20px] bg-white/60 border border-[#f3d7e3] text-[#bb7f9b] flex items-center justify-center"
                            aria-label="Delete task"
                            title="Delete"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* sober cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[14px]">Grounding cards</h2>
            <span className="text-xs text-[#ca8ba7]">made for you</span>
          </div>
          {feed.map((item) => (
            <div
              key={item.title}
              className="rounded-[20px] bg-white/75 p-4 shadow-[0_10px_22px_rgba(214,92,145,0.06)] border border-[#f3d7e3]"
            >
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="inline-flex rounded-full bg-[#ffe7ef] px-3 py-1 text-[11px] text-[#c08aa8] font-semibold border border-[#ffdce9]">
                  {item.tag}
                </div>
                <div className="text-lg opacity-50">✿</div>
              </div>
              <div className="font-semibold leading-snug text-[14px] text-[#5d3d4f]">
                {item.title}
              </div>
              <div className="text-[13px] text-[#a78aa0] mt-1 leading-relaxed">
                {item.desc}
              </div>
            </div>
          ))}
        </div>

        {/* night promise */}
        <div className="rounded-[20px] bg-white/75 p-4 border border-[#f3d7e3] shadow-[0_12px_28px_rgba(214,92,145,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm text-[#b47f95] font-semibold">Tonight’s gentle promise</div>
            <div className="inline-flex h-9 w-9 rounded-[24px] bg-white/60 border border-white/75 items-center justify-center">
              ⭐
            </div>
          </div>
          <div className="font-semibold mt-2 text-[16px]">
            Do not revisit old chats before sleep
          </div>
          <div className="text-[13px] text-[#a78aa0] mt-1 leading-relaxed">
            It is okay to feel sad. Just do not feed yourself with old messages again.
          </div>
        </div>
      </div>

      {toastMsg ? (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-20 z-50">
          <div className="rounded-full bg-[#5d3d4f] text-white px-4 py-2 text-[12px] font-semibold shadow-[0_18px_45px_rgba(0,0,0,0.22)] border border-white/10">
            {toastMsg}
          </div>
        </div>
      ) : null}
    </GardenLayout>
  )
}

