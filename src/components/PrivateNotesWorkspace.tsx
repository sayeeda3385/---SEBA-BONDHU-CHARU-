import { FileLock2, Plus, Save, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

type PrivateNote = { id: string; title: string; content: string; createdAt: string; updatedAt: string };

export function PrivateNotesWorkspace() {
  const [items, setItems] = useState<PrivateNote[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setBusy(true); setError('');
    try {
      const result = await api.getPrivateNotes();
      setItems(result.items);
      if (selectedId) {
        const selected = result.items.find((item) => item.id === selectedId);
        if (selected) { setTitle(selected.title); setContent(selected.content); }
        else { setSelectedId(''); setTitle(''); setContent(''); }
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'নোট লোড করা যায়নি।'); }
    finally { setBusy(false); }
  }

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => items.filter((item) => `${item.title} ${item.content}`.toLowerCase().includes(query.toLowerCase())), [items, query]);

  function newNote() { setSelectedId(''); setTitle(''); setContent(''); setMessage('নতুন নোট তৈরি করুন।'); setError(''); }

  async function save() {
    if (!title.trim()) { setError('নোটের শিরোনাম লিখুন।'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const result = selectedId
        ? await api.updatePrivateNote(selectedId, { title, content })
        : await api.createPrivateNote({ title, content });
      setSelectedId(result.item.id); setTitle(result.item.title); setContent(result.item.content);
      await load(); setMessage('আপনার ব্যক্তিগত নোট নিরাপদভাবে সেভ হয়েছে।');
    } catch (err) { setError(err instanceof Error ? err.message : 'নোট সেভ করা যায়নি।'); }
    finally { setBusy(false); }
  }

  async function appendPasswordRecoveryNote() {
    const noteTitle = 'Password Recovery — OTP ছাড়া নিরাপদ পুনরুদ্ধার';
    const existing = items.find((item) => item.title === noteTitle);
    if (existing) {
      setSelectedId(existing.id); setTitle(existing.title); setContent(existing.content);
      setMessage('এই শিরোনামের নোট আগে থেকেই আছে। পুরোনো নোটে কোনো পরিবর্তন করা হয়নি।');
      return;
    }
    const noteContent = `উদ্দেশ্য: SEBA BONDHU CHARU-তে OTP ছাড়াই নিরাপদে পাসওয়ার্ড পুনরুদ্ধার।

১) Recovery Code
- ব্যবহারকারী লগইন অবস্থায় Account Security / Creator-Admin Recovery Code প্যানেলে বর্তমান পাসওয়ার্ড দিয়ে পুনরায় নিশ্চিত করবেন।
- সিস্টেম ১০টি উচ্চ-এনট্রপি, একবার-ব্যবহারযোগ্য কোড তৈরি করবে।
- প্রতিটি কোডের salted hash-ই শুধু ডেটাবেজে থাকবে; plaintext কোড কেবল তৈরির মুহূর্তে একবার দেখানো হবে।
- ব্যবহারকারী কোডগুলো অফলাইনে নিরাপদে সংরক্ষণ করবেন; চ্যাট, ফোন বা অন্য কারও সঙ্গে শেয়ার করবেন না।
- পুনরায় Generate/Rotate করলে আগের অব্যবহৃত কোড বাতিল হবে।
- সঠিক কোড দিয়ে পাসওয়ার্ড পরিবর্তন হলে কোডটি সঙ্গে সঙ্গে ব্যবহৃত হিসেবে চিহ্নিত হবে এবং সব সক্রিয় সেশন বাতিল হবে।

২) Recovery Code না থাকলে Creator/Admin সহায়তা
- লগইন স্ক্রিনের Recovery থেকে নিবন্ধিত মোবাইল নম্বর দিয়ে সহায়তার অনুরোধ জমা হবে।
- প্রকাশ্য উত্তরে কোনো অ্যাকাউন্ট আছে কি না প্রকাশ করা যাবে না।
- Creator/Admin পরিচয় যাচাই করবেন; শুধু নাম, ফোন নম্বর বা প্রকাশ্য তথ্য যথেষ্ট প্রমাণ নয়।
- Customer/Worker/Provider/Shop Owner/Staff-এর ক্ষেত্রে অনুমোদিত Admin যাচাই করতে পারেন; Manager/Admin/Super Admin-এর ক্ষেত্রে Creator অনুমোদন আবশ্যক।
- কেউ নিজের Recovery অনুরোধ নিজে অনুমোদন করতে পারবেন না।
- Creator-এর অ্যাকাউন্টে আলাদা break-glass মালিকানা যাচাই দরকার; Creator নিজে নিজেকে অনুমোদন করবেন না।
- নিরাপদ যাচাইকৃত handoff ছাড়া অস্থায়ী পাসওয়ার্ড বা reset token চ্যাট/ফোনে প্রকাশ করা যাবে না।

৩) পাসওয়ার্ড ও সেশন নিরাপত্তা
- নতুন পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হবে।
- সফল reset-এর পর সব active session/refresh token বাতিল হবে; নতুন পাসওয়ার্ড দিয়ে পুনরায় login করতে হবে।
- পুরোনো বা নতুন পাসওয়ার্ড Admin/Creator/AI-কে দেখানো যাবে না।

৪) AI Assistant-এর নিয়ম
- AI কেবল প্রক্রিয়া ব্যাখ্যা ও সঠিক স্ক্রিনে নির্দেশনা দেবে।
- AI কখনো password, Recovery Code, reset link/token বা পরিচয়পত্র চাইবে না।
- AI পরিচয় যাচাই, অনুমোদন, reset grant তৈরি বা পাসওয়ার্ড পরিবর্তন করতে পারবে না।
- Creator Private Notes-এর কোনো তথ্য AI Knowledge Base-এ যুক্ত বা শেয়ার করা যাবে না।

৫) কঠোর নিষেধাজ্ঞা
- SMS/Email/Phone OTP, mock OTP বা OTP provider ব্যবহার করা যাবে না।
- বিদ্যমান ব্যক্তিগত নোট মুছে/প্রতিস্থাপন করা যাবে না; নতুন তথ্য সবসময় আলাদা নতুন নোট হিসেবে যোগ করতে হবে।

বাস্তবায়ন অবস্থা: Preview branch-এ Recovery Code API, লগইন ফর্ম, Creator/Admin কোড প্যানেল এবং AI-এর নিরাপদ নির্দেশনা যোগ করা হয়েছে। Creator/Admin মানব-সহায়তা অনুমোদন workflow, Creator break-glass recovery, সকল account role-এর security UI এবং পূর্ণ acceptance/build/Preview deployment পরীক্ষা এখনো আলাদাভাবে সম্পন্ন ও যাচাই করতে হবে।`;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await api.createPrivateNote({ title: noteTitle, content: noteContent });
      setItems((old) => [result.item, ...old]); setSelectedId(result.item.id);
      setTitle(result.item.title); setContent(result.item.content);
      setMessage('নতুন Password Recovery নোট যোগ হয়েছে। আগের কোনো নোট পরিবর্তন করা হয়নি।');
    } catch (err) { setError(err instanceof Error ? err.message : 'নতুন নোট যোগ করা যায়নি।'); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!selectedId || !window.confirm('এই ব্যক্তিগত নোটটি স্থায়ীভাবে মুছে ফেলবেন?')) return;
    setBusy(true); setError('');
    try { await api.deletePrivateNote(selectedId); setItems((old) => old.filter((item) => item.id !== selectedId)); newNote(); setMessage('নোটটি মুছে ফেলা হয়েছে।'); }
    catch (err) { setError(err instanceof Error ? err.message : 'নোট মুছতে পারেনি।'); }
    finally { setBusy(false); }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-emerald-700/50 bg-[#0D261D] p-4 sm:p-5 space-y-2">
        <div className="flex items-center gap-2 text-emerald-300"><FileLock2 className="h-5 w-5" /><h2 className="font-bold text-white">আমার ব্যক্তিগত নোট</h2></div>
        <p className="text-xs text-emerald-100/75">শুধু আপনার Creator অ্যাকাউন্টের জন্য। অন্য Admin, Creator বা ব্যবহারকারী এই নোট পড়তে বা সম্পাদনা করতে পারবে না। নোটের বিষয়বস্তু সার্ভারে এনক্রিপ্ট করে রাখা হয়।</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)] gap-4">
        <aside className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-4 space-y-3">
          <button type="button" onClick={newNote} className="w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white inline-flex justify-center items-center gap-2"><Plus className="h-4 w-4" /> নতুন নোট</button>
          <button type="button" disabled={busy} onClick={() => void appendPasswordRecoveryNote()} className="w-full rounded-xl border border-emerald-500/50 bg-emerald-950/40 px-3 py-2.5 text-xs font-bold text-emerald-100 disabled:opacity-50">Password Recovery তথ্য নতুন নোটে যোগ করুন</button>
          <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-200/60" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="নিজের নোট খুঁজুন" className="w-full rounded-lg border border-[#285943] bg-[#081D16] py-2 pl-9 pr-3 text-sm text-white outline-none" /></div>
          <div className="space-y-1 max-h-[55vh] overflow-auto">
            {filtered.map((item) => <button key={item.id} type="button" onClick={() => { setSelectedId(item.id); setTitle(item.title); setContent(item.content); setMessage(''); setError(''); }} className={`w-full rounded-lg p-3 text-left border ${selectedId === item.id ? 'border-emerald-400 bg-emerald-950/60' : 'border-transparent bg-[#081D16] hover:border-[#285943]'}`}><span className="block truncate text-sm font-semibold text-white">{item.title}</span><span className="mt-1 block text-[11px] text-emerald-100/60">{new Date(item.updatedAt).toLocaleString('bn-BD')}</span></button>)}
            {!filtered.length && <p className="py-5 text-center text-xs text-emerald-100/60">{busy ? 'লোড হচ্ছে…' : 'এখনো কোনো নোট নেই।'}</p>}
          </div>
        </aside>
        <div className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-4 sm:p-5 space-y-3">
          <label className="block text-xs font-semibold text-emerald-100">নোটের শিরোনাম<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={180} placeholder="যেমন: ভবিষ্যৎ কাজের পরিকল্পনা" className="mt-1 w-full rounded-lg border border-[#285943] bg-[#081D16] p-3 text-sm text-white outline-none focus:border-emerald-400" /></label>
          <label className="block text-xs font-semibold text-emerald-100">বিস্তারিত লেখা<textarea value={content} onChange={(e) => setContent(e.target.value)} rows={14} maxLength={100000} placeholder="আপনার ব্যক্তিগত নোট এখানে লিখুন…" className="mt-1 w-full resize-y rounded-lg border border-[#285943] bg-[#081D16] p-3 text-sm leading-6 text-white outline-none focus:border-emerald-400" /></label>
          <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" /> {busy ? 'সংরক্ষণ হচ্ছে…' : 'সেভ করুন'}</button>{selectedId && <button type="button" disabled={busy} onClick={() => void remove()} className="inline-flex items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-950/40 px-4 py-2.5 text-sm font-semibold text-rose-200 disabled:opacity-50"><Trash2 className="h-4 w-4" /> ডিলিট</button>}</div>
          {message && <p role="status" className="text-xs text-emerald-300">{message}</p>}{error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        </div>
      </div>
    </section>
  );
}
