import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';

interface ShareAppModalProps {
  open: boolean;
  onClose: () => void;
}

const SHARE_TEXT = 'Mira videos de YouTube sin anuncios en PSMTube (iOS, Android y PC):';

function getShareUrl(): string {
  if (typeof window === 'undefined') {
    return 'https://ais-pre-v3op7j3y64sqcpczxjhyjp-239918324688.us-east1.run.app';
  }
  const { protocol, host } = window.location;
  // Prefer the public shared URL when opened from the private dev host
  const publicHost = host.startsWith('ais-dev-') ? host.replace(/^ais-dev-/, 'ais-pre-') : host;
  return `${protocol}//${publicHost}`;
}

export function ShareAppModal({ open, onClose }: ShareAppModalProps) {
  const [copied, setCopied] = useState(false);
  const [platformTip, setPlatformTip] = useState<{ name: string; href: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setPlatformTip(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const shareUrl = getShareUrl();
  const fullMessage = `${SHARE_TEXT} ${shareUrl}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopied(true);
      setPlatformTip(null);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'PSMTube',
        text: SHARE_TEXT,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleCopyForApp = async (name: string, href: string) => {
    await copyText(fullMessage);
    setCopied(true);
    setPlatformTip({ name, href });
    window.setTimeout(() => setCopied(false), 2500);
  };

  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(fullMessage)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}&quote=${encodeURIComponent(SHARE_TEXT)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(SHARE_TEXT)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    SHARE_TEXT
  )}&url=${encodeURIComponent(shareUrl)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(
    'Te recomiendo PSMTube'
  )}&body=${encodeURIComponent(fullMessage)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-app-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-5 sm:p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/apple-touch-icon.png"
              alt="PSMTube"
              className="w-11 h-11 rounded-xl shrink-0 border border-black/[0.08] dark:border-white/[0.12]"
            />
            <div className="min-w-0">
              <h2 id="share-app-title" className="font-display text-lg font-bold leading-tight">
                Compartir app
              </h2>
              <p className="text-xs text-neutral-600 dark:text-[#aaaaaa] mt-0.5">
                Comparte PSMTube en tus redes o copia el enlace.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#303030] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Native system share sheet (iOS / Android / supported PCs) */}
        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full h-11 rounded-xl bg-[#ff0033] text-white text-sm font-semibold hover:bg-[#e6002e] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>Compartir desde tu dispositivo</span>
          </button>
        )}

        {/* Social networks */}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-emerald-500/15 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center">
              <MessageCircle className="w-5 h-5 fill-current" />
            </span>
            <span className="text-[11px] font-semibold">WhatsApp</span>
          </a>

          <a
            href={facebookHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-blue-500/15 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-[#1877F2] text-white flex items-center justify-center font-display font-extrabold text-lg">
              f
            </span>
            <span className="text-[11px] font-semibold">Facebook</span>
          </a>

          <button
            type="button"
            onClick={() => handleCopyForApp('TikTok', 'https://www.tiktok.com/')}
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-black/10 dark:hover:bg-white/10 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-[#0f0f0f] dark:bg-black text-white flex items-center justify-center border border-white/15 font-display font-extrabold text-base">
              ♪
            </span>
            <span className="text-[11px] font-semibold">TikTok</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyForApp('Instagram', 'https://www.instagram.com/')}
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-pink-500/15 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white flex items-center justify-center font-display font-bold text-xs">
              IG
            </span>
            <span className="text-[11px] font-semibold">Instagram</span>
          </button>

          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-sky-500/15 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-[#229ED9] text-white flex items-center justify-center">
              <Send className="w-4.5 h-4.5" />
            </span>
            <span className="text-[11px] font-semibold">Telegram</span>
          </a>

          <a
            href={xHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-black/10 dark:hover:bg-white/10 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-[#111111] text-white flex items-center justify-center border border-white/15 font-display font-extrabold text-base">
              𝕏
            </span>
            <span className="text-[11px] font-semibold">X</span>
          </a>

          <a
            href={mailHref}
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-red-500/15 text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-neutral-600 text-white flex items-center justify-center">
              <Mail className="w-4.5 h-4.5" />
            </span>
            <span className="text-[11px] font-semibold">Correo</span>
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-neutral-200 dark:hover:bg-[#353535] text-[#0f0f0f] dark:text-[#f1f1f1] transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-[#ff0033] text-white flex items-center justify-center">
              {copied ? <Check className="w-5 h-5" /> : <Copy className="w-4.5 h-4.5" />}
            </span>
            <span className="text-[11px] font-semibold">{copied ? '¡Copiado!' : 'Copiar'}</span>
          </button>
        </div>

        {/* Helpful prompt after tapping TikTok / Instagram */}
        {platformTip && (
          <div className="rounded-xl bg-neutral-100 dark:bg-[#262626] px-3.5 py-3 flex items-center justify-between gap-3 text-xs">
            <p className="text-neutral-700 dark:text-[#d4d4d4] leading-snug">
              Enlace y mensaje copiados. Pégalo en tu publicación, bio o chat de{' '}
              <strong>{platformTip.name}</strong>.
            </p>
            <a
              href={platformTip.href}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] font-semibold whitespace-nowrap shrink-0 hover:opacity-90"
            >
              Abrir {platformTip.name}
            </a>
          </div>
        )}

        {/* Copy link bar */}
        <div className="flex items-center gap-2 rounded-xl bg-neutral-100 dark:bg-[#141414] border border-black/[0.08] dark:border-white/[0.08] p-1.5 pl-3">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Enlace de PSMTube"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent text-xs font-mono text-neutral-700 dark:text-[#cccccc] focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={handleCopyLink}
            className="h-9 px-3.5 rounded-lg bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar link'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
