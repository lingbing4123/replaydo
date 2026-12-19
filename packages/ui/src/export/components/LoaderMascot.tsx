import { BrandMark } from '../../common/components/BrandMark';

const WAVES = ['M6 20 Q12 28 6 36', 'M16 12 Q26 28 16 44', 'M26 4 Q40 28 26 52'];

export function LoaderMascot({ filming, size = 128 }: { filming: boolean; size?: number }) {
  return (
    <span className="light relative inline-flex" aria-hidden="true">
      <BrandMark size={size} className={filming ? 'animate-pulse' : ''} />
      <svg
        viewBox="0 0 40 56"
        width={Math.round(size * 0.3)}
        className={`absolute left-full top-[40%] -ml-2 stroke-primary transition-opacity duration-300 ${
          filming ? 'opacity-0' : 'opacity-100'
        }`}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
      >
        {WAVES.map((d, i) => (
          <path key={d} d={d} className="animate-wave" style={{ animationDelay: `${i * 200}ms` }} />
        ))}
      </svg>
    </span>
  );
}
