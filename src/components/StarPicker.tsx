const STAR = 'm12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z';

export function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="row" style={{ gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={`${n} 顆星`} onClick={() => onChange(n)}
          style={{ width: 46, height: 46, border: 0, background: 'transparent', padding: 0 }}>
          <svg width="36" height="36" viewBox="0 0 24 24" fill={n <= value ? '#FFB224' : '#E2E8E3'} aria-hidden="true"><path d={STAR} /></svg>
        </button>
      ))}
    </div>
  );
}
