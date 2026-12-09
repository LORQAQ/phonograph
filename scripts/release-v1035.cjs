'use strict'
/* 发布 v1.0.35：试听片段修复 */
const https = require('node:https')
const fs = require('node:fs')
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))

const T = process.env.GITHUB_TOKEN || ''
const O = 'LORQAQ'
const R = 'phonograph'
const VER = '1.0.35'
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
P('## 只能听 15 秒')
P('')
P('很多 VIP / 版权歌**全网只有 15~30 秒试听片段**。')
P('这类地址的文件头完全正常，原来的 `probeUrl` 只检查「前 64 字节不是 JSON/HTML」，')
P('根本分辨不出来，于是被当成完整版交给播放器 —— 放到片段末尾就停了。')
P('')
P('### 修法')
P('')
P('**1. 按时长判片段**')
P('')
P('`probeUrl` 现在会读 `Content-Length` / `Content-Range`，按码率反推时长：')
P('短于 45 秒、或不到歌曲长度的 75%，判为片段。')
P('')
P('**2. 竞速增加一档优先级**')
P('')
P('```')
P('完整版 > 低音质完整版 > 试听片段')
P('```')
P('')
P('片段永远不能当「达标」立刻采用，只能作为最后的兜底。')
P('')
P('**3. 片段也照放，但明确标出来**')
P('')
P('返回 `clip: true` + `clipSec`，音源标签显示 `XXX · 320k · 仅试听`，')
P('并弹一句「这首全网只有试听片段（约 N 秒），完整版需要会员」。')
P('')
P('**4. 跨平台兜底的两个漏洞**')
P('')
P('- 原来不传 `interval`，`expectedSec = 0`，片段校验直接被跳过')
P('- 而且用**候选歌自己**的时长做基准 —— 于是「48 秒的片段自称 48 秒」就能混过去')
P('')
P('改成一律用**原曲**时长做基准。')
P('')
P('### 手机端')
P('')
P('同样的校验补上了（走 `NAPI.httpAsync` 取 `Content-Range`）。')
P('另外 `api-mobile` 里 `mi` 的 `name`/`singer`/`album` 是空串、`interval` 写死 `\'00:00\'`，')
P('脚本拿不到真实信息 —— 一并补全。')
P('')
P('### 实测（320k，12 首）')
P('')
P('```')
P('海屿你            4:56 → 4:56  ✓')
P('忘不掉的你         2:52 → 2:52  ✓')
P('我不难过           5:20 → 5:20  ✓')
P('天龙八部之宿敌      4:23 → 4:23  ✓')
P('明知故犯           2:46 → 2:46  ✓')
P('99               4:42 → 4:42  ✓')
P('茉茉              2:00 → 2:00  ✓')
P('罗生门（Follow）    4:04 → 4:04  ✓')
P('冬天又来临         2:49 → 2:49  ✓')
P('恋人              4:36 → 4:36  ✓')
P('如果呢            4:18 → 4:18  ✓')
P('time machine     3:46 → 2:10  ⚠ 全网只有片段 → 标「仅试听」')
P('```')
P('')
P('11/12 首实际时长与元数据**完全一致**。剩下的那首确实没有完整版，现在会明确告诉你。')
P('')
P('### 真机（1.0.35 / versionCode 24）')
P('')
P('播放 `海屿你` → `fish_music · flac24bit`，进度 00:21 / 04:55，歌词跟随。全程静音未出声。')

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