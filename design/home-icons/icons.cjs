// Home Screen icons (apple-touch-icon, 180 by 180) for every baish.net tool, drawn from each
// favicon the way John chose for Trainchecker (November 27th 2026, option A): the disc becomes the
// whole square in the disc's own colour, the ring goes, and the drawing is enlarged a little.
// Favicons copied from the live sites into favicons/. Run: node design/home-icons/icons.cjs
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const here = __dirname
const SCALE = 1.1
function toSquare(svg) {
  // the first circle with r="21" is the disc: its fill becomes the square's colour
  const disc = svg.match(/<circle[^>]*r="21"[^>]*\/>/)
  if (!disc) throw new Error('no disc')
  const fill = disc[0].match(/fill="([^"]+)"/)[1]
  let body = svg.replace(disc[0], '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const defs = (body.match(/<defs>[\s\S]*?<\/defs>/) || [''])[0]
  body = body.replace(defs, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${defs}<rect width="48" height="48" fill="${fill}"/>` +
    `<g transform="translate(24 24) scale(${SCALE}) translate(-24 -24)">${body}</g></svg>`
}
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 180, height: 180 } })
  fs.mkdirSync(path.join(here, 'png'), { recursive: true })
  for (const f of fs.readdirSync(path.join(here, 'favicons')).filter(f => f.endsWith('.svg'))) {
    const name = f.replace('.svg', '')
    let src = fs.readFileSync(path.join(here, 'favicons', f), 'utf8')
    // Backtimer (John, November 27th 2026): hands mirrored, ten to two rather than ten past ten
    if (name === 'backtimer') src = src.replace('x2="15.3"', 'x2="32.7"').replace('x2="36.1"', 'x2="11.9"')
    const svg = name === 'trainchecker'
      ? null // Trainchecker's is already live; use it as it is
      : toSquare(src)
    const out = path.join(here, 'png', name + '.png')
    if (!svg) { fs.copyFileSync(path.join(here, '../../../trainchecker/public/apple-touch-icon.png'), out); continue }
    fs.writeFileSync(path.join(here, 'png', name + '.svg'), svg)
    await p.setContent(`<style>body{margin:0}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="180" height="180">`)
    await p.screenshot({ path: out })
  }
  await b.close()
})()
