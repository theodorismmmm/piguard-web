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
  scene.background = new THREE.Color(0x000000)
  scene.fog = new THREE.Fog(0x000000, 240, 560)

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 1000)
  const freePos = new THREE.Vector3(70, 85, 95)
  camera.up.set(0, 0, -1)
  camera.position.set(0, 150, 0)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 55
  controls.maxDistance = 280
  controls.minPolarAngle = 0.15
  controls.maxPolarAngle = Math.PI * 0.42
  controls.target.set(0, 2.5, 0)

  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.75)
  scene.add(hemi)
  const key = new THREE.DirectionalLight(0xffffff, 1.05)
  key.position.set(50, 130, 40)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xffffff, 0.3)
  fill.position.set(-40, 40, -30)
  scene.add(fill)

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 1, metalness: 0 })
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
  texture.flipY = true

  const board = createBoard(texture)
  scene.add(board)

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let mode = 'front'
  const pressed = new Map()

  function fitFrontDistance() {
    const parent = canvasEl.parentElement
    const w = parent.clientWidth || window.innerWidth
    const h = parent.clientHeight || window.innerHeight
    const aspect = w / Math.max(1, h)
    const boardW = board.userData.boardW
    const boardD = board.userData.boardD
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const distH = (boardD * 0.9) / Math.tan(vFov / 2)
    const distW = (boardW * 0.9) / Math.tan(hFov / 2)
    return Math.max(distH, distW, 155)
  }

  function applyFrontCamera() {
    board.rotation.y = 0
    camera.up.set(0, 0, -1)
    controls.enableRotate = false
    controls.enablePan = false
    controls.minPolarAngle = 0
    controls.maxPolarAngle = Math.PI
    const dist = fitFrontDistance()
    camera.position.set(0, dist, 0)
    controls.target.set(0, 2.5, 0)
    camera.lookAt(controls.target)
    controls.update()
  }

  function applyFreeCamera() {
    board.rotation.y = 0
    camera.up.set(0, 1, 0)
    controls.enableRotate = true
    controls.enablePan = true
    controls.minPolarAngle = 0.2
    controls.maxPolarAngle = Math.PI * 0.45
    camera.position.copy(freePos)
    controls.target.set(0, 2.5, 0)
    controls.update()
  }

  function resize() {
    const parent = canvasEl.parentElement
    const w = parent.clientWidth || window.innerWidth
    const h = parent.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    if (mode === 'front') applyFrontCamera()
  }

  function setMode(next) {
    mode = next
    if (mode === 'front') applyFrontCamera()
    else applyFreeCamera()
  }

  function resetView() {
    setMode(mode)
  }

  function toggleCase(on) {
    board.userData.caseGroup.visible = !!on
  }

  function updateTexture() {
    texture.needsUpdate = true
  }

  function setScreenPower(on) {
    board.userData.screenMat.visible = on
    board.userData.glow.visible = on
  }

  function setLeds(greenOn, redOn) {
    if (board.userData.leds.green) setLed(board.userData.leds.green, greenOn)
    if (board.userData.leds.red) setLed(board.userData.leds.red, redOn)
  }

  function animateButtons(dt) {
    for (const group of Object.values(board.userData.buttons)) {
      const want = pressed.has(group.userData.key) ? 1 : 0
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
