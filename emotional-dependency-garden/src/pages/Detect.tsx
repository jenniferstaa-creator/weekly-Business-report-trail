import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GardenLayout from '../components/GardenLayout'

type Option = { id: string; label: string; points: number }
type Question = { id: string; prompt: string; options: Option[] }

const questions: Question[] = [
  {
    id: 'q1',
    prompt: 'When he does not reply, what do you do first most often?',
    options: [
      { id: 'a', label: 'Keep refreshing chat until a reply appears', points: 3 },
      { id: 'b', label: 'Start guessing reasons and what he thinks', points: 2 },
      { id: 'c', label: 'Do something else first, check later', points: 1 },
      { id: 'd', label: 'Set it down for now and live my day', points: 0 },
    ],
  },
  {
    id: 'q2',
    prompt: 'When an occasional reply appears, your emotion feels like:',
    options: [
      { id: 'a', label: 'Instant high, like a reward lights me up', points: 3 },
      { id: 'b', label: 'Happy but anxious, hard to stop', points: 2 },
      { id: 'c', label: 'Glad for a moment, but not pulled away', points: 1 },
      { id: 'd', label: 'Stable: his reply does not define my value', points: 0 },
    ],
  },
  {
    id: 'q3',
    prompt: 'When you start replaying his behavior, you usually:',
    options: [
      { id: 'a', label: 'Analyze repeatedly what he really means', points: 3 },
      { id: 'b', label: 'Use hints/tests to get an explanation', points: 2 },
      { id: 'c', label: 'Pause and write one reality-based note', points: 1 },
      { id: 'd', label: 'Bring attention back to my own day', points: 0 },
    ],
  },
  {
    id: 'q4',
    prompt: 'When he is absent or busy, your life feels:',
    options: [
      { id: 'a', label: 'Almost paused, waiting for him to return', points: 3 },
      { id: 'b', label: 'Half living, half waiting', points: 2 },
      { id: 'c', label: 'Still functioning but often distracted', points: 1 },
      { id: 'd', label: 'I keep my own rhythm and choices', points: 0 },
    ],
  },
  {
    id: 'q5',
    prompt: 'When you feel like contacting him, you usually:',
    options: [
      { id: 'a', label: 'Send impulsively and cannot stop', points: 3 },
      { id: 'b', label: 'Try to hold back, then still send', points: 2 },
      { id: 'c', label: 'Wait 10 minutes and do one grounding step first', points: 1 },
      { id: 'd', label: 'Do not send. Care for myself first, then decide', points: 0 },
    ],
  },
]

function getQoi(totalPoints: number) {
  const maxPoints = questions.reduce((sum, q) => sum + Math.max(...q.options.map((o) => o.points)), 0)
  if (maxPoints <= 0) return 0
  return Math.round((totalPoints / maxPoints) * 100)
}

function getResultByQoi(qoi: number) {
  if (qoi >= 80) {
    return {
      tag: 'High risk',
      tone: 'High risk',
      conclusion: 'This is less about love and more about handing your dignity to unpredictable replies.',
      advice: 'Start with one step today: replace “waiting for him” with “choosing me.” Begin with a 3-minute reset.',
    }
  }
  if (qoi >= 60) {
    return {
      tag: 'Triggered',
      tone: 'Needs grounding',
      conclusion: 'Your emotions are overworking for him, and you are grading yourself by his response.',
      advice: 'No need to prove anything right now. Bring attention back to your day and write one grounded note.',
    }
  }
  if (qoi >= 40) {
    return {
      tag: 'Wavering',
      tone: 'You are close',
      conclusion: 'You are becoming clearer, but his messages can still pull you into old loops.',
      advice: 'Skip replaying today. Do one small step: bring your emotions back to yourself.',
    }
  }
  return {
    tag: 'Grounded',
    tone: 'Steady',
    conclusion: 'Your heart is no longer using one person as the only switch. You are protecting yourself better.',
    advice: 'Keep this pace. Make grounded choices a habit, not a one-time push.',
  }
}

