import {
  AudioLines,
  BookOpen,
  Camera,
  Code2,
  Compass,
  Component,
  Frame,
  Globe,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Monitor,
  Palette,
  PenTool,
  PlayCircle,
  Presentation,
  Shapes,
  Sliders,
  SlidersHorizontal,
  Table2,
  Terminal,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  BookOpen,
  PenTool,
  TrendingUp,
  Compass,
  LayoutTemplate,
  Layers,
  Table2,
  Presentation,
  Palette,
  Component,
  Shapes,
  Frame,
  Code2,
  Globe,
  SlidersHorizontal,
  PlayCircle,
  Monitor,
  Terminal,
  Sliders,
  Camera,
  AudioLines,
};

interface CategoryIconProps {
  name: string;
  className?: string;
}

export function CategoryIcon({ name, className = 'w-5 h-5' }: CategoryIconProps) {
  const Icon = ICONS[name] ?? LayoutGrid;
  return <Icon className={className} aria-hidden="true" />;
}
