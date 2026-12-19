import { FormEvent, useState } from 'react';
import { LogOut, Mail, Plus, UserRound, X } from 'lucide-react';
import { getAvatarColor, getChannelInitials } from '../utils/youtube';

interface AccountModalProps {
  open: boolean;
  activeEmail: string | null;
  profiles: string[];
  onClose: () => void;
  onSignIn: (email: string) => void;
  onSignOut: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AccountModal({
  open,
  activeEmail,
  profiles,
  onClose,
  onSignIn,
  onSignOut,
}: AccountModalProps) {
  const [emailInput, setEmailInput] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = emailInput.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setError('Ingresa un correo electrónico válido (ejemplo: tunombre@correo.com).');
      return;
    }
    setError('');
    setEmailInput('');
    onSignIn(normalized);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="account-modal-title" className="font-display text-lg font-bold">
            {activeEmail ? 'Tu cuenta' : 'Acceder con correo'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#303030] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeEmail && (
          <div className="mb-5 p-4 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{ backgroundColor: getAvatarColor(activeEmail) }}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display font-bold text-sm shrink-0"
              >
                {getChannelInitials(activeEmail.split('@')[0])}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{activeEmail}</p>
                <p className="text-xs text-neutral-500 dark:text-[#999999]">
                  Sesión guardada en este navegador
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="h-8 px-3 rounded-full text-xs font-medium bg-neutral-200 dark:bg-[#3a3a3a] hover:bg-neutral-300 dark:hover:bg-[#474747] flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        )}

        <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] mb-4 leading-relaxed">
          Guarda tu historial, videos favoritos, suscripciones, notas y listas asociados a tu correo en este dispositivo.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-neutral-300 dark:border-[#383838] bg-neutral-50 dark:bg-[#121212] px-3 py-2.5 focus-within:border-[#3ea6ff]">
            <Mail className="w-4 h-4 text-neutral-500 shrink-0" />
            <input
              type="email"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setError('');
              }}
              placeholder="tu@correo.com"
              className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none"
            />
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={!emailInput.trim()}
            className="w-full h-10 rounded-full text-sm font-semibold bg-[#ff0033] text-white hover:bg-[#e6002e] disabled:opacity-45 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {activeEmail ? 'Cambiar o añadir correo' : 'Ingresar con este correo'}
          </button>
        </form>

        {profiles.filter((p) => p !== activeEmail).length > 0 && (
          <div className="mt-5 pt-4 border-t border-black/[0.08] dark:border-white/[0.08] space-y-2">
            <p className="text-xs font-medium text-neutral-500 dark:text-[#999999]">
              Otros perfiles en este navegador
            </p>
            <div className="space-y-1">
              {profiles
                .filter((p) => p !== activeEmail)
                .map((email) => (
                  <button
                    key={email}
                    type="button"
                    onClick={() => {
                      onSignIn(email);
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] text-left cursor-pointer"
                  >
                    <UserRound className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span className="text-sm truncate">{email}</span>
                  </button>
                ))}
            </div>
          </div>
        )}

        <p className="mt-4 text-[11px] leading-relaxed text-neutral-500 dark:text-[#888888]">
          Nota: los perfiles se almacenan de forma local en este navegador. Usa Ajustes → Exportar biblioteca para llevar tus listas a otro dispositivo.
        </p>
      </div>
    </div>
  );
}
