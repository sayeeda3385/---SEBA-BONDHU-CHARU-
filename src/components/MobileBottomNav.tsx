import { CalendarCheck2, Home, LifeBuoy, PlusCircle, User } from 'lucide-react';
import type { AppTab } from './Header';

interface MobileBottomNavProps {
  activeTab: AppTab;
  userPanelSection: 'contributions' | 'profile';
  lang: 'bn' | 'en';
  onNavigate: (tab: AppTab, panelSection?: 'contributions' | 'profile') => void;
}

export function MobileBottomNav({
  activeTab,
  userPanelSection,
  lang,
  onNavigate,
}: MobileBottomNavProps) {
  const items: Array<{
    id: string;
    label: string;
    active: boolean;
    icon: typeof Home;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: lang === 'bn' ? 'হোম' : 'Home',
      active: activeTab === 'discover',
      icon: Home,
      onClick: () => onNavigate('discover'),
    },
    {
      id: 'bookings',
      label: lang === 'bn' ? 'বুকিং' : 'Bookings',
      active: activeTab === 'bookings',
      icon: CalendarCheck2,
      onClick: () => onNavigate('bookings'),
    },
    {
      id: 'add',
      label: lang === 'bn' ? 'যুক্ত করুন' : 'Add',
      active: activeTab === 'user_panel' && userPanelSection === 'contributions',
      icon: PlusCircle,
      onClick: () => onNavigate('user_panel', 'contributions'),
    },
    {
      id: 'support',
      label: lang === 'bn' ? 'যোগাযোগ' : 'Contact',
      active: activeTab === 'support',
      icon: LifeBuoy,
      onClick: () => onNavigate('support'),
    },
    {
      id: 'profile',
      label: lang === 'bn' ? 'প্যানেল' : 'Profile',
      active: activeTab === 'user_panel' && userPanelSection === 'profile',
      icon: User,
      onClick: () => onNavigate('user_panel', 'profile'),
    },
  ];

  return (
    <nav
      aria-label={lang === 'bn' ? 'মোবাইল নেভিগেশন' : 'Mobile Navigation'}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-15 bg-[#071D15]/95 backdrop-blur-md border-t border-[#194233] grid grid-cols-5 items-center px-1"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              item.active ? 'text-[#F1F7F4]' : 'text-[#8BB3A3] hover:text-[#E6F2EC]'
            }`}
          >
            <span
              className={`px-3.5 py-0.5 rounded-full transition-colors ${
                item.active ? 'bg-[#9A3D12] text-white' : 'bg-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span className="truncate max-w-full px-1">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
