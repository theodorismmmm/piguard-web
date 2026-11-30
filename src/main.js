import { createApp, ledLit } from './ui/app.js'
import { createOledDisplay } from './oled.js'
import { createViewer } from './scene/viewer.js'
import { clickSound } from './sound.js'

const KEYMAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowRight: 'right',
  Enter: 'ok',
  Backspace: 'back',
  Escape: 'back',
  KeyP: 'pwr'
}

const app = createApp()
const oled = createOledDisplay(8)
const viewport = document.getElementById('viewport')
const canvas3d = document.getElementById('scene')
const viewer = createViewer(canvas3d, oled.canvas)

const usbToggle = document.getElementById('usb-power')
const battSlider = document.getElementById('battery')
const battLabel = document.getElementById('battery-label')
const modeFront = document.getElementById('mode-front')
const modeFree = document.getElementById('mode-free')
const resetBtn = document.getElementById('reset-view')
const caseToggle = document.getElementById('show-case')
const soundToggle = document.getElementById('click-sound')

function syncBatteryUi() {
  battSlider.value = String(Math.round(app.battery.percent))
  battLabel.textContent = `${Math.round(app.battery.percent)}%`
  usbToggle.checked = !!app.battery.usb
}

usbToggle.addEventListener('change', () => {
  app.setUsb(usbToggle.checked)
  syncBatteryUi()
})

battSlider.addEventListener('input', () => {
  app.setBatteryPercent(Number(battSlider.value))
  syncBatteryUi()
})

modeFront.addEventListener('click', () => {
  viewer.setMode('front')
  modeFront.classList.add('active')
  modeFree.classList.remove('active')
})

modeFree.addEventListener('click', () => {
  viewer.setMode('free')
  modeFree.classList.add('active')
  modeFront.classList.remove('active')
})

resetBtn.addEventListener('click', () => viewer.resetView())
caseToggle.addEventListener('change', () => viewer.toggleCase(caseToggle.checked))

function fireKey(key, down) {
  if (!key) return
  if (down) {
    viewer.press(key)
    if (soundToggle.checked) clickSound()
    app.press(key)
  } else {
    viewer.release(key)
  }
}

window.addEventListener('keydown', (e) => {
  const key = KEYMAP[e.code]
  if (!key) return
  if (e.repeat && (key === 'ok' || key === 'back' || key === 'pwr' || key === 'right')) return
  e.preventDefault()
  fireKey(key, true)
})

window.addEventListener('keyup', (e) => {
  const key = KEYMAP[e.code]
  if (!key) return
  e.preventDefault()
  fireKey(key, false)
})

let activePointer = null

function onPointerDown(e) {
  const key = viewer.pick(e.clientX, e.clientY)
  if (!key) return
  e.preventDefault()
  activePointer = e.pointerId
  viewport.setPointerCapture?.(e.pointerId)
  fireKey(key, true)
}

function onPointerUp(e) {
  if (activePointer != null && e.pointerId !== activePointer) return
  activePointer = null
  viewer.releaseAll()
}

viewport.addEventListener('pointerdown', onPointerDown)
viewport.addEventListener('pointerup', onPointerUp)
viewport.addEventListener('pointercancel', onPointerUp)
viewport.addEventListener('pointerleave', onPointerUp)

document.querySelectorAll('[data-key]').forEach((el) => {
  const key = el.getAttribute('data-key')
  const down = (e) => {
    e.preventDefault()
    fireKey(key, true)
  }
  const up = (e) => {
    e.preventDefault()
    fireKey(key, false)
  }
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointerleave', up)
  el.addEventListener('pointercancel', up)
})

let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  app.tick()
  const canvas = app.render()
  if (!app.powered || !app.screenOn) {
    oled.blank()
    viewer.setScreenPower(false)
  } else {
    oled.paint(canvas.pixels, app.brightness)
    viewer.setScreenPower(true)
  }
  viewer.updateTexture()
  const modes = app.ledModes()
  const t = app.now()
  viewer.setLeds(ledLit(modes.green, t), ledLit(modes.red, t))
  viewer.animateButtons(dt)
  viewer.render()
  requestAnimationFrame(frame)
}

syncBatteryUi()
viewer.resize()
requestAnimationFrame(frame)
