const ON = [235, 245, 255]
const OFF = [0, 0, 0]

export function createOledDisplay(scale = 8) {
  const canvas = document.createElement('canvas')
  canvas.width = 128 * scale
  canvas.height = 64 * scale
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const image = ctx.createImageData(canvas.width, canvas.height)
  let lastBrightness = 200

  function paint(pixels, brightness = 200) {
    lastBrightness = brightness
    const gain = Math.max(0.08, brightness / 255)
    const onR = Math.round(ON[0] * gain)
    const onG = Math.round(ON[1] * gain)
    const onB = Math.round(ON[2] * gain)
    const data = image.data
    let i = 0
    for (let y = 0; y < 64; y++) {
      for (let sy = 0; sy < scale; sy++) {
        for (let x = 0; x < 128; x++) {
          const lit = pixels[y * 128 + x] === 1
          const r = lit ? onR : OFF[0]
          const g = lit ? onG : OFF[1]
          const b = lit ? onB : OFF[2]
          for (let sx = 0; sx < scale; sx++) {
            data[i++] = r
            data[i++] = g
            data[i++] = b
            data[i++] = 255
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0)
  }

  function blank() {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  return { canvas, paint, blank, get brightness() { return lastBrightness } }
}
