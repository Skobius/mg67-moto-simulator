import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
for(const id of ['alpine','autumn','north']){
  test(id+' · six model/mode checks and road geometry',()=>{
    const result=execFileSync(process.execPath,['tests/season-drive.mjs',id],{encoding:'utf8'})
    assert.match(result,/PASS/)
  })
}
