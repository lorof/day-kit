// jsdom has no layout: elements get their geometry from `data-box="<top> <height>"`, and
// ResizeObserver is a fake whose observers fire on `resizeAll()`.
import { afterEach, beforeEach } from 'vitest'

function box(element: Element): { top: number; height: number } {
  const [top = 0, height = 0] = (element.getAttribute('data-box') ?? '0 0').split(' ').map(Number)
  return { top, height }
}

const observers = new Set<FakeResizeObserver>()

class FakeResizeObserver {
  readonly #callback: () => void
  constructor(callback: () => void) {
    this.#callback = callback
  }
  observe(): void {
    observers.add(this)
  }
  disconnect(): void {
    observers.delete(this)
  }
  fire(): void {
    this.#callback()
  }
}

export function resizeAll(): void {
  for (const observer of observers) observer.fire()
}

export function useFakeLayout(): void {
  const rect = Object.getOwnPropertyDescriptor(Element.prototype, 'getBoundingClientRect')
  const clientHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')
  beforeEach(() => {
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const { top, height } = box(this)
      return {
        top,
        height,
        bottom: top + height,
        left: 0,
        right: 100,
        width: 100,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }
    }
    Object.defineProperty(Element.prototype, 'clientHeight', {
      configurable: true,
      get(this: Element) {
        return box(this).height
      },
    })
    globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver
  })
  afterEach(() => {
    if (rect !== undefined) Object.defineProperty(Element.prototype, 'getBoundingClientRect', rect)
    if (clientHeight !== undefined)
      Object.defineProperty(Element.prototype, 'clientHeight', clientHeight)
    // @ts-expect-error jsdom has none: remove the fake again.
    delete globalThis.ResizeObserver
    observers.clear()
  })
}
