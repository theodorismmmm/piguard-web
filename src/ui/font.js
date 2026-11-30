import { MEDIUM, SMALL } from './fontData.js'

function compile(data) {
  const glyphs = {}
  for (const [char, hex] of Object.entries(data.glyphs)) {
    const rows = []
    for (let i = 0; i < hex.length; i += 2) rows.push(parseInt(hex.slice(i, i + 2), 16))
    glyphs[char] = rows
  }
  return glyphs
}

const SMALL_GLYPHS = compile(SMALL)
const MEDIUM_GLYPHS = compile(MEDIUM)

export function makeFont(glyphs, width, height, scale = 1, bold = false) {
  const advance = (width + (bold ? 1 : 0)) * scale
  return {
    width,
    height,
    scale,
    advance,
    textWidth(text) {
      return String(text).length * advance
    },
    eachPixel(char, fn) {
      const rows = glyphs[char] || glyphs['?']
      for (let y = 0; y < rows.length; y++) {
        const bits = rows[y]
        for (let x = 0; x < width; x++) {
          if ((bits & (1 << (width - 1 - x))) === 0) continue
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              fn(x * scale + sx, y * scale + sy)
              if (bold) fn(x * scale + sx + scale, y * scale + sy)
            }
          }
        }
      }
    }
  }
}

export const FONT_SMALL = makeFont(SMALL_GLYPHS, SMALL.width, SMALL.height)
export const FONT_MEDIUM = makeFont(MEDIUM_GLYPHS, MEDIUM.width, MEDIUM.height)
export const FONT_BOLD = makeFont(MEDIUM_GLYPHS, MEDIUM.width, MEDIUM.height, 1, true)
export const FONT_LARGE = makeFont(MEDIUM_GLYPHS, MEDIUM.width, MEDIUM.height, 2, false)
