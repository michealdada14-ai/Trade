type Props = { id: string; name: string; explain: string; shown: string; low: number; high: number; step: number; value: number; onChange: (value: number) => void };

export function Slider({ id, name, explain, shown, low, high, step, value, onChange }: Props) {
  const fill = Math.min(100, Math.max(0, ((value - low) / (high - low)) * 100));
  return (
    <div className="border-t border-line py-4">
      <label htmlFor={id} className="flex items-baseline justify-between gap-4"><span>{name}</span><span className="figure text-lg">{shown}</span></label>
      <input id={id} type="range" min={low} max={high} step={step} value={value} aria-valuetext={shown} aria-describedby={`${id}-help`} onChange={(e) => onChange(Number(e.target.value))} className="slider" style={{ "--fill": `${fill}%` } as React.CSSProperties} />
      <p id={`${id}-help`} className="text-sm text-soft">{explain}</p>
    </div>
  );
}
