import { Contact, FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  type ExtractedPhonebookContact,
  extractPhonebookContact,
  parseVCardContacts,
} from '../lib/phonebook';

interface PhonebookContactButtonProps {
  onSelectContact: (contact: { name: string; phone: string }) => void;
  lang?: 'bn' | 'en';
}

type ContactPickerNavigator = Navigator & {
  contacts?: {
    select: (
      properties: string[],
      options?: { multiple?: boolean }
    ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
  };
};

export function PhonebookContactButton({ onSelectContact, lang = 'bn' }: PhonebookContactButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [vcardCandidates, setVcardCandidates] = useState<ExtractedPhonebookContact[]>([]);
  const [busy, setBusy] = useState(false);

  function handlePickNativePhonebook() {
    const contactNavigator = navigator as ContactPickerNavigator;
    const canUseNativePicker =
      window.isSecureContext && typeof contactNavigator.contacts?.select === 'function';

    if (!canUseNativePicker) {
      setStatusMsg(
        lang === 'bn'
          ? 'এই Chrome পরিবেশে সরাসরি ফোনবুক খোলা যাচ্ছে না। Contacts অ্যাপ থেকে একটি কন্টাক্ট .vcf হিসেবে Share/Export করে নির্বাচন করুন।'
          : 'Direct phonebook access is unavailable in this Chrome context. Share/export a contact as a .vcf file from Contacts.'
      );
      fileInputRef.current?.click();
      return;
    }

    // Invoke the native picker synchronously during the original click.
    // Do not update React state or await anything before this call: Android
    // Chrome requires transient user activation to open the Contact Picker.
    let pickerRequest: Promise<Array<{ name?: string[]; tel?: string[] }>>;
    try {
      pickerRequest = contactNavigator.contacts!.select(['name', 'tel'], { multiple: false });
    } catch {
      setStatusMsg(
        lang === 'bn'
          ? 'Chrome ফোনবুক খুলতে পারেনি। .vcf ফাইল দিয়ে কন্টাক্ট যোগ করুন।'
          : 'Chrome could not open contacts. Use a .vcf file instead.'
      );
      fileInputRef.current?.click();
      return;
    }

    setBusy(true);
    setStatusMsg(lang === 'bn' ? 'ফোনবুক খুলছে—একটি কন্টাক্ট নির্বাচন করুন।' : 'Opening phone contacts…');

    void (async () => {
      try {
        const contacts = await pickerRequest;
        const picked = contacts[0];
        if (!picked) {
          setStatusMsg(lang === 'bn' ? 'কোনো কন্টাক্ট নির্বাচন করা হয়নি।' : 'No contact selected.');
          return;
        }
        const extracted = extractPhonebookContact(picked.name, picked.tel);
        if (!extracted.name && !extracted.localPhone) {
          setStatusMsg(lang === 'bn' ? 'নির্বাচিত কন্টাক্টে নাম বা নম্বর পাওয়া যায়নি।' : 'The selected contact has no usable name or number.');
          return;
        }
        onSelectContact({ name: extracted.name, phone: extracted.localPhone || extracted.phone });
        setStatusMsg(
          extracted.warning || (lang === 'bn'
            ? `ফোনবুক থেকে যুক্ত হয়েছে: ${extracted.name || extracted.localPhone}`
            : `Added from phonebook: ${extracted.name || extracted.localPhone}`)
        );
      } catch (error) {
        const cancelled = error instanceof DOMException && error.name === 'AbortError';
        setStatusMsg(
          cancelled
            ? (lang === 'bn' ? 'কন্টাক্ট নির্বাচন বাতিল হয়েছে।' : 'Contact selection cancelled.')
            : (lang === 'bn'
              ? 'Chrome ফোনবুক থেকে কন্টাক্ট নিতে পারেনি। আবার চেষ্টা করুন অথবা .vcf ফাইল ব্যবহার করুন।'
              : 'Chrome could not read the selected contact. Try again or use a .vcf file.')
        );
      } finally {
        setBusy(false);
      }
    })();
  }

  async function handleVcfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = parseVCardContacts(await file.text());
      if (!parsed.length) {
        setStatusMsg(lang === 'bn' ? 'ফাইলে কোনো কন্টাক্ট পাওয়া যায়নি।' : 'No contacts found in the file.');
        return;
      }
      if (parsed.length === 1) {
        const only = parsed[0];
        onSelectContact({ name: only.name, phone: only.localPhone || only.phone });
        setStatusMsg(lang === 'bn' ? `কন্টাক্ট যুক্ত হয়েছে: ${only.name || only.localPhone}` : `Imported: ${only.name || only.localPhone}`);
      } else {
        setVcardCandidates(parsed.slice(0, 50));
        setStatusMsg(lang === 'bn' ? `${parsed.length}টি কন্টাক্ট পাওয়া গেছে—একটি নির্বাচন করুন।` : `${parsed.length} contacts found—choose one.`);
      }
    } catch {
      setStatusMsg(lang === 'bn' ? 'কন্টাক্ট ফাইল পড়া যায়নি।' : 'Could not read contact file.');
    }
  }

  return (
    <div className="bg-[#081D16] border border-[#1E4D3C] rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={handlePickNativePhonebook}
          className="px-3 py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 min-h-[42px]">
          <Contact className="w-4 h-4" />
          <span>{busy ? (lang === 'bn' ? 'ফোনবুক খুলছে...' : 'Opening contacts…') : (lang === 'bn' ? 'ফোনবুক খুলে কন্টাক্ট নির্বাচন করুন' : 'Choose from Phonebook')}</span>
        </button>
        <input ref={fileInputRef} type="file" accept=".vcf,text/vcard,text/x-vcard" onChange={handleVcfUpload} className="hidden" />
        <button type="button" onClick={() => fileInputRef.current?.click()}
          className="px-3 py-2 text-xs font-semibold text-[#D6EAE1] bg-[#0D261D] border border-[#235643] rounded-lg inline-flex items-center gap-1.5 min-h-[42px]">
          <FileUp className="w-4 h-4 text-[#6EE7B7]" /> .vcf ফাইল
        </button>
      </div>
      {statusMsg && <p role="status" className="text-[11px] text-[#6EE7B7]">{statusMsg}</p>}
      {vcardCandidates.length > 0 && (
        <div className="max-h-40 overflow-y-auto divide-y divide-[#194233] bg-[#0D261D] border border-[#235643] rounded-lg">
          {vcardCandidates.map((c, idx) => (
            <button key={`${c.localPhone}-${idx}`} type="button"
              onClick={() => {
                onSelectContact({ name: c.name, phone: c.localPhone || c.phone });
                setVcardCandidates([]);
                setStatusMsg(lang === 'bn' ? `নির্বাচিত: ${c.name || c.localPhone}` : `Selected: ${c.name || c.localPhone}`);
              }}
              className="w-full px-3 py-2 text-left text-xs hover:bg-[#133A2C] flex justify-between gap-2">
              <span className="font-semibold text-[#F1F7F4] truncate">{c.name || 'Unnamed'}</span>
              <span className="font-mono-tabular text-[#6EE7B7]">{c.localPhone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
