import { BrandMark } from '@mimik/ui';

const WIDTH = 84;
const ROWS = [128, 156];

export function PermissionsMascot({ granted }: { granted: boolean[] }) {
  return (
    <span className="relative inline-flex" aria-hidden="true">
      <BrandMark size={WIDTH} />
      <svg viewBox="0 0 200 200" width={WIDTH} height={WIDTH} className="absolute inset-0">
        <rect x={130} y={118} width={54} height={66} rx={8} className="fill-card stroke-primary" strokeWidth={3} />
        <rect x={148} y={110} width={18} height={10} rx={3} className="fill-primary" />
        {ROWS.map((y, row) => (
          <g key={y}>
            {granted[row] ? (
              <>
                <rect x={140} y={y} width={12} height={12} rx={3} className="fill-success" />
                <path
                  d={`M143 ${y + 6} l2.5 2.5 l4.5 -5`}
                  className="stroke-card"
                  strokeWidth={2.2}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <rect x={140} y={y} width={12} height={12} rx={3} className="fill-card stroke-primary" strokeWidth={2} />
            )}
            <path d={`M158 ${y + 6} H176`} className="stroke-lavender" strokeWidth={4} strokeLinecap="round" />
          </g>
        ))}
      </svg>
    </span>
  );
}
