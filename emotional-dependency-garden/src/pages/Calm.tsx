import { useNavigate } from 'react-router-dom'
import GardenLayout from '../components/GardenLayout'
import { useDependency } from '../state/DependencyContext'

const feed = [
  {
    title: 'You are not just missing him, you are waiting for a reward',
    desc: 'When someone is inconsistent, the brain can treat rare replies like a reward.',
    tag: 'Grounding reminder',
  },
  {
    title: 'Do not replay his attitude today',
    desc: 'Bring attention from “what he thinks” back to “how I live today.”',
    tag: 'Gentle boundary',
  },
] as const

export default function Calm() {
  const navigate = useNavigate()
  const { dependencyIndex, sobrietyMoments, pullAttention, startExercise } = useDependency()

  const onStart = () => {
    startExercise()
    navigate('/exercise')
  }

  return (
    <GardenLayout showTabs>
      <div className="rounded-[28px] bg-gradient-to-br from-[#f9b8cb] via-[#f8c9d7] to-[#fde4ec] p-5 shadow-lg mb-5 relative overflow-hidden">
        <div className="absolute -right-6 -top-4 w-24 h-24 rounded-full bg-white/25" />
        <div className="absolute right-8 top-10 text-4xl opacity-60">🌷</div>
        <div className="text-xs uppercase tracking-[0.3em] text-white/80">Reset practice</div>
        <div className="mt-3 text-white text-2xl font-semibold leading-tight">
          Give yourself a chance to choose again.<br />
          Three minutes is enough.
        </div>
        <button
          type="button"
          className="mt-4 rounded-full bg-white/85 text-[#d07097] px-4 py-2 text-sm font-medium shadow"
          onClick={onStart}
        >
          Start 3-minute reset
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <button
          type="button"
          onClick={pullAttention}
          className="rounded-[24px] bg-white/85 backdrop-blur p-4 shadow-sm border border-[#ffe2ec] text-left"
          aria-label="Tap to bring attention back to yourself"
        >
          <div className="flex items-center justify-between text-sm text-[#bb7f9b]">
            <span>Dependency index today</span>
            <span>🫧</span>
          </div>
          <div className="text-2xl font-semibold mt-2">{dependencyIndex}</div>
          <div className="text-xs text-[#b0899a] mt-1">Tap once to bring your attention back</div>
        </button>

        <div className="rounded-[24px] bg-white/85 backdrop-blur p-4 shadow-sm border border-[#ffe2ec]">
          <div className="flex items-center justify-between text-sm text-[#bb7f9b]">
            <span>Grounded moments</span>
            <span>🌷</span>
          </div>
          <div className="text-2xl font-semibold mt-2">
            {sobrietyMoments} total
          </div>
          <div className="text-xs text-[#b0899a] mt-1">Each one brings you closer to yourself</div>
        </div>
      </div>

      <div className="mb-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Grounding cards</h2>
          <span className="text-xs text-[#ca8ba7]">Read one again</span>
        </div>
        <div className="space-y-3">
          {feed.map((item) => (
            <div
              key={item.title}
              className="rounded-[24px] bg-white p-4 shadow-sm border border-[#ffe0ea]"
            >
              <div className="inline-flex rounded-full bg-[#ffe7ef] px-2.5 py-1 text-[11px] text-[#d17d9f] mb-2">
                {item.tag}
              </div>
              <div className="font-semibold leading-snug">{item.title}</div>
              <div className="text-sm text-[#9f7d8d] mt-1 leading-relaxed">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[28px] bg-gradient-to-r from-[#fff4d9] to-[#ffe7f1] p-4 border border-white/80 shadow-sm">
        <div className="text-sm text-[#b47f95]">A gentle reminder</div>
        <div className="font-semibold mt-1">You are not waiting for his reply, you are waiting to feel settled.</div>
        <div className="text-sm text-[#9c7b88] mt-1">
          One grounding practice helps more than replaying things a hundred times.
        </div>
      </div>
    </GardenLayout>
  )
}

