import {
  SoundActionConfig,
  SoundActionId,
  SoundSettings,
} from '../types/broadcast';

export interface SoundActionMeta {
  id: SoundActionId;
  label: string;
  description: string;
  defaultPreset: string;
  presets: { id: string; label: string }[];
}

export const SOUND_ACTIONS_META: SoundActionMeta[] = [
  {
    id: 'goal',
    label: 'But !',
    description: 'Déclenché à chaque but (manuel ou match en direct)',
    defaultPreset: 'goal_stadium',
    presets: [
      { id: 'goal_stadium', label: 'Corne de stade + Foule' },
      { id: 'goal_vuvuzela', label: 'Ambiance CAN (Vuvuzela + Fanfare)' },
      { id: 'goal_tv', label: 'Jingle TV Sport But' },
    ],
  },
  {
    id: 'foul',
    label: 'Faute / Coup franc',
    description: 'Coup de sifflet sur faute ou coup franc dangereux',
    defaultPreset: 'whistle_short',
    presets: [
      { id: 'whistle_short', label: 'Sifflet arbitre sec' },
      { id: 'whistle_long', label: 'Sifflet arbitre long' },
      { id: 'foul_beep', label: 'Alerte faute TV' },
    ],
  },
  {
    id: 'corner',
    label: 'Corner',
    description: 'Effet sonore dès qu’un corner est obtenu',
    defaultPreset: 'corner_swell',
    presets: [
      { id: 'corner_swell', label: 'Montée stade (Corner)' },
      { id: 'corner_chime', label: 'Signal d’attaque TV' },
      { id: 'whistle_short', label: 'Sifflet arbitre sec' },
    ],
  },
  {
    id: 'shot_on_target',
    label: 'Tir cadré / Arrêt',
    description: 'Impact frappe et réaction sur tir dangereux ou arrêt',
    defaultPreset: 'shot_impact',
    presets: [
      { id: 'shot_impact', label: 'Frappe + Réaction foule' },
      { id: 'shot_save', label: 'Impact arrêt gardien' },
      { id: 'corner_chime', label: 'Signal d’attaque TV' },
    ],
  },
  {
    id: 'yellow_card',
    label: 'Carton jaune',
    description: 'Double sifflet d’avertissement + tonalité carton',
    defaultPreset: 'card_yellow',
    presets: [
      { id: 'card_yellow', label: 'Double sifflet + Alerte' },
      { id: 'whistle_short', label: 'Sifflet arbitre sec' },
      { id: 'foul_beep', label: 'Alerte TV grave' },
    ],
  },
  {
    id: 'red_card',
    label: 'Carton rouge',
    description: 'Alerte dramatique d’expulsion',
    defaultPreset: 'card_red',
    presets: [
      { id: 'card_red', label: 'Corne dramatique + Alarme' },
      { id: 'whistle_long', label: 'Sifflet long expulsion' },
      { id: 'var_alert', label: 'Séquence tension TV' },
    ],
  },
  {
    id: 'offside',
    label: 'Hors-jeu',
    description: 'Coup de sifflet rapide sur signalement hors-jeu',
    defaultPreset: 'offside_whistle',
    presets: [
      { id: 'offside_whistle', label: 'Sifflet hors-jeu rapide' },
      { id: 'whistle_short', label: 'Sifflet arbitre sec' },
      { id: 'foul_beep', label: 'Bip arbitrage' },
    ],
  },
  {
    id: 'var',
    label: 'VAR / But annulé',
    description: 'Jingle officiel de vérification vidéo VAR',
    defaultPreset: 'var_alert',
    presets: [
      { id: 'var_alert', label: 'Jingle VAR TV' },
      { id: 'card_red', label: 'Tension dramatique' },
      { id: 'foul_beep', label: 'Bip radar VAR' },
    ],
  },
  {
    id: 'penalty',
    label: 'Penalty',
    description: 'Sifflet + montée de tension avant penalty',
    defaultPreset: 'penalty_tension',
    presets: [
      { id: 'penalty_tension', label: 'Sifflet + Tension Penalty' },
      { id: 'card_red', label: 'Corne dramatique' },
      { id: 'whistle_long', label: 'Sifflet long' },
    ],
  },
  {
    id: 'kickoff',
    label: 'Coup d’envoi / Mi-temps / Fin',
    description: 'Sifflet officiel d’ouverture ou de fin de période',
    defaultPreset: 'whistle_triple',
    presets: [
      { id: 'whistle_triple', label: 'Triple sifflet officiel' },
      { id: 'whistle_long', label: 'Sifflet long' },
      { id: 'goal_tv', label: 'Jingle TV Sport' },
    ],
  },
  {
    id: 'substitution',
    label: 'Remplacement',
    description: 'Transition sonore douce pour changement de joueur',
    defaultPreset: 'sub_whoosh',
    presets: [
      { id: 'sub_whoosh', label: 'Whoosh TV Remplacement' },
      { id: 'corner_chime', label: 'Carillon doux' },
    ],
  },
];

