import {
  HeartPulse,
  MessageSquare,
  MessagesSquare,
  Music2,
  PlaySquare,
  Sparkles,
} from 'lucide-react';
import type { PlatformConfig } from '../types/platform';

interface PlatformIconProps {
  name: PlatformConfig['iconName'];
  className?: string;
}

export function PlatformIcon({ name, className = 'w-6 h-6' }: PlatformIconProps) {
  switch (name) {
    case 'Music2':
      return <Music2 className={className} />;
    case 'HeartPulse':
      return <HeartPulse className={className} />;
    case 'MessageSquare':
      return <MessageSquare className={className} />;
    case 'PlaySquare':
      return <PlaySquare className={className} />;
    case 'MessagesSquare':
      return <MessagesSquare className={className} />;
    case 'Sparkles':
    default:
      return <Sparkles className={className} />;
  }
}
