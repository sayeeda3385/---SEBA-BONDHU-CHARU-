import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

interface ProfileImagePickerProps {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
}

export function ProfileImagePicker({ value, onChange, label = 'প্রোফাইল ছবি' }: ProfileImagePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  async function handleFile(file?: File) {
    setError('');
    if (!file) return;
    const imageExtension = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name);
    const imageMime = file.type.startsWith('image/');
    // Android document providers sometimes return an empty or generic MIME type for valid image files.
    if (!imageMime && !imageExtension) { setError('শুধু ছবি নির্বাচন করুন।'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('ছবির সাইজ সর্বোচ্চ ৮ MB হতে পারবে।'); return; }
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
        reader.readAsDataURL(file);
      });
      // Prefer createImageBitmap: Android document providers often expose images as Blob objects
      // even when the browser's HTMLImageElement decoder cannot resolve their temporary file URL.
      let drawable: CanvasImageSource;
      let width = 0;
      let height = 0;
      if (typeof createImageBitmap === 'function') {
        try {
          const bitmap = await createImageBitmap(file);
          drawable = bitmap;
          width = bitmap.width;
          height = bitmap.height;
        } catch {
          const image = await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('এই ছবির ফরম্যাটটি ব্রাউজারে খোলা যাচ্ছে না। JPG বা PNG ছবি নির্বাচন করুন।'));
            img.src = source;
          });
          drawable = image;
          width = image.width;
          height = image.height;
        }
      } else {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('এই ছবির ফরম্যাটটি ব্রাউজারে খোলা যাচ্ছে না। JPG বা PNG ছবি নির্বাচন করুন।'));
          img.src = source;
        });
        drawable = image;
        width = image.width;
        height = image.height;
      }
      if (!width || !height) throw new Error('ছবিটি পড়া যায়নি। JPG বা PNG ছবি নির্বাচন করুন।');
      // Keep the data URL below the server's 950 KB validation limit.
      // Large camera photos are progressively resized/compressed instead of being rejected.
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('ছবি প্রস্তুত করা যায়নি।');
      let maxDimension = Math.min(640, Math.max(width, height));
      let compressed = '';
      while (maxDimension >= 320) {
        const scale = Math.min(1, maxDimension / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(drawable, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.78, 0.68, 0.58, 0.48, 0.38]) {
          compressed = canvas.toDataURL('image/jpeg', quality);
          if (compressed.length <= 850_000) break;
        }
        if (compressed.length <= 850_000) break;
        maxDimension = Math.floor(maxDimension * 0.8);
      }
      if (!compressed || compressed.length > 900_000) throw new Error('এই ছবিটি ছোট করেও সংরক্ষণ করা যাচ্ছে না। অন্য JPG/PNG ছবি নির্বাচন করুন।');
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
        <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-2 rounded-lg text-xs font-bold bg-[#7DE0C1] text-[#05241B] inline-flex items-center gap-1.5">
          <ImagePlus className="w-4 h-4" /> {value ? 'ফাইল থেকে ছবি পরিবর্তন' : 'ফাইল থেকে ছবি নির্বাচন'}
        </button>
        {value && <button type="button" onClick={() => { onChange(''); if (fileInputRef.current) fileInputRef.current.value = ''; if (cameraInputRef.current) cameraInputRef.current.value = ''; }} className="px-3 py-2 rounded-lg text-xs border border-rose-500/40 text-rose-200 inline-flex items-center gap-1.5"><Trash2 className="w-3.5 h-3.5" /> সরান</button>}
        <input ref={fileInputRef} type="file" accept="image/*" className="absolute w-px h-px opacity-0 pointer-events-none overflow-hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ''; }} />
        <button type="button" onClick={() => cameraInputRef.current?.click()} className="px-3 py-2 rounded-lg text-xs font-bold bg-[#143D2F] text-[#C7DFD4] border border-[#2B6B51] inline-flex items-center gap-1.5">
          <ImagePlus className="w-4 h-4" /> ক্যামেরা দিয়ে তুলুন
        </button>
        <input ref={cameraInputRef} type="file" accept="image/*" capture="user" className="absolute w-px h-px opacity-0 pointer-events-none overflow-hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
    </div>
    {error && <p className="text-xs text-rose-300">{error}</p>}
    <p className="text-[10px] text-[#8BB3A3]">JPG/PNG/WEBP · মোবাইল ও কম্পিউটার থেকে নির্বাচন করা যাবে · সর্বোচ্চ ৮ MB; আপলোডের আগে ছবিটি স্বয়ংক্রিয়ভাবে ছোট করা হবে</p>
  </div>;
}