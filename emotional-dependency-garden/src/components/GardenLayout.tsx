import { type ReactNode } from 'react'
import TabBar from './TabBar'

export default function GardenLayout({
  children,
  showTabs = true,
}: {
  children: ReactNode
  showTabs?: boolean
}) {
  return (
    <div
      className="min-h-screen text-[#5d3d4f] flex items-center justify-center p-4 sm:p-6"
      style={{
        background:
          'linear-gradient(180deg, #fff2f7 0%, #fff8ee 55%, #ffffff 100%)',
      }}
    >
      <div className="w-[392px] max-w-full rounded-[44px] bg-[#fffafc] shadow-[0_30px_90px_rgba(214,92,145,0.14)] overflow-hidden border border-white/80 relative">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top,_rgba(255,216,236,0.45),transparent_60%)]" />

        <div
          className={`relative px-6 pt-7 ${
            showTabs ? 'pb-32' : 'pb-10'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="relative">
              <div className="rounded-[18px] bg-white/45 backdrop-blur px-3 py-2 border border-white/70">
                <div className="text-[11px] tracking-[0.34em] uppercase text-[#b24a6a] font-medium">
                  soft reset
                </div>
                <h1 className="text-2xl font-semibold mt-1 leading-tight text-[rgba(247,171,231,1)] [text-shadow:0_1px_0_rgba(255,255,255,0.55)]">
                  Soft Reset Garden
                </h1>
                <p className="text-sm text-[#7e3a59] mt-1">
                  gently bringing your emotions back to you
                </p>
              </div>
            </div>
            <div className="h-12 w-12 rounded-[26px] bg-[#ffeaf4] flex items-center justify-center border border-[#ffdce9] shadow-[0_10px_22px_rgba(214,92,145,0.10)] text-xl">
              <span>🎀</span>
            </div>
          </div>

          {children}
        </div>

        {showTabs ? (
          <div className="absolute bottom-4 left-4 right-4 bg-white/60 backdrop-blur rounded-[28px] border border-[#f3d7e3] shadow-[0_18px_45px_rgba(214,92,145,0.10)] px-3 py-2">
            <TabBar />
          </div>
        ) : null}
      </div>
    </div>
  )
}

