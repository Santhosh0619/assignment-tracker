// green circle that pops in with a check mark drawn inside it
export default function AnimatedCheck({ size = 56, ring = false }) {
  return (
    <span
      className={`inline-flex animate-pop items-center justify-center rounded-full bg-green-500 ${ring ? 'animate-pulse-ring' : ''}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 52 52" width={size * 0.6} height={size * 0.6} fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path className="animate-draw" style={{ strokeDasharray: 44 }} d="M12 27l9 9 19-20" />
      </svg>
    </span>
  )
}
