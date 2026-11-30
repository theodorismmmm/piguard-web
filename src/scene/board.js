import * as THREE from 'three'

const BOARD_W = 120
const BOARD_D = 35
const BOARD_H = 1.6

const PARTS = {
  header: { x: 8.38, y: 4.83 },
  oled: { x: 32.5, y: 15.2 },
  pwr: { x: 52.25, y: 8.25, key: 'pwr' },
  up: { x: 72.25, y: 6.75, key: 'up' },
  down: { x: 72.25, y: 23.75, key: 'down' },
  back: { x: 62.25, y: 15.25, key: 'back' },
  right: { x: 82.25, y: 15.25, key: 'right' },
  ok: { x: 72.25, y: 15.25, key: 'ok' },
  ledGreen: { x: 66.73, y: 8.8 },
  ledRed: { x: 83.73, y: 8.5 },
  usb: { x: 116.92, y: 17.5 },
  jst: { x: 92.0, y: 28.6 },
  slide: { x: 105.0, y: 2.6 },
  holes: [
    [3.5, 3.5], [61.5, 3.5], [3.5, 26.5], [61.5, 26.5], [67.5, 3.5], [67.5, 31.5]
  ],
  smd: [
    [106, 18.5, 5, 4, 1.2],
    [103.8, 28.9, 5, 4, 1.1],
    [109.5, 28, 3, 3, 1],
    [105, 8.5, 3, 2.5, 1],
    [109.86, 32.38, 3, 3, 1],
    [97.5, 23.5, 5, 5, 2],
    [102, 13, 2, 1.2, 0.8],
    [97, 19.5, 2, 1.2, 0.8],
    [111, 18, 2, 1.2, 0.8],
    [111, 13, 2, 1.2, 0.8],
    [111, 22.3, 2, 1.2, 0.8],
    [104, 23.3, 2, 1.2, 0.8],
    [98.5, 13, 2, 1.2, 0.8],
    [106, 13, 2, 1.2, 0.8],
    [30, 16, 6, 6, 5],
    [38, 16, 2, 1.2, 0.8]
  ]
}

function toLocal(x, y) {
  return [x - BOARD_W / 2, BOARD_D / 2 - y]
}

function roundedRectShape(w, d, r) {
  const shape = new THREE.Shape()
  const hw = w / 2
  const hd = d / 2
  shape.moveTo(-hw + r, -hd)
  shape.lineTo(hw - r, -hd)
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r)
  shape.lineTo(hw, hd - r)
  shape.quadraticCurveTo(hw, hd, hw - r, hd)
  shape.lineTo(-hw + r, hd)
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r)
  shape.lineTo(-hw, -hd + r)
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd)
  return shape
}

function makeMaterial(color, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15, ...extras })
}

