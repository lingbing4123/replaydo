import { Segmented } from '@mimik/ui';
import { Hand, Zap } from 'lucide-react';
import { i18n } from '#imports';
import type { GuideMeMode } from '@/lib/messaging';

interface ReplayModeSwitchProps {
  value: GuideMeMode;
  onChange: (mode: GuideMeMode) => void;
}

export function ReplayModeSwitch({ value, onChange }: ReplayModeSwitchProps) {
  return (
    <Segmented
      label={i18n.t('replay.mode')}
      value={value}
      options={[
        { value: 'guide', label: i18n.t('guide.guideMe'), Icon: Hand },
        { value: 'auto', label: i18n.t('replay.auto'), Icon: Zap },
      ]}
      onChange={onChange}
    />
  );
}
