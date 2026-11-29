import {
  Axe,
  BookOpen,
  Camera,
  Droplets,
  Globe,
  Grid,
  Hammer,
  Home,
  Laptop,
  Leaf,
  Paintbrush,
  Printer,
  Scissors,
  Smartphone,
  Sparkles,
  Sprout,
  Truck,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';

export function CategoryIcon({ icon, className = 'w-4 h-4' }: { icon: string; className?: string }) {
  switch (icon) {
    case 'zap':
      return <Zap className={className} />;
    case 'droplets':
      return <Droplets className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'hammer':
      return <Hammer className={className} />;
    case 'axe':
      return <Axe className={className} />;
    case 'paintbrush':
      return <Paintbrush className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'printer':
      return <Printer className={className} />;
    case 'camera':
      return <Camera className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'scissors':
      return <Scissors className={className} />;
    case 'book-open':
      return <BookOpen className={className} />;
    case 'sprout':
      return <Sprout className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    default:
      return <Grid className={className} />;
  }
}
