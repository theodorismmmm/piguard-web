import { FONT_BOLD, FONT_LARGE, FONT_MEDIUM, FONT_SMALL } from './font.js'
import { clock, fit, grouped, human } from './format.js'
import { Icons } from './icons.js'
import { MENU_VISIBLE } from './menu.js'

const Header = {
  draw(c, title, app) {
    c.fillRect(0, 0, 127, 10, 1)
    c.text(2, 1, title, FONT_BOLD, 0)
    const battery = app.battery
    const percent = battery.ok ? battery.percent : null
    Icons.battery(c, 108, 2, percent, battery.charging || battery.full, 0)
    Icons.wifi(c, 94, 1, app.system.wifiLevel, 0)
    if (app.summary && !app.summary.blocking) c.text(79, 2, 'OFF', FONT_SMALL, 0)
  },

  pageDots(c, x, y, count, current) {
    for (let k = 0; k < count; k++) {
      c.ellipse(x + k * 5, y, x + k * 5 + 2, y + 2, { fill: k === current ? 1 : 0, outline: 1 })
    }
  }
}

function fixed(n, digits) {
  return Number(n).toFixed(digits)
}

export const Screens = {
  header: Header,

  splash(c, t = 99) {
    const s = 3
    const shield = [
      [8 + 5 * s, 9],
      [8 + 10 * s, 9 + 2 * s],
      [8 + 10 * s, 9 + 6 * s],
      [8 + 5 * s, 9 + 11 * s],
      [8, 9 + 6 * s],
      [8, 9 + 2 * s]
    ]
    c.polygon(shield, { fill: 1, outline: 1 })
    if (t < 0.42) return
    const tick = [[8 + 2 * s, 9 + 5 * s], [8 + 4 * s, 9 + 7 * s], [8 + 8 * s, 9 + 3 * s]]
    for (const d of [-1, 0, 1]) c.polyline(tick.map(([x, y]) => [x, y + d]), 0)
    if (t < 0.84) return
    c.text(48, 4, 'PiHole', FONT_LARGE, 1)
    if (t < 1.2) return
    c.text(48, 25, 'Guard', FONT_LARGE, 1)
    if (t < 1.52) return
    c.textCenter(64, 55, 'by theodorismmmm', FONT_SMALL, 1)
  },

  confirm(c, question, selected) {
    c.roundRect(6, 12, 121, 60, { fill: 0, outline: 1, radius: 4 })
    c.textCenter(64, 18, question, FONT_MEDIUM, 1)
    ;['Yes', 'No'].forEach((label, k) => {
      const x = 22 + k * 50
      const chosen = k === selected
      if (chosen) c.roundRect(x - 2, 37, x + 34, 51, { fill: 1, radius: 3 })
      c.textCenter(x + 16, 40, label, FONT_MEDIUM, chosen ? 0 : 1)
    })
  },

  toast(c, message) {
    const width = Math.min(124, FONT_MEDIUM.textWidth(message) + 10)
    const half = Math.floor(width / 2)
    c.roundRect(64 - half, 24, 64 + half, 40, { fill: 0, outline: 1, radius: 4 })
    c.textCenter(64, 27, message, FONT_MEDIUM, 1)
  },

  busy(c, label, now) {
    const spinner = '|/-\\'
    this.toast(c, `${label} ${spinner[Math.floor(now * 4) % 4]}`)
  },

  menu(c, menu, app) {
    Header.draw(c, menu.title, app)
    const rowH = 13
    for (const [item, index] of menu.visibleItems()) {
      const row = index - menu.top
      const y = 12 + row * rowH
      const selected = index === menu.selected
      const color = selected ? 0 : 1
      if (selected) c.roundRect(0, y, 123, y + rowH - 1, { fill: 1, radius: 3 })
      let x = 3
      if (menu.icons) {
        const icon = Icons.forMenu(item.label)
        if (icon) {
          if (icon === 'shield') Icons.shield(c, 3, y, true, color)
          else Icons[icon](c, 3, y, color)
          x = 19
        }
      }
      c.text(x, y + 2, item.label, FONT_MEDIUM, color)
      let value = item.value ? item.value() : (item.action ? '>' : '')
      if (menu.icons) value = '>'
      if (value) c.textRight(121, y + 2, value, FONT_MEDIUM, color)
    }
    if (menu.scrolls()) {
      const total = menu.items.length
      const height = Math.max(6, Math.floor(52 * MENU_VISIBLE / total))
      const y = 12 + Math.floor((52 - height) * menu.top / Math.max(1, total - MENU_VISIBLE))
      c.line(126, 12, 126, 63)
      c.fillRect(125, y, 127, y + height)
    }
  },

  dashboard: {
    pages: 1,
    draw(c, app) {
      Header.draw(c, 'Dashboard', app)
      const s = app.summary
      if (!s) {
        c.text(4, 28, app.error || 'Connecting...', FONT_MEDIUM, 1)
        return
      }
      Icons.shield(c, 2, 14, s.blocking, 1)
      const big = s.blocked < 100000 ? grouped(s.blocked) : human(s.blocked)
      c.text(16, 10, big, FONT_LARGE, 1)
      c.text(18 + FONT_LARGE.textWidth(big), 19, 'blocked', FONT_SMALL, 1)
      const percent = Number(s.percent)
      c.rect(2, 30, 89, 36, 1)
      c.fillRect(2, 30, 2 + Math.trunc(87 * Math.min(percent, 100) / 100), 36, 1)
      c.textRight(127, 29, `${percent.toFixed(1)}%`, FONT_MEDIUM, 1)
      c.text(2, 42, `Queries ${human(s.total)}`, FONT_SMALL, 1)
      c.textRight(127, 42, `Clients ${s.clients}`, FONT_SMALL, 1)
      c.text(2, 53, statusLine(s), FONT_SMALL, 1)
      c.textRight(127, 53, `Lists ${human(s.gravity)}`, FONT_SMALL, 1)
    },
    ok(app) {
      app.open('Blocking')
    }
  },

  usage: {
    pages: 3,
    titles: ['Queries 24h', 'Top blocked', 'Top clients'],
    draw(c, app, page) {
      Header.draw(c, this.titles[page], app)
      Header.pageDots(c, 58, 60, this.pages, page)
      if (page === 0) graph(c, app.history)
      else topList(c, page === 1 ? app.topBlocked : app.topClients)
    },
    ok() {}
  },

  system: {
    pages: 3,
    draw(c, app, page) {
      if (page === 0) network(c, app)
      else if (page === 1) health(c, app)
      else batteryPage(c, app)
      Header.pageDots(c, 112, 57, this.pages, page)
    },
    ok(app) {
      if (app.subpage === 1) app.powerAction('reboot')
      if (app.subpage === 2) app.powerAction('poweroff')
    }
  }
}

