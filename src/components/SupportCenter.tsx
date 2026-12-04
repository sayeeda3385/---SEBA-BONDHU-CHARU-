import { Headphones, Search, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { ComplaintTicket, UserAccount } from '../lib/types';

type PublicCreatorConfig = { creatorName?: string; creatorTitle?: string; creatorPhone?: string; creatorPhones?: string[]; creatorAddress?: string; creatorPhotoUrl?: string; appLogoUrl?: string };
export function SupportCenter({ currentUser, siteConfig }: { currentUser: UserAccount | null; siteConfig?: PublicCreatorConfig }) {
  const creator = { creatorName: 'এস এম মফিজুর রহমান', creatorTitle: 'সফটওয়্যার স্থপতি ও ক্রিয়েটর', creatorPhone: '০১৮১৬৮৮৩৩৮৫', creatorAddress: 'নয়াহাট, পটিয়া, চট্টগ্রাম', creatorPhotoUrl: '', appLogoUrl: '/assets/aistudio/Charu_Logo_bb9943f1.jpeg', ...(siteConfig || {}) };
  const creatorContactPhones = [...new Set((creator.creatorPhones?.length ? creator.creatorPhones : [creator.creatorPhone])
    .map((phone) => phone.replace(/[০-৯]/g, digit => String('০১২৩৪৫৬৭৮৯'.indexOf(digit))).replace(/[^0-9]/g, ''))
    .filter(Boolean)
    .map((phone) => phone.startsWith('880') ? phone : phone.startsWith('0') ? '880' + phone.slice(1) : '880' + phone))];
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
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-5 flex flex-col sm:flex-row gap-4 items-center">
        {creator.creatorPhotoUrl ? <img src={creator.creatorPhotoUrl} alt={creator.creatorName} className="h-28 w-28 rounded-2xl object-cover" /> : <div aria-label="ক্রিয়েটরের ছবি এখনো যোগ করা হয়নি" className="h-28 w-28 rounded-2xl border border-emerald-500/30 bg-emerald-950/50 flex items-center justify-center text-3xl font-black text-emerald-200">ম</div>}
        <div className="flex-1 space-y-2"><h2 className="text-xl font-black text-white">{creator.creatorName}</h2><p className="text-sm text-emerald-200">{creator.creatorTitle}</p><p className="text-sm text-[#C7DFD4]">ঠিকানা: {creator.creatorAddress}</p><p className="text-xs text-[#C7DFD4]">কারিগরি সমস্যা, আপডেট ও ব্যবহারবিধির জন্য নিচের যেকোনো নম্বরে সরাসরি যোগাযোগ করুন।</p><div className="space-y-2">{creatorContactPhones.map((contactPhone, index) => <div key={contactPhone} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#235643] bg-[#081D16] p-2"><span className="min-w-0 flex-1 text-xs font-mono text-[#C7DFD4]">+{contactPhone}</span><a href={"tel:+" + contactPhone} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-[#05241B]">কল করুন {index + 1}</a><a href={"https://wa.me/" + contactPhone + "?text=" + encodeURIComponent("আসসালামু আলাইকুম, সেবা বন্ধু চারু সফটওয়্যার বিষয়ে সহায়তা চাই।")} target="_blank" rel="noreferrer" className="rounded-lg bg-[#20B96B] px-3 py-2 text-xs font-bold text-white">WhatsApp</a></div>)}</div></div>
        <img src={creator.appLogoUrl} alt="অ্যাপ লোগো" className="h-14 w-14 rounded-xl object-cover" />
      </section>
      <section className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-5 space-y-4">
        <div><h2 className="text-lg font-extrabold text-white">সেবা বন্ধু (চারু) — সম্পূর্ণ সফটওয়্যার পরিচিতি ও ব্যবহার নির্দেশিকা</h2><p className="mt-2 text-sm leading-6 text-[#C7DFD4]">সেবা বন্ধু (চারু) বাংলাদেশের স্থানীয় সেবা খোঁজা, সেবাদাতা ও গ্রাহকের যোগাযোগ, কোটেশন, বুকিং এবং কাজের অগ্রগতি পরিচালনার একটি ডিজিটাল প্ল্যাটফর্ম। নিচে প্রধান সুবিধাগুলো সহজ ভাষায় ব্যাখ্যা করা হলো। আপনার অ্যাকাউন্টের ভূমিকা এবং Admin কর্তৃক চালু রাখা মডিউল অনুযায়ী কিছু মেনু দেখা যেতে পারে।</p></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">১. গ্রাহক অ্যাকাউন্ট ও প্রোফাইল</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে নিবন্ধন/লগইন করুন। OTP ব্যবহার করা হয় না; মোবাইল নম্বর যাচাই না হওয়া পর্যন্ত Unverified হিসেবে থাকবে। প্রোফাইলে নাম, যোগাযোগের তথ্য, ঠিকানা এবং লোকেশন হালনাগাদ রাখুন।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">২. কর্মী ও প্রতিষ্ঠান নিবন্ধন</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">সেবাদাতা হিসেবে ব্যক্তিগত কর্মী অথবা দোকান/প্রতিষ্ঠান নির্বাচন করে পরিচিতি, ফোন, সেবার ধরন, দক্ষতা, ছবি, ঠিকানা ও প্রয়োজনীয় তথ্য জমা দিন। নতুন প্রোফাইল যাচাইয়ের অপেক্ষায় থাকতে পারে; অনুমোদনের পর তা অনুসন্ধানে প্রদর্শিত হবে।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৩. ক্যাটাগরি ও সেবা অনুসন্ধান</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">প্রয়োজনীয় সেবা ক্যাটাগরি নির্বাচন করে কর্মী বা প্রতিষ্ঠান খুঁজুন। যেমন: AC ও Refrigeration, ইলেকট্রিক, প্লাম্বিংসহ উপলব্ধ ক্যাটাগরি। প্রোফাইলে সেবার বিবরণ, দক্ষতা, মূল্য/দর এবং যোগাযোগের তথ্য দেখুন।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৪. এলাকা ও ঠিকানা নির্বাচন</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">লোকেশন ধাপে ধাপে নির্বাচন করুন: বিভাগ → জেলা → উপজেলা/থানা/সিটি কর্পোরেশন → ইউনিয়ন/পৌরসভা/ওয়ার্ড → গ্রাম → বিস্তারিত ঠিকানা। প্রতিটি পরবর্তী তালিকা আগের নির্বাচনের ওপর নির্ভর করে। সঠিক ঠিকানা দিলে কাছাকাছি সেবাদাতা খুঁজে পাওয়া সহজ হয়।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৫. ম্যাপ ও নিকটবর্তী সেবাদাতা</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">ম্যাপে উপলব্ধ কর্মী/প্রতিষ্ঠানের অবস্থান দেখুন, তালিকা থেকে প্রোফাইল খুলুন এবং ঠিকানা মিলিয়ে নিন। নিজের অবস্থান শেয়ার করলে ডিভাইসের Location অনুমতি প্রয়োজন হতে পারে। GPS বন্ধ থাকলেও সেবাদাতার সংরক্ষিত ঠিকানা অনুযায়ী অবস্থান দেখানোর ব্যবস্থা ব্যবহৃত হয়; মানচিত্রে দেখানো অবস্থান যাচাই করে নিন।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৬. বুকিং, কোটেশন ও কাজের অগ্রগতি</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">পছন্দের সেবাদাতাকে বুকিং অনুরোধ পাঠান। কাজের বিবরণ ও সময় উল্লেখ করুন। সেবাদাতা কোটেশন দিলে প্রতিটি কাজ/পণ্য, পরিমাণ ও মূল্য দেখে আলোচনা করুন। বুকিং গ্রহণ, নিশ্চিতকরণ, কাজ শুরু, চলমান ও সম্পন্ন—প্রদর্শিত স্ট্যাটাস অনুযায়ী অগ্রগতি অনুসরণ করুন।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৭. বার্তা, নোটিফিকেশন ও আপডেট</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">বুকিং-সম্পর্কিত কথোপকথনে গ্রাহক ও সেবাদাতা প্রয়োজনীয় তথ্য আদান-প্রদান করতে পারবেন। নতুন বুকিং, বার্তা, অভিযোগ, রিভিউ বা অন্যান্য কার্যক্রমের নোটিফিকেশন দেখুন। নোটিশ বোর্ডে প্রকাশিত ঘোষণা ও সফটওয়্যার আপডেট পড়ুন।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৮. রিভিউ, অভিযোগ ও বিরোধ নিষ্পত্তি</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">কাজের অভিজ্ঞতা অনুযায়ী রেটিং ও মতামত দিন। সমস্যা হলে Customer Care/অভিযোগ কেন্দ্রে বিষয়, যোগাযোগ নম্বর ও বিস্তারিত লিখে টিকেট জমা দিন। পাওয়া টিকেট নম্বর ও মোবাইল দিয়ে অগ্রগতি দেখুন এবং সংশ্লিষ্ট কথোপকথনে উত্তর দিন।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">৯. চারু AI সহকারী</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">বাংলা বা ইংরেজিতে প্রয়োজনীয় সেবা ও এলাকা লিখে প্রশ্ন করুন। AI সহকারী উপযুক্ত ক্যাটাগরি, সেবা খোঁজার ধাপ ও সফটওয়্যার ব্যবহারে দিকনির্দেশনা দিতে পারে। ফলাফল যাচাই করে সিদ্ধান্ত নিন; AI-এর পরামর্শ চূড়ান্ত নিশ্চয়তা নয়।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">১০. Admin Dashboard</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">অনুমোদিত Admin/Creator ভূমিকা অনুযায়ী ব্যবহারকারী, কর্মী ও প্রতিষ্ঠান, Pending Review, ক্যাটাগরি, লোকেশন, বুকিং, নোটিফিকেশন, অভিযোগ, রিভিউ, নোটিশ ও অডিট লগ পরিচালনা করতে পারবেন। সব মডিউল সব ভূমিকার জন্য উন্মুক্ত নয়।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">১১. Creator Access ও ব্র্যান্ডিং</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">শুধু Super Admin অনুমতিপ্রাপ্ত Creator Access থেকে ক্রিয়েটরের ছবি, পরিচিতি, ফোন, ঠিকানা ও অ্যাপ লোগো সম্পাদনা/সংরক্ষণ করতে পারবেন। পরিবর্তিত তথ্য সবার যোগাযোগ ও সহায়তা পেজে প্রদর্শিত হবে।</p></article>
          <article className="rounded-xl border border-emerald-900 bg-[#102D22] p-4"><h3 className="font-bold text-emerald-200">১২. নিরাপত্তা, ব্যাকআপ ও সহায়তা</h3><p className="mt-2 text-xs leading-6 text-[#C7DFD4]">নিজের পাসওয়ার্ড গোপন রাখুন এবং অন্যের সঙ্গে শেয়ার করবেন না। প্রয়োজন ছাড়া সঠিক নয় এমন ঠিকানা বা ব্যক্তিগত তথ্য প্রকাশ করবেন না। অনুমোদিত প্রশাসক Backup &amp; Restore সুবিধা ব্যবহার করতে পারবেন। কারিগরি সমস্যা, ব্যবহারবিধি বা আপডেট বিষয়ে নিচের কল, WhatsApp অথবা সহায়তা টিকেট ব্যবহার করুন।</p></article>
        </div>
        <p className="text-[11px] leading-5 text-[#9CC0B1]">দ্রষ্টব্য: সফটওয়্যারের মেনু, সুবিধা ও অনুমতি সময়ের সঙ্গে আপডেট হতে পারে। আপনার স্ক্রিনে যে অপশন সক্রিয় আছে সেটিই অনুসরণ করুন। কোনো সমস্যা হলে স্ক্রিনে দেখা বার্তা, সংশ্লিষ্ট পেজের নাম এবং সম্ভব হলে স্ক্রিনশটসহ সহায়তা টিকেট জমা দিন।</p>
      </section>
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
    </div>
  );
}
