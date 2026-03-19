import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GardenLayout from '../components/GardenLayout'
import { useDependency } from '../state/DependencyContext'

const DURATION_SECONDS = 3 * 60

function formatMMSS(totalSeconds: number) {
  const s = Math.max(0, totalSeconds)
  const mm = Math.floor(s / 60)
  const ss = s % 60
  return `${mm.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}`
}

export default function ExerciseTimer() {
  const navigate = useNavigate()
  const { completeExercise, nudgeDependency } = useDependency()

  const [remaining, setRemaining] = useState(DURATION_SECONDS)
  const [done, setDone] = useState(false)

  const completedRef = useRef(false)
  const endAtRef = useRef<number | null>(null)

  const progressPct = useMemo(() => {
    const elapsed = DURATION_SECONDS - remaining
    return Math.round((elapsed / DURATION_SECONDS) * 100)
  }, [remaining])

  useEffect(() => {
    endAtRef.current = Date.now() + DURATION_SECONDS * 1000

    const tick = () => {
      if (!endAtRef.current) return
      const left = Math.ceil((endAtRef.current - Date.now()) / 1000)
      const next = Math.max(0, left)
      setRemaining(next)
      if (next === 0) {
        setDone(true)
      }
    }

    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!done) return
    if (completedRef.current) return
    completedRef.current = true
    completeExercise()
  }, [done, completeExercise])

  return (
    <GardenLayout showTabs={false}>
      <div className="rounded-[28px] bg-gradient-to-r from-[#f9b8cb] via-[#f8c9d7] to-[#fde4ec] p-5 shadow-lg mb-5 relative overflow-hidden">
        <div className="absolute -right-6 -top-4 w-24 h-24 rounded-full bg-white/25" />
        <div className="text-xs uppercase tracking-[0.3em] text-white/80">3-minute reset</div>
        <div className="mt-3 text-white text-2xl font-semibold leading-tight">
          {done ? 'Practice complete' : 'Breathe. Hold your heart gently.'}
        </div>
        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="text-white">
            <div className="text-5xl font-semibold leading-none">
              {done ? '00:00' : formatMMSS(remaining)}
            </div>
            <div className="text-sm text-white/80 mt-2">Progress: {progressPct}%</div>
          </div>
          <div className="flex-1">
            <div className="h-2.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-white/85"
                style={{ width: `${done ? 100 : progressPct}%` }}
              />
            </div>
            <div className="text-sm text-white/80 mt-2">
              Goal: no overthinking, no proving, care for yourself first.
            </div>
          </div>
        </div>
      </div>

      {!done ? (
        <div className="space-y-4">
          <div className="rounded-[26px] bg-[#fff0f6] p-4 shadow-sm border border-[#ffdce9]">
            <div className="text-sm text-[#ca8ba7]">Practice note</div>
            <div className="font-semibold mt-1">The urge to reach out often means you need steadiness.</div>
            <div className="text-sm text-[#9c7b88] mt-1">
              First, take two gentle breaths: feel your body, notice this moment, then decide.
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              className="w-full rounded-full bg-white/90 text-[#d07097] px-4 py-2 text-sm font-medium border border-[#ffe0ea] shadow-sm"
              onClick={() => navigate('/')}
            >
              Back to Home now
            </button>

            <button
              type="button"
              className="w-full rounded-full bg-[#ffe7ef] text-[#d07097] px-4 py-2 text-sm font-medium border border-[#ffdce9] shadow-sm"
              onClick={() => nudgeDependency(+4)}
            >
              I feel triggered again (tap to raise the dependency index)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-[26px] bg-[#fff0f6] p-4 shadow-sm border border-[#ffdce9]">
            <div className="text-sm text-[#ca8ba7]">You are reclaiming your power</div>
            <div className="font-semibold mt-1">3 minutes complete. Close “proving,” open “self-care.”</div>
            <div className="text-sm text-[#9c7b88] mt-1">
              Before the next urge comes, you have already practiced once.
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              className="w-full rounded-full bg-[#ffe7ef] text-[#d07097] px-4 py-2 text-sm font-medium border border-[#ffdce9] shadow-sm"
              onClick={() => navigate('/')}
            >
              Return to Soft Reset Garden
            </button>
          </div>
        </div>
      )}
    </GardenLayout>
  )
}

