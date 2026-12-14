'use strict'
/* 逐源 × 逐平台 实测取流成功率 */
const http = require('node:http')
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))

const BASE = 'http://127.0.0.1:37801'
function get (p, timeout) {
  return new Promise((r) => {
    const q = http.request(BASE + p, { timeout: timeout || 60000 }, (x) => {
      let s = ''
      x.on('data', (c) => { s += c })
      x.on('end', () => { let j = null; try { j = JSON.parse(s) } catch (e) { } r({ st: x.statusCode, j, s }) })
    })
    q.on('error', (e) => r({ st: 0, err: e.message }))
    q.on('timeout', () => { q.destroy(); r({ st: 0, err: 'timeout' }) })
    q.end()
  })
}

;(async () => {
  const src = await get('/api/sources')
  const list = (src.j && src.j.list) || []
  if (!list.length) { console.log('拿不到音源列表'); process.exit(1) }

  /* 每个平台找一首测试歌 */
  const SAMPLES = {}
  for (const plat of ['wy', 'tx', 'kg']) {
    const r = await get('/api/toplist?type=hot&source=' + plat)
    const l = (r.j && r.j.list) || []
    if (l.length) SAMPLES[plat] = l[0]
  }
  console.log('测试歌:')
  for (const k of Object.keys(SAMPLES)) console.log('  ' + k + ': ' + SAMPLES[k].name + ' - ' + SAMPLES[k].singer + '  id=' + SAMPLES[k].id)
  console.log('')

  const row = []
  for (const s of list) {
    const id = s.id
    const line = { id, name: s.name, wy: '', tx: '', kg: '' }
    for (const plat of Object.keys(SAMPLES)) {
      const song = SAMPLES[plat]
      const q = '/api/url?id=' + encodeURIComponent(song.id) + '&source=' + plat + '&quality=320k&only=' + encodeURIComponent(id) + '&force=1'
      const r = await get(q, 70000)
      if (r.j && r.j.url) {
        line[plat] = '✓' + (r.j.quality || '')
      } else {
        const err = (r.j && r.j.error) || r.err || ''
        line[plat] = '✗' + (err ? '(' + String(err).replace(/^所有音源均失败（最后错误：/, '').replace(/）$/, '').slice(0, 22) + ')' : '')
      }
    }
    row.push(line)
  }

  console.log('音源'.padEnd(28) + 'wy(网易)'.padEnd(28) + 'tx(QQ)'.padEnd(28) + 'kg(酷狗)')
  console.log('-'.repeat(112))
  for (const r of row) {
    console.log(String(r.name).slice(0, 26).padEnd(28) + r.wy.padEnd(28) + r.tx.padEnd(28) + r.kg)
  }

  const okCount = (k) => row.filter((r) => r[k].startsWith('✓')).length
  console.log('')
  console.log('可用数: wy=' + okCount('wy') + '/' + row.length + '   tx=' + okCount('tx') + '/' + row.length + '   kg=' + okCount('kg') + '/' + row.length)
})()