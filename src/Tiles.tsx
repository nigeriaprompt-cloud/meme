export default function Tiles({ year }: { year: number }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {([
        [`#milestones-${year}`, 'Milestones', 'Share your wins', 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z'],
        [`#wrapped-${year}`, 'Wrapped', `${year} story`, 'M8 5v14l11-7z'],
        [`#whatif-${year}`, 'What if?', 'Spend less', 'M4 7h10m4 0h2M4 17h4m4 0h8M16 5v4M10 15v4'],
        [`#report-${year}`, 'Report', 'Save as PDF', 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6'],
      ] as const).map(([href, title, hint, icon]) => (
        <a key={title} href={href} className="flex flex-col items-center gap-1 rounded-2xl border border-plum/10 bg-white px-1 py-3 text-center shadow-sm">
          <span className="flex size-10 items-center justify-center rounded-full bg-lilac text-plum">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
          </span>
          <span className="text-sm font-semibold">{title}</span>
          <span className="text-xs text-ink/70">{hint}</span>
        </a>
      ))}
    </div>
  )
}
