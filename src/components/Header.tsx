import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { UserAccount } from '../lib/types';

export type AppTab = 'discover' | 'bookings' | 'user_panel' | 'support' | 'admin' | 'ai';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  currentUser: UserAccount | null;
  lang?: 'bn' | 'en';
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Header({
  activeTab,
  onSelectTab,
  currentUser,
  lang = 'bn',
  onOpenAuth,
  onLogout,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

  const navItems: { id: AppTab; label: string; show: boolean }[] = [
    { id: 'discover', label: lang === 'bn' ? 'সেবা খুঁজুন' : 'Explore', show: true },
    { id: 'bookings', label: lang === 'bn' ? 'আমার বুকিং' : 'Bookings', show: true },
    { id: 'user_panel', label: lang === 'bn' ? 'ইউজার প্যানেল' : 'User Panel', show: true },
    { id: 'support', label: lang === 'bn' ? 'যোগাযোগ ও সহায়তা' : 'Contact & Support', show: true },
    { id: 'admin', label: lang === 'bn' ? 'অ্যাডমিন' : 'Admin', show: isAdmin },
  ];

  const visibleLinks = navItems.filter((i) => i.show).slice(0, 5);

  return (
    <header className="sticky top-0 z-40 bg-[#071D15]/95 backdrop-blur-md border-b border-[#194233]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand mark + single-line title */}
        <button
          type="button"
          onClick={() => onSelectTab('discover')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-emerald-400 rounded-md"
        >
          <img
            src="/assets/aistudio/Charu_Logo_bb9943f1.jpeg"
            alt="সেবা বন্ধু (চারু) লোগো"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-amber-400/50 bg-[#0D261D] shrink-0"
          />
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#F1F7F4] whitespace-nowrap shrink-0">
            {lang === 'bn' ? 'সেবা বন্ধু (চারু)' : 'SEBA BONDHU (CHARU)'}
          </span>
        </button>

        {/* Zone 2: 4–5 single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {visibleLinks.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  active
                    ? 'text-[#6EE7B7] border-[#34D399] font-semibold'
                    : 'text-[#A7C4B8] border-transparent hover:text-[#F1F7F4] hover:border-[#245C47]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={onLogout}
              title={currentUser.fullName}
              className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#F1F7F4] bg-[#133A2C] border border-[#245C47] rounded-xl hover:bg-[#194B39] transition-colors whitespace-nowrap shrink-0 max-w-[180px] truncate"
            >
              {lang === 'bn' ? 'লগআউট' : 'Logout'} · {currentUser.fullName.split(' ')[0]}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs sm:text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'লগইন / নিবন্ধন' : 'Sign in / Register'}
            </button>
          )}

          <button
            type="button"
            aria-label="মেনু খুলুন"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#C7DFD4] hover:bg-[#123629]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#194233] bg-[#0A2219] px-4 py-3 flex flex-col gap-1">
          {visibleLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeTab === item.id
                  ? 'bg-[#9A3D12] text-white font-semibold'
                  : 'text-[#C7DFD4] hover:bg-[#123629]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
