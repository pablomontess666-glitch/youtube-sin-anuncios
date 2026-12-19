import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Monitor,
  MonitorDown,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { PWAPlatform, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const PLATFORM_TABS: { id: PWAPlatform; label: string }[] = [
  { id: 'android', label: 'Android' },
  { id: 'ios', label: 'iOS (iPhone/iPad)' },
  { id: 'desktop', label: 'PC' },
];

export function PWAInstallGuideModal({ open, onClose }: PWAInstallGuideModalProps) {
  const {
    isInstallable,
    platform,
    isMacOS,
    isSafariIOS,
    isInAppBrowser,
    isEmbeddedIframe,
    install,
  } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<PWAPlatform>(platform);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(platform);
      setCopied(false);
    }
  }, [open, platform]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: ignore if clipboard is blocked
    }
  };

  const handleInstallNow = async () => {
    const accepted = await install();
    if (accepted) onClose();
  };

  const subtitleByTab: Record<PWAPlatform, string> = {
    android: 'Agrega el icono de PSMTube a la pantalla principal de tu Android.',
    ios: 'Agrega el icono de PSMTube a la pantalla de inicio de tu iPhone o iPad.',
    desktop: 'Instala el icono de PSMTube en el escritorio de tu computadora.',
  };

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
        aria-labelledby="pwa-install-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-5 sm:p-6 space-y-5 shadow-2xl"
      >
        {/* Header with actual app icon preview */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/apple-touch-icon.png"
              alt="Icono de PSMTube"
              className="w-12 h-12 rounded-2xl shadow-md shrink-0 border border-black/[0.08] dark:border-white/[0.12]"
            />
            <div className="min-w-0">
              <h2 id="pwa-install-title" className="font-display text-lg font-bold leading-tight">
                Instalar PSMTube
              </h2>
              <p className="text-xs text-neutral-600 dark:text-[#aaaaaa] mt-0.5 leading-snug">
                {subtitleByTab[activeTab]}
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

        {/* Native 1-tap install button when Chromium/Android/Edge offers it */}
        {isInstallable && (
          <button
            type="button"
            onClick={handleInstallNow}
            className="w-full h-11 rounded-xl bg-[#ff0033] text-white text-sm font-semibold hover:bg-[#e6002e] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4.5 h-4.5 shrink-0" />
            <span>
              {platform === 'android'
                ? 'Instalar icono en Android'
                : 'Instalar icono en tu escritorio'}
            </span>
          </button>
        )}

        {/* In-app browser or preview iframe warning */}
        {(isInAppBrowser || isEmbeddedIframe) && !isInstallable && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-500/25 px-3.5 py-3 text-xs text-amber-900 dark:text-amber-200 space-y-2">
            <p className="leading-relaxed">
              {isInAppBrowser
                ? 'Abriste este enlace dentro de una app (como WhatsApp o Instagram). Para guardar el icono en tu teléfono, copia el enlace y ábrelo en Safari (iOS) o Chrome (Android).'
                : 'Para instalar el icono en tu teléfono o PC, abre este enlace directamente en tu navegador (Safari, Chrome o Edge).'}
            </p>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 font-semibold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
            </button>
          </div>
        )}

        {/* Platform tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-[#141414]">
          {PLATFORM_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const isCurrent = tab.id === platform;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0f0f0f] dark:bg-[#2c2c2c] dark:text-[#f1f1f1] shadow-sm'
                    : 'text-neutral-600 dark:text-[#999999] hover:text-[#0f0f0f] dark:hover:text-white'
                }`}
              >
                {tab.label}
                {isCurrent ? ' •' : ''}
              </button>
            );
          })}
        </div>

        {/* Step-by-step per platform */}
        {activeTab === 'android' && (
          <ol className="space-y-3 text-sm text-neutral-700 dark:text-[#d4d4d4] leading-relaxed">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Abre este enlace en <strong>Chrome</strong> o <strong>Edge</strong> en tu Android.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Toca el botón{' '}
                <MoreVertical className="inline w-4 h-4 -mt-0.5 mx-0.5 text-[#0f0f0f] dark:text-white" />{' '}
                <strong>Menú</strong> arriba a la derecha.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Elige <strong>Instalar aplicación</strong> o{' '}
                <strong>Agregar a pantalla principal</strong> y pulsa <strong>Instalar</strong>. El
                icono de PSMTube quedará en tu teléfono.
              </span>
            </li>
          </ol>
        )}

        {activeTab === 'ios' && (
          <div className="space-y-3">
            {platform === 'ios' && !isSafariIOS && !isInAppBrowser && (
              <p className="text-xs text-neutral-600 dark:text-[#aaaaaa] bg-neutral-100 dark:bg-[#161616] rounded-lg px-3 py-2">
                Consejo: en iPhone/iPad, <strong>Safari</strong> ofrece la instalación más rápida.
                Si usas Chrome, el botón <strong>Compartir</strong> está arriba a la derecha.
              </p>
            )}
            <ol className="space-y-3 text-sm text-neutral-700 dark:text-[#d4d4d4] leading-relaxed">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Abre este enlace en <strong>Safari</strong> en tu iPhone o iPad.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Pulsa el icono{' '}
                  <Share className="inline w-4 h-4 -mt-0.5 mx-0.5 text-[#0f0f0f] dark:text-white" />{' '}
                  <strong>Compartir</strong> en la barra inferior.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Desliza y elige{' '}
                  <PlusSquare className="inline w-4 h-4 -mt-0.5 mx-0.5 text-[#0f0f0f] dark:text-white" />{' '}
                  <strong>Agregar a pantalla de inicio</strong> y confirma con{' '}
                  <strong>Agregar</strong>.
                </span>
              </li>
            </ol>
          </div>
        )}

        {activeTab === 'desktop' && (
          <ol className="space-y-3 text-sm text-neutral-700 dark:text-[#d4d4d4] leading-relaxed">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Abre PSMTube en <strong>Chrome</strong> o <strong>Edge</strong> (Windows, Mac o
                Linux){isMacOS ? ' o en Safari.' : '.'}
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Pulsa el icono{' '}
                <MonitorDown className="inline w-4 h-4 -mt-0.5 mx-0.5 text-[#0f0f0f] dark:text-white" />{' '}
                <strong>Instalar PSMTube</strong> al final de la barra de direcciones (o en Safari
                de Mac: <strong>Archivo → Agregar al Dock</strong>).
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-[#2e2e2e] text-[#0f0f0f] dark:text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Confirma <strong>Instalar</strong> y quedará el icono de PSMTube en tu escritorio y
                en su propia ventana.
              </span>
            </li>
          </ol>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopyLink}
            className="h-10 px-4 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-[#2a2a2a] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#353535] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar link'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-10 rounded-xl text-sm font-semibold bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isDesktop, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Instalar aplicación"
        className={
          compact
            ? 'h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-medium bg-neutral-100 dark:bg-[#222222] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#303030] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full flex items-center gap-4 px-3 py-2.5 rounded-xl text-sm text-neutral-700 dark:text-[#e5e5e5] hover:bg-neutral-100 dark:hover:bg-[#212121] transition-colors cursor-pointer whitespace-nowrap'
        }
      >
        {compact ? (
          <>
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Instalar app</span>
          </>
        ) : (
          <>
            {isDesktop ? (
              <Monitor className="w-5 h-5 shrink-0" />
            ) : (
              <Smartphone className="w-5 h-5 shrink-0" />
            )}
            <span className="truncate">
              {isDesktop ? 'Instalar en PC' : 'Instalar en el teléfono'}
            </span>
          </>
        )}
      </button>

      <PWAInstallGuideModal open={showGuide} onClose={() => setShowGuide(false)} />
    </>
  );
}
