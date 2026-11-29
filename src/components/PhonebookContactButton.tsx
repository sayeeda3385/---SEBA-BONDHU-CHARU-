import { ClipboardPaste, Contact, FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  type ExtractedPhonebookContact,
  extractPhonebookContact,
  parseContactSnippet,
  parseVCardContacts,
} from '../lib/phonebook';

interface PhonebookContactButtonProps {
  onSelectContact: (contact: { name: string; phone: string }) => void;
  lang?: 'bn' | 'en';
}

interface NavigatorContactsApi {
  select: (
    properties: Array<'name' | 'tel' | 'email'>,
    options?: { multiple?: boolean }
  ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
}

export function PhonebookContactButton({
  onSelectContact,
  lang = 'bn',
}: PhonebookContactButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [showFallbackTools, setShowFallbackTools] = useState(false);
  const [vcardCandidates, setVcardCandidates] = useState<ExtractedPhonebookContact[]>([]);
  const [pasteText, setPasteText] = useState('');

  async function handlePickNativePhonebook() {
    setStatusMsg('');
    const navWithContacts = navigator as Navigator & { contacts?: NavigatorContactsApi };

    if (navWithContacts.contacts && typeof navWithContacts.contacts.select === 'function') {
      try {
        const picked = await navWithContacts.contacts.select(['name', 'tel'], { multiple: false });
        if (!picked || picked.length === 0) {
          return;
        }
        const first = picked[0];
        const extracted = extractPhonebookContact(first.name, first.tel);
        if (!extracted.name && !extracted.localPhone) {
          setStatusMsg(
            lang === 'bn'
              ? 'নির্বাচিত কন্টাক্টে নাম বা মোবাইল নম্বর পাওয়া যায়নি।'
              : 'Selected contact had no name or mobile number.'
          );
          return;
        }
        onSelectContact({
          name: extracted.name,
          phone: extracted.localPhone || extracted.phone,
        });
        setStatusMsg(
          extracted.warning
            ? extracted.warning
            : lang === 'bn'
              ? `ফোনবুক থেকে যুক্ত হয়েছে: ${extracted.name || extracted.localPhone}`
              : `Imported from phonebook: ${extracted.name || extracted.localPhone}`
        );
        return;
      } catch {
        setShowFallbackTools(true);
        setStatusMsg(
          lang === 'bn'
            ? 'এই ব্রাউজার/ফ্রেমে সরাসরি ফোনবুক ওপেন সীমিত — নিচের কন্টাক্ট (.vcf) ফাইল বা পেস্ট অপশন ব্যবহার করুন।'
            : 'Direct browser Contact Picker is restricted here — import a .vcf contact file or paste below.'
        );
        return;
      }
    }

    setShowFallbackTools(true);
    setStatusMsg(
      lang === 'bn'
        ? 'এই ব্রাউজারে সরাসরি ফোনবুক API নেই (Android Chrome-এ সাপোর্ট করে)। নিচের .vcf ফাইল বা পেস্ট থেকে সহজেই নিন।'
        : 'Direct Contact Picker requires Android Chrome. Use .vcf file import or quick paste below.'
    );
  }

  async function handleVcfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVCardContacts(text);
      if (parsed.length === 0) {
        setStatusMsg(
          lang === 'bn'
            ? 'ফাইলে কোনো কন্টাক্ট পাওয়া যায়নি।'
            : 'No contacts found in selected vCard file.'
        );
        return;
      }
      if (parsed.length === 1) {
        const only = parsed[0];
        onSelectContact({
          name: only.name,
          phone: only.localPhone || only.phone,
        });
        setVcardCandidates([]);
        setStatusMsg(
          lang === 'bn'
            ? `কন্টাক্ট ফাইল থেকে যুক্ত হয়েছে: ${only.name || only.localPhone}`
            : `Imported contact: ${only.name || only.localPhone}`
        );
      } else {
        setVcardCandidates(parsed.slice(0, 20));
        setStatusMsg(
          lang === 'bn'
            ? `${parsed.length}টি কন্টাক্ট পাওয়া গেছে — নিচ থেকে একটি নির্বাচন করুন।`
            : `${parsed.length} contacts found — choose one below.`
        );
      }
    } catch {
      setStatusMsg(lang === 'bn' ? 'কন্টাক্ট ফাইল পড়া যায়নি।' : 'Could not read contact file.');
    }
  }

  function handleApplyPaste() {
    const extracted = parseContactSnippet(pasteText);
    if (!extracted.name && !extracted.localPhone) {
      setStatusMsg(
        lang === 'bn'
          ? 'নাম ও মোবাইল নম্বর পাওয়া যায়নি (যেমন: "করিম ইলেকট্রিক 01712345678")।'
          : 'Could not find a name & mobile number in pasted text.'
      );
      return;
    }
    onSelectContact({
      name: extracted.name,
      phone: extracted.localPhone || extracted.phone,
    });
    setPasteText('');
    setStatusMsg(
      extracted.warning
        ? extracted.warning
        : lang === 'bn'
          ? `পেস্ট থেকে নাম ও নম্বর বসানো হয়েছে: ${extracted.localPhone}`
          : `Extracted: ${extracted.name} (${extracted.localPhone})`
    );
  }

  return (
    <div className="bg-[#081D16] border border-[#1E4D3C] rounded-xl p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePickNativePhonebook}
          className="px-3 py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-lg inline-flex items-center gap-1.5 transition-colors min-h-[40px]"
        >
          <Contact className="w-4 h-4 text-[#05241B] shrink-0" />
          <span>
            {lang === 'bn'
              ? 'ফোনবুক থেকে নাম ও নম্বর নিন'
              : 'Pick Name & Number from Phonebook'}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".vcf,text/vcard,text/x-vcard"
            onChange={handleVcfUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-2 text-[11px] font-semibold text-[#D6EAE1] bg-[#0D261D] border border-[#235643] hover:border-emerald-400 rounded-lg inline-flex items-center gap-1 min-h-[40px]"
          >
            <FileUp className="w-3.5 h-3.5 text-[#6EE7B7]" />
            <span>.vcf ফাইল</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFallbackTools((prev) => !prev)}
            className="px-2.5 py-2 text-[11px] font-semibold text-[#D6EAE1] bg-[#0D261D] border border-[#235643] hover:border-emerald-400 rounded-lg inline-flex items-center gap-1 min-h-[40px]"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-[#6EE7B7]" />
            <span>{lang === 'bn' ? 'পেস্ট' : 'Paste'}</span>
          </button>
        </div>
      </div>

      {statusMsg && <p className="text-[11px] text-[#6EE7B7] font-medium">{statusMsg}</p>}

      {showFallbackTools && (
        <div className="pt-1 border-t border-[#194233] space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'কন্টাক্ট পেস্ট করুন: যেমন মোঃ জসিম 01712345678'
                  : 'Paste contact text: e.g. Kamal Electric 01712345678'
              }
              className="flex-1 px-2.5 py-1.5 text-xs bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
            />
            <button
              type="button"
              onClick={handleApplyPaste}
              className="px-3 py-1.5 text-xs font-semibold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-lg whitespace-nowrap"
            >
              {lang === 'bn' ? 'বসান' : 'Apply'}
            </button>
          </div>
        </div>
      )}

      {vcardCandidates.length > 0 && (
        <div className="max-h-36 overflow-y-auto divide-y divide-[#194233] bg-[#0D261D] border border-[#235643] rounded-lg">
          {vcardCandidates.map((c, idx) => (
            <button
              key={`${c.localPhone}-${idx}`}
              type="button"
              onClick={() => {
                onSelectContact({ name: c.name, phone: c.localPhone || c.phone });
                setVcardCandidates([]);
                setStatusMsg(
                  lang === 'bn'
                    ? `নির্বাচিত হয়েছে: ${c.name || c.localPhone}`
                    : `Selected: ${c.name || c.localPhone}`
                );
              }}
              className="w-full px-3 py-2 text-left text-xs hover:bg-[#133A2C] flex items-center justify-between gap-2"
            >
              <span className="font-semibold text-[#F1F7F4] truncate">{c.name || 'Unnamed'}</span>
              <span className="font-mono-tabular text-[#6EE7B7] shrink-0">{c.localPhone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
