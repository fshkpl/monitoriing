/* Проверка настоящих OOXML-архивов без установки npm-пакетов. */
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const context={window:{},TextDecoder,TextEncoder,Uint8Array,DataView,Blob,Response,DecompressionStream,URL};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','office-lite.js'),'utf8'),context);
const {unzip}=context.window.FSHKOfficeLite;

(async()=>{
  for(const [extension,part,original,replacement] of [
    ['docx','word/document.xml','Рабочий документ','Обновлённый документ'],
    ['xlsx','xl/worksheets/sheet1.xml','&#1055;','&#1053;']
  ]){
    const source=new Blob([fs.readFileSync(path.join(__dirname,'..','assets',`template.${extension}`))]);
    const archive=await unzip(source),before=await archive.text(part);
    assert.ok(before.includes(original),`${extension}: исходный текст`);
    archive.setText(part,before.replace(original,replacement));
    const result=archive.pack('application/octet-stream');
    const reopened=await unzip(result),after=await reopened.text(part);
    assert.ok(after.includes(replacement),`${extension}: изменение сохранено`);
    assert.equal(reopened.records.size,archive.records.size,`${extension}: остальные части сохранены`);
    assert.ok((await reopened.text('[Content_Types].xml')).includes('Override'),`${extension}: структура Office сохранена`);
  }
  console.log('PASS: Word и Excel распаковываются, редактируются и собираются обратно');
})().catch(error=>{console.error(error);process.exitCode=1;});
