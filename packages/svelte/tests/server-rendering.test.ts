// @vitest-environment node
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Month from './month.svelte'

describe('server rendering (Svelte)', () => {
  it('renders on the server with a fixed clock and zone', () => {
    const { body } = render(Month, { props: { timeZone: 'America/New_York' } })
    expect(body).toContain('<h2>March 2024</h2>')
  })
})