export function createBoard(oledTexture) {
  const root = new THREE.Group()
  const buttons = {}
  const leds = {}

  const boardGeo = new THREE.ExtrudeGeometry(roundedRectShape(BOARD_W, BOARD_D, 2.5), {
    depth: BOARD_H,
    bevelEnabled: false
  })
  boardGeo.rotateX(-Math.PI / 2)
  boardGeo.translate(0, BOARD_H / 2, 0)
  const boardMat = makeMaterial(0x1a6b3c, { roughness: 0.7, metalness: 0.05 })
  const board = new THREE.Mesh(boardGeo, boardMat)
  board.receiveShadow = true
  board.castShadow = true
  root.add(board)

  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_W - 1, 0.2, BOARD_D - 1),
    makeMaterial(0xc9a84a, { metalness: 0.7, roughness: 0.35 })
  )
  edge.position.y = 0.08
  root.add(edge)

  for (const [hx, hy] of PARTS.holes) {
    const [lx, lz] = toLocal(hx, hy)
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, BOARD_H + 0.2, 20),
      makeMaterial(0x0a0f0c)
    )
    hole.position.set(lx, BOARD_H / 2, lz)
    root.add(hole)
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.7, 0.12, 20),
      makeMaterial(0xd4af37, { metalness: 0.85, roughness: 0.25 })
    )
    ring.position.set(lx, BOARD_H + 0.05, lz)
    root.add(ring)
  }

  const [hx, hz] = toLocal(PARTS.header.x + 25.4, PARTS.header.y)
  const headerBase = new THREE.Mesh(
    new THREE.BoxGeometry(51, 2.2, 5),
    makeMaterial(0x1a1a1a)
  )
  headerBase.position.set(hx - 8, BOARD_H + 1.1, hz)
  headerBase.castShadow = true
  root.add(headerBase)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 20; col++) {
      const pin = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 8.5, 0.6),
        makeMaterial(0xc0c0c0, { metalness: 0.9, roughness: 0.2 })
      )
      const [px] = toLocal(PARTS.header.x + col * 2.54, PARTS.header.y)
      pin.position.set(px, BOARD_H / 2 - 3.5, hz + (row === 0 ? -1.27 : 1.27))
      root.add(pin)
    }
  }

  const oledGroup = new THREE.Group()
  const [ox, oz] = toLocal(PARTS.oled.x, PARTS.oled.y)
  oledGroup.position.set(ox, BOARD_H + 0.05, oz)

  const oledPcb = new THREE.Mesh(
    new THREE.BoxGeometry(35.4, 1.2, 33.5),
    makeMaterial(0x0d2a6b)
  )
  oledPcb.position.y = 2.6
  oledPcb.castShadow = true
  oledGroup.add(oledPcb)

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(34.5, 1.6, 23),
    makeMaterial(0x050505, { roughness: 0.25 })
  )
  glass.position.y = 3.9
  oledGroup.add(glass)

  const screenMat = new THREE.MeshBasicMaterial({
    map: oledTexture,
    transparent: true,
    toneMapped: false
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(29.42, 14.7), screenMat)
  screen.rotation.x = -Math.PI / 2
  screen.position.set(0, 5.35, -0.9)
  oledGroup.add(screen)

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(30.2, 15.4),
    new THREE.MeshBasicMaterial({
      color: 0x9fd4ff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  )
  glow.rotation.x = -Math.PI / 2
  glow.position.set(0, 5.4, -0.9)
  oledGroup.add(glow)
  root.add(oledGroup)

  function addButton(id, x, y, isPwr = false) {
    const [lx, lz] = toLocal(x, y)
    const group = new THREE.Group()
    group.position.set(lx, BOARD_H, lz)
    group.userData.key = id
    group.userData.baseY = BOARD_H
    group.userData.press = 0

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(6, 3.2, 6),
      makeMaterial(0x2a2a2a, { metalness: 0.4, roughness: 0.4 })
    )
    body.position.y = 1.6
    body.castShadow = true
    body.userData.key = id
    group.add(body)

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(isPwr ? 1.5 : 1.8, isPwr ? 1.5 : 1.8, 1.4, 20),
      makeMaterial(isPwr ? 0xc62828 : 0xd8d8d8)
    )
    stem.position.y = 3.5
    stem.userData.key = id
    group.add(stem)

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(8, 6, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    )
    hit.position.y = 2
    hit.userData.key = id
    group.add(hit)

    root.add(group)
    buttons[id] = group
  }

  addButton('pwr', PARTS.pwr.x, PARTS.pwr.y, true)
  addButton('up', PARTS.up.x, PARTS.up.y)
  addButton('down', PARTS.down.x, PARTS.down.y)
  addButton('back', PARTS.back.x, PARTS.back.y)
  addButton('right', PARTS.right.x, PARTS.right.y)
  addButton('ok', PARTS.ok.x, PARTS.ok.y)

  function addLed(name, x, y, color) {
    const [lx, lz] = toLocal(x, y)
    const group = new THREE.Group()
    group.position.set(lx, BOARD_H, lz)
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.4, 16),
      makeMaterial(0x222222)
    )
    base.position.y = 0.2
    group.add(base)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0.85,
        roughness: 0.2,
        metalness: 0.1
      })
    )
    dome.position.y = 0.4
    group.add(dome)
    const light = new THREE.PointLight(color, 0, 40, 2)
    light.position.set(0, 4, 0)
    group.add(light)
    root.add(group)
    leds[name] = { dome, light, color }
  }

  addLed('green', PARTS.ledGreen.x, PARTS.ledGreen.y, 0x32ff6a)
  addLed('red', PARTS.ledRed.x, PARTS.ledRed.y, 0xff3b3b)

  const [ux, uz] = toLocal(PARTS.usb.x, PARTS.usb.y)
  const usb = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 3.2, 9),
    makeMaterial(0xb0b6bd, { metalness: 0.8, roughness: 0.3 })
  )
  usb.position.set(ux, BOARD_H + 1.6, uz)
  usb.castShadow = true
  root.add(usb)
  const usbSlot = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.4, 6.5),
    makeMaterial(0x111111)
  )
  usbSlot.position.set(ux + 3.8, BOARD_H + 1.6, uz)
  root.add(usbSlot)

  const [jx, jz] = toLocal(PARTS.jst.x, PARTS.jst.y)
  const jst = new THREE.Mesh(
    new THREE.BoxGeometry(5.9, 4.8, 7.6),
    makeMaterial(0xc9a227)
  )
  jst.position.set(jx, BOARD_H + 2.4, jz)
  root.add(jst)

  const [sx, sz] = toLocal(PARTS.slide.x, PARTS.slide.y)
  const slide = new THREE.Mesh(
    new THREE.BoxGeometry(8, 2.4, 4),
    makeMaterial(0xe8e8e8)
  )
  slide.position.set(sx, BOARD_H + 1.2, sz)
  root.add(slide)
  const slider = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.4, 2.2),
    makeMaterial(0x333333)
  )
  slider.position.set(sx + 1.5, BOARD_H + 2.4, sz)
  root.add(slider)

  for (const [cx, cy, w, d, h] of PARTS.smd) {
    const [lx, lz] = toLocal(cx, cy)
    const chip = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      makeMaterial(0x151515)
    )
    chip.position.set(lx, BOARD_H + h / 2, lz)
    root.add(chip)
  }

  const pi = new THREE.Group()
  const piBoard = new THREE.Mesh(
    new THREE.BoxGeometry(65, 1.2, 30),
    makeMaterial(0x1a7f3c)
  )
  piBoard.position.set(toLocal(32.5, 15)[0], -11.5, toLocal(32.5, 15)[1])
  pi.add(piBoard)
  const piCpu = new THREE.Mesh(
    new THREE.BoxGeometry(14, 1.2, 12),
    makeMaterial(0x202020)
  )
  piCpu.position.set(toLocal(20, 14)[0], -10.2, toLocal(20, 14)[1])
  pi.add(piCpu)
  root.add(pi)

  const caseGroup = new THREE.Group()
  const caseMat = new THREE.MeshPhysicalMaterial({
    color: 0x14171c,
    transparent: true,
    opacity: 0.28,
    roughness: 0.15,
    metalness: 0.05,
    transmission: 0.55,
    thickness: 1.2
  })
  const caseTop = new THREE.Mesh(
    new THREE.BoxGeometry(128, 1.2, 48),
    caseMat
  )
  caseTop.position.y = 10.2
  caseGroup.add(caseTop)
  caseGroup.visible = false
  root.add(caseGroup)

  root.userData = {
    buttons,
    leds,
    screen,
    glow,
    screenMat,
    caseGroup,
    boardW: BOARD_W,
    boardD: BOARD_D
  }
  return root
}

export function pressButton(group, amount) {
  group.userData.press = amount
  group.position.y = group.userData.baseY - amount * 1.1
}

export function setLed(led, on) {
  const intensity = on ? 1.6 : 0
  led.dome.material.emissiveIntensity = intensity
  led.dome.material.opacity = on ? 0.95 : 0.45
  led.light.intensity = on ? 2.4 : 0
}
