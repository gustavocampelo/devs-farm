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
  const hen = kind === 'coop',
    cow = kind === 'barn-production';
  const start = audio.currentTime;
  for (let i = 0; i < (hen ? 3 : 1); i++) {
    const oscillator = audio.createOscillator(),
      volume = audio.createGain();
    const t = start + i * 0.16,
      duration = hen ? 0.12 : cow ? 0.95 : 0.6;
    oscillator.type = cow ? 'triangle' : 'sine';
    const freq = hen ? 620 + i * 55 : cow ? 137 : 320;
    oscillator.frequency.setValueAtTime(freq, t);
    oscillator.frequency.exponentialRampToValueAtTime(
      freq * 1.18,
      t + duration * 0.25,
    );
    oscillator.frequency.exponentialRampToValueAtTime(
      freq * 0.63,
      t + duration,
    );
    const tremolo = audio.createOscillator(),
      depth = audio.createGain();
    tremolo.frequency.value = 11;
    depth.gain.value = hen ? 38 : cow ? 5 : 26;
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
