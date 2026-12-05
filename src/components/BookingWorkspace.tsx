import { Check, CheckCircle2, Download, MessageSquare, Send, Star, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { calculateQuotationTotal } from '../lib/domain';
import type { Booking, BookingStatus, ConversationMessage, ComplaintTicket, UserAccount } from '../lib/types';
import { StarRatingInput } from './StarRating';

interface BookingWorkspaceProps {
  currentUser: UserAccount | null;
  bookings: Booking[];
  onRefresh: () => void;
  onOpenAuth: () => void;
}

const STATUS_LABELS: Record<BookingStatus, { bn: string; colorClass: string }> = {
  draft: { bn: 'খসড়া', colorClass: 'text-[#9CC0B1]' },
  pending_provider_response: { bn: 'প্রোভাইডারের উত্তর অপেক্ষমাণ', colorClass: 'text-amber-300' },
  quotation_sent: { bn: 'কোটেশন পাঠানো হয়েছে', colorClass: 'text-sky-300' },
  accepted: { bn: 'কোটেশন গৃহীত', colorClass: 'text-[#6EE7B7]' },
  confirmed: { bn: 'বুকিং নিশ্চিত', colorClass: 'text-emerald-300' },
  in_progress: { bn: 'কাজ চলছে', colorClass: 'text-indigo-300' },
  completed: { bn: 'কাজ সম্পন্ন', colorClass: 'text-[#6EE7B7]' },
  cancelled: { bn: 'বাতিল', colorClass: 'text-rose-300' },
  rejected: { bn: 'প্রত্যাখ্যাত', colorClass: 'text-rose-300' },
  disputed: { bn: 'বিরোধ / পর্যালোচনা', colorClass: 'text-rose-300' },
};


function distanceKmBetween(aLat:number,aLng:number,bLat:number,bLng:number) {
  const rad=(value:number)=>value*Math.PI/180;
  const dLat=rad(bLat-aLat), dLng=rad(bLng-aLng);
  const h=Math.sin(dLat/2)**2+Math.cos(rad(aLat))*Math.cos(rad(bLat))*Math.sin(dLng/2)**2;
  return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}

function printQuotation(booking: Booking) {
  if (!booking.quotation) return;
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
  const quote = booking.quotation;
  const popup = window.open('', '_blank', 'width=900,height=700');
  if (!popup) return;
  popup.document.write(`<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Quotation ${escapeHtml(quote.id)}</title><style>body{font-family:Arial,sans-serif;color:#17231d;margin:36px;line-height:1.6}h1{margin:0 0 6px;color:#14543c}.muted{color:#52645a;font-size:13px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:22px 0;padding:14px;background:#f2f7f4;border-radius:8px}table{width:100%;border-collapse:collapse;margin:20px 0}td,th{padding:10px;border-bottom:1px solid #d9e3dd;text-align:left}td:last-child,th:last-child{text-align:right}.total{font-size:20px;font-weight:bold;text-align:right;margin-top:16px}.terms{padding:14px;background:#f7f8f7;border-radius:8px}@media print{body{margin:16mm}.no-print{display:none}}</style></head><body><h1>সেবা বন্ধু চারু</h1><div class="muted">সেবা কোটেশন / Quotation</div><div class="meta"><div><b>কোটেশন:</b> ${escapeHtml(quote.id)}</div><div><b>তারিখ:</b> ${escapeHtml(new Date(quote.createdAt).toLocaleString('bn-BD'))}</div><div><b>বুকিং:</b> ${escapeHtml(booking.id)}</div><div><b>গ্রাহক:</b> ${escapeHtml(booking.customerName)}</div><div><b>সেবাদাতা:</b> ${escapeHtml(booking.providerName)}</div><div><b>সেবা:</b> ${booking.serviceMode === 'home' ? 'হোম সার্ভিস' : 'দোকানে সার্ভিস'}</div></div><p><b>কাজের বিবরণ:</b> ${escapeHtml(booking.description)}</p><table><thead><tr><th>বিবরণ</th><th>পরিমাণ</th><th>একক মূল্য</th><th>মোট (৳)</th></tr></thead><tbody><tr><td>মজুরি</td><td>—</td><td>—</td><td>${quote.labour.toFixed(2)}</td></tr><tr><td>মালামাল</td><td>—</td><td>—</td><td>${quote.materials.toFixed(2)}</td></tr>${(quote.items||[]).map(item=>`<tr><td>${escapeHtml(item.description || item.label)}</td><td>${item.quantity ?? 1} ${escapeHtml(item.unit || 'টি')}</td><td>${(item.unitPrice ?? item.amount).toFixed(2)}</td><td>${(item.lineTotal ?? item.amount).toFixed(2)}</td></tr>`).join('')}<tr><td>যাতায়াত</td><td>—</td><td>—</td><td>${quote.travelFee.toFixed(2)}</td></tr><tr><td>ছাড়</td><td>—</td><td>—</td><td>-${quote.discount.toFixed(2)}</td></tr></tbody></table><div class="total">সর্বমোট: ৳${quote.total.toFixed(2)}</div><div class="terms"><b>শর্তাবলী:</b><br>${escapeHtml(quote.terms)}<br><b>মেয়াদ:</b> ${quote.validityHours} ঘণ্টা</div><p class="muted">এই কোটেশনটি অ্যাপের বুকিং রেকর্ড থেকে তৈরি। গ্রহণযোগ্যতা ও বর্তমান অবস্থা অ্যাপে যাচাই করুন।</p><button class="no-print" onclick="window.print()">PDF সংরক্ষণ / প্রিন্ট</button><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250))</script></body></html>`);
  popup.document.close();
}

export function BookingWorkspace({
  currentUser,
  bookings,
  onRefresh,
  onOpenAuth,
}: BookingWorkspaceProps) {
  const [selectedId, setSelectedId] = useState<string>(bookings[0]?.id || '');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [complaintTickets, setComplaintTickets] = useState<ComplaintTicket[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [labour, setLabour] = useState('500');
  const [materials, setMaterials] = useState('0');
  const [travelFee, setTravelFee] = useState('100');
  const [discount, setDiscount] = useState('0');
  const [extraQuoteLines, setExtraQuoteLines] = useState<{id:string;label:string;quantity:string;unit:string;amount:string}[]>([]);
  const [terms, setTerms] = useState('কাজ শেষে মান যাচাই করে পেমেন্ট');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [liveLocation, setLiveLocation] = useState<Booking['locationSharing'] | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const locationWatchRef = useRef<number | null>(null);
  const lastLocationSentRef = useRef(0);

  const selected = bookings.find((b) => b.id === selectedId) || bookings[0] || null;

  useEffect(() => {
    if (bookings.length > 0 && !bookings.some((b) => b.id === selectedId)) {
      setSelectedId(bookings[0].id);
    }
  }, [bookings, selectedId]);

  useEffect(() => {
    if (!selected || !currentUser) { setLiveLocation(null); return; }
    let cancelled = false;
    const loadLocation = async () => {
      try { const result = await api.getBookingLocation(selected.id); if (!cancelled) setLiveLocation(result.locationSharing || null); } catch { if (!cancelled) setLiveLocation(null); }
    };
    loadLocation();
    const timer = window.setInterval(loadLocation, 10000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [selected?.id, currentUser?.id]);

  useEffect(() => {
    if (locationWatchRef.current !== null) { navigator.geolocation?.clearWatch(locationWatchRef.current); locationWatchRef.current = null; }
    if (!selected || !liveLocation?.enabled || !['provider','shop_owner'].includes(currentUser?.role || '') || !navigator.geolocation) return;
    locationWatchRef.current = navigator.geolocation.watchPosition(async (position) => {
      if (Date.now() - lastLocationSentRef.current < 8000) return;
      lastLocationSentRef.current = Date.now();
      try { const result = await api.updateBookingLocation(selected.id, { lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }); setLiveLocation(result.booking.locationSharing || null); }
      catch (err) { setErrorMsg(err instanceof Error ? err.message : 'লাইভ GPS পাঠানো যায়নি।'); }
    }, (error) => setErrorMsg(error.code === 1 ? 'লাইভ লোকেশন শেয়ারের জন্য GPS অনুমতি দিন।' : 'GPS অবস্থান পাওয়া যাচ্ছে না।'), { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    return () => { if (locationWatchRef.current !== null) navigator.geolocation?.clearWatch(locationWatchRef.current); locationWatchRef.current = null; };
  }, [selected?.id, liveLocation?.enabled, currentUser?.role]);

  useEffect(() => {
    if (!selected || !currentUser) return;
    setTravelFee(selected.serviceMode === 'shop' ? '0' : String(selected.travelFeeEstimate || 100));
    setLabour('500');
    setMaterials('0');
    setDiscount('0');
    setTerms('কাজ শেষে মান যাচাই করে পেমেন্ট');
    setExtraQuoteLines([]);
    setRescheduleDate(selected.scheduledDate);
    setRescheduleTime(selected.scheduledTime);
    Promise.all([api.getMessages(selected.id), api.getComplaints()])
      .then(([messageRes, complaintRes]) => {
        setMessages(messageRes.items);
        setComplaintTickets(complaintRes.items.filter((ticket) => ticket.bookingId === selected.id));
      })
      .catch(() => { setMessages([]); setComplaintTickets([]); });
  }, [selected?.id, currentUser]);

  if (!currentUser) {
    return (
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-10 text-center space-y-3">
        <h2 className="text-lg font-bold text-[#F1F7F4]">আমার বুকিং ও কোটেশন</h2>
        <p className="text-sm text-[#A7C4B8] max-w-md mx-auto">
          আপনার চলমান ও পূর্ববর্তী বুকিং, কোটেশন অনুমোদন এবং প্রোভাইডার চ্যাট দেখতে অনুগ্রহ করে লগইন করুন।
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors"
        >
          লগইন করুন
        </button>
      </div>
    );
  }

  const isProviderRole =
    currentUser.role === 'provider' ||
    currentUser.role === 'shop_owner' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'super_admin';

  const pendingQuotationAlerts = isProviderRole
    ? bookings.filter((b) => b.status === 'pending_provider_response').length
    : bookings.filter((b) => b.status === 'quotation_sent' && b.customerId === currentUser.id).length;

  async function handleSendQuotation(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErrorMsg('');
    setFeedbackMsg('');
    try {
      await api.sendQuotation(selected.id, {
        labour: Number(labour) || 0,
        materials: Number(materials) || 0,
        items: extraQuoteLines.filter(line=>line.label.trim()).map(line=>({id:line.id,description:line.label.trim(),label:line.label.trim(),quantity:Number(line.quantity)||0,unit:line.unit.trim()||'টি',unitPrice:Number(line.amount)||0,amount:Number(line.amount)||0})),
        travelFee: selected.serviceMode === 'shop' ? 0 : Number(travelFee) || 0,
        discount: Number(discount) || 0,
        terms,
      });
      setFeedbackMsg('কোটেশন সফলভাবে পাঠানো হয়েছে।');
      setExtraQuoteLines([]);
      onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'কোটেশন পাঠানো যায়নি।');
    }
  }

  async function handleStatusChange(nextStatus: BookingStatus, note: string) {
    if (!selected) return;
    setErrorMsg('');
    setFeedbackMsg('');
    try {
      await api.updateBookingStatus(selected.id, nextStatus, note);
      setFeedbackMsg(`বুকিং স্ট্যাটাস হালনাগাদ হয়েছে: ${STATUS_LABELS[nextStatus].bn}`);
      onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে।');
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !newMsg.trim()) return;
    try {
      const linkedTicket = [...complaintTickets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      if (linkedTicket) {
        if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin')) {
          const result = await api.adminReplyComplaint(linkedTicket.id, newMsg.trim(), 'in_review');
          setComplaintTickets((items) => items.map((ticket) => ticket.id === linkedTicket.id ? result.ticket : ticket));
        } else {
          const result = await api.replyComplaint(linkedTicket.id, newMsg.trim());
          setComplaintTickets((items) => items.map((ticket) => ticket.id === linkedTicket.id ? result.ticket : ticket));
        }
      } else {
        const res = await api.sendMessage(selected.id, newMsg.trim());
        setMessages((prev) => [...prev, res.message]);
      }
      setNewMsg('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'বার্তা পাঠানো যায়নি।');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErrorMsg('');
    setFeedbackMsg('');
    if (reviewComment.trim().length < 3) {
      setErrorMsg('অনুগ্রহ করে অন্তত ৩ অক্ষরের একটি মন্তব্য লিখুন।');
      return;
    }
    try {
      await api.submitReview(selected.id, reviewRating, reviewComment.trim());
      setReviewComment('');
      setReviewRating(5);
      setFeedbackMsg('আপনার যাচাইকৃত রিভিউ প্রোভাইডারের প্রোফাইলে প্রকাশিত হয়েছে।');
      onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'রিভিউ জমা হয়নি।');
    }
  }

  const liveQuotationTotal = calculateQuotationTotal({
    labour: Number(labour),
    materials: (Number(materials) || 0) + extraQuoteLines.reduce((sum,line)=>sum+((Number(line.quantity)||0)*(Number(line.amount)||0)),0),
    travelFee: selected?.serviceMode === 'shop' ? 0 : Number(travelFee),
    discount: Number(discount),
  });

  return (
    <div className="space-y-4">
      {pendingQuotationAlerts > 0 && (
        <div role="status" aria-live="polite" className="p-3 rounded-xl border border-amber-400/50 bg-amber-950/40 text-amber-100 text-sm font-semibold">
          {isProviderRole
            ? `আপনার কাছে ${pendingQuotationAlerts}টি নতুন কোটেশন রিকোয়েস্টের উত্তর অপেক্ষমাণ।`
            : `আপনার ${pendingQuotationAlerts}টি নতুন কোটেশন দেখার অপেক্ষায় আছে।`}
          <span className="block text-xs font-normal mt-1">বুকিং তালিকা থেকে অনুরোধ/কোটেশন খুলে বিস্তারিত দেখুন।</span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#F1F7F4]">বুকিং, কোটেশন ও কাজের অগ্রগতি</h2>
          <p className="text-xs text-[#9CC0B1]">
            মোট বুকিং: <span className="font-mono-tabular font-semibold text-[#6EE7B7]">{bookings.length}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="px-3.5 py-2 text-xs font-semibold bg-[#0D261D] border border-[#235643] text-[#E6F2EC] rounded-xl hover:border-emerald-400"
        >
          রিফ্রেশ করুন
        </button>
      </div>

      {bookings.length === 0 ? (
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-8 text-center text-sm text-[#9CC0B1]">
          আপনার কোনো বুকিং এখনো নেই। সেবা খুঁজুন ট্যাব থেকে প্রয়োজনীয় কর্মী বা দোকান বুক করুন।
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Booking List */}
          <div className="space-y-2.5">
            {bookings.map((bk) => {
              const st = STATUS_LABELS[bk.status];
              const active = selected?.id === bk.id;
              return (
                <button
                  key={bk.id}
                  type="button"
                  onClick={() => setSelectedId(bk.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                    active
                      ? 'bg-[#133A2C] text-[#F1F7F4] border-[#34D399]'
                      : 'bg-[#0D261D] text-[#E6F2EC] border-[#1B4636] hover:border-[#2B6E55]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular text-[#8BB3A3]">#{bk.id}</span>
                    <span className={`font-semibold ${st.colorClass}`}>{st.bn}</span>
                  </div>
                  <div className="text-sm font-bold mt-1 truncate text-[#F1F7F4]">{bk.providerName}</div>
                  <div className="text-xs mt-1 truncate text-[#9CC0B1]">
                    {bk.serviceMode === 'home' ? 'বাসায় সেবা' : 'দোকানে সেবা'} · {bk.scheduledDate} ·{' '}
                    {bk.scheduledTime}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Booking Detail */}
          {selected && (
            <div className="lg:col-span-2 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-6 space-y-6">
              {errorMsg && (
                <div className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">
                  {errorMsg}
                </div>
              )}
              {feedbackMsg && (
                <div className="p-3 text-xs font-medium text-emerald-200 bg-emerald-950/80 border border-emerald-500/40 rounded-lg">
                  {feedbackMsg}
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1A4234] pb-4">
                <div>
                  <div className="text-xs text-[#8BB3A3] font-mono-tabular">
                    বুকিং #{selected.id} · গ্রাহক: {selected.customerName}
                  </div>
                  <h3 className="text-lg font-bold text-[#F1F7F4] mt-1">{selected.providerName}</h3>
                  <div className="text-xs text-[#A7C4B8] mt-1">
                    {selected.serviceMode === 'home' ? 'হোম সার্ভিস' : 'দোকানে সার্ভিস'} ·{' '}
                    {selected.requestedAddress}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm font-bold ${STATUS_LABELS[selected.status].colorClass}`}>
                    {STATUS_LABELS[selected.status].bn}
                  </div>
                  <div className="text-xs text-[#8BB3A3] font-mono-tabular mt-0.5">
                    {selected.scheduledDate} · {selected.scheduledTime}
                  </div>
                </div>
              </div>

              {!['completed','cancelled','rejected'].includes(selected.status) && <form className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end rounded-xl border border-[#235643] bg-[#081D16] p-3" onSubmit={async e=>{e.preventDefault();setRescheduleBusy(true);setErrorMsg('');setFeedbackMsg('');try{await api.rescheduleBooking(selected.id,rescheduleDate,rescheduleTime,'গ্রাহক/সেবাদাতা বুকিংয়ের সময় পুনর্নির্ধারণ করেছেন');setFeedbackMsg('বুকিংয়ের নতুন তারিখ ও সময় সংরক্ষণ হয়েছে।');onRefresh();}catch(err){setErrorMsg(err instanceof Error?err.message:'সময় পুনর্নির্ধারণ ব্যর্থ হয়েছে।');}finally{setRescheduleBusy(false);}}}><label className="text-xs text-[#9CC0B1]">তারিখ<input type="date" value={rescheduleDate} onChange={e=>setRescheduleDate(e.target.value)} className="mt-1 w-full rounded-lg border border-[#235643] bg-[#0D261D] px-3 py-2 text-sm text-white"/></label><label className="text-xs text-[#9CC0B1]">সময়<input type="time" value={rescheduleTime} onChange={e=>setRescheduleTime(e.target.value)} className="mt-1 w-full rounded-lg border border-[#235643] bg-[#0D261D] px-3 py-2 text-sm text-white"/></label><button type="submit" disabled={rescheduleBusy||!rescheduleDate||!rescheduleTime} className="rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-[#05241B] disabled:opacity-40">{rescheduleBusy?'সংরক্ষণ হচ্ছে…':'সময় পুনর্নির্ধারণ'}</button></form>}
              <section className="rounded-xl border border-cyan-500/30 bg-[#081D16] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h4 className="text-sm font-bold text-cyan-200">সেবাদাতার লাইভ লোকেশন</h4><p className="text-[11px] text-[#9CC0B1]">শুধু এই বুকিংয়ের গ্রাহক ও নির্ধারিত সেবাদাতা দেখতে পারবেন।</p></div>
                  {['provider','shop_owner'].includes(currentUser.role) && ['accepted','confirmed','in_progress'].includes(selected.status) && <button type="button" disabled={locationBusy} onClick={async()=>{setLocationBusy(true);setErrorMsg('');try{if(liveLocation?.enabled){await api.stopBookingLocationSharing(selected.id);setLiveLocation({enabled:false});}else{await api.startBookingLocationSharing(selected.id);setLiveLocation({enabled:true,consentAt:new Date().toISOString()});setFeedbackMsg('লাইভ লোকেশন শেয়ার চালু হয়েছে। এই পেজ খোলা ও GPS অনুমতি চালু রাখুন।');}}catch(err){setErrorMsg(err instanceof Error?err.message:'লোকেশন শেয়ার পরিবর্তন করা যায়নি।');}finally{setLocationBusy(false);}}} className="rounded-lg bg-cyan-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{locationBusy?'অপেক্ষা করুন…':liveLocation?.enabled?'লোকেশন শেয়ার বন্ধ করুন':'নিজের লাইভ লোকেশন শেয়ার করুন'}</button>}
                </div>
                {liveLocation?.enabled && liveLocation.lat !== undefined && liveLocation.lng !== undefined ? <div className="space-y-2 text-xs text-emerald-200">
                  <p>সর্বশেষ GPS: {liveLocation.lat.toFixed(6)}, {liveLocation.lng.toFixed(6)} {liveLocation.accuracy ? `(±${Math.round(liveLocation.accuracy)} মিটার)` : ''}</p>
                  {selected.requestedLat !== undefined && selected.requestedLng !== undefined && <p className="font-semibold text-cyan-200">গ্রাহকের ঠিকানা থেকে সরলরেখায় দূরত্ব: {distanceKmBetween(liveLocation.lat,liveLocation.lng,selected.requestedLat,selected.requestedLng).toFixed(2)} কিমি</p>}
                  <p className="text-[#A9C9BC]">{liveLocation.updatedAt ? `আপডেট: ${new Date(liveLocation.updatedAt).toLocaleString('bn-BD')}` : 'লোকেশন পাওয়া যাচ্ছে…'}{liveLocation.stale?' · সর্বশেষ অবস্থান পুরোনো হতে পারে':''}</p>
                  <a className="inline-flex rounded-lg border border-cyan-500/40 px-3 py-2 text-cyan-200" href={`https://www.openstreetmap.org/?mlat=${liveLocation.lat}&mlon=${liveLocation.lng}#map=18/${liveLocation.lat}/${liveLocation.lng}`} target="_blank" rel="noreferrer">লাইভ অবস্থান ম্যাপে দেখুন</a>
                </div> : <p className="text-xs text-[#9CC0B1]">{liveLocation?.enabled?'সেবাদাতার GPS অবস্থান পাওয়ার অপেক্ষায়…':'সেবাদাতা সম্মতি দিয়ে লোকেশন শেয়ার শুরু করলে এখানে দেখা যাবে।'}</p>}
              </section>

              <div className="text-sm text-[#D6EAE1] bg-[#081D16] p-4 rounded-xl border border-[#1B4636]">
                <div className="text-xs font-semibold text-[#8BB3A3] mb-1">কাজের বিবরণ</div>
                {selected.description}
              </div>

              {/* Quotation Breakdown */}
              {selected.quotation ? (
                <div className="border border-[#235643] bg-[#081D16] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-[#F1F7F4]">আইটেমাইজড কোটেশন</h4>
                    <span className="text-xs font-semibold text-amber-300">
                      {selected.quotation.status === 'accepted' ? 'গ্রাহক কর্তৃক অনুমোদিত' : selected.quotation.status === 'rejected' ? 'গ্রাহক প্রত্যাখ্যান করেছেন' : 'অনুমোদন অপেক্ষমাণ'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                    <div>
                      <span className="text-[#8BB3A3] block">মজুরি (Labour)</span>
                      <span className="font-bold text-[#F1F7F4]">৳{selected.quotation.labour}</span>
                    </div>
                    <div>
                      <span className="text-[#8BB3A3] block">মালামাল</span>
                      <span className="font-bold text-[#F1F7F4]">৳{selected.quotation.materials}</span>
                    </div>
                    <div>
                      <span className="text-[#8BB3A3] block">যাতায়াত ফি</span>
                      <span className="font-bold text-[#F1F7F4]">৳{selected.quotation.travelFee}</span>
                    </div>
                    <div>
                      <span className="text-[#8BB3A3] block">ছাড়</span>
                      <span className="font-bold text-[#6EE7B7]">-৳{selected.quotation.discount}</span>
                    </div>
                  </div>
                  {(selected.quotation.items||[]).length>0 && <div className="space-y-1 border-t border-[#1A4234] pt-2">{selected.quotation.items!.map(item=><div key={item.id} className="flex items-center justify-between gap-3 text-xs"><span className="text-[#C7DFD4]">{item.label}</span><span className="font-bold text-[#F1F7F4]">৳{item.amount.toFixed(2)}</span></div>)}</div>}
                  <div className="flex items-center justify-between pt-2 border-t border-[#1A4234]">
                    <span className="text-xs text-[#9CC0B1]">{selected.quotation.terms}</span>
                    <span className="text-base font-extrabold text-[#F1F7F4] font-mono-tabular">
                      সর্বমোট: ৳{selected.quotation.total}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button type="button" onClick={() => printQuotation(selected)} className="px-4 py-2 text-xs font-semibold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-lg inline-flex items-center gap-1.5">
                      <Download className="w-4 h-4" /> PDF সংরক্ষণ / প্রিন্ট
                    </button>
                  </div>

                  {selected.status === 'quotation_sent' &&
                    selected.customerId === currentUser.id && (
                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleStatusChange('accepted', 'গ্রাহক কোটেশন গ্রহণ করেছেন')}
                          className="px-4 py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-lg flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" /> কোটেশন গ্রহণ করুন
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange('rejected', 'গ্রাহক কোটেশন প্রত্যাখ্যান করেছেন')}
                          className="px-4 py-2 text-xs font-semibold text-amber-100 bg-amber-950/70 border border-amber-500/40 rounded-lg"
                        >
                          কোটেশন প্রত্যাখ্যান
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange('cancelled', 'গ্রাহক বাতিল করেছেন')}
                          className="px-4 py-2 text-xs font-semibold text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg"
                        >
                          বাতিল করুন
                        </button>
                      </div>
                    )}
                </div>
              ) : (
                isProviderRole &&
                selected.status === 'pending_provider_response' && (
                  <form
                    onSubmit={handleSendQuotation}
                    className="border border-[#C25A27]/50 bg-[#9A3D12]/15 rounded-xl p-4 space-y-3"
                  >
                    <h4 className="text-sm font-bold text-[#F1F7F4]">কোটেশন পাঠান</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#C7DFD4] mb-1">মজুরি (৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={labour}
                          onChange={(e) => setLabour(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#C7DFD4] mb-1">মালামাল (৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={materials}
                          onChange={(e) => setMaterials(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#C7DFD4] mb-1">যাতায়াত (৳)</label>
                        <input
                          type="number"
                          min={0}
                          disabled={selected.serviceMode === 'shop'}
                          value={selected.serviceMode === 'shop' ? '0' : travelFee}
                          onChange={(e) => setTravelFee(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular disabled:opacity-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#C7DFD4] mb-1">ছাড় (৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={discount}
                          onChange={(e) => setDiscount(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 border-t border-[#235643] pt-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold text-[#C7DFD4]">অতিরিক্ত কাজ / আইটেম</span>
                        <button type="button" onClick={()=>setExtraQuoteLines(prev=>[...prev,{id:String(Date.now()),label:'',quantity:'1',unit:'টি',amount:'0'}])} className="min-h-10 px-3 rounded-lg border border-emerald-500/50 text-emerald-300 text-xs inline-flex items-center gap-1"><Plus className="w-4 h-4"/>লাইন যোগ করুন</button>
                      </div>
                      {extraQuoteLines.map((line,index)=><div key={line.id} className="grid grid-cols-[1fr_70px_70px_110px_44px] gap-2 items-center">
                        <input aria-label={`আইটেম ${index+1} নাম`} value={line.label} onChange={e=>setExtraQuoteLines(prev=>prev.map(x=>x.id===line.id?{...x,label:e.target.value}:x))} placeholder="কাজ/আইটেমের নাম" className="min-h-11 px-2.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-white"/>
                        <input aria-label={`আইটেম ${index+1} পরিমাণ`} type="number" min="0.01" step="0.01" value={line.quantity} onChange={e=>setExtraQuoteLines(prev=>prev.map(x=>x.id===line.id?{...x,quantity:e.target.value}:x))} placeholder="পরিমাণ" className="min-h-11 px-2.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-white"/>
                        <input aria-label={`আইটেম ${index+1} একক`} value={line.unit} onChange={e=>setExtraQuoteLines(prev=>prev.map(x=>x.id===line.id?{...x,unit:e.target.value}:x))} placeholder="একক" className="min-h-11 px-2.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-white"/>
                        <input aria-label="আইটেম মূল্য" type="number" min="0" value={line.amount} onChange={e=>setExtraQuoteLines(prev=>prev.map(x=>x.id===line.id?{...x,amount:e.target.value}:x))} className="min-h-11 px-2.5 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-white"/>
                        <button type="button" aria-label="লাইন মুছুন" onClick={()=>setExtraQuoteLines(prev=>prev.filter(x=>x.id!==line.id))} className="min-h-11 rounded-lg border border-rose-500/40 text-rose-300 flex items-center justify-center"><Trash2 className="w-4 h-4"/></button>
                      </div>)}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <input
                        type="text"
                        value={terms}
                        onChange={(e) => setTerms(e.target.value)}
                        placeholder="শর্তাবলী"
                        className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
                      />
                      <span className="text-sm font-bold text-[#6EE7B7] font-mono-tabular">
                        মোট: ৳{liveQuotationTotal}
                      </span>
                      <button type="button" onClick={()=>handleStatusChange('rejected','সেবাদাতা বুকিং অনুরোধ গ্রহণ করতে পারেননি')} className="px-4 py-2 text-xs font-semibold text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">অনুরোধ প্রত্যাখ্যান</button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-lg"
                      >
                        কোটেশন পাঠান
                      </button>
                    </div>
                  </form>
                )
              )}

              {/* Workflow Action Controls */}
              <div className="flex flex-wrap gap-2">
                {selected.status === 'accepted' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('confirmed', 'সময়সূচি নিশ্চিত করা হয়েছে')}
                    className="px-4 py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-lg"
                  >
                    বুকিং নিশ্চিত (Confirm) করুন
                  </button>
                )}
                {isProviderRole && selected.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('in_progress', 'কাজ শুরু হয়েছে')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                  >
                    কাজ শুরু করুন (In Progress)
                  </button>
                )}
                {isProviderRole && selected.status === 'in_progress' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('completed', 'কাজ সফলভাবে সম্পন্ন হয়েছে')}
                    className="px-4 py-2 text-xs font-bold text-[#05241B] bg-[#34D399] hover:bg-[#6EE7B7] rounded-lg"
                  >
                    কাজ সম্পন্ন চিহ্নিত করুন
                  </button>
                )}
                {isProviderRole &&
                  selected.status === 'disputed' &&
                  complaintTickets.some((ticket) => ticket.status === 'resolved') && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('completed', 'অ্যাডমিনের সমাধানের পর প্রোভাইডার কাজ সম্পন্ন করেছেন')}
                      className="px-4 py-2 text-xs font-bold text-[#05241B] bg-[#34D399] hover:bg-[#6EE7B7] rounded-lg"
                    >
                      <CheckCircle2 className="w-4 h-4 inline mr-1" /> অ্যাডমিন সমাধানের পর কাজ সম্পন্ন করুন
                    </button>
                  )}
                {selected.status !== 'completed' && selected.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('disputed', 'বিরোধ / সহায়তা চাওয়া হয়েছে')}
                    className="px-3.5 py-2 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg"
                  >
                    সমস্যা / বিরোধ রিপোর্ট
                  </button>
                )}
              </div>

              {/* Verified Review Section (only after completion) */}
              {selected.status === 'completed' &&
                selected.customerId === currentUser.id &&
                (!selected.reviewSubmitted ? (
                  <form
                    onSubmit={handleReviewSubmit}
                    className="border border-[#1E4A3A] rounded-xl p-4 bg-[#081D16] space-y-3"
                  >
                    <h4 className="text-sm font-bold text-[#F1F7F4] flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-amber-400" /> সেবার রিভিউ ও স্টার রেটিং দিন
                    </h4>
                    <StarRatingInput value={reviewRating} onChange={setReviewRating} />
                    <textarea
                      rows={2}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="আপনার অভিজ্ঞতা লিখুন (কমপক্ষে ৩ অক্ষর)..."
                      className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-lg transition-colors"
                    >
                      রিভিউ জমা দিন
                    </button>
                  </form>
                ) : (
                  <div className="border border-[#1E4A3A] rounded-xl p-3.5 bg-[#081D16] flex items-center gap-2 text-xs text-[#6EE7B7]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>এই বুকিংয়ের জন্য আপনার যাচাইকৃত রিভিউ ইতোমধ্যে প্রোভাইডার প্রোফাইলে যুক্ত হয়েছে।</span>
                  </div>
                ))}

              {/* Unified booking + complaint conversation */}
              <div className="border-t border-[#1A4234] pt-4 space-y-3">
                <h4 className="text-sm font-bold text-[#F1F7F4] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#6EE7B7]" /> বুকিং, অভিযোগ ও Admin-এর কথোপকথন
                </h4>
                {complaintTickets.length > 0 && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-2 text-[11px] text-amber-100">
                    এই বুকিংয়ের অভিযোগের কথোপকথনও এখানে যুক্ত আছে। Admin Dashboard-এ একই অভিযোগের পূর্ণ ইতিহাস দেখা যাবে।
                  </div>
                )}
                <div className="max-h-72 overflow-y-auto space-y-2 bg-[#081D16] p-3 rounded-xl border border-[#1B4636]">
                  {(() => {
                    const conversation = [
                      ...messages.map((m) => ({ id: m.id, name: m.senderName, role: m.senderRole, message: m.message, timestamp: m.createdAt, own: m.senderId === currentUser.id, source: 'বুকিং চ্যাট' })),
                      ...complaintTickets.flatMap((ticket) => [
                        { id: ticket.id + '-opening', name: ticket.customerName, role: 'customer', message: ticket.message, timestamp: ticket.createdAt, own: ticket.customerUserId === currentUser.id, source: 'অভিযোগ' },
                        ...ticket.replies.map((reply, index) => ({ id: ticket.id + '-reply-' + index, name: reply.actorName, role: reply.actorRole || 'participant', message: reply.message, timestamp: reply.timestamp, own: reply.actorId === currentUser.id, source: 'অভিযোগের উত্তর' })),
                      ]),
                    ].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
                    return conversation.length === 0 ? (
                      <div className="text-xs text-[#8BB3A3]">এখনো কোনো বার্তা নেই।</div>
                    ) : conversation.map((item) => (
                      <div key={item.id} className={`text-xs p-2.5 rounded-lg ${item.own ? 'bg-[#144B39] text-[#F1F7F4] ml-8 border border-[#257359]' : 'bg-[#0D261D] border border-[#1E4A3A] text-[#D6EAE1] mr-8'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-1 mb-0.5">
                          <strong className="text-[#6EE7B7]">{item.name}</strong>
                          <span className="text-[10px] text-[#8BB3A3]">{item.source} · {new Date(item.timestamp).toLocaleString('bn-BD')}</span>
                        </div>
                        <div>{item.message}</div>
                      </div>
                    ));
                  })()}
                </div>
                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={newMsg}
                    onChange={(e) => setNewMsg(e.target.value)}
                    placeholder="বার্তা লিখুন..."
                    className="flex-1 px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                  />
                  <button
                    type="submit"
                    aria-label="বার্তা পাঠান"
                    className="px-4 py-2 bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-lg flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" /> পাঠান
                  </button>
                </form>
              </div>

              {/* Status History */}
              <div className="border-t border-[#1A4234] pt-4">
                <h4 className="text-xs font-bold text-[#A7C4B8] mb-2">স্ট্যাটাস ইতিহাস</h4>
                <div className="space-y-1.5">
                  {selected.statusHistory.map((h, idx) => (
                    <div key={idx} className="text-xs text-[#BBD6CB] flex items-center justify-between gap-2">
                      <span>
                        <strong className="text-[#F1F7F4]">{h.actorName}</strong>: {h.note}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#789D8D] shrink-0">
                        {new Date(h.timestamp).toLocaleString('bn-BD')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
