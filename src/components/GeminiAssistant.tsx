import { Bot, MessageCircle, Send, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { api } from '../lib/api';
import type { ProviderProfile } from '../lib/types';

interface GeminiAssistantProps {
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  onSelectProvider: (p: ProviderProfile) => void;
  onGoToSupport: () => void;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  providers?: ProviderProfile[];
  escalate?: boolean;
}

export function GeminiAssistant({
  open: controlledOpen,
  onOpenChange,
  onSelectProvider,
  onGoToSupport,
}: GeminiAssistantProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [launcherPosition, setLauncherPosition] = useState<{ left: number; top: number } | null>(null);
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: 'আসসালামু আলাইকুম! আমি সেবা বন্ধু (চারু) AI সহকারী। বাংলা বা ইংরেজিতে বলুন আপনার কী ধরনের সেবা ও কোন এলাকায় প্রয়োজন (যেমন: "কোতোয়ালি থানায় একজন ইলেকট্রিশিয়ান লাগবে বাসায় আসবে")।',
    },
  ]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput('');
    const nextHistory = [...turns, { role: 'user' as const, text: msg }].slice(-24);
    setTurns(nextHistory);
    setLoading(true);
    try {
      const res = await api.aiChat(
        msg,
        nextHistory.slice(-12).map((t) => ({ role: t.role, text: t.text }))
      );
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant' as const,
          text: res.reply,
          providers: res.matchedProviders,
          escalate: res.escalateToSupport,
        },
      ].slice(-24));
    } catch (err: unknown) {
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant' as const,
          text:
            err instanceof Error
              ? err.message
              : 'AI সহকারী সাময়িকভাবে অনুপলব্ধ। সরাসরি সার্চ ফিল্টার ব্যবহার করুন অথবা কাস্টমার কেয়ারে যোগাযোগ করুন।',
          escalate: true,
        },
      ].slice(-24));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Always-available draggable floating assistant launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => {
            if (suppressClickRef.current) { suppressClickRef.current = false; return; }
            setOpen(true);
          }}
          aria-label="চারু AI সহকারী খুলুন"
          style={launcherPosition ? { left: launcherPosition.left, top: launcherPosition.top, right: 'auto', bottom: 'auto', touchAction: 'none' } : { touchAction: 'none' }}
          onPointerDown={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            dragRef.current = { pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, moved: false };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;
            const dx = Math.abs(event.movementX);
            const dy = Math.abs(event.movementY);
            if (dx + dy > 1) drag.moved = true;
            if (drag.moved) {
              const width = event.currentTarget.offsetWidth;
              const height = event.currentTarget.offsetHeight;
              setLauncherPosition({
                left: Math.max(8, Math.min(window.innerWidth - width - 8, event.clientX - drag.offsetX)),
                top: Math.max(8, Math.min(window.innerHeight - height - 8, event.clientY - drag.offsetY)),
              });
            }
          }}
          onPointerUp={(event) => {
            const drag = dragRef.current;
            if (drag?.pointerId === event.pointerId) {
              suppressClickRef.current = drag.moved;
              dragRef.current = null;
            }
          }}
          onPointerCancel={() => { dragRef.current = null; }}
          className="flex fixed bottom-24 right-4 md:bottom-5 md:right-5 z-40 px-4 py-3 bg-[#104A38] border border-[#287D62] text-white rounded-full shadow-lg hover:bg-[#155E48] transition-colors items-center gap-2 text-sm font-semibold cursor-grab active:cursor-grabbing select-none"
        >
          <Bot className="w-4 h-4 text-[#6EE7B7]" />
          <span>AI সহায়তা</span>
        </button>
      )}

      {/* Assistant Drawer */}
      {open && (
        <div
          role="dialog"
          aria-label="সেবা বন্ধু (চারু) AI সহকারী"
          className="fixed bottom-24 right-3 md:bottom-5 md:right-5 z-50 w-[calc(100vw-1.5rem)] sm:w-[400px] h-[540px] max-h-[75vh] md:max-h-[82vh] bg-[#0D261D] border border-[#235643] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#F1F7F4]"
        >
          <div className="px-4 py-3 bg-[#091D16] border-b border-[#1C4837] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#6EE7B7]" />
              <span className="text-sm font-bold">সেবা বন্ধু (চারু) সহকারী</span>
            </div>
            <button
              type="button"
              aria-label="AI চ্যাট বন্ধ করুন"
              onClick={() => setOpen(false)}
              className="p-1 text-[#9CC0B1] hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#061812]">
            {turns.map((turn, idx) => (
              <div key={idx} className="space-y-2">
                <div
                  className={`text-xs leading-relaxed p-3 rounded-xl ${
                    turn.role === 'user'
                      ? 'bg-[#9A3D12] text-white ml-8'
                      : 'bg-[#0D261D] border border-[#1E4A3A] text-[#E6F2EC] mr-6'
                  }`}
                >
                  {turn.text}
                </div>

                {turn.providers && turn.providers.length > 0 && (
                  <div className="space-y-1.5 mr-4">
                    {turn.providers.slice(0, 3).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProvider(p);
                          setOpen(false);
                        }}
                        className="w-full text-left p-2.5 bg-[#0D261D] border border-[#26735B] hover:border-[#6EE7B7] rounded-lg text-xs transition-colors"
                      >
                        <div className="font-bold text-[#F1F7F4]">{p.displayName}</div>
                        <div className="text-[#9CC0B1] mt-0.5 tabular-nums">
                          {p.addressBn} · ৳{p.baseRate} শুরু
                        </div>
                        {'publicPhoneNumber' in p && typeof p.publicPhoneNumber === 'string' && p.publicPhoneNumber && (
                          <span className="inline-flex mt-1 text-[#6EE7B7]">ফোন: {p.publicPhoneNumber}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {turn.escalate && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onGoToSupport();
                    }}
                    className="text-xs font-semibold text-amber-300 underline"
                  >
                    কাস্টমার কেয়ার / মানব সহায়তায় যান →
                  </button>
                )}
              </div>
            ))}
            {loading && <div className="text-xs text-[#6EE7B7]">তথ্য খোঁজা হচ্ছে...</div>}
          </div>

          <form onSubmit={handleSend} className="p-3 bg-[#091D16] border-t border-[#1C4837] flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="বাংলা বা ইংরেজিতে প্রশ্ন লিখুন..."
              className="flex-1 px-3 py-2 text-xs bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="পাঠান"
              className="px-3.5 py-2 bg-[#7DE0C1] hover:bg-[#95ECD0] text-[#05241B] rounded-lg disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
