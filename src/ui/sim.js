const CURVE = [
  [3.27, 0], [3.61, 5], [3.69, 10], [3.71, 15], [3.73, 20], [3.75, 25], [3.77, 30],
  [3.79, 35], [3.80, 40], [3.82, 45], [3.84, 50], [3.85, 55], [3.87, 60], [3.91, 65],
  [3.95, 70], [3.98, 75], [4.02, 80], [4.08, 85], [4.11, 90], [4.15, 95], [4.20, 100]
]

export function voltsForPercent(percent) {
  const p = Math.min(100, Math.max(0, percent))
  for (let i = 1; i < CURVE.length; i++) {
    const [v0, p0] = CURVE[i - 1]
    const [v1, p1] = CURVE[i]
    if (p <= p1) return v0 + (v1 - v0) * ((p - p0) / (p1 - p0))
  }
  return 4.2
}

function sampleHistory() {
  const rows = []
  for (let k = 0; k < 144; k++) {
    const total = Math.trunc(200 + 150 * Math.sin(k / 18) + 60 * Math.sin(k / 3) + 160)
    const blocked = Math.trunc(40 + 30 * Math.sin(k / 18 + 1) + 40)
    rows.push([total, blocked])
  }
  return rows
}

export function createSim() {
  const domains = [
    ['doubleclick.net', 1874],
    ['googleadservices.com', 1203],
    ['app-measurement.com', 811],
    ['graph.facebook.com', 402],
    ['ads.twitter.com', 266]
  ]
  const clients = [
    ['living-room-tv', 9120],
    ['phone', 6233],
    ['laptop.lan', 3012],
    ['192.168.1.42', 990],
    ['tablet.lan', 640]
  ]
  const groups = [
    { name: 'Default', enabled: true, comment: '' },
    { name: 'Family', enabled: true, comment: '' },
    { name: 'IoT', enabled: false, comment: '' },
    { name: 'Guests', enabled: false, comment: '' }
  ]
  const lists = [
    { address: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts', comment: 'StevenBlack', type: 'block', groups: [0], enabled: true },
    { address: 'https://big.oisd.nl/domainswild', comment: 'oisd', type: 'block', groups: [0], enabled: true },
    { address: 'https://adaway.org/hosts.txt', comment: 'AdAway', type: 'block', groups: [0], enabled: false },
    { address: 'https://someonewhocares.org/hosts/zero/hosts', comment: 'someonewhocares', type: 'block', groups: [0], enabled: true }
  ]
  const state = {
    version: 6,
    total: 48213,
    blocked: 9874,
    clients: 14,
    gravity: 187654,
    blocking: true,
    timer: null,
    timerAnchor: 0,
    history: sampleHistory(),
    domains,
    clientsList: clients,
    groups,
    lists,
    usb: false,
    percent: 78.8,
    amps: 0.18,
    temp: 46.2,
    load: 0.21,
    mem: 38,
    uptimeSec: 3 * 86400 + 4 * 3600 + 12 * 60,
    holdBatteryUntil: 0
  }

  function summary(now) {
    let timer = null
    if (!state.blocking && state.timer != null) {
      const left = state.timer - (now - state.timerAnchor)
      if (left <= 0) {
        state.blocking = true
        state.timer = null
      } else {
        timer = Math.ceil(left)
      }
    }
    return {
      total: state.total,
      blocked: state.blocked,
      percent: state.total ? (100 * state.blocked) / state.total : 0,
      clients: state.clients,
      gravity: state.gravity,
      blocking: state.blocking,
      timer
    }
  }

  function applyBattery(percent, usb) {
    state.percent = Math.min(100, Math.max(0, percent))
    state.usb = usb
    const charging = usb && state.percent < 99.2
    const full = usb && !charging && voltsForPercent(state.percent) > 4.12
    state.amps = charging ? -0.42 - (100 - state.percent) / 400 : usb ? -0.008 : 0.16 + (100 - state.percent) / 900
    return reading(charging, full)
  }

  function reading(charging, full) {
    return {
      ok: true,
      volts: voltsForPercent(state.percent) + state.amps * 0.04,
      amps: state.amps,
      percent: state.percent,
      charging,
      full,
      usb: state.usb
    }
  }

  return {
    state,
    summary,
    history() {
      return state.history.map((pair) => pair.slice())
    },
    topBlocked() {
      return state.domains.slice(0, 5).map((row) => row.slice())
    },
    topClients() {
      return state.clientsList.slice(0, 5).map((row) => row.slice())
    },
    groups() {
      return state.groups.map((group) => [group.name, group.enabled, group])
    },
    lists() {
      return state.lists.map((list) => [list.comment || list.address, list.enabled, list])
    },
    setBlocking(enabled, seconds) {
      state.blocking = enabled
      if (!enabled && seconds) {
        state.timer = seconds
        state.timerAnchor = performance.now() / 1000
      } else {
        state.timer = null
      }
    },
    toggleGroup(record) {
      record.enabled = !record.enabled
    },
    toggleList(record) {
      record.enabled = !record.enabled
    },
    updateGravity() {
      state.gravity += 1200 + Math.floor(Math.random() * 3800)
    },
    battery(now) {
      if (now >= state.holdBatteryUntil) {
        const rate = state.usb ? 0.34 : -0.11
        state.percent = Math.min(100, Math.max(0, state.percent + rate))
      }
      const charging = state.usb && state.percent < 99.2
      const full = state.usb && !charging && voltsForPercent(state.percent) > 4.12
      state.amps = charging ? -0.42 - (100 - state.percent) / 400 : state.usb ? -0.008 : 0.16
      return reading(charging, full)
    },
    setUsb(on, now) {
      state.holdBatteryUntil = now + 0.4
      return applyBattery(state.percent, on)
    },
    setPercent(percent, now) {
      state.holdBatteryUntil = now + 1.4
      return applyBattery(percent, state.usb)
    },
    system(now) {
      const seconds = Math.floor(state.uptimeSec + Math.max(0, now))
      const days = Math.floor(seconds / 86400)
      const hours = Math.floor(seconds % 86400 / 3600)
      const minutes = Math.floor(seconds % 3600 / 60)
      return {
        temp: state.temp,
        load: state.load,
        mem: state.mem,
        uptime: `${days}d ${hours}h ${minutes}m`,
        ip: '192.168.1.53',
        ssid: 'HomeWiFi',
        wifiQuality: 58,
        wifiLevel: 3,
        host: 'pihole'
      }
    },
    drift() {
      const queries = 6 + Math.floor(Math.random() * 28)
      const blocked = Math.min(queries, 1 + Math.floor(Math.random() * Math.max(2, queries * 0.45)))
      state.total += queries
      state.blocked += state.blocking ? blocked : Math.floor(blocked * 0.15)
      if (Math.random() < 0.35) state.clients = Math.min(18, Math.max(11, state.clients + (Math.random() < 0.5 ? -1 : 1)))
      if (Math.random() < 0.7) {
        const row = state.domains[Math.floor(Math.random() * state.domains.length)]
        row[1] += 1 + Math.floor(Math.random() * 8)
      }
      if (Math.random() < 0.7) {
        const row = state.clientsList[Math.floor(Math.random() * state.clientsList.length)]
        row[1] += 2 + Math.floor(Math.random() * 20)
      }
      state.domains.sort((a, b) => b[1] - a[1])
      state.clientsList.sort((a, b) => b[1] - a[1])
      const last = state.history[state.history.length - 1]
      last[0] += queries
      last[1] += blocked
      if (Math.random() < 0.08) {
        state.history.push([40 + Math.floor(Math.random() * 80), 8 + Math.floor(Math.random() * 24)])
        if (state.history.length > 144) state.history.shift()
      }
      state.temp = Math.min(58, Math.max(41, state.temp + (Math.random() - 0.48) * 0.35))
      state.load = Math.min(1.4, Math.max(0.04, state.load + (Math.random() - 0.5) * 0.04))
      state.mem = Math.min(72, Math.max(28, state.mem + (Math.random() - 0.5) * 0.6))
    }
  }
}
