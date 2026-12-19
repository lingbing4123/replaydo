interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 64, className = '' }: BrandMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="200" height="200" rx="40" fill="#000C18" />
      <g stroke="#00FCFE" strokeWidth="7" strokeLinejoin="round" fill="none">
        <path d="M67 55 H133 L145 67 V133 L133 145 H67 L55 133 V67 Z" />
        <path d="M78 55 V28 M100 55 V22 M122 55 V28" />
        <path d="M78 145 V172 M100 145 V178 M122 145 V172" />
        <path d="M55 82 H28 M55 118 H28" />
        <path d="M145 82 H172 M145 118 H172" />
      </g>
      <circle cx="100" cy="100" r="10" fill="#B600FD" />
    </svg>
  );
}
