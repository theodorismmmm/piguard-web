export const MENU_VISIBLE = 4

export class Menu {
  constructor(title, { icons = false } = {}) {
    this.title = title
    this.icons = icons
    this.items = []
    this.selected = 0
    this.top = 0
  }

  item(label, value, action) {
    this.items.push({ label, value: value || null, action })
  }

  up() {
    this.selected = (this.selected - 1 + this.items.length) % this.items.length
  }

  down() {
    this.selected = (this.selected + 1) % this.items.length
  }

  get current() {
    return this.items[this.selected]
  }

  visibleItems() {
    if (this.selected < this.top) this.top = this.selected
    if (this.selected >= this.top + MENU_VISIBLE) this.top = this.selected - MENU_VISIBLE + 1
    return this.items.slice(this.top, this.top + MENU_VISIBLE).map((item, i) => [item, this.top + i])
  }

  scrolls() {
    return this.items.length > MENU_VISIBLE
  }
}
