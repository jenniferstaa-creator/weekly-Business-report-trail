import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GardenLayout from '../components/GardenLayout'

type ChatRole = 'user' | 'assistant'
type ChatMessage = {
  id: string
  role: ChatRole
  text: string
  createdAt: number
}

const STORAGE_CHAT_KEY = 'edg_support_chat_v1'
const STORAGE_IMPULSE_KEY = 'edg_impulse_blocker_v1'
const IMPULSE_PHRASE = 'i want to text him'

function makeId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`
}

function includesImpulse(text: string) {
  return text.trim().toLowerCase().includes(IMPULSE_PHRASE)
}

function formatRemaining(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(s / 60)
  const sec = s % 60
  if (m <= 0) return `${sec}s`
  return `${m}m ${sec}s`
}

function generateSupportReply(userText: string) {
  const t = userText.trim().toLowerCase()
  const hasImpulse = includesImpulse(t)

  // Small heuristic responder. No network calls needed.
  if (hasImpulse) {
    return [
      'You are feeling the urge to send the message, and that is very normal.',
      'Urges move like waves. You can let this one pass. His reply does not define your worth.',
      'Start with one tiny step: return attention to your body and take 3 slow breaths (inhale 4, exhale 6).',
      'If it helps, rewrite the urge as self-support: I want to contact him, and I choose to care for myself first.',
    ].join('\n')
  }

  const isNotReply = t.includes('不回') || t.includes('not reply') || t.includes('no reply')
  if (isNotReply) {
    return [
      'When he does not respond, your brain naturally wants immediate explanation.',
      'But a response is not your full value. You can step back and tell yourself: I choose my day first.',
      'A gentle next step: write 1 grounded fact (for example: he may be busy / he may not have seen it / this does not define your dignity).',
    ].join('\n')
  }

  if (t.includes('miss') || t.includes('想') || t.includes('念')) {
    return [
      'Missing someone is tender evidence that you care and need emotional steadiness.',
      'You do not have to act immediately. Hold the feeling gently and ask: what do I really need right now - closeness, certainty, or understanding?',
      'If you want, tell me which response you are hoping for most. I can help turn that into safer self-support.',
    ].join('\n')
  }

  return [
    'Thank you for sharing your real feelings.',
    'Your emotions are asking for protection, not punishing you.',
    'Let us slow down: pause for 10 seconds and do one tiny action (sip water / clench and release your fists / look out the window for 5 seconds).',
    'Then tell me which part feels hardest right now. I will respond gently.',
  ].join('\n')
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export default function Support() {
  const navigate = useNavigate()
  const initialImpulse = (() => {
    const parsed = safeParseJson<{ blockedUntil: number | null; pendingImpulseText: string | null }>(
      localStorage.getItem(STORAGE_IMPULSE_KEY),
    )
    if (!parsed) return { blockedUntil: null, pendingImpulseText: null, modalOpen: false }
    if (parsed.blockedUntil && parsed.pendingImpulseText) {
      return {
        blockedUntil: parsed.blockedUntil,
        pendingImpulseText: parsed.pendingImpulseText,
        modalOpen: true,
      }
    }
    return { blockedUntil: null, pendingImpulseText: null, modalOpen: false }
  })()

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const parsed = safeParseJson<ChatMessage[]>(localStorage.getItem(STORAGE_CHAT_KEY))
    if (!parsed || !Array.isArray(parsed)) return []
    return parsed
      .map((m: unknown) => {
        if (typeof m !== 'object' || m === null) return null
        const obj = m as Record<string, unknown>

        const id = String(obj.id ?? '')
        const role: ChatRole = obj.role === 'assistant' ? 'assistant' : 'user'
        const text = String(obj.text ?? '')

        const createdAtRaw = obj.createdAt
        const createdAtCandidate =
          typeof createdAtRaw === 'number' ? createdAtRaw : Number(createdAtRaw)
        const createdAt = Number.isFinite(createdAtCandidate) ? createdAtCandidate : Date.now()

        const msg: ChatMessage = { id, role, text, createdAt }
        return msg
      })
      .filter((m: ChatMessage | null): m is ChatMessage => Boolean(m?.id) && Boolean(m?.text))
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(messages))
  }, [messages])

  const [inputValue, setInputValue] = useState('')

  const [impulseModalOpen, setImpulseModalOpen] = useState(initialImpulse.modalOpen)
  const [blockedUntil, setBlockedUntil] = useState<number | null>(initialImpulse.blockedUntil)
  const [pendingImpulseText, setPendingImpulseText] = useState<string | null>(
    initialImpulse.pendingImpulseText,
  )
  const [now, setNow] = useState(() => Date.now())

  const pendingAutoSentRef = useRef(false)
  const lastImpulseTriggerRef = useRef<string | null>(null)

  useEffect(() => {
    if (blockedUntil && pendingImpulseText) {
      localStorage.setItem(
        STORAGE_IMPULSE_KEY,
        JSON.stringify({ blockedUntil, pendingImpulseText }),
      )
    } else {
      localStorage.removeItem(STORAGE_IMPULSE_KEY)
    }
  }, [blockedUntil, pendingImpulseText])

  useEffect(() => {
    if (!blockedUntil) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [blockedUntil])

  useEffect(() => {
    if (!blockedUntil || !pendingImpulseText) return
    if (now < blockedUntil) return
    if (pendingAutoSentRef.current) return
    pendingAutoSentRef.current = true

    const userText = pendingImpulseText
    const id = window.setTimeout(() => {
      setImpulseModalOpen(false)
      setBlockedUntil(null)
      setPendingImpulseText(null)
      setInputValue('')

      setMessages((prev) => {
        const reply = generateSupportReply(userText)
        return [
          ...prev,
          { id: makeId(), role: 'user', text: userText, createdAt: Date.now() },
          { id: makeId(), role: 'assistant', text: reply, createdAt: Date.now() + 1 },
        ]
      })
    }, 0)
    return () => window.clearTimeout(id)
  }, [blockedUntil, pendingImpulseText, now])

  const blocked = blockedUntil !== null && blockedUntil > now

  const remainingLabel = useMemo(() => {
    if (!blockedUntil) return null
    return formatRemaining(blockedUntil - now)
  }, [blockedUntil, now])

  const sendDisabled = impulseModalOpen || blocked

  const appendMessagePair = (userText: string) => {
    const reply = generateSupportReply(userText)
    setMessages((prev) => [
      ...prev,
      { id: makeId(), role: 'user', text: userText, createdAt: Date.now() },
      { id: makeId(), role: 'assistant', text: reply, createdAt: Date.now() + 1 },
    ])
  }

  const openImpulseModal = (triggerText: string) => {
    setImpulseModalOpen(true)
    setPendingImpulseText(triggerText)
    setBlockedUntil(null)
    pendingAutoSentRef.current = false
    // keep input content; modal will guide the next step
  }

  const chooseDelay = (minutes: number) => {
    if (!pendingImpulseText) return
    const until = Date.now() + minutes * 60 * 1000
    setBlockedUntil(until)
    pendingAutoSentRef.current = false
  }

  const clearImpulse = () => {
    setImpulseModalOpen(false)
    setBlockedUntil(null)
    setPendingImpulseText(null)
    pendingAutoSentRef.current = false
    setInputValue('')
  }

  const doTaskInstead = () => {
    clearImpulse()
    navigate('/')
  }

  const onSubmit = () => {
    const text = inputValue.trim()
    if (!text) return
    if (includesImpulse(text)) {
      openImpulseModal(text)
      return
    }
    appendMessagePair(text)
    setInputValue('')
  }

  return (
    <GardenLayout showTabs>
      <div className="rounded-[28px] bg-white/75 border border-[#f3d7e3] p-4 shadow-[0_12px_28px_rgba(214,92,145,0.07)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[#c08aa8] font-medium">
              Emotional Support
            </div>
            <h2 className="mt-2 text-[16px] font-semibold text-[#3b1f31]">
              A space to feel held
            </h2>
            <div className="text-[12px] text-[#7a6372] mt-1 leading-relaxed">
              You can share the urge to contact him. No judgment here, only gentle support.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!confirm('Clear this conversation?')) return
              setMessages([])
            }}
            className="h-10 w-10 rounded-[18px] bg-white/60 border border-[#f3d7e3] text-[#bb7f9b] flex items-center justify-center"
            aria-label="Clear chat"
            title="Clear chat"
          >
            ⟳
          </button>
        </div>

        <div className="mt-4 rounded-[24px] bg-white/60 border border-white/70 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/60">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#7a6372] font-semibold">
                Chat
              </span>
              <span className="text-[12px] text-[#bb7f9b]">
                {messages.length ? `${messages.length} messages` : 'Start with one line'}
              </span>
            </div>
          </div>

          <div className="px-3 py-3 max-h-[360px] overflow-auto space-y-2">
            {messages.length === 0 ? (
              <div className="px-3 py-6 text-center text-[13px] text-[#9c7b88] leading-relaxed">
                Try writing:<br />
                "I miss him right now, and I do not know what to do."
              </div>
            ) : null}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-[18px] px-3 py-2 border shadow-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#ffd6e8] border-[#f3b6d0] text-[#5d3d4f]'
                      : 'bg-white/90 border-[#f3d7e3] text-[#5d3d4f]'
                  }`}
                >
                  <div className="text-[13px] leading-relaxed">{m.text}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 border-t border-white/60 bg-white/40">
            <div className="flex gap-2 items-end">
              <textarea
                value={inputValue}
                onChange={(e) => {
                  const v = e.target.value
                  setInputValue(v)
                  if (impulseModalOpen || blockedUntil) return
                  if (!includesImpulse(v)) return
                  const triggerKey = v.trim().toLowerCase()
                  if (lastImpulseTriggerRef.current === triggerKey) return
                  lastImpulseTriggerRef.current = triggerKey
                  openImpulseModal(v.trim())
                }}
                disabled={impulseModalOpen || blocked}
                rows={3}
                placeholder="Write your urge or feeling right now..."
                className="flex-1 rounded-[18px] bg-white/90 border border-[#f3d7e3] px-3 py-2 text-[13px] outline-none text-[#3b1f31] placeholder:text-[#9a7a8c] focus:border-[#f1b8d1] focus:shadow-[0_0_0_4px_rgba(241,184,209,0.25)] disabled:opacity-70"
              />
              <button
                type="button"
                onClick={onSubmit}
                disabled={sendDisabled}
                className="rounded-[18px] bg-gradient-to-r from-[#d9467a] to-[#ea6b97] border border-white/20 px-4 py-2 text-[13px] font-semibold text-white shadow-[0_18px_45px_rgba(217,70,125,0.22)] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Send
              </button>
            </div>

            {impulseModalOpen ? (
              <div className="mt-2 text-[12px] text-[#9c7b88]">
                Let us slow the urge first. You can delay for a while, or do a gentle task right now.
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {impulseModalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/20 flex items-end sm:items-center justify-center p-2">
          <div className="w-full max-w-[392px] rounded-[28px] bg-white/90 backdrop-blur border border-[#f3d7e3] shadow-[0_30px_90px_rgba(214,92,145,0.25)] overflow-hidden">
            <div className="px-4 py-4 border-b border-white/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.3em] text-[#c08aa8] font-medium">
                    Impulse Blocker
                  </div>
                  <h3 className="mt-2 text-[16px] font-semibold text-[#3b1f31]">
                    Pause before reaching out
                  </h3>
                  <div className="text-[12px] text-[#7a6372] mt-1 leading-relaxed">
                    This is not because you are not enough. Your heart is asking for safety. Let us delay the urge.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearImpulse}
                  className="h-10 w-10 rounded-[18px] bg-white/60 border border-[#f3d7e3] text-[#bb7f9b] flex items-center justify-center"
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="px-4 py-4 space-y-3">
              <div className="rounded-[22px] bg-white/75 border border-[#f3d7e3] p-3">
                <div className="text-[13px] font-semibold text-[#5d3d4f]">
                  Gentle reminders
                </div>
                <div className="text-[12px] text-[#9c7b88] mt-2 leading-relaxed whitespace-pre-wrap">
                  {[
                    '1) When urge appears, you are not broken. It is a signal that you need support.',
                    '2) His response does not equal your value.',
                    '3) Pause first. Your heart will feel steadier.',
                  ].join('\n')}
                </div>
              </div>

              {blockedUntil ? (
                <div className="text-center text-[12px] text-[#9c7b88]">
                  Countdown: {remainingLabel}
                </div>
              ) : (
                <div className="text-center text-[12px] text-[#9c7b88]">
                  You can delay before deciding.
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => chooseDelay(10)}
                  className="rounded-[18px] bg-[#ffd6e8] border border-[#f3b6d0] px-2 py-2 text-[12px] font-semibold text-[#6f2b4a]"
                >
                  Delay 10 min
                </button>
                <button
                  type="button"
                  onClick={() => chooseDelay(30)}
                  className="rounded-[18px] bg-[#fff0f6] border border-[#ffdce9] px-2 py-2 text-[12px] font-semibold text-[#6f2b4a]"
                >
                  Delay 30 min
                </button>
                <button
                  type="button"
                  onClick={() => chooseDelay(60)}
                  className="rounded-[18px] bg-white/80 border border-[#f3d7e3] px-2 py-2 text-[12px] font-semibold text-[#6f2b4a]"
                >
                  Delay 1 hour
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={doTaskInstead}
                  className="rounded-[18px] bg-white/75 border border-[#f3d7e3] px-3 py-2 text-[13px] font-semibold text-[#3b1f31] shadow-sm"
                >
                  Do a gentle task now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // A gentle “close” that clears the urge draft,
                    // but still lets the user talk to the AI freely.
                    const text = pendingImpulseText ?? inputValue
                    clearImpulse()
                    if (!text) return
                    setMessages((prev) => [
                      ...prev,
                      {
                        id: makeId(),
                        role: 'assistant',
                        text:
                          'I hear your urge. Thank you for pausing.\nNow return attention to yourself: sip water, take 3 slow breaths, then write one kind sentence to yourself.',
                        createdAt: Date.now(),
                      },
                    ])
                  }}
                  className="rounded-[18px] bg-[#ffeaf4] border border-[#f3d7e3] px-3 py-2 text-[13px] font-semibold text-[#6f2b4a] shadow-sm"
                >
                  I choose self-care first
                </button>
              </div>

              {pendingImpulseText ? (
                <div className="text-[12px] text-[#9c7b88] leading-relaxed">
                  You wrote: <span className="font-semibold">{pendingImpulseText}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </GardenLayout>
  )
}

