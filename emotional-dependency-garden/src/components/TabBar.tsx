import { useLocation, useNavigate } from 'react-router-dom'

type Tab = {
  key: string
  label: string
  icon: string
  to: string
}

const tabs: Tab[] = [
  { key: 'home', label: 'Home', icon: '🏠', to: '/' },
  { key: 'detect', label: 'Check', icon: '🕵️', to: '/detect' },
  { key: 'calm', label: 'Calm', icon: '🌷', to: '/calm' },
  { key: 'me', label: 'Me', icon: '👤', to: '/me' },
  { key: 'support', label: 'Support', icon: '💗', to: '/support' },
]

export default function TabBar() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div className="grid grid-cols-5 gap-1 text-center">
      {tabs.map((tab) => {
        const isActive =
          tab.to === '/'
            ? location.pathname === '/'
            : location.pathname.startsWith(tab.to)
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => navigate(tab.to)}
            className="relative flex flex-col items-center justify-center gap-1 py-2 rounded-[18px] transition"
            aria-current={isActive ? 'page' : undefined}
          >
            <div
              className={`h-9 w-9 rounded-[22px] flex items-center justify-center border transition-all ${
                isActive
                  ? 'bg-[#ffe3f0] border-[#ffdce9] shadow-[0_12px_26px_rgba(214,92,145,0.14)]'
                  : 'bg-white/55 border-white/70'
              }`}
            >
              <span className={`${isActive ? 'text-xl' : 'text-base'}`}>
                {tab.icon}
              </span>
            </div>
            <span
              className={`text-[11px] leading-tight ${
                isActive ? 'text-[#d86896] font-semibold' : 'text-[#b68ea2]'
              }`}
            >
              {tab.label}
            </span>

            {isActive ? (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1.5 w-8 rounded-full bg-[#ffd0e4] border border-white/70 shadow-sm" />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

