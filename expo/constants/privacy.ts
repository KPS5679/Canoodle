import { Globe, Users, EyeOff, type LucideIcon } from 'lucide-react-native';
import type { PrivacyMode } from '@/types';

/** The three privacy modes as shown in Settings and onboarding. */
export const PRIVACY_OPTIONS: { mode: PrivacyMode; label: string; description: string; icon: LucideIcon }[] = [
  {
    mode: 'public',
    label: 'Public',
    description: 'Anyone can see your pins, profile insights, and global ranking.',
    icon: Globe,
  },
  {
    mode: 'friends',
    label: 'Friends',
    description: 'Only friends can see your pins and profile insights. You only appear in friends’ rankings, never global.',
    icon: Users,
  },
  {
    mode: 'secret',
    label: 'Secret Diary',
    description: 'Only you can see your pins and profile insights — not even friends. You’re excluded from all rankings.',
    icon: EyeOff,
  },
];

