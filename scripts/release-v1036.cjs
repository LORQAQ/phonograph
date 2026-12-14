'use strict'
/* 发布 v1.0.36：歌单 300 上限 + QQ 搜索失效 */
const https = require('node:https')
const fs = require('node:fs')
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))

const T = process.env.GITHUB_TOKEN || ''
const O = 'LORQAQ'
const R = 'phonograph'
const VER = '1.0.36'
if (!T) { console.log('缺 token'); process.exit(1) }

function api (m, p, b) {
  return new Promise((res, rej) => {
    const d = b ? Buffer.from(JSON.stringify(b), 'utf8') : null
    const r = https.request({
      hostname: 'api.github.com', path: p, method: m,
      headers: Object.assign({ 'User-Agent': 'p', Authorization: 'token ' + T, Accept: 'application/vnd.github+json' },
        d ? { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': d.length } : {}),
      timeout: 60000,
    }, (x) => {
      let s = ''
      x.on('data', (c) => { s += c })
      x.on('end', () => { try { res({ status: x.statusCode, body: JSON.parse(s) }) } catch (e) { res({ status: x.statusCode, body: s }) } })
    })
    r.on('error', rej)
    if (d) r.write(d)
    r.end()
  })
}

let fail = 0
function up (id, f, n) {
  return new Promise((res) => {
    if (!fs.existsSync(f)) { console.log('  ✗ 不存在: ' + f); fail++; return res() }
    const d = fs.readFileSync(f)
    const r = https.request({
      hostname: 'uploads.github.com',
      path: '/repos/' + O + '/' + R + '/releases/' + id + '/assets?name=' + encodeURIComponent(n),
      method: 'POST',
      headers: { 'User-Agent': 'p', Authorization: 'token ' + T, Accept: 'application/vnd.github+json', 'Content-Type': 'application/octet-stream', 'Content-Length': d.length },
      timeout: 900000,
    }, (x) => {
      let s = ''
      x.on('data', (c) => { s += c })
      x.on('end', () => {
        try {
          const j = JSON.parse(s)
          if (j.browser_download_url) {
            const okSize = Math.abs(j.size - d.length) < 1024
            console.log('  ' + (okSize ? '✓' : '✗') + ' ' + n + '  ' + (j.size / 1048576).toFixed(2) + ' MB')
            console.log('     ' + j.browser_download_url)
            if (!okSize) fail++
          } else { console.log('  ✗ ' + n + ' ' + JSON.stringify(j).slice(0, 140)); fail++ }
        } catch (e) { console.log('  ✗ ' + n + ' ' + s.slice(0, 90)); fail++ }
        res()
      })
    })
    r.on('error', (e) => { console.log('  ✗ ' + n + ' ' + e.message); fail++; res() })
    r.write(d)
    r.end()
  })
}

const L = []
const P = (s) => L.push(s)
P('## 两个问题')
P('')
P('### 1. 歌单最多 300 首')
P('')
P('`playlist-import.js` 里有三处写死的截断：')
P('')
P('```js')
P('网易云  (pl.trackIds || []).slice(0, 300)')
P('QQ      (cd.songlist || []).slice(0, 300)')
P('酷狗    (info || []).slice(0, 300)   // 而且只取了第 1 页 100 首')
P('```')
P('')
P('改成：')
P('')
P('- **网易云**：详情接口 `n=1000`，不再截断；接口本身没给全时带 `truncated` 标记')
P('- **QQ**：整份 `songlist` 全取，用 `total_song_num` 判断是否截断')
P('- **酷狗**：按 `total` 翻页（100/页），最多 30 页')
P('')
P('实测导入 497 首的歌单：')
P('')
P('```')
P('修前  导入 300 首')
P('修后  导入 497 首   total=497   truncated=false')
P('```')
P('')
P('手机端同样补了 `total` / `truncated`（它本来 `n=1000` 就没截断）。')
P('')
P('### 2. QQ 音乐搜索报「返回非 JSON」')
P('')
P('QQ 把老接口关了：')
P('')
P('```')
P('/soso/fcgi-bin/search_for_qq_cp    → HTTP 500，空响应')
P('/soso/fcgi-bin/client_search_cp    → HTTP 500，空响应')
P('u.y.qq.com  musicu.fcg             → code 2001（需要登录态）')
P('```')
P('')
P('换成 `/soso/fcgi-bin/search_cp`，返回结构一样（`data.song.list`），')
P('字段齐全：`songmid` / `songname` / `singer` / `albummid` / `interval` / `pay`。')
P('')
P('`detail`（单曲详情）和 `lyric`（歌词）接口都还正常，只有 search 挂了。')
P('')
P('### 实测（1.0.36 / versionCode 25）')
P('')
P('| 场景 | 结果 |')
P('|---|---|')
P('| 电脑端 `/api/search?source=tx` | ✓ 10 首，名字/歌手/时长/id 全对 |')
P('| 手机端切到 QQ 音乐搜索 | ✓ 11 首真实结果 |')
P('| 电脑端导入 497 首歌单 | ✓ 全部 497 首 |')
P('| 手机端播放 | ✓ 正常，全程静音 |')

;(async () => {
  const ref = await api('GET', '/repos/' + O + '/' + R + '/git/ref/heads/main')
  console.log('远程 main: ' + (ref.body && ref.body.object ? ref.body.object.sha.slice(0, 7) : '?'))

  const rel = await api('POST', '/repos/' + O + '/' + R + '/releases', {
    tag_name: 'v' + VER, name: '留声 ' + VER, body: L.join('\n'), draft: false, prerelease: false,
  })
  if (rel.status !== 201) { console.log('创建失败 ' + rel.status + ' ' + JSON.stringify(rel.body).slice(0, 200)); process.exitCode = 1; return }
  console.log('Release ' + rel.body.tag_name + ' ID=' + rel.body.id)

  const home = process.env.USERPROFILE || 'C:/Users/Administrator'
  await up(rel.body.id, path.join(home, 'Desktop', '留声-' + VER + '-安装包.exe'), 'Liusheng-' + VER + '-Setup.exe')
  await up(rel.body.id, path.join(home, 'Desktop', '留声-' + VER + '.apk'), 'Liusheng-' + VER + '.apk')

  const chk = await api('GET', '/repos/' + O + '/' + R + '/releases/' + rel.body.id + '/assets')
  if (Array.isArray(chk.body)) {
    console.log('\n回读附件: ' + chk.body.length + ' 个')
    chk.body.forEach((a) => console.log('  ' + a.name + '  ' + (a.size / 1048576).toFixed(2) + ' MB'))
    if (chk.body.length !== 2) fail++
  }
  console.log(fail ? '\n✗ ' + fail + ' 个问题' : '\n✓ 完成')
  if (fail) process.exitCode = 1
})()