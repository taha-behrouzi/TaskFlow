/**
 * confetti.ts — Lightweight Canvas particle burst.
 * Zero dependencies. GPU-accelerated (transform + opacity only).
 * Auto-cleans DOM element after animation completes.
 */

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  rotationSpeed: number
  life: number   // 0..1, starts at 1
  decay: number
}

const COLORS = [
  '#4f46e5', // accent indigo
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#f97316', // orange
]

/**
 * Spawn a confetti burst centered on (originX, originY) in viewport coords.
 * Creates a full-viewport canvas, animates for `durationMs`, then removes itself.
 */
export function spawnConfetti(
  originX: number,
  originY: number,
  count: number = 18,
  durationMs: number = 800,
): void {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Full viewport overlay
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;'
  document.body.appendChild(canvas)

  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight }
  resize()

  const particles: Particle[] = []
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5
    const speed = 2 + Math.random() * 4
    particles.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2, // upward bias
      size: 3 + Math.random() * 4,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 15,
      life: 1,
      decay: 0.015 + Math.random() * 0.01,
    })
  }

  let raf: number
  const startTime = performance.now()

  const animate = () => {
    const elapsed = performance.now() - startTime
    if (elapsed >= durationMs || particles.length === 0) {
      cancelAnimationFrame(raf)
      canvas.remove()
      return
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.12 // gravity
      p.vx *= 0.98 // friction
      p.rotation += p.rotationSpeed
      p.life -= p.decay

      if (p.life <= 0) {
        particles.splice(i, 1)
        continue
      }

      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate((p.rotation * Math.PI) / 180)
      ctx.globalAlpha = p.life
      ctx.fillStyle = p.color
      // Draw a small rectangle (confetti piece)
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
      ctx.restore()
    }

    raf = requestAnimationFrame(animate)
  }

  raf = requestAnimationFrame(animate)
}
