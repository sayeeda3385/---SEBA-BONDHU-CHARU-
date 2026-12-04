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
      const result = selectedId ? await api.updatePrivateNote(selectedId, { title, content }) : await api.createPrivateNote({ title, content });
      setSelectedId(result.item.id); setTitle(result.item.title); setContent(result.item.content);
      const refreshed = await api.getPrivateNotes(); setItems(refreshed.items);
      setMessage('আপনার ব্যক্তিগত নোট নিরাপদভাবে সেভ হয়েছে।');
    } catch (err) { setError(err instanceof Error ? err.message : 'নোট সেভ করা যায়নি।'); }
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
        <p className="text-xs text-emerald-100/75">শুধু আপনার Creator অ্যাকাউন্টের জন্য। অন্য Admin, Creator বা ব্যবহারকারী আপনার নোট পড়তে বা সম্পাদনা করতে পারবে না। নোটের বিষয়বস্তু সার্ভারে এনক্রিপ্ট করে রাখা হয়।</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)] gap-4">
        <aside className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-4 space-y-3">
          <button type="button" onClick={newNote} className="w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white inline-flex justify-center items-center gap-2"><Plus className="h-4 w-4" /> নতুন নোট</button>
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
