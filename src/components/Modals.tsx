import { FormEvent, useEffect, useState } from 'react';
import { Check, Download, Link2, Plus, Trash2, Upload, X } from 'lucide-react';
import { PlayerSettings, UserPlaylist, VideoItem } from '../types/video';
import { extractStartSeconds, extractYouTubeVideoId, formatTimestamp } from '../utils/youtube';

interface PasteUrlModalProps {
  open: boolean;
  onClose: () => void;
  onPlayVideoId: (videoId: string, startSeconds?: number, meta?: Partial<VideoItem>) => void;
}

export function PasteUrlModal({ open, onClose, onPlayVideoId }: PasteUrlModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setUrlInput('');
      setError('');
      setLoading(false);
    }
  }, [open]);

  if (!open) return null;

  const detectedId = extractYouTubeVideoId(urlInput);
  const startSec = extractStartSeconds(urlInput);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeVideoId(urlInput);
    if (!id) {
      setError('Pega un enlace válido de YouTube (youtube.com/watch?v=..., youtu.be/... o el ID de 11 caracteres).');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/resolve?url=${encodeURIComponent(urlInput.trim())}`);
      if (res.ok) {
        const data = await res.json();
        onPlayVideoId(id, startSec, {
          title: data.title || undefined,
          channelName: data.channelName || undefined,
          thumbnail: data.thumbnail || undefined,
        });
      } else {
        onPlayVideoId(id, startSec);
      }
      onClose();
    } catch {
      onPlayVideoId(id, startSec);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="paste-modal-title"
        className="relative z-10 w-full max-w-lg rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="paste-modal-title" className="font-display text-lg font-bold">
            Abrir video de YouTube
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

        <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] mb-4">
          Pega cualquier enlace de YouTube, Short o ID de video para reproducirlo en una página limpia sin banners ni distracciones.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-neutral-300 dark:border-[#383838] bg-neutral-50 dark:bg-[#121212] px-3 py-2.5 focus-within:border-[#3ea6ff]">
            <Link2 className="w-4 h-4 text-neutral-500 shrink-0" />
            <input
              type="text"
              autoFocus
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setError('');
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none"
            />
          </div>

          {detectedId && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-neutral-100 dark:bg-[#2a2a2a]">
              <img
                src={`https://i.ytimg.com/vi/${detectedId}/mqdefault.jpg`}
                alt="Vista previa del video"
                referrerPolicy="no-referrer"
                className="w-28 aspect-video rounded-lg object-cover shrink-0 bg-neutral-300 dark:bg-neutral-800"
              />
              <div className="min-w-0 text-xs space-y-1">
                <p className="font-semibold text-sm text-[#0f0f0f] dark:text-[#f1f1f1] truncate">
                  Video detectado
                </p>
                <p className="font-mono text-neutral-600 dark:text-[#aaaaaa]">
                  ID: {detectedId}
                  {startSec > 0 ? ` · Inicio ${formatTimestamp(startSec)}` : ''}
                </p>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-sm font-medium hover:bg-neutral-100 dark:hover:bg-[#303030] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !urlInput.trim()}
              className="px-5 py-2 rounded-full text-sm font-semibold bg-[#ff0033] text-white hover:bg-[#e6002e] disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Abriendo...' : 'Reproducir ahora'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PlaylistPickerModalProps {
  open: boolean;
  video: VideoItem | null;
  playlists: UserPlaylist[];
  watchLaterVideos?: VideoItem[];
  onClose: () => void;
  onToggleVideo: (playlistId: string, video: VideoItem) => void;
  onCreatePlaylist: (name: string, initialVideos?: VideoItem[]) => UserPlaylist | null;
}

export function PlaylistPickerModal({
  open,
  video,
  playlists,
  watchLaterVideos = [],
  onClose,
  onToggleVideo,
  onCreatePlaylist,
}: PlaylistPickerModalProps) {
  const [newName, setNewName] = useState('');
  const [includeWatchLater, setIncludeWatchLater] = useState(false);

  useEffect(() => {
    if (open && !video && watchLaterVideos.length > 0) {
      setIncludeWatchLater(true);
    } else if (!open) {
      setNewName('');
      setIncludeWatchLater(false);
    }
  }, [open, video, watchLaterVideos.length]);

  if (!open) return null;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const initial: VideoItem[] = [];
    if (includeWatchLater && watchLaterVideos.length > 0) {
      initial.push(...watchLaterVideos);
    }
    if (video && !initial.some((v) => v.id === video.id)) {
      initial.unshift(video);
    }
    const created = onCreatePlaylist(newName, initial);
    if (created && !video) {
      onClose();
    }
    setNewName('');
    setIncludeWatchLater(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-sm rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-5"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-bold">
            {video ? 'Guardar en lista' : 'Crear lista'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#303030] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {video && playlists.length > 0 && (
          <div className="space-y-1 max-h-56 overflow-y-auto mb-4">
            {playlists.map((pl) => {
              const saved = pl.videos.some((v) => v.id === video.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onToggleVideo(pl.id, video)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] cursor-pointer"
                >
                  <span className="truncate">{pl.name}</span>
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                      saved
                        ? 'bg-[#0f0f0f] border-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:border-[#f1f1f1] dark:text-[#0f0f0f]'
                        : 'border-neutral-400 dark:border-neutral-600'
                    }`}
                  >
                    {saved && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre de la nueva lista..."
            className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-[#383838] bg-neutral-50 dark:bg-[#121212] text-sm focus:outline-none focus:border-[#3ea6ff]"
          />

          {watchLaterVideos.length > 0 && (
            <label className="flex items-center gap-2.5 text-xs text-neutral-600 dark:text-[#bbbbbb] cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={includeWatchLater}
                onChange={(e) => setIncludeWatchLater(e.target.checked)}
                className="w-4 h-4 accent-[#ff0033] rounded cursor-pointer"
              />
              <span className="tabular-nums">
                Incluir mis videos de Ver más tarde ({watchLaterVideos.length})
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={!newName.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-full text-sm font-semibold bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear lista{video ? ' y guardar' : ''}
          </button>
        </form>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  settings: PlayerSettings;
  historyCount: number;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onClearHistory: () => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => boolean;
}

export function SettingsModal({
  open,
  settings,
  historyCount,
  onClose,
  onUpdateSettings,
  onClearHistory,
  onExportJson,
  onImportJson,
}: SettingsModalProps) {
  const [statusMsg, setStatusMsg] = useState('');

  if (!open) return null;

  const handleExport = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `psmtube-biblioteca-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Copia descargada correctamente.');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result || ''));
      setStatusMsg(ok ? 'Biblioteca importada.' : 'El archivo no tiene un formato válido.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const ToggleRow = ({
    label,
    description,
    checked,
    onChange,
  }: {
    label: string;
    description: string;
    checked: boolean;
    onChange: (next: boolean) => void;
  }) => (
    <label className="flex items-start justify-between gap-4 py-3 cursor-pointer">
      <div className="space-y-0.5">
        <p className="text-sm font-medium text-[#0f0f0f] dark:text-[#f1f1f1]">{label}</p>
        <p className="text-xs text-neutral-500 dark:text-[#999999]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full shrink-0 transition-colors cursor-pointer ${
          checked ? 'bg-[#ff0033]' : 'bg-neutral-300 dark:bg-[#3a3a3a]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#1f1f1f] text-[#0f0f0f] dark:text-[#f1f1f1] border border-black/[0.08] dark:border-white/[0.1] p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold">Ajustes y privacidad</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#303030] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
          <ToggleRow
            label="Dominio sin cookies (youtube-nocookie)"
            description="Usa el reproductor de privacidad mejorada para evitar cookies de seguimiento antes de reproducir."
            checked={settings.useNoCookie}
            onChange={(val) => onUpdateSettings({ useNoCookie: val })}
          />
          <ToggleRow
            label="Ocultar anotaciones y tarjetas"
            description="Desactiva las tarjetas emergentes dentro del reproductor cuando el video lo permite."
            checked={settings.disableAnnotations}
            onChange={(val) => onUpdateSettings({ disableAnnotations: val })}
          />
          <ToggleRow
            label="Ocultar videos relacionados en la reproducción"
            description="Ideal para estudiar o ver contenido largo sin distracciones laterales."
            checked={settings.hideRelated}
            onChange={(val) => onUpdateSettings({ hideRelated: val })}
          />
        </div>

        <div className="mt-5 pt-4 border-t border-black/[0.08] dark:border-white/[0.08] space-y-3">
          <p className="text-sm font-display font-semibold">Datos locales</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-2 rounded-full text-xs font-medium bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-neutral-200 dark:hover:bg-[#383838] flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar biblioteca
            </button>
            <label className="px-4 py-2 rounded-full text-xs font-medium bg-neutral-100 dark:bg-[#2a2a2a] hover:bg-neutral-200 dark:hover:bg-[#383838] flex items-center gap-2 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Importar copia
              <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
            </label>
            <button
              type="button"
              disabled={historyCount === 0}
              onClick={() => {
                onClearHistory();
                setStatusMsg('Historial borrado.');
              }}
              className="px-4 py-2 rounded-full text-xs font-medium text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-40 flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Borrar historial ({historyCount})
            </button>
          </div>
          {statusMsg && (
            <p className="text-xs text-neutral-600 dark:text-[#aaaaaa]">{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
