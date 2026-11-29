import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, type PropType } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useRowLaneLimit } from '../src/index'
import { resizeAll, useFakeLayout } from './fake-layout'

/** A row of 200 px: bars of 20 px at the given tops, an optional 16 px "+N more". */
const Row = defineComponent({
  props: {
    bars: { type: Array as PropType<readonly (readonly [number, number])[]>, required: true },
    more: { type: Boolean, default: false },
  },
  setup(props) {
    const row = ref<HTMLElement>()
    const lanes = useRowLaneLimit(row)
    return () =>
      h('div', { ref: row, 'data-box': '0 200' }, [
        h('output', String(lanes.value)),
        ...props.bars.map(([lane, top]) =>
          h('div', { 'data-lane': lane, 'data-box': `${String(top)} 20` }),
        ),
        props.more ? h('div', { 'data-lane-more': '', 'data-box': '72 16' }) : null,
      ])
  },
})

describe('useRowLaneLimit (Vue)', () => {
  useFakeLayout()

  it('fits lanes from the rendered bars and "+N more"', async () => {
    // Lane 0 at 28, lane 1 at 50: a 22 px pitch. "+N more" not rendered yet: one pitch is kept.
    const wrapper = mount(Row, {
      props: {
        bars: [
          [0, 28],
          [1, 50],
        ],
      },
    })
    await nextTick()
    expect(wrapper.find('output').text()).toBe('6')
    // The real "+N more" is 16 px: one more lane fits.
    await wrapper.setProps({ more: true })
    await nextTick()
    expect(wrapper.find('output').text()).toBe('7')
  })

  it('has no limit until there is a bar to measure', async () => {
    const wrapper = mount(Row, { props: { bars: [] } })
    await nextTick()
    expect(wrapper.find('output').text()).toBe('undefined')
  })

  it('follows the row size', async () => {
    const wrapper = mount(Row, {
      props: {
        bars: [
          [0, 28],
          [1, 50],
        ],
        more: true,
      },
    })
    await nextTick()
    const row = wrapper.element as HTMLElement
    row.setAttribute('data-box', '0 100')
    resizeAll()
    await nextTick()
    expect(wrapper.find('output').text()).toBe('2')
    row.setAttribute('data-box', '0 10')
    resizeAll()
    await nextTick()
    // Never fewer than one lane.
    expect(wrapper.find('output').text()).toBe('1')
  })

  it('renders on the server without a DOM', async () => {
    expect(await renderToString(h(Row, { bars: [[0, 28]] }))).toContain(
      '<output>undefined</output>',
    )
  })
})
