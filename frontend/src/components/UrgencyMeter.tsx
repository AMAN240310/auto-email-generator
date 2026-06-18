import { EmailCategory, CATEGORY_COLORS } from '../types';

interface UrgencyMeterProps {
  score?: number;
  category?: EmailCategory;
}

export default function UrgencyMeter({ score, category }: UrgencyMeterProps) {
  if (score === undefined || !category) {
    return (
      <div className="flex items-end gap-[2px] h-5 w-5" title="Awaiting triage">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="w-[3px] bg-base-border rounded-sm animate-pulse"
            style={{ height: `${i * 4}px`, animationDelay: `${i * 80}ms` }}
          />
        ))}
      </div>
    );
  }
  const filledBars = Math.max(1, Math.ceil((score / 100) * 5));
  const color = CATEGORY_COLORS[category];
  return (
    <div className="flex items-end gap-[2px] h-5 w-5" title={`Urgency: ${score}/100`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="w-[3px] rounded-sm transition-colors duration-300"
          style={{ height: `${i * 4}px`, backgroundColor: i <= filledBars ? color : '#2C3640' }}
        />
      ))}
    </div>
  );
}
