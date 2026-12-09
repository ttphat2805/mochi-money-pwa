// Generate the app icons in public/ from the Mochi master SVG.
//
//   node scripts/generate-icons.mjs
//
// Renders with headless Chrome (exact SVG rendering incl. gradients).
// Override the binary with CHROME=/path/to/chrome.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MASTER = path.join(ROOT, 'design-system/moneyapp/brand/mochi-icon.svg')
const PUBLIC = path.join(ROOT, 'public')
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const master = readFileSync(MASTER, 'utf8')
const TRANSFORM_RE = /(<g id="mascot" transform=")[^"]*(")/

/** Master SVG with the mascot scaled around its center (259, 289). */
function variant(scale, centerY = 262) {
  return master.replace(TRANSFORM_RE, `$1translate(256 ${centerY}) scale(${scale}) translate(-259 -289)$2`)
}

const ICON = variant(1.16) // home-screen icon: mascot fills the tile
const MASKABLE = variant(0.92, 256) // Android adaptive: stays inside the 80% safe circle
// Browser tab: rounded tile, mascot a bit larger (tiny sizes)
const FAVICON = variant(1.3, 252).replace('<rect width="512" height="512" fill="url(#bg)"/>', '<rect width="512" height="512" rx="120" fill="url(#bg)"/>')
  .replace('<rect width="512" height="512" fill="url(#glow)"/>', '<rect width="512" height="512" rx="120" fill="url(#glow)"/>')

const tmp = mkdtempSync(path.join(tmpdir(), 'mochi-icons-'))

function render(svg, size, out) {
  const file = path.join(tmp, `${path.basename(out)}.html`)
  writeFileSync(
    file,
    `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  )
  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    `--window-size=${size},${size}`,
    `--screenshot=${out}`,
    `file://${file}`,
  ], { stdio: 'ignore' })
  console.log('wrote', path.relative(ROOT, out))
}

try {
  render(ICON, 512, path.join(PUBLIC, 'icon-512.png'))
  render(ICON, 192, path.join(PUBLIC, 'icon-192.png'))
  render(ICON, 180, path.join(PUBLIC, 'apple-touch-icon.png'))
  render(MASKABLE, 512, path.join(PUBLIC, 'icon-maskable.png'))
  writeFileSync(path.join(PUBLIC, 'favicon.svg'), FAVICON)
  console.log('wrote public/favicon.svg')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
