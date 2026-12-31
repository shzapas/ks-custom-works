// Demand-driven variant of Creative Web Lab's direct() controller.
// No wheel/touch interception. All positions, including reverse seeks, are absolute.
const clamp = x => Math.max(0, Math.min(1, x))
const modes = {
  lite:     {limit: 8,  megabytes: 24, pixels: 720000,  dpr: 1.25, streams: 2},
  balanced: {limit: 14, megabytes: 48, pixels: 1550000, dpr: 1.65, streams: 3},
  ultra:    {limit: 22, megabytes: 92, pixels: 3200000, dpr: 2.25, streams: 4}
}

export function approach(p, goal, dt, tau = 32) {
  // Time constant in ms. The catch-up boost prevents a long tail after a fling.
  const gap = Math.abs(goal - p)
  if (gap < 0.00015 || tau <= 0) return goal
  const boost = 1 + 1.6 * clamp((gap - .013) / .12)
  const next = goal + (p - goal) * Math.exp(-dt * boost / tau)
  return Math.abs(next - goal) < .00015 ? goal : next
}

export function scrub(host, canvas, render) {
  const d = host.dataset
  const count = Number(d.count)
  if (!Number.isInteger(count) || count < 2) throw RangeError('data-count must be at least 2')
  const last = count - 1
  const base = (d.base || 'sequence').replace(/\/$/, '')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas 2D unavailable')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const bank = new Map(), pending = new Map(), failures = new Map()
  let closed = false, raf = 0, prevTime = 0, p, goal, direction = 1
  let pin = -1, lastWanted = -1, frameBytes = 1, queue = [], forced
  const stats = {skipped: 0, misses: 0, failures: 0}
  let mode, limit, width, height, range
  let dirty = true

  function report() {
    if (+d.buffer !== bank.size) d.buffer = bank.size
    if (+d.pending !== pending.size) d.pending = pending.size
    if (+d.capacity !== limit) d.capacity = limit
    for (const key of Object.keys(stats)) if (+d[key] !== stats[key]) d[key] = stats[key]
  }
  function request() {
    if (!closed && !document.hidden && !raf) raf = requestAnimationFrame(update)
  }
  // Pool decoder elements only after the pending decode has settled.
  const pool = []
  function recycle(img) {
    img.removeAttribute('src')
    if (!closed && pool.length < 6) pool.push(img)
  }
  function drop(index) {
    const img = bank.get(index)
    img.close?.()
    if (img instanceof HTMLImageElement) recycle(img)
    bank.delete(index)
  }
  function trim(want) {
    const priority = [pin, ...queue]
    const score = i => priority.includes(i) ? priority.indexOf(i) : priority.length + Math.abs(i - want)
    while (bank.size > limit) {
      let worst = -1
      for (const index of bank.keys()) {
        if (worst < 0 || score(index) > score(worst)) worst = index
      }
      drop(worst)
    }
  }
  function config() {
    mode = Object.hasOwn(modes, d.mode) ? modes[d.mode] : modes.balanced
    const cap = Math.floor(mode.megabytes * 1048576 / frameBytes)
    limit = reduced.matches ? 1 : Math.max(2, Math.min(mode.limit, cap))
  }
  async function load(index) {
    const img = pool.pop() || new Image()
    let retained = false
    pending.set(index, img)
    img.decoding = 'async'
    img.src = base + '/' + String(index).padStart(3, '0') + '.webp'
    try {
      await img.decode()
      if (pending.get(index) !== img) return
      let surface = img
      if (typeof createImageBitmap === 'function') {
        try { surface = await createImageBitmap(img) } catch { /* use decoded image */ }
      }
      if (pending.get(index) !== img) { surface.close?.(); return }
      frameBytes = Math.max(frameBytes, surface.width * surface.height * 4)
      config()
      retained = surface === img
      bank.set(index, surface)
      if (reduced.matches || pin < 0) pin = index
      trim(lastWanted)
      if (Math.abs(index - lastWanted) <= Math.abs(pin - lastWanted) || Math.abs(index - lastWanted) <= 1) dirty = true
    } catch {
      if (pending.get(index) !== img) return
      failures.set(index, (failures.get(index) || 0) + 1)
      stats.failures++
    } finally {
      if (!retained) recycle(img)
      if (pending.get(index) === img) {
        pending.delete(index)
        request()
      }
    }
  }
  function cancel(index) {
    pending.get(index).removeAttribute('src')
    pending.delete(index)
  }
  function prepare(want, ahead) {
    const streamCount = !bank.size || reduced.matches ? 1 : mode.streams
    queue = [want]
    const add = i => {
      if (i >= 0 && i < count && !queue.includes(i)) queue.push(i)
    }
    if (!reduced.matches) {
      add(want + direction)
      if (Math.abs(ahead - want) > 1) add(ahead)
      add(want - direction)
      // Prefer three frames ahead to one behind at normal speeds.
      for (let k = 2; k <= limit; k++) {
        add(want + direction * k)
        if (k % 3 === 0) add(want - direction * (1 + k / 3))
      }
    }
    if (failures.get(want) >= 2 && !bank.size) {
      add(0); add(Math.min(last, want + 1)); add(Math.max(0, want - 1))
    }
    queue = queue.filter(i => (failures.get(i) || 0) < 2).slice(0, limit)
    if (pin >= 0 && !queue.includes(pin) && limit > 1) queue = queue.slice(0, limit - 1)
    trim(want)
    // Let one outstanding request finish during a long fling on a high-latency network.
    // Always retain capacity for the current goal after a direction change.
    const first = pending.keys().next().value
    for (const i of pending.keys()) {
      if ((i !== first || reduced.matches) && !queue.includes(i)) cancel(i)
    }
    for (const i of queue) {
      if (pending.size >= streamCount) break
      if (!bank.has(i) && !pending.has(i)) load(i)
    }
  }
  function update(time) {
    raf = 0
    if (closed || document.hidden) return
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const travel = Math.max(0, host.offsetHeight - h)
    const y = -host.getBoundingClientRect().top
    const resized = w !== width || h !== height || travel !== range
    if (resized && range > 0 && travel > 0 && goal > 0 && goal < 1 && !reduced.matches) {
      forced = goal
      scrollTo({top: scrollY - y + goal * travel, behavior: 'instant'})
    }
    width = w; height = h; range = travel
    const raw = reduced.matches || !range ? 0 : clamp(y / range)
    if (!resized && forced !== undefined && Math.abs(raw - forced) * range > 1.1) forced = undefined
    goal = reduced.matches ? 0 : forced ?? raw
    const dt = Math.max(1, Math.min(time - prevTime, 40))
    prevTime = time
    const prev = p
    const tau = Number(d.inertia ?? 32)
    p = p === undefined || forced !== undefined || reduced.matches ? goal :
      approach(p, goal, dt, Number.isFinite(tau) ? tau : 32)
    if (prev !== undefined && p !== prev) direction = Math.sign(p - prev)
    const exact = p * last, want = Math.round(exact)
    if (p !== goal) request()
    if (y > range + h || y < -host.offsetHeight) return
    config()
    const ahead = Math.round(clamp(p + (goal - p) * .85) * last)
    prepare(want, ahead)
    if (lastWanted !== want && !bank.has(want)) stats.misses++
    lastWanted = want
    report()
    if (!bank.size || ctx.isContextLost?.()) return
    let best = want
    if (!bank.has(want)) {
      best = pin
      for (const i of bank.keys()) {
        if (!bank.has(best) || Math.abs(i - exact) < Math.abs(best - exact)) best = i
      }
    }
    if (!dirty && !resized && p === prev && best === pin) return
    const dpr = Math.min(devicePixelRatio, mode.dpr, Math.sqrt(mode.pixels / (w * h)))
    const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr))
    if (canvas.width !== cw) canvas.width = cw
    if (canvas.height !== ch) canvas.height = ch
    ctx.setTransform(cw / w, 0, 0, ch / h, 0, 0)
    const weight = Math.abs(exact - best)
    const neighbor = weight > 0 && weight < 1 ? bank.get(best + Math.sign(exact - best)) : null
    ctx.save()
    try { render(ctx, w, h, p, bank.get(best), best / last, {neighbor, weight: neighbor ? weight : 0}) }
    finally { ctx.restore() }
    if (pin >= 0) stats.skipped += Math.max(0, Math.abs(best - pin) - 1)
    pin = best
    dirty = false
    d.progress = p.toFixed(7)
    d.frame = (best / last).toFixed(7)
    if (d.ready !== 'true') d.ready = 'true'
    report()
  }
  function invalidate() { dirty = true; request() }
  function pause() {
    if (!document.hidden) return invalidate()
    cancelAnimationFrame(raf); raf = 0
    for (const i of pending.keys()) cancel(i)
    for (const i of bank.keys()) if (i !== pin) drop(i)
    report()
  }
  for (const [target, event, fn] of [
    [window,'scroll',request], [window,'resize',invalidate], [window,'pageshow',invalidate],
    [canvas,'contextrestored',invalidate], [document,'visibilitychange',pause],
    [reduced,'change',invalidate]
  ]) target.addEventListener(event, fn, {passive:true, signal:events.signal})
  const observer = new MutationObserver(invalidate)
  observer.observe(host, {attributes:true, attributeFilter:['data-mode','data-inertia']})
  const resize = new ResizeObserver(invalidate)
  resize.observe(canvas); resize.observe(host)
  request()
  return {request:invalidate, seek(value) {
    if (closed || !Number.isFinite(value)) return
    forced = clamp(value)
    const travel = Math.max(0, host.offsetHeight - canvas.clientHeight)
    scrollTo({top: scrollY + host.getBoundingClientRect().top + forced * travel, behavior:'instant'})
    invalidate()
  }, dispose() {
    closed = true; pool.length = 0; events.abort(); cancelAnimationFrame(raf); observer.disconnect(); resize.disconnect()
    for (const i of pending.keys()) cancel(i)
    for (const i of bank.keys()) drop(i)
    report()
  }}
}
