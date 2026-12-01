import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

interface ProfileImagePickerProps {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
}

export function ProfileImagePicker({ value, onChange, label = 'প্রোফাইল ছবি' }: ProfileImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  async function handleFile(file?: File) {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('শুধু ছবি নির্বাচন করুন।'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('ছবির সাইজ সর্বোচ্চ ৮ MB হতে পারবে।'); return; }
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = source;
      });
      const scale = Math.min(1, 640 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('ছবি প্রস্তুত করা যায়নি।');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.78);
      if (compressed.length > 900_000) throw new Error('ছবিটি ছোট করে আবার নির্বাচন করুন।');
      onChange(compressed);
    } catch (err) { setError(err instanceof Error ? err.message : 'ছবি প্রস্তুত করা যায়নি।'); }
  }
  return <div className="space-y-2">
    <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
    <div className="flex items-center gap-3">
      <div className="w-16 h-16 rounded-full overflow-hidden border border-[#2B6B51] bg-[#143D2F] flex items-center justify-center shrink-0">
        {value ? <img src={value} alt="প্রোফাইল ছবির প্রিভিউ" className="w-full h-full object-cover" /> : <ImagePlus className="w-6 h-6 text-[#83E6BE]" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => inputRef.current?.click()} className="px-3 py-2 rounded-lg text-xs font-bold bg-[#7DE0C1] text-[#05241B] inline-flex items-center gap-1.5">
          <ImagePlus className="w-4 h-4" /> {value ? 'ছবি পরিবর্তন' : 'মোবাইল থেকে ছবি যুক্ত করুন'}
        </button>
        {value && <button type="button" onClick={() => { onChange(''); if (inputRef.current) inputRef.current.value = ''; }} className="px-3 py-2 rounded-lg text-xs border border-rose-500/40 text-rose-200 inline-flex items-center gap-1.5"><Trash2 className="w-3.5 h-3.5" /> সরান</button>}
        <input ref={inputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
    </div>
    {error && <p className="text-xs text-rose-300">{error}</p>}
    <p className="text-[10px] text-[#8BB3A3]">JPG/PNG/WEBP · সর্বোচ্চ ৮ MB; আপলোডের আগে ছবিটি স্বয়ংক্রিয়ভাবে ছোট করা হবে</p>
  </div>;
}