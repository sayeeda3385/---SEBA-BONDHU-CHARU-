import { Bell, ChevronRight, Megaphone, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { NoticeItem } from '../lib/types';

interface NoticeTickerProps {
  notices: NoticeItem[];
  lang: 'bn' | 'en';
  isAdmin: boolean;
  onAddNoticeClick: () => void;
}

export function NoticeTicker({ notices, lang, isAdmin, onAddNoticeClick }: NoticeTickerProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const priorityLabel = (p: NoticeItem['priority']) => {
    if (p === 'urgent') return lang === 'bn' ? 'জরুরি' : 'Urgent';
    if (p === 'important') return lang === 'bn' ? 'গুরুত্বপূর্ণ' : 'Important';
    return lang === 'bn' ? 'সাধারণ' : 'Notice';
  };

  const priorityColor = (p: NoticeItem['priority']) => {
    if (p === 'urgent') return 'text-rose-300 font-bold';
    if (p === 'important') return 'text-amber-300 font-bold';
    return 'text-[#6EE7B7] font-semibold';
  };

  return (
    <>
      <div
        aria-label={lang === 'bn' ? 'স্ক্রলযোগ্য নোটিশ বোর্ড' : 'Scrollable Notice Board'}
        className="bg-[#0A251B] text-[#E6F2EC] border-b border-[#183E30]"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-14 py-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 text-sm font-bold text-[#6EE7B7] whitespace-nowrap shrink-0 hover:text-white transition-colors"
          >
            <Megaphone className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" />
            <span>{lang === 'bn' ? 'নোটিশ' : 'Notice'}</span>
          </button>

          <div className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden notice-marquee-container [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)]">
            {notices.length === 0 ? (
              <div className="text-sm text-[#BBD6CB] whitespace-nowrap">
                {lang === 'bn'
                  ? 'বর্তমানে কোনো সক্রিয় নোটিশ নেই। নতুন নোটিশ যোগ করুন।'
                  : 'No active notices right now.'}
              </div>
            ) : (
              <div className="notice-marquee-track items-center gap-8 py-1">
                {[...notices, ...notices].map((item, idx) => (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="inline-flex items-center gap-2 text-sm text-[#F1F7F4] hover:text-[#6EE7B7] whitespace-nowrap shrink-0 py-2"
                  >
                    <span className="text-amber-300 font-semibold">
                      [{priorityLabel(item.priority)}]
                    </span>
                    <span>
                      {lang === 'en' && item.titleEn ? item.titleEn : item.titleBn}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="text-sm font-semibold text-[#BBD6CB] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{lang === 'bn' ? `সব (${notices.length})` : `All (${notices.length})`}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={onAddNoticeClick}
                className="px-3 py-2 text-xs font-bold bg-[#7DE0C1] text-[#05241B] rounded-md hover:bg-[#95ECD0] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>{lang === 'bn' ? 'নোটিশ যোগ' : 'Add Notice'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Notice Reader Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'নোটিশ বোর্ড' : 'Notice Board'}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overscroll-y-contain touch-pan-y"
        >
          <div className="bg-[#0D261D] border border-[#235643] rounded-2xl max-w-2xl w-full h-[min(88dvh,760px)] max-h-[88dvh] min-h-0 flex flex-col overflow-hidden text-[#F1F7F4] shadow-2xl">
            <div className="px-5 py-4 border-b border-[#1C4837] flex items-center justify-between gap-3 bg-[#091D16]">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#6EE7B7]" />
                <h2 className="text-base font-bold text-[#F1F7F4]">
                  {lang === 'bn' ? 'নোটিশ বোর্ড ও ঘোষণা' : 'Notice Board & Announcements'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onAddNoticeClick();
                    }}
                    className="px-3 py-1.5 text-xs font-bold bg-[#7DE0C1] text-[#05241B] rounded-lg hover:bg-[#95ECD0] inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'নতুন নোটিশ' : 'New Notice'}</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="বন্ধ করুন"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-[#9CC0B1] hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-scroll overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] p-4 sm:p-5 divide-y divide-[#1A4234] [scrollbar-gutter:stable]">
              {notices.length === 0 ? (
                <p className="text-sm text-[#BBD6CB] text-center py-8">
                  {lang === 'bn' ? 'কোনো সক্রিয় নোটিশ পাওয়া যায়নি।' : 'No active notices available.'}
                </p>
              ) : (
                notices.map((n) => (
                  <article key={n.id} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-[#A9C8BB]">
                      <span className={priorityColor(n.priority)}>{priorityLabel(n.priority)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(n.updatedAt).toLocaleDateString('bn-BD')}</span>
                      {n.pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#6EE7B7] font-semibold">
                            {lang === 'bn' ? 'পিন করা' : 'Pinned'}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#F1F7F4]">
                      {lang === 'en' && n.titleEn ? n.titleEn : n.titleBn}
                    </h3>
                    <p className="text-sm sm:text-base text-[#D1E4DB] leading-relaxed whitespace-pre-line break-words">
                      {lang === 'en' && n.bodyEn ? n.bodyEn : n.bodyBn}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
