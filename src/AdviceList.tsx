import type { Advice } from './advice'

export default function AdviceList({ advice }: { advice: Advice[] }) {
  if (!advice.length) return <p className="mt-4 text-center text-ink/70">Upload more months to get advice.</p>
  return (
    <>
      {(['Money in', 'Spending'] as const).map((area) => {
        const list = advice.filter((a) => a.area === area)
        return list.length > 0 && (
          <section key={area} className="mt-5">
            <h2 className="text-lg font-semibold">{area === 'Money in' ? 'How your money comes in' : 'How you spend'}</h2>
            <ul className="mt-2 space-y-3">
              {list.map((a) => (
                <li key={a.id} className="animate-rise rounded-3xl border border-lilac bg-white p-4 shadow-sm">
                  <h3 className="font-semibold break-words">{a.title}</h3>
                  <p className="mt-1 text-sm">{a.insight}</p>
                  {a.meter && (
                    <div className="mt-3">
                      <div className="h-2 rounded-full bg-blush">
                        <div className={`h-full origin-left animate-grow-x rounded-full ${area === 'Money in' ? 'bg-plum' : 'bg-[#e0669a]'}`} style={{ width: `${a.meter.value}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-ink/70">{a.meter.value}% {a.meter.label}</p>
                    </div>
                  )}
                  <p className="mt-3 rounded-2xl bg-lilac p-3 text-sm"><span className="font-semibold">Try this: </span>{a.action}</p>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
