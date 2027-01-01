import { describe, expect, it } from 'vitest'
import { optimize, optimizeMany } from '../index.js'

describe('optimize', () => {
  it('removes comments by default', () => {
    const res = optimize('<svg><!-- hi --><rect/></svg>')
    expect(res.data).not.toContain('hi')
    expect(res.outputBytes).toBeLessThan(res.inputBytes)
  })

  it('removes metadata / title / desc', () => {
    const res = optimize(
      '<svg><title>t</title><desc>d</desc><metadata>m</metadata><rect/></svg>',
    )
    expect(res.data).not.toContain('title')
    expect(res.data).not.toContain('metadata')
    expect(res.data).not.toContain('desc')
  })

  it('strips empty attrs', () => {
    const res = optimize('<svg><rect id="" width="10"/></svg>')
    expect(res.data).not.toContain('id=')
    expect(res.data).toContain('width')
  })

  it('cleans up numeric values to floatPrecision', () => {
    const res = optimize('<svg><rect width="10.12345" height="5.000"/></svg>')
    expect(res.data).toContain('10.123')
    expect(res.data).toContain('"5"')
  })

  it('honours a custom floatPrecision', () => {
    const res = optimize('<svg><rect width="10.12345"/></svg>', { floatPrecision: 2 })
    expect(res.data).toContain('10.12')
  })

  it('removes elements with display=none', () => {
    const res = optimize('<svg><rect display="none" width="10"/><circle r="5"/></svg>')
    expect(res.data).not.toContain('rect')
    expect(res.data).toContain('circle')
  })

  it('converts named colors', () => {
    const res = optimize('<svg><rect fill="black" stroke="white"/></svg>')
    expect(res.data).toContain('#000')
    expect(res.data).toContain('#fff')
  })

  it('converts rgb() to hex', () => {
    const res = optimize('<svg><rect fill="rgb(255, 0, 0)"/></svg>')
    expect(res.data).toContain('#f00')
  })

  it('shortens #aabbcc to #abc', () => {
    const res = optimize('<svg><rect fill="#aabbcc"/></svg>')
    expect(res.data).toContain('#abc')
  })

  it('removes editor namespaces', () => {
    const res = optimize(
      '<svg xmlns:sodipodi="x"><rect sodipodi:nodetypes="cc" width="10"/></svg>',
    )
    expect(res.data).not.toContain('sodipodi')
  })

  it('collapses trivial groups', () => {
    const res = optimize('<svg><g><rect width="10"/></g></svg>')
    expect(res.data).not.toContain('<g>')
  })

  it('removes empty containers', () => {
    const res = optimize('<svg><g></g><defs></defs><rect/></svg>')
    expect(res.data).not.toContain('<g')
    expect(res.data).not.toContain('<defs')
  })

  it('reports savings percent > 0 on bloated input', () => {
    const res = optimize('<svg>  <!-- x -->  <rect width="1.000000"/>  </svg>')
    expect(res.savedPercent).toBeGreaterThan(0)
  })

  it('supports multipass', () => {
    const res = optimize('<svg><g><g><rect width="10"/></g></g></svg>', { multipass: true })
    expect(res.data).not.toContain('<g>')
  })

  it('can disable individual plugins', () => {
    const res = optimize('<svg><!-- keep --><rect/></svg>', { removeComments: false })
    expect(res.data).toContain('keep')
  })
})

describe('optimizeMany', () => {
  it('optimizes an array', () => {
    const results = optimizeMany([
      '<svg><!-- x --><rect/></svg>',
      '<svg><title>t</title><circle/></svg>',
    ])
    expect(results).toHaveLength(2)
    expect(results[0].data).not.toContain('x')
    expect(results[1].data).not.toContain('title')
  })
})

describe('optimize keeps the picture', () => {
  const data = (svg: string, config = {}) => optimize(svg, config).data

  it('removes the XML declaration instead of writing it as text', () => {
    const svg = '<?xml version="1.0" encoding="UTF-8"?><svg><rect/></svg>'
    expect(data(svg)).toBe('<svg><rect/></svg>')
    expect(data(svg, { removeXmlProcInst: false })).toBe(svg)
  })

  it('does not escape entities a second time', () => {
    const svg = '<svg><a href="?a=1&amp;b=2"><rect/></a></svg>'
    expect(data(svg)).toBe(svg)
    expect(data(`<svg><text font-family='"A B", serif'>x</text></svg>`)).toBe(
      '<svg><text font-family="&quot;A B&quot;, serif">x</text></svg>',
    )
    const comment = '<svg><!-- a & "b" --><rect/></svg>'
    expect(data(comment, { removeComments: false })).toBe(comment)
  })

  it('leaves numbers in names and links alone', () => {
    const svg = '<svg><image href="logo-1.50.png"/><path id="a1.50" class="b1.50" d="M0 0"/><use href="#a1.50"/></svg>'
    expect(data(svg)).toBe(svg)
  })

  it('does not join or misread numbers in path data', () => {
    expect(data('<svg><path d="M1.0004.5"/></svg>')).toBe('<svg><path d="M1 .5"/></svg>')
    // `01.5.5` is two flags followed by .5 .5
    const arc = '<svg><path d="M0 0a5 5 0 01.5.5"/></svg>'
    expect(data(arc)).toBe(arc)
  })

  it('does not round a small scale to zero', () => {
    expect(data('<svg><g transform="scale(0.0004)"><rect/></g></svg>')).toContain('scale(0.0004)')
  })

  it('keeps the spaces between words in text', () => {
    const svg = '<svg><text>Hello <tspan>big</tspan> world &amp; more</text></svg>'
    expect(data(svg)).toBe(svg)
    expect(data('<svg>\n  <rect/>\n</svg>')).toBe('<svg><rect/></svg>')
  })

  it('keeps a visible child of a hidden group', () => {
    expect(data('<svg><g visibility="hidden"><rect visibility="visible"/></g></svg>')).toContain('<rect')
    expect(data('<svg><g visibility="hidden"><rect/></g></svg>')).not.toContain('<rect')
  })

  it('clamps rgb() values like a browser', () => {
    expect(data('<svg><rect fill="rgb(300, -5, 0)"/></svg>')).toContain('#f00')
  })

  it('returns malformed input unchanged instead of cutting it off', () => {
    const svg = '<svg><rect/><g><circle/></svg>'
    expect(data(svg)).toBe(svg)
  })

  it('accepts any floatPrecision', () => {
    expect(data('<svg><rect width="1.25"/></svg>', { floatPrecision: 100000 })).toContain('1.25')
  })

  it('returns extremely deep input unchanged instead of ending the process', () => {
    const svg = '<g>'.repeat(50000) + '</g>'.repeat(50000)
    expect(data(svg)).toBe(svg)
  })
})
