'use strict'
/* 手机端 wy/tx 歌单导入补 total/truncated，与桌面端一致 */
const path = require('node:path')
const fs = require('node:fs')
process.chdir(path.resolve(__dirname, '..'))

const p = 'mobile/www/api-mobile.js'
const lines = fs.readFileSync(p, 'utf8').split('\n')
let n = 0

for (let i = 0; i < lines.length; i++) {
  const l = lines[i]
  /* 网易云 */
  if (l.includes("name: pl.name || '网易云歌单', songs, skipped: 0 }")) {
    lines[i] = l.replace(
      'songs, skipped: 0 }',
      'songs, total: (Number(pl.trackCount) || songs.length), truncated: (Number(pl.trackCount) || songs.length) > songs.length, skipped: 0 }')
    n++
  }
  /* QQ */
  if (l.includes("name: cd.dissname || 'QQ歌单', songs, skipped: 0 }")) {
    lines[i] = l.replace(
      'songs, skipped: 0 }',
      'songs, total: (Number(cd.total_song_num) || songs.length), truncated: (Number(cd.total_song_num) || songs.length) > songs.length, skipped: 0 }')
    n++
  }
}

fs.writeFileSync(p, lines.join('\n'), 'utf8')
console.log('✓ 改了 ' + n + ' 处')