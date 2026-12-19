import { BrandMark } from './BrandMark';

interface MascotIconProps {
  size?: number;
  tone?: 'brand' | 'muted';
}

export function MascotIcon({ size = 22, tone = 'brand' }: MascotIconProps) {
  return <BrandMark size={size} className={tone === 'muted' ? 'opacity-55' : ''} />;
}
