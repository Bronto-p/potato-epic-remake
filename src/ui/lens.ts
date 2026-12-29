// Fixed-size etched marks keep a clear aperture around the projected aim point.
function reticle() {
  let ticks = ''
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 9; i++) {
      const n = side * i * 19,
        len = i % 5 === 0 ? 8 : i % 2 === 0 ? 4 : 2
      ticks += 'M' + n + ' ' + -len + 'v' + len * 2 + ' M' + -len + ' ' + n + 'h' + len * 2
    }
  }
  let rim = ''
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36,
      x = Math.cos(a),
      y = Math.sin(a),
      r = i % 6 === 0 ? 203 : 209
    rim +=
      'M' +
      (218 * x).toFixed(1) +
      ' ' +
      (218 * y).toFixed(1) +
      'L' +
      (r * x).toFixed(1) +
      ' ' +
      (r * y).toFixed(1)
  }
  return `<div class="lens" aria-hidden="true"><svg viewBox="-220 -220 440 440">
    <g stroke="#081321" stroke-width="1.1" fill="none">
    <path d="M-206 0H-7M7 0H206M0 -206V-8M0 8V206${ticks}"/>
    <path stroke-width="3.8" d="M-214 0H-127M127 0H214M0 140V214"/>
    <path stroke-width="1.5" opacity=".75" d="${rim}"/>
    <path stroke-width="2" d="M-6 5 0 0 6 5" stroke="#ffe5c1"/>
    <path stroke-width="1.55" d="M-6 4 0 -1 6 4" stroke="#f54420"/>
    </g></svg><span id="optic-name"></span><span id="range-meter"></span></div>`
}
export const scopeMarkup = reticle()
