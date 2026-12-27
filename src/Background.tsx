/** Slow 3D scenery behind every screen. CSS transforms only, so it stays light (see index.css). */
export default function Background() {
  return (
    <div aria-hidden="true" className="bg3d">
      <div className="floor" />
      <span className="coin coin-a" />
      <span className="coin coin-b" />
      <span className="coin coin-c" />
    </div>
  )
}