export function createDefaultSoundSettings(): SoundSettings {
  const actions = {} as Record<SoundActionId, SoundActionConfig>;
  SOUND_ACTIONS_META.forEach((meta) => {
    actions[meta.id] = {
      enabled: true,
      volume:
        meta.id === 'goal'
          ? 95
          : meta.id === 'red_card' || meta.id === 'penalty' || meta.id === 'var'
          ? 85
          : 75,
      preset: meta.defaultPreset,
    };
  });
  return {
    masterEnabled: true,
    masterVolume: 80,
    outputTarget: 'both',
    actions,
    customSounds: [],
  };
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Autoplay lock will unlock on first user interaction
    });
  }
  return sharedAudioCtx;
}

export function unlockBroadcastAudio(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx.state === 'running';
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/** Realistic referee pea-whistle synthesis with FM trill */
function playWhistleBurst(
  ctx: AudioContext,
  master: GainNode,
  startOffset: number,
  duration: number,
  baseFreq = 2850,
  volume = 0.48
) {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq, t0);
  osc.frequency.linearRampToValueAtTime(baseFreq + 90, t0 + 0.04);
  osc.frequency.linearRampToValueAtTime(baseFreq - 40, t0 + duration);

  // Pea trill (~42 Hz FM modulation)
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(42, t0);
  lfoGain.gain.setValueAtTime(145, t0);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(baseFreq, t0);
  filter.Q.setValueAtTime(3.2, t0);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.025);
  gain.gain.setValueAtTime(volume * 0.9, t0 + Math.max(0.04, duration - 0.05));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(master);

  osc.start(t0);
  lfo.start(t0);
  osc.stop(t0 + duration + 0.02);
  lfo.stop(t0 + duration + 0.02);
}

