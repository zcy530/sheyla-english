export const mechanicalSounds = [
  { id: 'blue', label: '青轴' },
  { id: 'brown', label: '茶轴' },
  { id: 'red', label: '红轴' },
  { id: 'black', label: '黑轴' },
  { id: 'purple', label: '水晶紫轴' },
] as const;
export type MechanicalSound = typeof mechanicalSounds[number]['id'];

let context: AudioContext | undefined;
let output: DynamicsCompressorNode | undefined;
let buffers: Partial<Record<MechanicalSound, AudioBuffer[]>> = {};
let loading: Partial<Record<MechanicalSound, Promise<void>>> = {};
let active = 0;
let lastKey = -Infinity;

function getContext(): AudioContext | undefined {
  try {
    if (!context || context.state === 'closed') {
      const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      output = context.createDynamicsCompressor();
      output.threshold.value = -7;
      output.knee.value = 5;
      output.ratio.value = 8;
      output.attack.value = .001;
      output.release.value = .07;
      output.connect(context.destination);
      buffers = {}; loading = {}; active = 0; lastKey = -Infinity;
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
    return context;
  } catch { return undefined; }
}

export function prepareAudio(style: MechanicalSound = 'blue'): Promise<void> {
  const ctx = getContext();
  if (!ctx) return Promise.resolve();
  const directory = style === 'blue' ? '/audio' : `/audio/${style}`;
  if (!loading[style]) loading[style] = Promise.all(['key-1', 'key-2', 'key-3', 'key-4', 'key-5', 'space'].map(async name => {
    const response = await fetch(`${directory}/${name}.wav`);
    if (!response.ok) throw new Error('Keyboard audio unavailable');
    return ctx.decodeAudioData(await response.arrayBuffer());
  })).then(decoded => { if (context === ctx) buffers[style] = decoded; }).catch(() => { if (context === ctx) delete loading[style]; });
  return loading[style];
}

export function playKeySound(volume = .85, key: 'key' | 'space' = 'key', style: MechanicalSound = 'blue'): void {
  if (!Number.isFinite(volume) || volume <= 0) return;
  const ctx = getContext();
  if (!ctx) return;
  const requestTime = performance.now();
  const play = () => {
    const samples = buffers[style];
    if (context !== ctx || ctx.state !== 'running' || samples?.length !== 6 || active >= 8 || ctx.currentTime - lastKey < .015 || performance.now() - requestTime > 180) return;
    const buffer = samples[key === 'space' ? 5 : Math.floor(Math.random() * 5)];
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = .985 + Math.random() * .03;
    gain.gain.value = Math.min(1, volume);
    source.connect(gain).connect(output!);
    active++; lastKey = ctx.currentTime;
    source.onended = () => {
      source.disconnect(); gain.disconnect();
      if (context === ctx) active = Math.max(0, active - 1);
    };
    source.start();
  };
  if (buffers[style]?.length === 6 && ctx.state !== 'running') void ctx.resume().then(play).catch(() => {});
  else if (buffers[style]?.length === 6) play();
  else void prepareAudio(style).then(play).catch(() => {});
}

export function playSuccessSound(volume = .8): void {
  if (!Number.isFinite(volume) || volume <= 0) return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;
  [660, 880].forEach((frequency, index) => {
    const start = ctx.currentTime + index * .15;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = 'sine'; tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(Math.min(volume, 1) * 1.5, start + .008);
    gain.gain.setValueAtTime(Math.min(volume, 1) * 1.5, start + .12);
    gain.gain.exponentialRampToValueAtTime(.0001, start + .3);
    tone.connect(gain).connect(output!);
    tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    tone.start(start); tone.stop(start + .32);
  });
}
