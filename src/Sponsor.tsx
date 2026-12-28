/** The sponsor card, in chat-app greens. The icon is a plain speech bubble, not any company's logo. */
export default function Sponsor() {
  return (
    <footer className="relative mt-10 animate-rise overflow-hidden rounded-3xl bg-linear-to-br from-[#0b7563] to-[#054d44] p-5 text-center text-white shadow-lg print:hidden">
      <span aria-hidden="true" className="absolute -top-10 -right-8 size-32 rounded-full bg-white/10" />
      <span aria-hidden="true" className="absolute -bottom-12 -left-10 size-36 rounded-full border-[12px] border-white/10" />
      <p className="relative text-xs font-semibold tracking-[0.25em] uppercase">Sponsored by</p>
      <a href="https://theprompt.org.ng" target="_blank" rel="noopener noreferrer"
        className="relative mt-1 inline-block max-w-full py-2 font-display text-2xl font-bold break-words underline decoration-[#25d366] decoration-2 underline-offset-4">
        theprompt.org.ng
      </a>
      <a href="https://wa.me/2349072558414" target="_blank" rel="noopener noreferrer"
        className="relative mt-3 flex items-center justify-center gap-3 rounded-full bg-[#25d366] px-4 py-3 text-[#04352d] shadow-md transition-transform active:scale-95">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8 shrink-0" fill="currentColor">
          <path d="M12 3C6.5 3 2 6.8 2 11.5c0 2.200 1 4.200 2.600 5.700L3.500 21l4.400-1.700c1.300.45 2.700.7 4.100.7 5.500 0 10-3.800 10-8.500S17.500 3 12 3Z" />
          <path d="M7.5 11.5h.01M12 11.5h.01M16.5 11.5h.01" stroke="#25d366" strokeWidth="2.400" strokeLinecap="round" />
        </svg>
        <span className="text-left leading-tight">
          <span className="block text-xs font-semibold">Chat on WhatsApp</span>
          <span className="block text-lg font-bold">09072558414</span>
        </span>
      </a>
    </footer>
  )
}