/** Synthesizes rich broadcast sound presets with Web Audio API (zero latency, works offline) */
function playBuiltInPreset(presetId: string, volumeGain: number) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.001, Math.min(1, volumeGain)), ctx.currentTime);
  master.connect(ctx.destination);

  const now = ctx.currentTime;

  switch (presetId) {
    case 'goal_stadium': {
      // Brass stadium goal horn (triad) + filtered crowd roar swell
      const freqs = [233.08, 293.66, 349.23, 466.16]; // Bb major sports horn
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const filt = ctx.createBiquadFilter();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(1400, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.18, now + 0.06);
        g.gain.setValueAtTime(0.16, now + 0.95);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
        osc.connect(filt);
        filt.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 1.6);
      });

      // Crowd roar swell
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 1.8);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(650, now);
      band.frequency.exponentialRampToValueAtTime(1350, now + 0.55);
      band.Q.setValueAtTime(0.9, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.32, now + 0.25);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);
      noise.connect(band);
      band.connect(ng);
      ng.connect(master);
      noise.start(now);
      break;
    }

    case 'goal_vuvuzela': {
      // CAN stadium vuvuzela buzz + festive 3-note brass fanfare
      const vuvu = ctx.createOscillator();
      const vFilt = ctx.createBiquadFilter();
      const vGain = ctx.createGain();
      vuvu.type = 'sawtooth';
      vuvu.frequency.setValueAtTime(235, now);
      vFilt.type = 'bandpass';
      vFilt.frequency.setValueAtTime(720, now);
      vFilt.Q.setValueAtTime(2.5, now);
      vGain.gain.setValueAtTime(0.0001, now);
      vGain.gain.exponentialRampToValueAtTime(0.3, now + 0.08);
      vGain.gain.setValueAtTime(0.24, now + 1.15);
      vGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      vuvu.connect(vFilt);
      vFilt.connect(vGain);
      vGain.connect(master);
      vuvu.start(now);
      vuvu.stop(now + 1.65);

      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const st = now + i * 0.14;
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.24, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.35);
        osc.connect(g);
        g.connect(master);
        osc.start(st);
        osc.stop(st + 0.38);
      });
      break;
    }

    case 'goal_tv': {
      // Punchy TV broadcast goal stinger
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(2200, now);
        const t = now + i * 0.09;
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        osc.connect(filt);
        filt.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.48);
      });
      break;
    }

    case 'whistle_short':
      playWhistleBurst(ctx, master, 0, 0.28, 2880, 0.5);
      break;

    case 'whistle_long':
      playWhistleBurst(ctx, master, 0, 0.72, 2760, 0.5);
      break;

    case 'whistle_triple':
      playWhistleBurst(ctx, master, 0, 0.22, 2860, 0.46);
      playWhistleBurst(ctx, master, 0.3, 0.22, 2860, 0.46);
      playWhistleBurst(ctx, master, 0.62, 0.68, 2780, 0.54);
      break;

    case 'offside_whistle':
      playWhistleBurst(ctx, master, 0, 0.16, 3050, 0.44);
      playWhistleBurst(ctx, master, 0.22, 0.14, 2900, 0.38);
      break;

    case 'card_yellow':
      playWhistleBurst(ctx, master, 0, 0.18, 2900, 0.42);
      playWhistleBurst(ctx, master, 0.24, 0.2, 2900, 0.42);
      {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now + 0.46);
        osc.frequency.setValueAtTime(520, now + 0.6);
        g.gain.setValueAtTime(0.0001, now + 0.46);
        g.gain.exponentialRampToValueAtTime(0.26, now + 0.48);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
        osc.connect(g);
        g.connect(master);
        osc.start(now + 0.46);
        osc.stop(now + 0.8);
      }
      break;

    case 'card_red': {
      // Dramatic low horn + warning double beep
      const horn = ctx.createOscillator();
      const hg = ctx.createGain();
      const filt = ctx.createBiquadFilter();
      horn.type = 'sawtooth';
      horn.frequency.setValueAtTime(146.83, now);
      horn.frequency.linearRampToValueAtTime(138.59, now + 0.9);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(620, now);
      hg.gain.setValueAtTime(0.0001, now);
      hg.gain.exponentialRampToValueAtTime(0.36, now + 0.05);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      horn.connect(filt);
      filt.connect(hg);
      hg.connect(master);
      horn.start(now);
      horn.stop(now + 0.98);

      [0.05, 0.34].forEach((offset) => {
        const beep = ctx.createOscillator();
        const bg = ctx.createGain();
        beep.type = 'square';
        beep.frequency.setValueAtTime(784, now + offset);
        bg.gain.setValueAtTime(0.0001, now + offset);
        bg.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
        beep.connect(bg);
        bg.connect(master);
        beep.start(now + offset);
        beep.stop(now + offset + 0.2);
      });
      break;
    }

    case 'corner_swell': {
      // Rising stadium tension sweep + bright chime
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.75);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1600, now + 0.55);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.24, now + 0.35);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(master);
      noise.start(now);

      [587.33, 880].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const st = now + 0.12 + idx * 0.12;
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.24, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.32);
        osc.connect(g);
        g.connect(master);
        osc.start(st);
        osc.stop(st + 0.35);
      });
      break;
    }

    case 'corner_chime': {
      [523.25, 659.25, 783.99].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const st = now + idx * 0.08;
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.25, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.25);
        osc.connect(g);
        g.connect(master);
        osc.start(st);
        osc.stop(st + 0.28);
      });
      break;
    }

    case 'shot_impact': {
      // Ball kick thump + crowd "Ooh!" swell
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(165, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kg.gain.setValueAtTime(0.55, now);
      kg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      kick.connect(kg);
      kg.connect(master);
      kick.start(now);
      kick.stop(now + 0.2);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.65);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(950, now + 0.08);
      filt.frequency.exponentialRampToValueAtTime(520, now + 0.65);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.28, now + 0.2);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.64);
      noise.connect(filt);
      filt.connect(ng);
      ng.connect(master);
      noise.start(now + 0.05);
      break;
    }

    case 'shot_save': {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.2);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.26);
      break;
    }

    case 'var_alert': {
      // TV Broadcast VAR electronic pulse sequence
      [880, 1174.66, 880, 1318.5].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const st = now + idx * 0.16;
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.26, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.14);
        osc.connect(g);
        g.connect(master);
        osc.start(st);
        osc.stop(st + 0.16);
      });
      break;
    }

    case 'penalty_tension': {
      playWhistleBurst(ctx, master, 0, 0.42, 2820, 0.45);
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sawtooth';
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(420, now + 0.4);
      sub.frequency.setValueAtTime(110, now + 0.4);
      sub.frequency.linearRampToValueAtTime(165, now + 1.1);
      sg.gain.setValueAtTime(0.0001, now + 0.4);
      sg.gain.exponentialRampToValueAtTime(0.26, now + 0.55);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      sub.connect(filt);
      filt.connect(sg);
      sg.connect(master);
      sub.start(now + 0.4);
      sub.stop(now + 1.18);
      break;
    }

    case 'sub_whoosh': {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.45);
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(300, now);
      lp.frequency.exponentialRampToValueAtTime(1800, now + 0.22);
      lp.frequency.exponentialRampToValueAtTime(450, now + 0.42);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(0.24, now + 0.16);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(master);
      noise.start(now);

      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(740, now + 0.14);
      chime.frequency.exponentialRampToValueAtTime(987.77, now + 0.34);
      cg.gain.setValueAtTime(0.0001, now + 0.14);
      cg.gain.exponentialRampToValueAtTime(0.2, now + 0.18);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
      chime.connect(cg);
      cg.connect(master);
      chime.start(now + 0.14);
      chime.stop(now + 0.46);
      break;
    }

    case 'foul_beep':
    default: {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(415, now + 0.12);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.28);
      break;
    }
  }
}

