// Barre de progression en « blocs » pixel (10 cases)
export default function ProgressBar({ percent, label }: { percent: number | null; label?: string }) {
  const filled = percent === null ? 0 : Math.round(percent / 10)
  return (
    <div className="progress-bar" role="progressbar" aria-valuenow={percent ?? undefined} aria-valuemin={0} aria-valuemax={100}>
      <span className="progress-cells">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={i < filled ? 'cell filled' : 'cell'} />
        ))}
      </span>
      <span className="progress-label">{label ?? (percent === null ? '' : `${percent} %`)}</span>
    </div>
  )
}
