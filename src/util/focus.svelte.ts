export class FocusNavigator {
  // Both plain fields: navigation is imperative (event handlers and
  // bind:this writes), so nothing needs template/effect reactivity.
  index = 0
  items: HTMLElement[] = []

  at(index: number) {
    const items = this.items.filter((item) => item?.isConnected)

    if (!items.length) return

    this.index = ((index % items.length) + items.length) % items.length
    items[this.index].focus()
  }

  prev() {
    this.at(this.index - 1)
  }

  next() {
    this.at(this.index + 1)
  }

  reset() {
    this.items = []
  }
}