function statusLine(s) {
  if (s.blocking) return 'Blocking ON'
  if (s.timer) return `PAUSED ${clock(s.timer)}`
  return 'Blocking OFF'
}

function graph(c, history) {
  const slots = history.slice(-120)
  if (!slots.length) {
    c.text(4, 28, 'no data yet', FONT_MEDIUM, 1)
    return
  }
  const bars = []
  for (let i = 0; i < slots.length; i += 2) {
    const pair = slots.slice(i, i + 2)
    bars.push([
      pair.reduce((sum, slot) => sum + slot[0], 0),
      pair.reduce((sum, slot) => sum + slot[1], 0)
    ])
  }
  const shown = bars.slice(-62)
  let peak = 1
  for (const bar of shown) peak = Math.max(peak, bar[0])
  shown.forEach(([total, blocked], k) => {
    const x = 2 + k * 2
    const totalH = Math.floor(44 * total / peak)
    const blockedH = Math.floor(44 * blocked / peak)
    if (totalH > 0) c.line(x, 57 - totalH, x, 57, 1)
    if (blockedH > 0) c.line(x + 1, 57 - blockedH, x + 1, 57, 1)
  })
  c.line(0, 58, 127, 58, 1)
  const label = `peak ${human(peak)}/20min`
  c.fillRect(0, 12, FONT_SMALL.textWidth(label) + 3, 20, 0)
  c.text(2, 13, label, FONT_SMALL, 1)
}

function topList(c, rows) {
  if (!rows.length) {
    c.text(4, 28, 'no data', FONT_MEDIUM, 1)
    return
  }
  let peak = 1
  for (const row of rows) peak = Math.max(peak, row[1])
  rows.slice(0, 4).forEach(([name, count], k) => {
    const y = 12 + k * 12
    const amount = human(count)
    const room = 124 - FONT_SMALL.textWidth(amount) - 6
    c.text(2, y, fit(name, FONT_SMALL, room), FONT_SMALL, 1)
    c.textRight(127, y, amount, FONT_SMALL, 1)
    c.line(2, y + 9, 2 + Math.floor(123 * count / peak), y + 9, 1)
  })
}

function network(c, app) {
  const info = app.system
  Header.draw(c, 'Network', app)
  c.text(2, 13, `IP  ${info.ip || '--'}`, FONT_MEDIUM, 1)
  c.text(2, 26, `WiFi ${String(info.ssid || '').slice(0, 15)}`, FONT_MEDIUM, 1)
  c.text(2, 39, `Signal ${info.wifiQuality ?? '--'}/70  ${String(info.host || '').slice(0, 9)}`, FONT_SMALL, 1)
  const status = `API v${app.piholeVersion || '?'}  ${app.error || 'connected'}`
  c.text(2, 50, status.slice(0, 21), FONT_SMALL, 1)
}

function health(c, app) {
  const info = app.system
  Header.draw(c, 'Health', app)
  c.text(2, 13, info.temp != null ? `CPU ${fixed(info.temp, 1)}°C` : 'CPU --', FONT_MEDIUM, 1)
  if (info.load != null) c.text(76, 14, `Load ${fixed(info.load, 2)}`, FONT_SMALL, 1)
  c.text(2, 26, info.mem != null ? `RAM ${Math.round(info.mem)}%` : 'RAM --', FONT_MEDIUM, 1)
  c.text(2, 39, `Up ${info.uptime || '--'}`, FONT_MEDIUM, 1)
  c.text(2, 53, 'OK = reboot', FONT_SMALL, 1)
}

function batteryPage(c, app) {
  const b = app.battery
  Header.draw(c, 'Battery', app)
  if (b.ok) {
    c.rect(4, 15, 54, 39, 1)
    c.rect(5, 16, 53, 38, 1)
    c.fillRect(55, 22, 58, 32, 1)
    const width = Math.trunc(45 * b.percent / 100)
    if (width > 0) c.fillRect(7, 18, 7 + width, 36, 1)
    c.text(64, 14, `${Math.round(b.percent)}%`, FONT_LARGE, 1)
    const milliamps = Math.round(b.amps * 1000)
    const sign = milliamps >= 0 ? '+' : ''
    c.text(2, 42, `${fixed(b.volts, 2)} V  ${sign}${milliamps} mA`, FONT_MEDIUM, 1)
    c.text(2, 54, batteryState(b), FONT_SMALL, 1)
  } else {
    c.text(2, 24, 'INA219 not found', FONT_MEDIUM, 1)
  }
  c.text(64, 54, 'OK = off', FONT_SMALL, 1)
}

function batteryState(b) {
  if (b.full) return 'Full'
  if (b.charging) return 'Charging'
  return b.usb ? 'USB power' : 'On battery'
}
