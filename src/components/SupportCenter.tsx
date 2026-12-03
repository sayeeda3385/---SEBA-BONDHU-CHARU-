import { Headphones, Search, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { ComplaintTicket, UserAccount } from '../lib/types';

type PublicCreatorConfig = { creatorName?: string; creatorTitle?: string; creatorPhone?: string; creatorAddress?: string; creatorPhotoUrl?: string; appLogoUrl?: string };\nexport function SupportCenter({ currentUser, siteConfig }: { currentUser: UserAccount | null; siteConfig?: PublicCreatorConfig }) {\n  const creator = { creatorName: 'এস এম মফিজুর রহমান', creatorTitle: 'সফটওয়্যার স্থপতি ও ক্রিয়েটর', creatorPhone: '০১৮১৬৮৮৩৩৮৫', creatorAddress: 'নয়াহাট, পটিয়া, চট্টগ্রাম', creatorPhotoUrl: '', appLogoUrl: '/assets/aistudio/Charu_Logo_bb9943f1.jpeg', ...(siteConfig || {}) };\n  const phone = creator.creatorPhone.replace(/[^0-9]/g, '').replace(/^0/, '88');\n  const whatsapp = phone.startsWith('88') ? phone : '88' + phone;
  const [customerName, setCustomerName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phoneNormalized || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [lookupNo, setLookupNo] = useState('');
  const [lookupPhone, setLookupPhone] = useState(currentUser?.phoneNormalized || '');
  const [tickets, setTickets] = useState<ComplaintTicket[]>([]);
  const [createdTicketNo, setCreatedTicketNo] = useState('');
  const [error, setError] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (currentUser) {
      setCustomerName(currentUser.fullName);
      setPhone(currentUser.phoneNormalized);
      setLookupPhone(currentUser.phoneNormalized);
      api.getComplaints().then((r) => setTickets(r.items)).catch(() => {});
    }
  }, [currentUser]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCreatedTicketNo('');
    try {
      const res = await api.createComplaint({ customerName, phone, subject, message });
      setCreatedTicketNo(res.ticket.ticketNo);
      setTickets((prev) => [res.ticket, ...prev]);
      setSubject('');
      setMessage('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'অভিযোগ জমা দেওয়া যায়নি।');
    }
  }

  async function handleReply(ticketId: string) {
    const draft = (replyDrafts[ticketId] || '').trim();
    if (!draft) return;
    try {
      const result = await api.replyComplaint(ticketId, draft);
      setTickets((items) => items.map((item) => item.id === ticketId ? result.ticket : item));
      setReplyDrafts((items) => ({ ...items, [ticketId]: '' }));
    } catch (err) { setError(err instanceof Error ? err.message : 'বার্তা পাঠানো যায়নি।'); }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!lookupNo.trim() || !lookupPhone.trim()) return;
    setError('');
    try {
      const res = await api.getComplaints(lookupNo.trim(), lookupPhone.trim());
      setTickets(res.items);
      if (res.items.length === 0) setError('এই টিকেট নম্বর ও মোবাইল নম্বরের মিল পাওয়া যায়নি।');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'টিকেট খোঁজা যায়নি।');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Submit Ticket */}
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Headphones className="w-5 h-5 text-[#6EE7B7]" />
          <div>
            <h2 className="text-lg font-bold text-[#F1F7F4]">কাস্টমার কেয়ার ও অভিযোগ কেন্দ্র</h2>
            <p className="text-xs text-[#9CC0B1]">
              OTP ছাড়াই সরাসরি অভিযোগ বা সহায়তা টিকেট খুলুন এবং রেফারেন্স নম্বর পান
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">
            {error}
          </div>
        )}
        {createdTicketNo && (
          <div className="p-3 text-xs font-medium text-emerald-200 bg-emerald-950/80 border border-emerald-500/40 rounded-lg">
            আপনার টিকেট তৈরি হয়েছে! রেফারেন্স নম্বর:{' '}
            <strong className="font-mono-tabular text-[#6EE7B7]">{createdTicketNo}</strong>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sup-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                আপনার নাম *
              </label>
              <input
                id="sup-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
              />
            </div>
            <div>
              <label htmlFor="sup-phone" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                মোবাইল নম্বর *
              </label>
              <input
                id="sup-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular"
              />
            </div>
          </div>
          <div>
            <label htmlFor="sup-subj" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
              বিষয় *
            </label>
            <input
              id="sup-subj"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="যেমন: কোটেশন / যাতায়াত খরচ / কর্মী আচরণ"
              className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
            />
          </div>
          <div>
            <label htmlFor="sup-msg" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
              বিস্তারিত বার্তা *
            </label>
            <textarea
              id="sup-msg"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl flex items-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" /> টিকেট জমা দিন
          </button>
        </form>
      </div>

      {/* Track Tickets */}
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#F1F7F4]">টিকেট অবস্থা অনুসন্ধান</h3>
        <form onSubmit={handleLookup} className="space-y-2">
          <input
            type="text"
            required
            value={lookupNo}
            onChange={(e) => setLookupNo(e.target.value)}
            placeholder="টিকেট নম্বর লিখুন (যেমন: SBC-2026-XXXXXXXX)"
            aria-label="টিকেট নম্বর"
            className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular"
          />
          <div className="flex gap-2">
            <input
              type="tel"
              required
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="অভিযোগে দেওয়া মোবাইল নম্বর"
              aria-label="অভিযোগে দেওয়া মোবাইল নম্বর"
              className="min-w-0 flex-1 px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-[#7DE0C1] hover:bg-[#95ECD0] text-[#05241B] rounded-lg flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5" /> খুঁজুন
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {tickets.length === 0 ? (
            <p className="text-xs text-[#9CC0B1]">
              টিকেট নম্বর দিয়ে খুঁজুন অথবা লগইন করে আপনার টিকেটগুলো দেখুন।
            </p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="p-4 bg-[#081D16] border border-[#1B4636] rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tabular font-bold text-[#F1F7F4]">{t.ticketNo}</span>
                  <span className="font-semibold text-amber-300">{t.status}</span>
                </div>
                <div className="text-sm font-semibold text-[#F1F7F4]">{t.subject}</div>
                <p className="text-xs text-[#BBD6CB]">{t.message}</p>
                {t.replies.length > 0 && (
                  <div className="pt-2 border-t border-[#1A4234] space-y-1">
                    {t.replies.map((r, i) => (
                      <div key={i} className="text-xs text-[#C7DFD4]">
                        <strong className="text-[#6EE7B7]">{r.actorName}:</strong> {r.message}
                      </div>
                    ))}
                  </div>
                )}
                {t.workCompletedAt && <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-2 text-xs text-emerald-200">সিদ্ধান্ত অনুযায়ী কাজ সম্পন্ন হয়েছে · {new Date(t.workCompletedAt).toLocaleString('bn-BD')}</div>}
                {currentUser && (t.customerUserId === currentUser.id || t.providerUserId === currentUser.id) && t.status === 'resolved' && !t.workCompletedAt && (
                  <div className="pt-2 space-y-1">
                    <button type="button" disabled={(t.completionConfirmedByUserIds || []).includes(currentUser.id)} onClick={async () => { try { const result = await api.completeComplaint(t.id); setTickets(items => items.map(item => item.id === t.id ? result.ticket : item)); } catch (err) { setError(err instanceof Error ? err.message : 'কাজ সম্পন্ন নিশ্চিত করা যায়নি।'); } }} className="w-full px-3 py-2 text-xs font-bold bg-emerald-500 text-emerald-950 rounded-lg disabled:opacity-50">{(t.completionConfirmedByUserIds || []).includes(currentUser.id) ? 'আপনার নিশ্চিতকরণ গ্রহণ করা হয়েছে' : 'সিদ্ধান্ত অনুযায়ী কাজ সম্পন্ন'}</button>
                    <p className="text-[11px] text-[#9CC0B1]">উভয় পক্ষ নিশ্চিত করলে কাজ সম্পন্ন হিসেবে চূড়ান্ত হবে।</p>
                  </div>
                )}
                {currentUser && (t.customerUserId === currentUser.id || t.providerUserId === currentUser.id) && (
                  <div className="pt-2 flex gap-2">
                    <input value={replyDrafts[t.id] || ''} onChange={(e) => setReplyDrafts((items) => ({ ...items, [t.id]: e.target.value }))} placeholder="এই টিকেটে উত্তর লিখুন..." className="min-w-0 flex-1 px-3 py-2 text-xs bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4]" />
                    <button type="button" onClick={() => handleReply(t.id)} className="px-3 py-2 text-xs font-bold bg-[#7DE0C1] text-[#05241B] rounded-lg">পাঠান</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
