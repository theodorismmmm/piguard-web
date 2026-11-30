export class Canvas {
  constructor(width = 128, height = 64) {
    this.width = width
    this.height = height
    this.pixels = new Uint8Array(width * height)
  }

  clear() {
    this.pixels.fill(0)
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0
    return this.pixels[y * this.width + x]
  }

  set(x, y, color = 1) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    this.pixels[y * this.width + x] = color
  }

  line(x0, y0, x1, y1, color = 1) {
    x0 = Math.round(x0)
    y0 = Math.round(y0)
    x1 = Math.round(x1)
    y1 = Math.round(y1)
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    for (;;) {
      this.set(x0, y0, color)
      if (x0 === x1 && y0 === y1) break
      const e2 = 2 * err
      if (e2 >= dy) {
        err += dy
        x0 += sx
      }
      if (e2 <= dx) {
        err += dx
        y0 += sy
      }
    }
  }

  polyline(points, color = 1) {
    for (let i = 1; i < points.length; i++) {
      this.line(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], color)
    }
  }

  rect(x0, y0, x1, y1, color = 1) {
    this.line(x0, y0, x1, y0, color)
    this.line(x0, y1, x1, y1, color)
    this.line(x0, y0, x0, y1, color)
    this.line(x1, y0, x1, y1, color)
  }

  fillRect(x0, y0, x1, y1, color = 1) {
    if (x0 > x1) [x0, x1] = [x1, x0]
    if (y0 > y1) [y0, y1] = [y1, y0]
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) this.set(x, y, color)
    }
  }

  roundRect(x0, y0, x1, y1, { fill = null, outline = null, radius = 2 } = {}) {
    const corner = (x, y) => {
      const dx = Math.max(x0 + radius - x, x - (x1 - radius), 0)
      const dy = Math.max(y0 + radius - y, y - (y1 - radius), 0)
      return dx * dx + dy * dy <= radius * radius + 1
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!corner(x, y)) continue
        const edge = !corner(x - 1, y) || !corner(x + 1, y) || !corner(x, y - 1) || !corner(x, y + 1) ||
          x === x0 || x === x1 || y === y0 || y === y1
        if (outline != null && edge) this.set(x, y, outline)
        else if (fill != null) this.set(x, y, fill)
      }
    }
  }

  polygon(points, { fill = null, outline = null } = {}) {
    if (fill != null) {
      let yMin = Infinity
      let yMax = -Infinity
      for (const p of points) {
        if (p[1] < yMin) yMin = p[1]
        if (p[1] > yMax) yMax = p[1]
      }
      for (let y = Math.floor(yMin); y <= Math.ceil(yMax); y++) {
        const cy = y + 0.5
        const xs = []
        for (let i = 0; i < points.length; i++) {
          const [ax, ay] = points[i]
          const [bx, by] = points[(i + 1) % points.length]
          if ((ay <= cy) === (by <= cy)) continue
          xs.push(ax + (cy - ay) * (bx - ax) / (by - ay))
        }
        xs.sort((a, b) => a - b)
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const a = xs[i]
          const b = xs[i + 1]
          const from = Math.round(a)
          const to = Math.round(b - 0.01)
          for (let x = from; x <= to; x++) this.set(x, y, fill)
        }
      }
    }
    if (outline != null) this.polyline(points.concat([points[0]]), outline)
  }

  ellipse(x0, y0, x1, y1, { fill = null, outline = null } = {}) {
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const rx = (x1 - x0) / 2 + 0.5
    const ry = (y1 - y0) / 2 + 0.5
    const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!inside(x, y)) continue
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)
        if (outline != null && edge) this.set(x, y, outline)
        else if (fill != null) this.set(x, y, fill)
      }
    }
  }

  text(x, y, string, font, color = 1) {
    const value = String(string)
    for (let i = 0; i < value.length; i++) {
      const ox = x + i * font.advance
      font.eachPixel(value[i], (px, py) => this.set(ox + px, y + py, color))
    }
  }

  textRight(right, y, string, font, color = 1) {
    this.text(right - font.textWidth(string) + 1, y, string, font, color)
  }

  textCenter(center, y, string, font, color = 1) {
    this.text(center - Math.floor(font.textWidth(string) / 2), y, string, font, color)
  }
}
