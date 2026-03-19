import GardenLayout from '../components/GardenLayout'
import { useDependency } from '../state/DependencyContext'

export default function Me() {
  const { dependencyIndex, sobrietyMoments, habits, toggleHabit, lastExerciseCompletedAt } = useDependency()

  const doneCount = habits.filter((h) => h.done).length

  const lastText = (() => {
    if (!lastExerciseCompletedAt) return 'No completed reset practice yet'
    const d = new Date(lastExerciseCompletedAt)
    return `Last one: ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
  })()

  return (
    <GardenLayout showTabs>
      <div className="rounded-[28px] bg-gradient-to-r from-[#fef2f7] to-[#ffe7f1] p-4 border border-white/80 shadow-sm mb-5">
        <div className="text-sm text-[#b47f95]">My status</div>
        <div className="mt-2 flex items-start justify-between gap-4">
          <div>
            <div className="text-3xl font-semibold leading-tight">{dependencyIndex}</div>
            <div className="text-sm text-[#9c7b88] mt-1">Dependency index (lower is better)</div>
          </div>
          <div className="rounded-[22px] bg-white/70 px-4 py-3 border border-[#ffe0ea] shadow-sm">
            <div className="text-xs uppercase tracking-[0.25em] text-[#cc8eac] font-medium">
              Grounded moments
            </div>
            <div className="text-2xl font-semibold mt-1">{sobrietyMoments} total</div>
          </div>
        </div>
        <div className="text-sm text-[#9c7b88] mt-3">{lastText}</div>
      </div>

      <div className="rounded-[26px] bg-[#fff0f6] p-4 shadow-sm border border-[#ffdce9] mb-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Today’s gentle tasks</h2>
          <span className="text-xs text-[#ca8ba7]">
            {doneCount} / {habits.length} done
          </span>
        </div>
        <div className="space-y-2.5">
          {habits.map((habit) => (
            <button
              key={habit.id}
              type="button"
              onClick={() => toggleHabit(habit.id)}
              className="rounded-2xl bg-white px-3 py-3 flex items-center gap-3 text-left border border-transparent hover:border-[#f1c6d9] transition-colors"
            >
              <div
                className={`h-6 w-6 rounded-full flex items-center justify-center text-xs ${
                  habit.done
                    ? 'bg-[#f7b8cd] text-white'
                    : 'bg-[#f8eef3] text-[#cc96ad] border border-[#efd6e1]'
                }`}
              >
                {habit.done ? '✓' : '○'}
              </div>
              <span className="text-sm">{habit.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-[28px] bg-gradient-to-r from-[#fff4d9] to-[#ffe7f1] p-4 border border-white/80 shadow-sm">
        <div className="text-sm text-[#b47f95]">A gentle reality reminder</div>
        <div className="font-semibold mt-1">Do not let his mood decide whether you are worthy of love today.</div>
        <div className="text-sm text-[#9c7b88] mt-1">
          Bring your attention back to your own life.
        </div>
      </div>
    </GardenLayout>
  )
}

