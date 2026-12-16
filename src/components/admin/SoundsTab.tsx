import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  createDefaultSoundSettings,
  playActionSound,
  playCustomSoundPad,
  SOUND_ACTIONS_META,
  unlockBroadcastAudio,
} from '../../services/soundEngine';
import {
  BroadcastState,
  CustomSoundPad,
  SoundActionId,
  SoundOutputTarget,
} from '../../types/broadcast';

interface SoundsTabProps {
  state: BroadcastState;
  roomId: string;
  updateState: (updater: (prev: BroadcastState) => BroadcastState) => void;
  onTriggerSound: (action: SoundActionId, forcePlay?: boolean) => void;
  onTriggerCustomSound: (padId: string, forcePlay?: boolean) => void;
}

const PAD_COLOR_STYLES: Record<
  CustomSoundPad['color'],
  { label: string; card: string; badge: string }
> = {
  gold: {
    label: 'Or',
    card: 'border-[#F59E0B]/55 bg-amber-950/30 hover:bg-amber-950/50',
    badge: 'bg-[#F59E0B] text-[#0F172A]',
  },
  emerald: {
    label: 'Émeraude',
    card: 'border-emerald-500/50 bg-[#064E3B]/40 hover:bg-[#064E3B]/65',
    badge: 'bg-emerald-500 text-[#0F172A]',
  },
  red: {
    label: 'Rouge',
    card: 'border-red-500/50 bg-red-950/35 hover:bg-red-950/55',
    badge: 'bg-[#DC2626] text-white',
  },
  blue: {
    label: 'Bleu',
    card: 'border-sky-500/50 bg-sky-950/35 hover:bg-sky-950/55',
    badge: 'bg-sky-500 text-[#0F172A]',
  },
};

const MAX_UPLOAD_BYTES = 5_000_000; // 5 Mo

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Lecture audio impossible'));
    reader.readAsDataURL(blob);
  });
}

