import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createBoard, pressButton, setLed } from './board.js'

export function createViewer(canvasEl, oledCanvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0b0f14)
  scene.fog = new THREE.Fog(0x0b0f14, 180, 420)

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000)
  const frontPos = new THREE.Vector3(0, 95, 0.01)
  const freePos = new THREE.Vector3(70, 55, 95)
  camera.position.copy(frontPos)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 45
  controls.maxDistance = 220
  controls.target.set(0, 4, 0)
  controls.maxPolarAngle = Math.PI * 0.49

  const hemi = new THREE.HemisphereLight(0xdde8ff, 0x1a2218, 0.75)
  scene.add(hemi)
  const key = new THREE.DirectionalLight(0xffffff, 1.15)
  key.position.set(60, 120, 40)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0x8ec8ff, 0.35)
  fill.position.set(-50, 40, -30)
  scene.add(fill)

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(160, 64),
    new THREE.MeshStandardMaterial({ color: 0x10151c, roughness: 0.95, metalness: 0 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -14
  ground.receiveShadow = true
  scene.add(ground)

  const texture = new THREE.CanvasTexture(oledCanvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false

  const board = createBoard(texture)
  scene.add(board)

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let mode = 'front'
  let caseOn = false
  const pressed = new Map()

  function resize() {
    const parent = canvasEl.parentElement
    const w = parent.clientWidth || window.innerWidth
    const h = parent.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
  }

  function setMode(next) {
    mode = next
    if (mode === 'front') {
      camera.position.copy(frontPos)
      controls.target.set(0, 4, 0)
      controls.enableRotate = false
      controls.enablePan = false
    } else {
      camera.position.copy(freePos)
      controls.target.set(0, 4, 0)
      controls.enableRotate = true
      controls.enablePan = true
    }
    controls.update()
  }

  function resetView() {
    setMode(mode)
  }

  function toggleCase(on) {
    caseOn = on
    board.userData.caseGroup.visible = caseOn
  }

  function updateTexture() {
    texture.needsUpdate = true
    const bright = board.userData.glow
    if (bright) bright.material.opacity = board.userData.screenMat.visible ? 0.14 : 0
  }

  function setScreenPower(on) {
    board.userData.screenMat.visible = on
    board.userData.glow.visible = on
  }

  function setLeds(greenOn, redOn) {
    setLed(board.userData.leds.green, greenOn)
    setLed(board.userData.leds.red, redOn)
  }

  function animateButtons(dt) {
    for (const [key, group] of Object.entries(board.userData.buttons)) {
      const want = pressed.has(key) ? 1 : 0
      const cur = group.userData.press || 0
      const next = cur + (want - cur) * Math.min(1, dt * 18)
      pressButton(group, next)
    }
  }

  function pick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObjects(Object.values(board.userData.buttons), true)
    if (!hits.length) return null
    let obj = hits[0].object
    while (obj && !obj.userData.key) obj = obj.parent
    return obj?.userData.key || null
  }

  function press(key) {
    if (!key) return
    pressed.set(key, true)
  }

  function release(key) {
    if (!key) return
    pressed.delete(key)
  }

  function releaseAll() {
    pressed.clear()
  }

  setMode('front')
  resize()
  window.addEventListener('resize', resize)

  return {
    renderer,
    scene,
    camera,
    controls,
    board,
    resize,
    setMode,
    resetView,
    toggleCase,
    updateTexture,
    setScreenPower,
    setLeds,
    animateButtons,
    pick,
    press,
    release,
    releaseAll,
    get mode() {
      return mode
    },
    render() {
      controls.update()
      renderer.render(scene, camera)
    }
  }
}
