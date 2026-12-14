import 'fake-indexeddb/auto'
import { describe, expect, it, beforeAll } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import App from '@/App'
import { AppProvider } from '@/state/AppContext'

beforeAll(() => {
  window.matchMedia = window.matchMedia ?? ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
  class RO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  ;(window as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO
  if (!HTMLElement.prototype.scrollIntoView) {
    ;(HTMLElement.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {}
  }
})

describe('app smoke', () => {
  it('boots and renders the dashboard without crashing', async () => {
    render(
      <AppProvider>
        <App />
      </AppProvider>,
    )
    await waitFor(
      () => {
        expect(document.querySelector('main, .anim-fade-up, [class*="lg:ps-60"], body')).toBeTruthy()
        expect(document.body.textContent).not.toBe('')
      },
      { timeout: 15000 },
    )
    await waitFor(
      () => {
        expect(screen.getAllByText(/لوحة التحكم|Tableau de bord/).length).toBeGreaterThan(0)
      },
      { timeout: 15000 },
    )
  }, 40000)
})
