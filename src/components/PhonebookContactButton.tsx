import { Contact } from 'lucide-react';
import { useState } from 'react';
import { extractPhonebookContact } from '../lib/phonebook';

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
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  function handlePickNativePhonebook() {
    const contactNavigator = navigator as ContactPickerNavigator;
    const contactsApi = contactNavigator.contacts;

    if (!window.isSecureContext || typeof contactsApi?.select !== 'function') {
      setStatusMsg(
        lang === 'bn'
          ? 'এই Chrome সংস্করণে সরাসরি ফোনবুক নির্বাচন সুবিধা পাওয়া যাচ্ছে না। Chrome আপডেট করে সাধারণ Chrome ট্যাবে সাইটটি খুলুন।'
          : 'Direct phonebook selection is not available in this Chrome version. Update Chrome and open this site in a regular Chrome tab.'
      );
      return;
    }

    // The native picker must be invoked synchronously from the user's tap.
    // Do not set React state before calling it; doing so can lose user activation.
    let pickerRequest: Promise<Array<{ name?: string[]; tel?: string[] }>>;
    try {
      // Keep the native ContactsManager as `this`; detaching select and
      // calling it with navigator can break the Android Chrome picker.
      pickerRequest = contactsApi.select(['name', 'tel'], { multiple: false });
    } catch {
      setStatusMsg(
        lang === 'bn'
          ? 'Chrome ফোনবুক খুলতে পারেনি। পৃষ্ঠাটি Chrome-এ আবার খুলে চেষ্টা করুন।'
          : 'Chrome could not open contacts. Reopen this page in Chrome and try again.'
      );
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
              ? 'Chrome ফোনবুক থেকে কন্টাক্ট নিতে পারেনি। Chrome-এ পৃষ্ঠাটি আবার খুলে চেষ্টা করুন।'
              : 'Chrome could not read the selected contact. Reopen the page in Chrome and try again.')
        );
      } finally {
        setBusy(false);
      }
    })();
  }

  return (
    <div className="bg-[#081D16] border border-[#1E4D3C] rounded-xl p-3 space-y-2">
      <button type="button" disabled={busy} onClick={handlePickNativePhonebook}
        className="px-3 py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 min-h-[42px]">
        <Contact className="w-4 h-4" />
        <span>{busy ? (lang === 'bn' ? 'ফোনবুক খুলছে...' : 'Opening contacts…') : (lang === 'bn' ? 'ফোনবুক খুলে কন্টাক্ট নির্বাচন করুন' : 'Choose from Phonebook')}</span>
      </button>
      {statusMsg && <p role="status" aria-live="polite" className="text-[11px] text-[#6EE7B7]">{statusMsg}</p>}
    </div>
  );
}
