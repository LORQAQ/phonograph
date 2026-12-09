'use strict'
/* 找一个 >300 首的网易云歌单，验证导入不再被砍到 300 */
const http = require('node:http')
const https = require('node:https')
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))

const BASE = 'http://127.0.0.1:37621'

function get (p, timeout) {
  return new Promise((r) => {
    const q = http.request(BASE + p, { timeout: timeout || 120000 }, (x) => {
      let s = ''
      x.on('data', (c) => { s += c })
      x.on('end', () => { let j = null; try { j = JSON.parse(s) } catch (e) { } r({ st: x.statusCode, body: s, j }) })
    })
    q.on('error', (e) => r({ st: 0, err: e.message }))
    q.on('timeout', () => { q.destroy(); r({ st: 0, err: 'timeout' }) })
    q.end()
  })
}
function post (p, body, timeout) {
  return new Promise((r) => {
    const d = Buffer.from(JSON.stringify(body))
    const q = http.request(BASE + p, {
      method: 'POST', timeout: timeout || 240000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': d.length },
    }, (x) => {
      let s = ''
      x.on('data', (c) => { s += c })
      x.on('end', () => { let j = null; try { j = JSON.parse(s) } catch (e) { } r({ st: x.statusCode, body: s, j }) })
    })
    q.on('error', (e) => r({ st: 0, err: e.message }))
    q.on('timeout', () => { q.destroy(); r({ st: 0, err: 'timeout' }) })
    q.write(d)
    q.end()
  })
}
function httpsJson (url, timeout) {
  return new Promise((r) => {
    const q = https.get(url, {
      timeout: timeout || 20000,
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://music.163.com/', Cookie: 'appver=2.0.2; os=pc' },
    }, (x) => {
      let s = ''
      x.on('data', (c) => { s += c })
      x.on('end', () => { try { r(JSON.parse(s)) } catch (e) { r(null) } })
    })
    q.on('error', () => r(null))
    q.on('timeout', () => { q.destroy(); r(null) })
  })
}

;(async () => {
  /* 1. 从推荐歌单里找一个大歌单 */
  console.log('=== 找一个 >300 首的歌单 ===')
  const disc = await get('/api/discover?source=wy&offset=0&limit=30', 60000)
  let lists = []
  try { lists = (disc.j && disc.j.playlists) || [] } catch (e) { }
  console.log('  候选 ' + lists.length + ' 个')

  let target = null
  for (const p of lists) {
    const d = await httpsJson('https://music.163.com/api/v6/playlist/detail?id=' + p.id + '&n=1000')
    const pl = d && d.playlist
    if (!pl) continue
    const tc = Number(pl.trackCount) || 0
    if (tc > 300) {
      target = { id: p.id, name: pl.name, trackCount: tc, ids: (pl.trackIds || []).length }
      console.log('  找到: ' + pl.name + '  trackCount=' + tc + '  detail给的trackIds=' + (pl.trackIds || []).length)
      break
    }
  }

  if (!target) {
    console.log('  推荐里没有 >300 的，试用已知大歌单')
    const KNOWN = ['2884035', '3779629', '19723756', '3778678']
    for (const id of KNOWN) {
      const d = await httpsJson('https://music.163.com/api/v6/playlist/detail?id=' + id + '&n=1000')
      const pl = d && d.playlist
      if (!pl) continue
      const tc = Number(pl.trackCount) || 0
      console.log('    id=' + id + ' ' + pl.name + ' trackCount=' + tc)
      if (tc > 300) { target = { id, name: pl.name, trackCount: tc, ids: (pl.trackIds || []).length }; break }
    }
  }

  if (!target) { console.log('找不到 >300 的歌单，无法验证'); process.exit(0) }

  console.log('\n=== 导入验证 ===')
  console.log('  歌单: ' + target.name + '（' + target.id + '）应有 ' + target.trackCount + ' 首')
  const r = await post('/api/playlist', { action: 'import', url: 'https://music.163.com/playlist?id=' + target.id })
  console.log('  status=' + r.st)
  if (r.j && r.j.imported) {
    const im = r.j.imported
    console.log('  实际导入 ' + im.count + ' 首   total=' + im.total + '   truncated=' + im.truncated + '   skipped=' + im.skipped)
    if (im.count > 300) console.log('  ✓ 突破了 300 上限')
    else if (im.count === target.trackCount) console.log('  ✓ 全部导入（这份歌单本身没超过 300）')
    else console.log('  ✗ 仍被限制在 ' + im.count + ' 首')
  } else {
    console.log('  ' + String(r.body).slice(0, 200))
  }
})()