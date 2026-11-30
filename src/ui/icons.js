const BOLT = ['..##', '.##.', '##..', '####', '..##', '.##.', '##..']

export const Icons = {
  battery(c, x, y, percent, charging, color = 1) {
    c.rect(x, y, x + 15, y + 6, color)
    c.fillRect(x + 16, y + 2, x + 17, y + 4, color)
    if (percent != null) {
      const width = Math.round(12 * Math.min(100, Math.max(0, percent)) / 100)
      if (width > 0) c.fillRect(x + 2, y + 2, x + 1 + width, y + 4, color)
    }
    if (charging) this.bolt(c, x - 6, y - 1, color)
  },

  bolt(c, x, y, color = 1) {
    BOLT.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        if (row[dx] === '#') c.set(x + dx, y + dy, color)
      }
    })
  },

  wifi(c, x, y, level, color = 1) {
    if (level == null) {
      c.line(x, y + 1, x + 6, y + 7, color)
      c.line(x, y + 7, x + 6, y + 1, color)
      return
    }
    for (let i = 0; i < 4; i++) {
      if (i < level) c.fillRect(x + i * 2, y + 6 - i * 2, x + i * 2 + 1, y + 7, color)
      else c.set(x + i * 2, y + 7, color)
    }
  },

  shield(c, x, y, on = true, color = 1) {
    const points = [[x + 5, y], [x + 10, y + 2], [x + 10, y + 6], [x + 5, y + 11], [x, y + 6], [x, y + 2]]
    c.polygon(points, { fill: on ? color : null, outline: color })
    if (on) c.polyline([[x + 2, y + 5], [x + 4, y + 7], [x + 8, y + 3]], 1 - color)
    else c.line(x + 2, y + 3, x + 8, y + 8, color)
  },

  dashboard(c, x, y, color = 1) {
    for (let deg = 0; deg <= 180; deg += 15) {
      const rad = deg * Math.PI / 180
      c.set(x + 5.5 - 5.5 * Math.cos(rad), y + 7 - 5.5 * Math.sin(rad), color)
    }
    c.line(x + 6, y + 7, x + 9, y + 3, color)
  },

  chart(c, x, y, color = 1) {
    ;[4, 8, 6, 11].forEach((h, i) => c.fillRect(x + i * 3, y + 11 - h, x + i * 3 + 1, y + 11, color))
  },

  gear(c, x, y, color = 1) {
    c.ellipse(x + 2, y + 2, x + 9, y + 9, { outline: color })
    c.fillRect(x + 4, y + 4, x + 7, y + 7, color)
    for (let deg = 0; deg < 360; deg += 45) {
      const rad = deg * Math.PI / 180
      c.set(x + 5.5 + 5 * Math.cos(rad), y + 5.5 + 5 * Math.sin(rad), color)
    }
  },

  chip(c, x, y, color = 1) {
    c.rect(x + 2, y + 2, x + 9, y + 9, color)
    c.fillRect(x + 4, y + 4, x + 7, y + 7, color)
    for (const i of [3, 6, 8]) {
      c.set(x + i, y, color)
      c.set(x + i, y + 11, color)
      c.set(x, y + i, color)
      c.set(x + 11, y + i, color)
    }
  },

  forMenu(name) {
    return {
      Dashboard: 'dashboard',
      Usage: 'chart',
      Blocking: 'shield',
      Settings: 'gear',
      System: 'chip'
    }[name]
  }
}
