export const PHASE_DURATION = 10_000
export const PHASES = ["day", "dusk", "night"] as const
export type ClockPhase = typeof PHASES[number]

// TUNING defaults: 10 day wedges, 4 dusk wedges, 2 night wedges.
export const PHASE_SEGMENTS = [10, 4, 2] as const

export function getClockTime(elapsed: number) {
  // rAF timestamps can precede the performance.now() taken before the first frame.
  elapsed = Math.max(0, elapsed)
  const phaseStep = Math.floor(elapsed / PHASE_DURATION)
  const phaseIndex = phaseStep % PHASES.length
  const phaseElapsed = elapsed % PHASE_DURATION
  const progress = phaseElapsed / PHASE_DURATION
  const firstSegment = PHASE_SEGMENTS.slice(0, phaseIndex).reduce((sum, value) => sum + value, 0)
  return {
    phase: PHASES[phaseIndex],
    phaseIndex,
    phaseStep,
    phaseElapsed,
    progress,
    day: Math.floor(phaseStep / PHASES.length) + 1,
    // Equal phase durations still traverse the original 10/4/2 wedge distribution.
    rotation: (firstSegment + PHASE_SEGMENTS[phaseIndex] * progress) / 16 * 360,
  }
}

export type ClockTime = ReturnType<typeof getClockTime>
