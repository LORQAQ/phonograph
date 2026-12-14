'use strict'
/* 更新手机端 KEEP 音源白名单 */
const path = require('node:path')
const fs = require('node:fs')
process.chdir(path.resolve(__dirname, '..'))

const p = 'mobile/www/api-mobile.js'
const lines = fs.readFileSync(p, 'utf8').split('\n')
let n = 0
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('const KEEP = [')) {
    const old = lines[i]
    lines[i] = "  const KEEP = ['qixian', 'lxsource', 'kxh', 'fish', 'stellarwave', 'freelisten']"
    console.log('  旧: ' + old.trim())
    console.log('  新: ' + lines[i].trim())
    n++
  }
}
if (n) { fs.writeFileSync(p, lines.join('\n'), 'utf8'); console.log('✓ KEEP 已更新 (' + n + ' 处)') }
else console.log('⚠ 未找到 KEEP')