export const SoundsTab: React.FC<SoundsTabProps> = ({
  state,
  roomId,
  updateState,
  onTriggerSound,
  onTriggerCustomSound,
}) => {
  const { soundSettings } = state;
  const customSounds = soundSettings.customSounds || [];

  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Custom Soundboard Pad form state
  const [newPadName, setNewPadName] = useState('');
  const [newPadColor, setNewPadColor] = useState<CustomSoundPad['color']>('gold');
  const [newPadVolume, setNewPadVolume] = useState(90);

  // Microphone recording state (works for both new custom pads AND any match action!)
  const [recordingTarget, setRecordingTarget] = useState<string | null>(null);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const uploadAudioToServer = async (
    soundKey: string,
    dataUrl: string
  ): Promise<string> => {
    try {
      const res = await fetch(
        `/api/sounds/${encodeURIComponent(soundKey)}?room=${encodeURIComponent(
          roomId
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) return json.url;
      } else {
        const errJson = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        if (errJson?.error) {
          throw new Error(errJson.error);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('lourd')) {
        throw err;
      }
      // Fallback to inline dataUrl if small enough (< 450 KB)
      if (dataUrl.length < 600_000) return dataUrl;
      throw new Error(
        err instanceof Error
          ? err.message
          : 'Échec de l’envoi audio vers le serveur.'
      );
    }
    return dataUrl;
  };

  const updateAction = (
    actionId: SoundActionId,
    patch: Partial<BroadcastState['soundSettings']['actions'][SoundActionId]>
  ) => {
    updateState((prev) => ({
      ...prev,
      soundSettings: {
        ...prev.soundSettings,
        actions: {
          ...prev.soundSettings.actions,
          [actionId]: {
            ...prev.soundSettings.actions[actionId],
            ...patch,
          },
        },
      },
    }));
  };

  const installAudioForAction = async (
    actionId: SoundActionId,
    blobOrFile: Blob,
    displayName: string
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (blobOrFile.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(
        `Le fichier « ${displayName} » dépasse 5 Mo. Choisissez un extrait plus court.`
      );
      return;
    }

    setUploadingKey(actionId);
    try {
      const dataUrl = await blobToDataUrl(blobOrFile);
      const resolvedUrl = await uploadAudioToServer(actionId, dataUrl);
      updateAction(actionId, {
        preset: 'custom',
        customUrl: resolvedUrl,
        customFileName: displayName,
        enabled: true,
      });
      setStatusMsg(
        `Son personnalisé « ${displayName} » activé et synchronisé avec OBS & TikTok !`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’installer ce fichier audio.'
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const createCustomPadFromBlob = async (
    blobOrFile: Blob,
    fileName: string
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (blobOrFile.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(
        `Le fichier « ${fileName} » dépasse 5 Mo. Choisissez un extrait plus court.`
      );
      return;
    }

    const padId = `pad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanName =
      newPadName.trim() ||
      fileName.replace(/\.[^.]+$/, '').slice(0, 32) ||
      'Mon Son Perso';

    setUploadingKey('new_pad');
    try {
      const dataUrl = await blobToDataUrl(blobOrFile);
      const resolvedUrl = await uploadAudioToServer(padId, dataUrl);
      const newPad: CustomSoundPad = {
        id: padId,
        name: cleanName,
        color: newPadColor,
        volume: newPadVolume,
        audioUrl: resolvedUrl,
        fileName,
        createdAt: Date.now(),
      };
      updateState((prev) => ({
        ...prev,
        soundSettings: {
          ...prev.soundSettings,
          customSounds: [newPad, ...(prev.soundSettings.customSounds || [])],
        },
      }));
      setNewPadName('');
      setStatusMsg(
        `Son « ${cleanName} » ajouté à votre boîte à sons ! Cliquez dessus pour le jouer en direct.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’ajouter ce son personnalisé.'
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const stopRecording = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecordingTarget(null);
    setRecordingSec(0);
  };

  const startMicRecording = async (target: 'new_pad' | SoundActionId) => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (recordingTarget) {
      stopRecording();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        'L’enregistrement micro n’est pas supporté par ce navigateur. Utilisez « Importer fichier audio ».'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
        ? 'audio/ogg'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType.split(';')[0] || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        if (blob.size < 200) return;
        const stamp = new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        if (target === 'new_pad') {
          void createCustomPadFromBlob(blob, `Enregistrement micro (${stamp})`);
        } else {
          void installAudioForAction(
            target,
            blob,
            `Micro perso (${stamp})`
          );
        }
      };

      recorder.start();
      setRecordingTarget(target);
      setRecordingSec(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSec((s) => {
          if (s >= 14) {
            stopRecording();
            return 0;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg(
        'Accès au micro refusé. Autorisez le micro dans votre navigateur ou importez un fichier MP3/WAV.'
      );
    }
  };

  const handleDeleteCustomPad = (pad: CustomSoundPad) => {
    updateState((prev) => ({
      ...prev,
      soundSettings: {
        ...prev.soundSettings,
        customSounds: (prev.soundSettings.customSounds || []).filter(
          (p) => p.id !== pad.id
        ),
      },
    }));
    fetch(
      `/api/sounds/${encodeURIComponent(pad.id)}?room=${encodeURIComponent(
        roomId
      )}`,
      { method: 'DELETE' }
    ).catch(() => {});
  };

  const handleTestAction = (actionId: SoundActionId) => {
    unlockBroadcastAudio();
    playActionSound(soundSettings, actionId, { ignoreEnabled: true });
    onTriggerSound(actionId, true);
  };

  const handlePlayCustomPad = (padId: string) => {
    unlockBroadcastAudio();
    playCustomSoundPad(soundSettings, padId, { ignoreEnabled: true });
    onTriggerCustomSound(padId, true);
  };

  return (
    <div className="space-y-5">
      {/* Master Audio Control Card */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Régie Audio, Boîte à Sons &amp; Effets des Actions
            </h3>
            <p className="text-xs text-slate-400">
              Ajoutez vos propres sons (MP3, WAV, OGG, M4A ou micro direct) et
              personnalisez chaque action du match
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                unlockBroadcastAudio();
                updateState((p) => ({
                  ...p,
                  soundSettings: {
                    ...p.soundSettings,
                    masterEnabled: !p.soundSettings.masterEnabled,
                  },
                }));
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                soundSettings.masterEnabled
                  ? 'bg-[#064E3B] text-[#FDE68A] border border-[#F59E0B]/50'
                  : 'bg-red-950/70 text-red-200 border border-red-500/40'
              }`}
            >
              {soundSettings.masterEnabled ? (
                <>
                  <Volume2 className="w-4 h-4" /> Sons : ACTIVÉS
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" /> Sons : COUPÉS
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                updateState((p) => ({
                  ...p,
                  soundSettings: {
                    ...createDefaultSoundSettings(),
                    customSounds: p.soundSettings.customSounds || [],
                  },
                }));
                setStatusMsg(
                  'Sons par défaut restaurés pour les actions (vos sons personnalisés sont conservés).'
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Par défaut
            </button>
          </div>
        </div>

        {/* Master Volume & Output Routing */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-300">
                Volume Général (Master)
              </span>
              <span className="font-clock font-bold text-[#F59E0B]">
                {soundSettings.masterVolume}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={soundSettings.masterVolume}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  soundSettings: {
                    ...p.soundSettings,
                    masterVolume: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-[#F59E0B]"
            />
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300 mb-1.5">
              Sortie Audio (où jouer les sons)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['both', 'Régie + Overlay'],
                  ['overlay', 'Overlay seul'],
                  ['admin', 'Régie seule'],
                ] as [SoundOutputTarget, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    updateState((p) => ({
                      ...p,
                      soundSettings: {
                        ...p.soundSettings,
                        outputTarget: val,
                      },
                    }))
                  }
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                    soundSettings.outputTarget === val
                      ? 'bg-[#F59E0B] text-[#0F172A]'
                      : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {statusMsg && (
          <div className="p-2.5 rounded-lg bg-[#064E3B]/35 border border-[#F59E0B]/40 text-xs text-[#FDE68A]">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Custom Free Soundboard (Add your own sounds: jingles, laughs, horns, reactions...) */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-[#F59E0B]/35 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-white">
            Ma Boîte à Sons Personnalisée ({customSounds.length})
          </h3>
          <p className="text-xs text-slate-400">
            Ajoutez vos propres sons libres (jingle d’intro, rire, ambiance,
            klaxon, voix...) et déclenchez-les en 1 clic sur votre live
          </p>
        </div>

        {/* Add New Sound Pad Row */}
        <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newPadName}
              onChange={(e) => setNewPadName(e.target.value)}
              placeholder="Nom du son (ex: Klaxon CAN, Rire, Intro Live)..."
              className="sm:col-span-6 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F59E0B]"
            />
            <select
              value={newPadColor}
              onChange={(e) =>
                setNewPadColor(e.target.value as CustomSoundPad['color'])
              }
              className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white"
            >
              {(
                Object.keys(PAD_COLOR_STYLES) as CustomSoundPad['color'][]
              ).map((c) => (
                <option key={c} value={c}>
                  Couleur : {PAD_COLOR_STYLES[c].label}
                </option>
              ))}
            </select>
            <div className="sm:col-span-3 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700">
              <span className="text-[11px] text-slate-400">Vol</span>
              <input
                type="range"
                min={10}
                max={100}
                value={newPadVolume}
                onChange={(e) => setNewPadVolume(Number(e.target.value))}
                className="flex-1 accent-[#F59E0B]"
              />
              <span className="font-clock text-[11px] font-bold text-[#F59E0B] w-7 text-right">
                {newPadVolume}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F59E0B] hover:bg-amber-400 text-[#0F172A] text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0">
              <Plus className="w-4 h-4" />
              {uploadingKey === 'new_pad'
                ? 'Importation...'
                : 'Ajouter un fichier audio (MP3/WAV/M4A)'}
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void createCustomPadFromBlob(file, file.name);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => void startMicRecording('new_pad')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                recordingTarget === 'new_pad'
                  ? 'bg-[#DC2626] text-white animate-pulse'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
              }`}
            >
              {recordingTarget === 'new_pad' ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Arrêter ({recordingSec}s)
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Enregistrer au micro (15s max)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Custom Soundboard Pads Grid */}
        {customSounds.length === 0 ? (
          <div className="p-3 rounded-lg bg-slate-950/70 border border-dashed border-slate-700 text-xs text-slate-400 text-center">
            Aucun son libre ajouté pour le moment. Importez un fichier audio ou
            enregistrez votre voix ci-dessus pour créer vos boutons de réaction !
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {customSounds.map((pad) => {
              const style = PAD_COLOR_STYLES[pad.color] || PAD_COLOR_STYLES.gold;
              return (
                <div
                  key={pad.id}
                  className={`p-3 rounded-xl border transition-colors ${style.card}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlayCustomPad(pad.id)}
                      className="flex-1 flex items-center gap-2.5 text-left min-w-0"
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${style.badge}`}
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {pad.name}
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {pad.fileName}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteCustomPad(pad)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-950/60 shrink-0"
                      title="Supprimer ce son"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center gap-2">
                    <span className="text-[10px] text-slate-300 shrink-0">
                      Vol :
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={pad.volume}
                      onChange={(e) => {
                        const vol = Number(e.target.value);
                        updateState((prev) => ({
                          ...prev,
                          soundSettings: {
                            ...prev.soundSettings,
                            customSounds: (
                              prev.soundSettings.customSounds || []
                            ).map((p) =>
                              p.id === pad.id ? { ...p, volume: vol } : p
                            ),
                          },
                        }));
                      }}
                      className="flex-1 accent-[#F59E0B]"
                    />
                    <span className="font-clock text-[11px] font-bold text-white w-8 text-right">
                      {pad.volume}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-Action Match Sounds (Replace any action sound with preset, MP3/WAV/M4A, or live Mic!) */}
      <div className="space-y-2.5">
        <div className="px-1">
          <h3 className="text-sm font-bold text-white">
            Sons Automatiques des Actions du Match
          </h3>
          <p className="text-xs text-slate-400">
            Changez le son de chaque action (But, Faute, Corner, Carton...) par
            un style intégré, votre propre fichier audio ou un enregistrement micro
          </p>
        </div>

        {SOUND_ACTIONS_META.map((meta) => {
          const cfg = soundSettings.actions[meta.id] || {
            enabled: true,
            volume: 80,
            preset: meta.defaultPreset,
          };
          const isRecThis = recordingTarget === meta.id;

          return (
            <div
              key={meta.id}
              className={`p-3.5 rounded-xl border transition-colors ${
                cfg.enabled
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-slate-950/60 border-slate-800/60 opacity-75'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={cfg.enabled}
                    onChange={(e) =>
                      updateAction(meta.id, { enabled: e.target.checked })
                    }
                    className="accent-[#F59E0B] w-4 h-4 shrink-0 cursor-pointer"
                    aria-label={`Activer le son pour ${meta.label}`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white">
                      {meta.label}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {meta.description}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Preset Selector */}
                  <select
                    value={cfg.preset}
                    onChange={(e) =>
                      updateAction(meta.id, { preset: e.target.value })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white max-w-[190px]"
                  >
                    {meta.presets.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.label}
                      </option>
                    ))}
                    {cfg.customUrl && (
                      <option value="custom">
                        Perso : {cfg.customFileName || 'Mon audio'}
                      </option>
                    )}
                  </select>

                  {/* Upload Custom Audio File */}
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                    {uploadingKey === meta.id ? 'Envoi...' : 'Mon fichier'}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void installAudioForAction(meta.id, file, file.name);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {/* Direct Mic Record for this action */}
                  <button
                    type="button"
                    onClick={() => void startMicRecording(meta.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      isRecThis
                        ? 'bg-[#DC2626] text-white animate-pulse'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                    title="Enregistrer votre propre son au micro pour cette action"
                  >
                    {isRecThis ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        {recordingSec}s
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-[#F59E0B]" />
                        Micro
                      </>
                    )}
                  </button>

                  {/* Clear Custom Audio */}
                  {cfg.customUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateAction(meta.id, {
                          preset: meta.defaultPreset,
                          customUrl: undefined,
                          customFileName: undefined,
                        })
                      }
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/70 text-slate-400 hover:text-red-300 shrink-0"
                      title="Retirer le son personnalisé"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Test Button */}
                  <button
                    type="button"
                    onClick={() => handleTestAction(meta.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#064E3B] hover:bg-emerald-800 border border-[#F59E0B]/40 text-xs font-bold text-[#FDE68A] whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" /> Tester
                  </button>
                </div>
              </div>

              {/* Per-Action Volume Slider */}
              <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-3">
                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                  Volume :
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cfg.volume}
                  onChange={(e) =>
                    updateAction(meta.id, { volume: Number(e.target.value) })
                  }
                  className="flex-1 accent-[#F59E0B]"
                />
                <span className="font-clock text-xs font-bold text-slate-200 w-9 text-right shrink-0">
                  {cfg.volume}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