export function playActionSound(
  settings: SoundSettings | undefined,
  action: SoundActionId,
  options?: { ignoreEnabled?: boolean }
): void {
  if (!settings) return;
  if (!options?.ignoreEnabled && !settings.masterEnabled) return;

  const cfg = settings.actions?.[action];
  if (!cfg) return;
  if (!options?.ignoreEnabled && !cfg.enabled) return;

  const combinedVolume = Math.max(
    0,
    Math.min(1, ((settings.masterVolume ?? 80) / 100) * ((cfg.volume ?? 80) / 100))
  );
  if (combinedVolume <= 0.001) return;

  if (cfg.preset === 'custom' && cfg.customUrl) {
    try {
      const audio = new Audio(cfg.customUrl);
      audio.volume = combinedVolume;
      audio.play().catch(() => {
        // Fallback to default preset if custom clip fails to play
        const meta = SOUND_ACTIONS_META.find((m) => m.id === action);
        playBuiltInPreset(meta?.defaultPreset || 'foul_beep', combinedVolume);
      });
      return;
    } catch {
      // Fallback below
    }
  }

  playBuiltInPreset(cfg.preset, combinedVolume);
}

export function playCustomSoundPad(
  settings: SoundSettings | undefined,
  padId: string,
  options?: { ignoreEnabled?: boolean }
): void {
  if (!settings) return;
  if (!options?.ignoreEnabled && !settings.masterEnabled) return;

  const pad = settings.customSounds?.find((p) => p.id === padId);
  if (!pad || !pad.audioUrl) return;

  const combinedVolume = Math.max(
    0,
    Math.min(1, ((settings.masterVolume ?? 80) / 100) * ((pad.volume ?? 90) / 100))
  );
  if (combinedVolume <= 0.001) return;

  try {
    const audio = new Audio(pad.audioUrl);
    audio.volume = combinedVolume;
    audio.play().catch(() => {
      // Ignore autoplay errors until unlocked
    });
  } catch {
    // Ignore playback error
  }
}
