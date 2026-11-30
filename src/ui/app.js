import { Canvas } from './canvas.js'
import { Menu } from './menu.js'
import { Screens } from './screens.js'
import { createSim } from './sim.js'
import { duration } from './format.js'

const SPLASH_SECONDS = 2.8
const LOW_BATTERY_GRACE = 60
const TIMEOUTS = [15, 30, 60, 300, 0]
const BRIGHTNESS = [10, 60, 130, 200, 255]
const LOW_PCT = 5

export function createApp() {
  const sim = createSim()
  const canvas = new Canvas()
  const bootAt = () => performance.now() / 1000
  const app = {
    sim,
    canvas,
    summary: null,
    history: [],
    topBlocked: [],
    topClients: [],
    system: {},
    battery: { ok: true, volts: 3.96, amps: 0.18, percent: 78.8, charging: false, full: false, usb: false },
    error: null,
    toast: null,
    toastUntil: 0,
    busy: null,
    confirm: null,
    screenOn: true,
    powered: true,
    stack: [],
    subpage: 0,
    live: true,
    piholeVersion: 6,
    timeoutIndex: 2,
    brightIndex: 3,
    brightness: 200,
    lastInput: 0,
    splashUntil: 0,
    splashT0: 0,
    lowSince: null,
    shutdownAt: null,
    pending: null,
    now() {
      return performance.now() / 1000
    }
  }

  function flash(message, seconds = 2) {
    app.toast = message
    app.toastUntil = app.now() + seconds
  }

  function poll() {
    app.summary = sim.summary(app.now())
    app.error = null
    const top = app.stack[app.stack.length - 1]
    if (top === Screens.usage) {
      app.history = sim.history()
      app.topBlocked = sim.topBlocked()
      app.topClients = sim.topClients()
    }
    app.system = sim.system(app.now() - app.splashT0)
  }

  function inBackground(label, done, fn) {
    app.busy = label
    window.setTimeout(() => {
      try {
        fn()
        flash(done)
      } catch {
        flash('Failed: Error')
      }
      app.busy = null
      if (app.live) poll()
    }, 1100)
  }

  function ask(question, onYes) {
    app.confirm = { question, selected: 1, onYes }
  }

  function pushPage(page) {
    app.stack.push(page)
    app.subpage = 0
    if (app.live) poll()
  }

  function open(name) {
    if (name === 'Dashboard') pushPage(Screens.dashboard)
    else if (name === 'Usage') pushPage(Screens.usage)
    else if (name === 'System') pushPage(Screens.system)
    else if (name === 'Blocking') app.stack.push(blockingMenu())
    else if (name === 'Settings') app.stack.push(settingsMenu())
  }

  function pause(seconds, done) {
    inBackground('Pausing', done, () => sim.setBlocking(false, seconds))
  }

  function blockingMenu() {
    const menu = new Menu('Ad blocking')
    menu.item('Enable blocking', null, () => inBackground('Enabling', 'Blocking ON', () => sim.setBlocking(true)))
    menu.item('Disable', null, () => ask('Disable blocking?', () => inBackground('Disabling', 'Blocking OFF', () => sim.setBlocking(false))))
    menu.item('Pause 30 s', null, () => pause(30, 'Paused 30 s'))
    menu.item('Pause 5 min', null, () => pause(300, 'Paused 5 min'))
    menu.item('Pause 1 hour', null, () => pause(3600, 'Paused 1 h'))
    return menu
  }

  function cycleBrightness() {
    app.brightIndex = (app.brightIndex + 1) % BRIGHTNESS.length
    app.brightness = BRIGHTNESS[app.brightIndex]
  }

  function cycleTimeout() {
    app.timeoutIndex = (app.timeoutIndex + 1) % TIMEOUTS.length
  }

  function toggleMenu(title, rows, toggler) {
    if (!rows.length) {
      flash('Needs Pi-hole v6')
      return
    }
    const menu = new Menu(title)
    for (const [label, enabled, record] of rows) {
      menu.item(String(label).slice(0, 16), () => (record.enabled ? 'ON' : 'off'), () => {
        inBackground('Saving', 'Saved', () => {
          toggler(record)
          const top = app.stack[app.stack.length - 1]
          if (top instanceof Menu && top.title === title) app.stack.pop()
        })
      })
    }
    app.stack.push(menu)
  }

  function settingsMenu() {
    const menu = new Menu('Settings')
    menu.item('Update gravity', null, () => ask('Update blocklists?', () => inBackground('Updating gravity', 'Gravity updated', () => sim.updateGravity())))
    menu.item('Groups', null, () => toggleMenu('Groups', sim.groups(), (record) => sim.toggleGroup(record)))
    menu.item('Blocklists', null, () => toggleMenu('Blocklists', sim.lists(), (record) => sim.toggleList(record)))
    menu.item('Brightness', () => `${app.brightIndex + 1}/${BRIGHTNESS.length}`, () => cycleBrightness())
    menu.item('Screen timeout', () => duration(TIMEOUTS[app.timeoutIndex]), () => cycleTimeout())
    menu.item('Sleep screen', null, () => sleepScreen())
    return menu
  }

  function buildMain() {
    const menu = new Menu('PiHoleGuard', { icons: true })
    for (const name of ['Dashboard', 'Usage', 'Blocking', 'Settings', 'System']) {
      menu.item(name, null, () => open(name))
    }
    return menu
  }

  function sleepScreen() {
    app.screenOn = false
  }

  function wake() {
    app.screenOn = true
  }

  function powerOff() {
    app.powered = false
    app.screenOn = false
    app.confirm = null
    app.busy = null
    app.toast = null
    app.pending = null
    app.shutdownAt = null
  }

  function boot() {
    app.powered = true
    app.screenOn = true
    app.confirm = null
    app.busy = null
    app.toast = null
    app.pending = null
    app.subpage = 0
    app.stack = [buildMain()]
    app.splashT0 = app.now()
    app.splashUntil = app.splashT0 + SPLASH_SECONDS
    app.lastInput = app.now()
    app.lowSince = null
    poll()
  }

  function powerAction(action) {
    const question = action === 'reboot' ? 'Reboot now?' : 'Shut down now?'
    ask(question, () => {
      flash(action === 'reboot' ? 'Rebooting..' : 'Bye!', 5)
      app.pending = { action, at: app.now() + 1.15 }
    })
  }

  function confirmKey(key) {
    if (key === 'up' || key === 'down' || key === 'right') app.confirm.selected ^= 1
    else if (key === 'back') app.confirm = null
    else if (key === 'ok') {
      const chosen = app.confirm
      app.confirm = null
      if (chosen.selected === 0) chosen.onYes()
    }
  }

  function menuKey(menu, key) {
    if (key === 'up') menu.up()
    else if (key === 'down') menu.down()
    else if (key === 'ok' || key === 'right') menu.current.action?.()
    else if (key === 'back' && app.stack.length > 1) app.stack.pop()
  }

  function pageKey(page, key) {
    if (key === 'right' || key === 'down') app.subpage = (app.subpage + 1) % page.pages
    else if (key === 'up') app.subpage = (app.subpage - 1 + page.pages) % page.pages
    else if (key === 'back') app.stack.pop()
    else if (key === 'ok') page.ok(app)
  }

  function press(key) {
    if (!app.powered) {
      if (key === 'ok' || key === 'pwr') boot()
      return
    }
    if (app.now() < app.splashUntil) return
    app.lastInput = app.now()
    if (!app.screenOn) {
      wake()
      return
    }
    if (key === 'pwr') {
      ask('Shut down now?', () => {
        flash('Bye!', 5)
        app.pending = { action: 'poweroff', at: app.now() + 1.15 }
      })
      return
    }
    if (app.confirm) {
      confirmKey(key)
      return
    }
    const top = app.stack[app.stack.length - 1]
    if (top instanceof Menu) menuKey(top, key)
    else pageKey(top, key)
  }

  function ledModes() {
    if (!app.powered) return { green: 'off', red: 'off' }
    let green = 'off'
    if (app.summary) green = app.summary.blocking ? 'on' : 'pulse'
    const warning = app.battery.ok && !app.battery.usb && app.battery.percent <= LOW_PCT + 10
    let red = 'off'
    if (app.battery.charging) red = 'on'
    else if (warning) red = 'blip'
    return { green, red }
  }

  function housekeeping() {
    const now = app.now()
    if (!app.powered) return
    const timeout = TIMEOUTS[app.timeoutIndex]
    if (app.screenOn && timeout > 0 && now - app.lastInput > timeout && !app.busy && now >= app.splashUntil) sleepScreen()
    const low = app.battery.ok && !app.battery.usb && (app.battery.percent <= LOW_PCT || app.battery.volts < 3.45)
    if (!low) app.lowSince = null
    else {
      if (app.lowSince == null) app.lowSince = now
      if (now - app.lowSince > LOW_BATTERY_GRACE && now > (app.shutdownAt || 0)) {
        flash('Battery empty', 30)
        wake()
        app.lowSince = now + 3600
        app.shutdownAt = now + 3
      }
    }
    if (app.shutdownAt && now >= app.shutdownAt) {
      app.shutdownAt = null
      powerOff()
    }
    if (app.pending && now >= app.pending.at) {
      const action = app.pending.action
      app.pending = null
      if (action === 'reboot') boot()
      else powerOff()
    }
  }

  function render() {
    canvas.clear()
    if (!app.powered || !app.screenOn) return canvas
    const now = app.now()
    if (now < app.splashUntil) {
      Screens.splash(canvas, now - app.splashT0)
      return canvas
    }
    const top = app.stack[app.stack.length - 1]
    if (top instanceof Menu) Screens.menu(canvas, top, app)
    else top.draw(canvas, app, app.subpage)
    if (app.confirm) Screens.confirm(canvas, app.confirm.question, app.confirm.selected)
    else if (app.busy) Screens.busy(canvas, app.busy, now)
    else if (now < app.toastUntil) Screens.toast(canvas, app.toast)
    return canvas
  }

  let driftAt = 0
  function tick() {
    const now = app.now()
    if (app.powered && now - driftAt > 1) {
      driftAt = now
      sim.drift()
      app.battery = sim.battery(now)
      poll()
    }
    housekeeping()
  }

  app.flash = flash
  app.open = open
  app.powerAction = powerAction
  app.press = press
  app.render = render
  app.tick = tick
  app.ledModes = ledModes
  app.poll = poll
  app.boot = boot
  app.powerOff = powerOff
  app.setUsb = (on) => {
    app.battery = sim.setUsb(on, app.now())
    app.system = sim.system(app.now())
  }
  app.setBatteryPercent = (percent) => {
    app.battery = sim.setPercent(percent, app.now())
  }

  const start = bootAt()
  app.lastInput = start
  app.splashT0 = start
  app.splashUntil = start + SPLASH_SECONDS
  app.stack = [buildMain()]
  app.summary = sim.summary(start)
  app.history = sim.history()
  app.topBlocked = sim.topBlocked()
  app.topClients = sim.topClients()
  app.system = sim.system(0)
  app.battery = sim.setPercent(78.8, start)
  return app
}

export function ledLit(mode, now) {
  const patterns = {
    on: [1, 0],
    off: [0, 1],
    pulse: [0.2, 0.8],
    blip: [0.1, 1.9]
  }
  const [on, off] = patterns[mode] || patterns.off
  const period = on + off
  if (period <= 0) return false
  return (now % period) < on
}