export default function Detect() {
  const navigate = useNavigate()
  const [answers, setAnswers] = useState<Record<string, string>>({})

  const { qoi, completed } = useMemo(() => {
    let totalPoints = 0
    let doneCount = 0

    for (const q of questions) {
      const chosen = answers[q.id]
      if (!chosen) continue
      doneCount += 1
      const opt = q.options.find((o) => o.id === chosen)
      if (opt) totalPoints += opt.points
    }

    return {
      qoi: getQoi(totalPoints),
      completed: doneCount === questions.length,
    }
  }, [answers])

  const result = useMemo(() => getResultByQoi(qoi), [qoi])

  return (
    <GardenLayout showTabs>
      <div className="rounded-[28px] bg-gradient-to-r from-[#fff4d9] to-[#ffe7f1] p-4 border border-white/80 shadow-sm mb-5">
        <div className="text-sm text-[#b47f95]">Attachment check-in</div>
        <div className="font-semibold mt-1">Answer 5 questions to estimate your QOI (dependency index)</div>
        <div className="text-sm text-[#9c7b88] mt-1">
          {completed
            ? 'Completed'
            : `${questions.length - Object.keys(answers).length} question(s) left`}
        </div>
      </div>

      <div className="space-y-3 mb-5">
        {questions.map((q, idx) => {
          const chosen = answers[q.id]
          return (
            <div key={q.id} className="rounded-[26px] bg-[#fff0f6] p-4 shadow-sm border border-[#ffdce9]">
              <div className="text-sm text-[#ca8ba7] mb-3">
                {idx + 1} / {questions.length}
              </div>
              <div className="font-semibold text-[#5d3d4f] mb-3">{q.prompt}</div>
              <div className="space-y-2">
                {q.options.map((o) => {
                  const isActive = chosen === o.id
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: o.id }))}
                      className={`w-full text-left rounded-2xl px-3 py-3 border transition-colors ${
                        isActive
                          ? 'bg-white border-[#ffdce9] shadow-sm'
                          : 'bg-white/70 border-white/40 hover:border-[#f1c6d9]'
                      }`}
                      aria-pressed={isActive}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-sm text-[#5d3d4f]">{o.label}</span>
                        <span className="text-xs text-[#ca8ba7]">+{o.points}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <div className="rounded-[28px] bg-white p-5 shadow-sm border border-[#ffe0ea]">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm text-[#ca8ba7]">Your QOI (dependency index)</div>
          <div className="inline-flex rounded-full bg-[#ffe7ef] px-3 py-1 text-xs text-[#d17d9f]">
            {result.tag}
          </div>
        </div>
        <div className="text-4xl font-semibold leading-tight">{qoi}</div>
        <div className="text-sm text-[#9c7b88] mt-1">{result.tone}</div>

        <div className="mt-4 rounded-[24px] bg-[#fff0f6] p-4 border border-[#ffdce9]">
          <div className="text-sm text-[#b47f95] font-medium">Gentle reality check</div>
          <div className="font-semibold mt-2 leading-snug text-[#5d3d4f]">{result.conclusion}</div>
          <div className="text-sm text-[#9c7b88] mt-2 leading-relaxed">{result.advice}</div>
        </div>

        <div className="mt-4 flex gap-3">
          <button
            type="button"
            className="flex-1 rounded-full bg-[#ffe7ef] text-[#d07097] px-4 py-2 text-sm font-medium border border-[#ffdce9] shadow-sm"
            onClick={() => navigate('/')}
          >
            Back to Soft Reset Garden
          </button>
          <button
            type="button"
            className="flex-1 rounded-full bg-white/90 text-[#d07097] px-4 py-2 text-sm font-medium border border-white/80 shadow-sm"
            onClick={() => navigate('/exercise')}
            disabled={!completed}
            aria-disabled={!completed}
          >
            Start practice now
          </button>
        </div>
      </div>
    </GardenLayout>
  )
}

