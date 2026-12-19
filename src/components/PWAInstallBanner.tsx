import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallGuideModal } from './PWAInstallButton';

interface PWAInstallBannerProps {
  hasMiniPlayer?: boolean;
}

export function PWAInstallBanner({ hasMiniPlayer = false }: PWAInstallBannerProps) {
  const { isInstallable, isInstalled, platform, bannerDismissed, install, dismissBanner } =
    usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (isInstalled || bannerDismissed) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 1600);
    return () => window.clearTimeout(timer);
  }, [isInstalled, bannerDismissed]);

  if (isInstalled) return null;

  const copyByPlatform = {
    android: {
      title: 'Instala PSMTube en tu Android',
      desc: 'Agrega el icono a tu pantalla de inicio',
      cta: isInstallable ? 'Instalar' : 'Cómo instalar',
    },
    ios: {
      title: 'Agrega PSMTube a tu iPhone / iPad',
      desc: 'Pon el icono en tu pantalla de inicio',
      cta: 'Cómo instalar',
    },
    desktop: {
      title: 'Instala PSMTube en tu PC',
      desc: 'Agrega el icono a tu escritorio',
      cta: isInstallable ? 'Instalar' : 'Cómo instalar',
    },
  } as const;

  const copy = copyByPlatform[platform];

  const handlePrimaryAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) setVisible(false);
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {visible && !bannerDismissed && (
        <aside
          role="region"
          aria-label="Instalar PSMTube"
          className={`fixed left-3 right-3 sm:left-4 sm:right-auto sm:w-[390px] z-30 flex items-center gap-3 p-3 rounded-2xl bg-white/95 dark:bg-[#1c1c1c]/95 backdrop-blur-md text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.1] dark:border-white/[0.12] shadow-2xl transition-all ${
            hasMiniPlayer ? 'bottom-[260px] sm:bottom-4' : 'bottom-3 sm:bottom-4'
          }`}
        >
          <img
            src="/apple-touch-icon.png"
            alt="Icono de PSMTube"
            className="w-11 h-11 rounded-xl shrink-0 border border-black/[0.08] dark:border-white/[0.12]"
          />

          <div className="flex-1 min-w-0">
            <p className="font-display text-sm font-bold leading-tight truncate">{copy.title}</p>
            <p className="text-xs text-neutral-600 dark:text-[#aaaaaa] leading-snug truncate mt-0.5">
              {copy.desc}
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className="h-9 px-3 rounded-xl bg-[#ff0033] text-white text-xs font-semibold hover:bg-[#e6002e] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.cta}</span>
          </button>

          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Ocultar aviso de instalación"
            className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-500 hover:text-[#0f0f0f] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </aside>
      )}

      <PWAInstallGuideModal open={showGuide} onClose={() => setShowGuide(false)} />
    </>
  );
}
