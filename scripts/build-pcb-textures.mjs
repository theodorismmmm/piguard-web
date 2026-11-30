import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import gerberToSvg from 'gerber-to-svg'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const gerberDir = path.join(root, 'pcb/gerber')
const outDir = path.join(root, 'public/textures')
const dataDir = path.join(root, 'src/data')

const W = 2400
const H = 700
const BOARD_W = 120
const BOARD_D = 35

async function layerToPng(file, color, background) {
  const source = fs.readFileSync(path.join(gerberDir, file), 'utf8')
  const svg = await new Promise((resolve, reject) => {
    gerberToSvg(source, (err, result) => (err ? reject(err) : resolve(String(result))))
  })
  const tinted = svg
    .replace(/fill="currentColor"/g, `fill="${color}"`)
    .replace(/stroke="currentColor"/g, `stroke="${color}"`)
    .replace(/<svg /, `<svg style="background:${background}" `)
  return sharp(Buffer.from(tinted))
    .resize(W, H, { fit: 'fill', background })
    .ensureAlpha()
    .png()
    .toBuffer()
}

async function monoMask(file) {
  const source = fs.readFileSync(path.join(gerberDir, file), 'utf8')
  const svg = await new Promise((resolve, reject) => {
    gerberToSvg(source, (err, result) => (err ? reject(err) : resolve(String(result))))
  })
  const tinted = svg
    .replace(/fill="currentColor"/g, 'fill="#ffffff"')
    .replace(/stroke="currentColor"/g, 'stroke="#ffffff"')
    .replace(/<svg /, '<svg style="background:#000000" ')
  return sharp(Buffer.from(tinted))
    .resize(W, H, { fit: 'fill', background: '#000000' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
}

function parseCpl() {
  const text = fs.readFileSync(path.join(root, 'pcb/PiHoleGuard_v1_CPL.csv'), 'utf8')
  const lines = text.trim().split(/\r?\n/).slice(1)
  return lines.map((line) => {
    const cols = []
    let cur = ''
    let q = false
    for (const ch of line) {
      if (ch === '"') {
        q = !q
        continue
      }
      if (ch === '\t' && !q) {
        cols.push(cur)
        cur = ''
        continue
      }
      cur += ch
    }
    cols.push(cur)
    const mm = (v) => Number(String(v).replace('mm', ''))
    return {
      designator: cols[0],
      footprint: cols[1],
      midX: mm(cols[2]),
      midY: -mm(cols[3]),
      refX: mm(cols[4]),
      refY: -mm(cols[5]),
      layer: cols[8],
      rotation: Number(cols[9]),
      comment: cols[10]
    }
  })
}

function parseDrills() {
  const holes = []
  for (const name of ['Drill_PTH_Through.DRL', 'Drill_NPTH_Through.DRL', 'Drill_PTH_Through_Via.DRL']) {
    const text = fs.readFileSync(path.join(gerberDir, name), 'utf8')
    let tool = null
    const tools = {}
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim()
      if (!line) continue
      const t = line.match(/^T(\d+)C([\d.]+)/i)
      if (t) {
        tools[t[1]] = Number(t[2])
        continue
      }
      const sel = line.match(/^T(\d+)$/i)
      if (sel) {
        tool = tools[sel[1]]
        continue
      }
      const xy = line.match(/^X([\d.\-]+)Y([\d.\-]+)/i)
      if (xy && tool != null) {
        holes.push({
          x: Number(xy[1]),
          y: -Number(xy[2]),
          d: tool
        })
      }
    }
  }
  return holes
}

async function composeTop() {
  const copper = await monoMask('Gerber_TopLayer.GTL')
  const mask = await monoMask('Gerber_TopSolderMaskLayer.GTS')
  const silk = await monoMask('Gerber_TopSilkscreenLayer.GTO')
  const { data: cData, info: cInfo } = copper
  const { data: mData } = mask
  const { data: sData } = silk
  const out = Buffer.alloc(cInfo.width * cInfo.height * 4)
  const maskColor = [12, 28, 68]
  const traceColor = [8, 18, 48]
  const gold = [212, 175, 55]
  const silkColor = [236, 236, 236]
  for (let i = 0; i < cInfo.width * cInfo.height; i++) {
    const c = cData[i]
    const m = mData[i]
    const s = sData[i]
    const o = i * 4
    let r = maskColor[0]
    let g = maskColor[1]
    let b = maskColor[2]
    if (c > 20 && m < 40) {
      const k = Math.min(1, c / 255)
      r = Math.round(maskColor[0] * (1 - 0.35 * k) + traceColor[0] * 0.35 * k)
      g = Math.round(maskColor[1] * (1 - 0.35 * k) + traceColor[1] * 0.35 * k)
      b = Math.round(maskColor[2] * (1 - 0.35 * k) + traceColor[2] * 0.35 * k)
    }
    if (m > 40 && c > 20) {
      const k = Math.min(1, (c / 255) * (m / 255))
      r = Math.round(r * (1 - k) + gold[0] * k)
      g = Math.round(g * (1 - k) + gold[1] * k)
      b = Math.round(b * (1 - k) + gold[2] * k)
    } else if (m > 80) {
      r = Math.round(r * 0.55 + gold[0] * 0.2)
      g = Math.round(g * 0.55 + gold[1] * 0.2)
      b = Math.round(b * 0.55 + gold[2] * 0.2)
    }
    if (s > 40) {
      const k = Math.min(1, s / 220)
      r = Math.round(r * (1 - k) + silkColor[0] * k)
      g = Math.round(g * (1 - k) + silkColor[1] * k)
      b = Math.round(b * (1 - k) + silkColor[2] * k)
    }
    out[o] = r
    out[o + 1] = g
    out[o + 2] = b
    out[o + 3] = 255
  }

  const holes = parseDrills()
  const scaleX = cInfo.width / BOARD_W
  const scaleY = cInfo.height / BOARD_D
  for (const hole of holes) {
    const cx = hole.x * scaleX
    const cy = hole.y * scaleY
    const rad = Math.max(1.2, (hole.d * scaleX) / 2)
    const r2 = rad * rad
    const x0 = Math.max(0, Math.floor(cx - rad - 1))
    const x1 = Math.min(cInfo.width - 1, Math.ceil(cx + rad + 1))
    const y0 = Math.max(0, Math.floor(cy - rad - 1))
    const y1 = Math.min(cInfo.height - 1, Math.ceil(cy + rad + 1))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx
        const dy = y + 0.5 - cy
        if (dx * dx + dy * dy <= r2) {
          const o = (y * cInfo.width + x) * 4
          out[o] = 8
          out[o + 1] = 8
          out[o + 2] = 10
          out[o + 3] = 255
        } else if (dx * dx + dy * dy <= (rad + 1.1) * (rad + 1.1) && hole.d > 0.6) {
          const o = (y * cInfo.width + x) * 4
          out[o] = gold[0]
          out[o + 1] = gold[1]
          out[o + 2] = gold[2]
          out[o + 3] = 255
        }
      }
    }
  }

  fs.mkdirSync(outDir, { recursive: true })
  const pngPath = path.join(outDir, 'pcb-top.png')
  await sharp(out, { raw: { width: cInfo.width, height: cInfo.height, channels: 4 } })
    .png()
    .toFile(pngPath)
  const assetDir = path.join(root, 'src/assets')
  fs.mkdirSync(assetDir, { recursive: true })
  fs.copyFileSync(pngPath, path.join(assetDir, 'pcb-top.png'))
}

function writePlacements() {
  const parts = parseCpl()
  const holes = parseDrills().filter((h) => h.d >= 2.0)
  const payload = {
    board: { width: BOARD_W, depth: BOARD_D, thickness: 1.6 },
    parts,
    mountingHoles: holes
  }
  fs.mkdirSync(dataDir, { recursive: true })
  fs.writeFileSync(path.join(dataDir, 'placements.json'), JSON.stringify(payload))
}

await composeTop()
writePlacements()
console.log('wrote textures and placements')
