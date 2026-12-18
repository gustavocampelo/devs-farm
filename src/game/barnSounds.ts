let audio: AudioContext | undefined;
export function animalCall(kind: string) {
  if (
    document.hidden ||
    localStorage.getItem('farm-muted') === 'yes' ||
    !window.AudioContext
  )
    return;
  audio ??= new AudioContext();
  void audio.resume();
  const horse = kind === 'horse',
    hen =
      kind === 'rooster' ||
      kind === 'chick' ||
      kind === 'aviary' ||
      kind === 'coop' ||
      kind === 'duck',
    cow =
      kind === 'ox' ||
      kind === 'cattle' ||
      kind === 'donkey' ||
      kind === 'barn-production';
  const start = audio.currentTime;
  for (let i = 0; i < (hen ? 3 : 1); i++) {
    const oscillator = audio.createOscillator(),
      volume = audio.createGain();
    const t = start + i * 0.16,
      duration = horse ? 1.12 : hen ? 0.12 : cow ? 0.95 : 0.6;
    oscillator.type = cow || horse ? 'triangle' : 'sine';
    const freq = horse
      ? 440
      : kind === 'ox'
        ? 105
        : kind === 'cat'
          ? 510
          : kind === 'dog'
            ? 185
            : kind === 'aviary'
              ? 1400 + 220 * i
              : kind === 'donkey'
                ? 205
                : kind === 'duck'
                  ? 390
                  : kind === 'goat'
                    ? 242
                    : kind === 'rabbit'
                      ? 800
                      : hen
                        ? 620 + i * 55
                        : cow
                          ? 137
                          : 320;
    oscillator.frequency.setValueAtTime(freq, t);
    oscillator.frequency.exponentialRampToValueAtTime(
      freq * (horse ? 1.63 : 1.18),
      t + duration * 0.25,
    );
    oscillator.frequency.exponentialRampToValueAtTime(
      freq * 0.63,
      t + duration,
    );
    const tremolo = audio.createOscillator(),
      depth = audio.createGain();
    tremolo.frequency.value = horse ? 7 : 11;
    depth.gain.value = horse ? 53 : hen ? 38 : cow ? 5 : 26;
    tremolo.connect(depth).connect(oscillator.frequency);
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(0.055, t + 0.025);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(t);
    oscillator.stop(t + duration);
    tremolo.start(t);
    tremolo.stop(t + duration);
  }
}

export function unlockSounds() {
  if (!window.AudioContext || localStorage.getItem('farm-muted') === 'yes')
    return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
}
export function chime(kind: 'up' | 'buy' | 'place' | 'music' | 'splash') {
  if (document.hidden || localStorage.getItem('farm-muted') === 'yes') return;
  unlockSounds();
  const context = audio;
  if (!context) return;
  const notes =
    kind === 'music'
      ? [392, 494, 587, 659, 587, 494, 440, 494, 392]
      : kind === 'splash'
        ? [396, 603, 772]
        : kind === 'up'
          ? [523, 659, 784, 1047, 1319]
          : kind === 'buy'
            ? [1175, 1760]
            : [203, 116];
  notes.forEach((hz, j) => {
    const osc = context.createOscillator(),
      gain = context.createGain();
    const at =
      context.currentTime +
      j *
        (kind === 'music'
          ? 0.185
          : kind === 'splash'
            ? 0.037
            : kind === 'up'
              ? 0.103
              : kind === 'place'
                ? 0.035
                : 0.074);
    osc.type = kind === 'place' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(hz, at);
    if (kind === 'place')
      osc.frequency.exponentialRampToValueAtTime(44, at + 0.12);
    if (kind === 'splash')
      osc.frequency.exponentialRampToValueAtTime(hz * 1.75, at + 0.092);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(
      kind === 'place' ? 0.15 : 0.052,
      at + 0.008,
    );
    const end = at + (kind === 'up' ? 0.48 : kind === 'buy' ? 0.24 : 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(end);
  });
}
