import { useState } from 'react';
import { Check, Copy, CreditCard, ExternalLink, Heart, X } from 'lucide-react';

interface DonationsModalProps {
  open: boolean;
  onClose: () => void;
}

const CREATOR_ALIAS = 'psmarg2';
const CREATOR_CBU = '0000003100042288702133';
const CREATOR_NAME = 'Pablo Montes';
const PAYMENT_URL = 'https://link.mercadopago.com.ar/psmarg2';

export function DonationsModal({ open, onClose }: DonationsModalProps) {
  const [copiedField, setCopiedField] = useState<'alias' | 'cbu' | null>(null);

  if (!open) return null;

  const handleCopy = async (field: 'alias' | 'cbu', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="donations-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#ff0033]/12 text-[#ff0033] flex items-center justify-center">
              <Heart className="w-4.5 h-4.5 fill-current" />
            </div>
            <h2 id="donations-modal-title" className="font-display text-lg font-bold">
              Donaciones al creador
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#303030] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] mb-4 leading-relaxed">
          Si te gusta usar PSMTube sin anuncios, puedes apoyar a <strong>{CREATOR_NAME}</strong> con tarjeta o transferencia.
        </p>

        {/* Direct card / debit payment link */}
        <a
          href={PAYMENT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full mb-4 px-4 py-3.5 rounded-xl bg-[#009EE3] hover:bg-[#008bc7] text-white transition-colors flex items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0 text-left">
              <p className="font-display text-sm font-bold leading-tight">
                Donar con Mercado Pago
              </p>
              <p className="text-[11px] text-white/90 leading-tight mt-0.5">
                Tarjeta de crédito, débito o dinero en cuenta
              </p>
            </div>
          </div>
          <ExternalLink className="w-4 h-4 shrink-0 opacity-90" />
        </a>

        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.1]" />
          <span className="text-[11px] font-medium text-neutral-500 dark:text-[#999999]">
            O por transferencia
          </span>
          <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.1]" />
        </div>

        <div className="space-y-2.5">
          <div className="rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-neutral-500 dark:text-[#999999]">Alias</p>
              <p className="font-mono text-base font-semibold tracking-tight text-[#0f0f0f] dark:text-[#f1f1f1] select-all truncate">
                {CREATOR_ALIAS}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('alias', CREATOR_ALIAS)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                copiedField === 'alias'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] hover:opacity-90'
              }`}
            >
              {copiedField === 'alias' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar
                </>
              )}
            </button>
          </div>

          <div className="rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-neutral-500 dark:text-[#999999]">CBU / CVU</p>
              <p className="font-mono text-xs sm:text-sm font-semibold tracking-tight text-[#0f0f0f] dark:text-[#f1f1f1] select-all break-all">
                {CREATOR_CBU}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('cbu', CREATOR_CBU)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                copiedField === 'cbu'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] hover:opacity-90'
              }`}
            >
              {copiedField === 'cbu' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar
                </>
              )}
            </button>
          </div>

          <div className="rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] p-3.5">
            <p className="text-xs text-neutral-500 dark:text-[#999999]">Nombre</p>
            <p className="font-display text-base font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]">
              {CREATOR_NAME}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full h-10 rounded-full text-sm font-semibold bg-neutral-100 dark:bg-[#2f2f2f] hover:bg-neutral-200 dark:hover:bg-[#3a3a3a] transition-colors cursor-pointer"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}
