import '@testing-library/jest-dom/vitest'

Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: {
    configurable: true,
    value() { this.open = true },
  },
  close: {
    configurable: true,
    value() {
      this.open = false
      this.dispatchEvent(new Event('close'))
    },
  },
})
