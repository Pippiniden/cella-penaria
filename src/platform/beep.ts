// タイマーの終わりを知らせる音と振動。
// iPhone は操作の中でしか音の準備ができないため、タイマーを始めるときに prepareBeep を呼んでおく。

let context: AudioContext | null = null;

export function prepareBeep(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    context = null;
  }
}

export function beep(): void {
  navigator.vibrate?.([200, 100, 200, 100, 400]);
  if (!context) return;
  const start = context.currentTime;
  for (const n of [0, 1, 2]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, start + n * 0.35);
    volume.gain.exponentialRampToValueAtTime(0.001, start + n * 0.35 + 0.25);
    tone.connect(volume).connect(context.destination);
    tone.start(start + n * 0.35);
    tone.stop(start + n * 0.35 + 0.3);
  }
}
