'use client'

export function playKitchenSound(kind: 'sizzle' | 'chime') {
  try {
    const context = new AudioContext()
    const gain = context.createGain()
    gain.connect(context.destination)
    if (kind === 'sizzle') {
      const buffer = context.createBuffer(1, context.sampleRate * 0.24, context.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.2
      const source = context.createBufferSource()
      const filter = context.createBiquadFilter()
      filter.type = 'highpass'
      filter.frequency.value = 1500
      source.buffer = buffer
      source.connect(filter)
      filter.connect(gain)
      gain.gain.setValueAtTime(0.12, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.24)
      source.start()
      source.onended = () => {
        void context.close()
      }
    } else {
      const oscillator = context.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(660, context.currentTime)
      oscillator.frequency.setValueAtTime(880, context.currentTime + 0.15)
      gain.gain.setValueAtTime(0.1, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.7)
      oscillator.connect(gain)
      oscillator.start()
      oscillator.stop(context.currentTime + 0.7)
      oscillator.onended = () => {
        void context.close()
      }
    }
  } catch {
    /* Audio is optional when the browser blocks it. */
  }
}
