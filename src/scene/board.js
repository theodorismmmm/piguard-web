import * as THREE from 'three'
import placements from '../data/placements.json'
import pcbTopUrl from '../assets/pcb-top.png'

const BOARD_W = placements.board.width
const BOARD_D = placements.board.depth
const BOARD_H = placements.board.thickness

const KEY_BY_SW = {
  SW1: 'ok',
  SW3: 'pwr',
  SW4: 'up',
  SW5: 'down',
  SW6: 'back',
  SW7: 'right'
}

function toLocal(x, y) {
  return [x - BOARD_W / 2, BOARD_D / 2 - y]
}

function part(designator) {
  return placements.parts.find((p) => p.designator === designator)
}

function makeMat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, ...extras })
}

function addBox(parent, w, h, d, mat, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function roundedBoardShape(w, d, r) {
  const shape = new THREE.Shape()
  const hw = w / 2
  const hd = d / 2
  shape.moveTo(-hw + r, -hd)
  shape.lineTo(hw - r, -hd)
  shape.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false)
  shape.lineTo(hw, hd - r)
  shape.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false)
  shape.lineTo(-hw + r, hd)
  shape.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false)
  shape.lineTo(-hw, -hd + r)
  shape.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false)
  return shape
}

export function createBoard(oledTexture) {
  const root = new THREE.Group()
  const buttons = {}
  const leds = {}

  const loader = new THREE.TextureLoader()
  const pcbTexture = loader.load(pcbTopUrl)
  pcbTexture.colorSpace = THREE.SRGBColorSpace
  pcbTexture.anisotropy = 8
  pcbTexture.flipY = true
  pcbTexture.colorSpace = THREE.SRGBColorSpace

  const boardGeo = new THREE.ExtrudeGeometry(roundedBoardShape(BOARD_W, BOARD_D, 2.5), {
    depth: BOARD_H,
    bevelEnabled: false
  })
  boardGeo.rotateX(-Math.PI / 2)

  const edgeMat = makeMat(0xc4a35a, { metalness: 0.55, roughness: 0.4 })
  const board = new THREE.Mesh(boardGeo, edgeMat)
  board.castShadow = true
  board.receiveShadow = true
  root.add(board)

  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD_W, BOARD_D),
    new THREE.MeshBasicMaterial({
      map: pcbTexture,
      toneMapped: false
    })
  )
  top.rotation.x = -Math.PI / 2
  top.position.y = BOARD_H + 0.03
  top.renderOrder = 2
  root.add(top)

  const bottom = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD_W - 0.4, BOARD_D - 0.4),
    makeMat(0x0a1428, { roughness: 0.85 })
  )
  bottom.rotation.x = Math.PI / 2
  bottom.position.y = -0.01
  root.add(bottom)

  for (const hole of placements.mountingHoles) {
    const [lx, lz] = toLocal(hole.x, hole.y)
    const rad = Math.max(1.2, hole.d / 2)
    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad, BOARD_H + 0.35, 24),
      makeMat(0x050505)
    )
    bore.position.set(lx, BOARD_H / 2, lz)
    bore.renderOrder = 1
    root.add(bore)
  }

  const header = part('J1')
  if (header) {
    const [lx, lz] = toLocal(header.midX, header.midY)
    addBox(root, 51.2, 8.6, 5.1, makeMat(0x111111), lx, -3.2, lz)
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 20; col++) {
        const px = header.refX + col * 2.54
        const py = header.refY + (row === 0 ? -1.27 : 1.27)
        const [pinX, pinZ] = toLocal(px, py)
        const pin = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 11.2, 0.55),
          makeMat(0xc9c9c9, { metalness: 0.9, roughness: 0.22 })
        )
        pin.position.set(pinX, BOARD_H / 2 - 4.4, pinZ)
        root.add(pin)
      }
    }
  }

  const oledGroup = new THREE.Group()
  const [ox, oz] = toLocal(32.5, 17.25)
  oledGroup.position.set(ox, BOARD_H, oz)
  addBox(oledGroup, 35.4, 1.2, 33.5, makeMat(0x0c2a74), 0, 3.1, 0)
  addBox(oledGroup, 34.5, 1.5, 23.0, makeMat(0x050505, { roughness: 0.3 }), 0, 4.2, 1.0)
  const screenMat = new THREE.MeshBasicMaterial({
    map: oledTexture,
    transparent: true,
    toneMapped: false
  })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(29.42, 14.7), screenMat)
  screen.rotation.x = -Math.PI / 2
  screen.position.set(0, 5.05, 2.05)
  oledGroup.add(screen)
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(30.0, 15.2),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  )
  glow.rotation.x = -Math.PI / 2
  glow.position.set(0, 5.08, 2.05)
  oledGroup.add(glow)
  root.add(oledGroup)

  function addTact(sw, key) {
    const [lx, lz] = toLocal(sw.midX, sw.midY)
    const group = new THREE.Group()
    group.position.set(lx, BOARD_H, lz)
    group.userData.key = key
    group.userData.baseY = BOARD_H
    group.userData.press = 0
    const body = addBox(group, 6.0, 3.1, 6.0, makeMat(0x2b2b2b, { metalness: 0.45, roughness: 0.35 }), 0, 1.55, 0)
    body.userData.key = key
    const isPwr = key === 'pwr'
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(isPwr ? 1.45 : 1.75, isPwr ? 1.45 : 1.75, 1.35, 20),
      makeMat(isPwr ? 0xb71c1c : 0xd0d0d0)
    )
    stem.position.y = 3.45
    stem.userData.key = key
    group.add(stem)
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 6, 8.5),
      new THREE.MeshBasicMaterial({ visible: false })
    )
    hit.position.y = 2
    hit.userData.key = key
    group.add(hit)
    root.add(group)
    buttons[key] = group
  }

  for (const [des, key] of Object.entries(KEY_BY_SW)) {
    const sw = part(des)
    if (sw) addTact(sw, key)
  }

  function addLed(des, name, color) {
    const led = part(des)
    if (!led) return
    const [lx, lz] = toLocal(led.midX, led.midY)
    const group = new THREE.Group()
    group.position.set(lx, BOARD_H, lz)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.45, 18), makeMat(0x1a1a1a))
    base.position.y = 0.22
    group.add(base)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0.8,
        roughness: 0.18,
        metalness: 0.05
      })
    )
    dome.position.y = 0.45
    group.add(dome)
    const light = new THREE.PointLight(color, 0, 36, 2)
    light.position.set(0, 3.5, 0)
    group.add(light)
    root.add(group)
    leds[name] = { dome, light }
  }

  addLed('LED1', 'green', 0x39ff6a)
  addLed('LED2', 'red', 0xff3a3a)

  const usb = part('J2')
  if (usb) {
    const [lx, lz] = toLocal(usb.midX, usb.midY)
    addBox(root, 9.0, 3.3, 9.0, makeMat(0xb8bec6, { metalness: 0.85, roughness: 0.28 }), lx, BOARD_H + 1.65, lz)
    addBox(root, 1.4, 1.5, 6.4, makeMat(0x111111), lx + 4.1, BOARD_H + 1.65, lz)
  }

  const jst = part('J4')
  if (jst) {
    const [lx, lz] = toLocal(jst.midX, jst.midY)
    addBox(root, 4.5, 6.0, 7.8, makeMat(0xe6b422), lx, BOARD_H + 3.0, lz)
  }

  const slide = part('SW2')
  if (slide) {
    const [lx, lz] = toLocal(slide.midX, slide.midY)
    addBox(root, 8.4, 2.2, 3.8, makeMat(0xe8e8e8), lx, BOARD_H + 1.1, lz)
    addBox(root, 2.4, 1.3, 2.0, makeMat(0x333333), lx + 1.6, BOARD_H + 2.3, lz)
  }

  const smdSpecs = {
    U1: [5.0, 1.2, 4.0, 0x111111],
    U2: [5.0, 1.1, 4.0, 0x111111],
    U3: [3.0, 1.0, 3.0, 0x151515],
    Q1: [3.0, 1.0, 2.6, 0x151515],
    Q2: [3.0, 1.0, 3.0, 0x151515],
    L1: [5.2, 2.0, 5.2, 0x2a2a2a]
  }

  for (const p of placements.parts) {
    if (p.layer !== 'T') continue
    if (KEY_BY_SW[p.designator] || p.designator.startsWith('LED') || ['J1', 'J2', 'J3', 'J4', 'SW2'].includes(p.designator)) continue
    if (p.designator.startsWith('H') || p.designator.startsWith('JP')) continue
    const [lx, lz] = toLocal(p.midX, p.midY)
    if (smdSpecs[p.designator]) {
      const [w, h, d, color] = smdSpecs[p.designator]
      const mesh = addBox(root, w, h, d, makeMat(color), lx, BOARD_H + h / 2, lz)
      mesh.rotation.y = THREE.MathUtils.degToRad(p.rotation)
      continue
    }
    if (p.footprint.includes('0805') || p.footprint.includes('1206') || p.footprint.startsWith('R_') || p.footprint.startsWith('C_')) {
      const long = p.footprint.includes('1206') ? 3.2 : 2.0
      const short = p.footprint.includes('1206') ? 1.6 : 1.25
      const h = 0.7
      const rot = ((p.rotation % 180) + 180) % 180
      const w = rot === 90 || rot === 270 ? short : long
      const d = rot === 90 || rot === 270 ? long : short
      addBox(root, w, h, d, makeMat(p.designator.startsWith('R') ? 0x1c1c1c : 0xcfc7a8), lx, BOARD_H + h / 2, lz)
    }
  }

  const pi = new THREE.Group()
  const [px, pz] = toLocal(32.5, 15)
  addBox(pi, 65, 1.2, 30, makeMat(0x145a2e), px, -11.6, pz)
  addBox(pi, 14, 1.2, 12, makeMat(0x202020), toLocal(19, 14)[0], -10.3, toLocal(19, 14)[1])
  root.add(pi)

  const caseGroup = new THREE.Group()
  const caseMat = new THREE.MeshPhysicalMaterial({
    color: 0x101010,
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.05,
    transmission: 0.5,
    thickness: 1.0
  })
  const caseTop = new THREE.Mesh(new THREE.BoxGeometry(128, 1.1, 48), caseMat)
  caseTop.position.y = 10.0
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
    boardD: BOARD_D,
    pcbTexture
  }
  return root
}

export function pressButton(group, amount) {
  group.userData.press = amount
  group.position.y = group.userData.baseY - amount * 1.05
}

export function setLed(led, on) {
  led.dome.material.emissiveIntensity = on ? 1.55 : 0
  led.dome.material.opacity = on ? 0.95 : 0.42
  led.light.intensity = on ? 2.2 : 0
}
