/* Демо-редактор OOXML: меняет текст Word и значения Excel, сохраняя прочие части архива. */
(() => {
  'use strict';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  const u16 = (bytes, offset) => bytes[offset] | bytes[offset + 1] << 8;
  const u32 = (bytes, offset) => (bytes[offset] | bytes[offset + 1] << 8 | bytes[offset + 2] << 16 | bytes[offset + 3] << 24) >>> 0;
  const put16 = (view, offset, value) => view.setUint16(offset, value, true);
  const put32 = (view, offset, value) => view.setUint32(offset, value >>> 0, true);
  const xml = source => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Документ содержит повреждённый XML');
    return doc;
  };
  const serialize = doc => new XMLSerializer().serializeToString(doc);
  const elements = (root, namespace, name) => Array.from(root.getElementsByTagNameNS(namespace, name));
  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) { crc ^= byte; for (let i=0;i<8;i++) crc = crc & 1 ? crc >>> 1 ^ 0xedb88320 : crc >>> 1; }
    return (crc ^ -1) >>> 0;
  }
  async function unzip(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.length > 52428800) throw new Error('Файл больше 50 МБ');
    let end = -1;
    for (let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--) if (u32(bytes,i)===0x06054b50) { end=i; break; }
    if (end<0) throw new Error('Файл Word/Excel повреждён или защищён паролем');
    const count=u16(bytes,end+10), records=new Map(); let at=u32(bytes,end+16);
    if (count>20000) throw new Error('Слишком много частей документа');
    for (let i=0;i<count;i++) {
      if (u32(bytes,at)!==0x02014b50) throw new Error('Неверная структура архива');
      const flag=u16(bytes,at+8), method=u16(bytes,at+10), size=u32(bytes,at+20), unpacked=u32(bytes,at+24);
      const nameLength=u16(bytes,at+28), extra=u16(bytes,at+30), comment=u16(bytes,at+32), local=u32(bytes,at+42);
      if (flag&1 || ![0,8].includes(method) || local+30>bytes.length) throw new Error('Неподдерживаемый формат архива');
      const name=decoder.decode(bytes.subarray(at+46,at+46+nameLength));
      const start=local+30+u16(bytes,local+26)+u16(bytes,local+28);
      if (start+size>bytes.length || records.has(name)) throw new Error('Файл содержит повреждённые части');
      records.set(name,{name,method,compressed:bytes.slice(start,start+size),size:unpacked,crc:u32(bytes,at+16),modified:null});
      at+=46+nameLength+extra+comment;
    }
    return {
      records,
      async text(name) {
        const record=records.get(name); if(!record) throw new Error(`В документе не найден ${name}`);
        if(record.size>20000000) throw new Error('Слишком большая XML-часть документа');
        if(record.modified) return decoder.decode(record.modified);
        const data=record.method===0 ? record.compressed : new Uint8Array(await new Response(new Blob([record.compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        if(data.length!==record.size) throw new Error('Не удалось прочесть часть документа');
        return decoder.decode(data);
      },
      setText(name,content) { const record=records.get(name); if(!record) throw new Error('Часть документа не найдена'); record.modified=encoder.encode(content); },
      pack(type) {
        const parts=[], central=[]; let offset=0, centralSize=0;
        for(const record of records.values()) {
          const name=encoder.encode(record.name), payload=record.modified||record.compressed;
          const method=record.modified?0:record.method, unpacked=record.modified?payload.length:record.size;
          const crc=record.modified?crc32(payload):record.crc;
          const local=new Uint8Array(30+name.length), lv=new DataView(local.buffer);
          put32(lv,0,0x04034b50); put16(lv,4,20); put16(lv,6,0x800); put16(lv,8,method);
          put32(lv,14,crc); put32(lv,18,payload.length); put32(lv,22,unpacked); put16(lv,26,name.length); local.set(name,30);
          parts.push(local,payload);
          const directory=new Uint8Array(46+name.length), dv=new DataView(directory.buffer);
          put32(dv,0,0x02014b50); put16(dv,4,20); put16(dv,6,20); put16(dv,8,0x800); put16(dv,10,method);
          put32(dv,16,crc); put32(dv,20,payload.length); put32(dv,24,unpacked); put16(dv,28,name.length); put32(dv,42,offset); directory.set(name,46);
          central.push(directory); offset+=local.length+payload.length; centralSize+=directory.length;
        }
        const end=new Uint8Array(22), ev=new DataView(end.buffer);
        put32(ev,0,0x06054b50); put16(ev,8,records.size); put16(ev,10,records.size); put32(ev,12,centralSize); put32(ev,16,offset);
        return new Blob([...parts,...central,end],{type});
      }
    };
  }
  const column = n => { let name=''; while(n>0){n--; name=String.fromCharCode(65+n%26)+name; n=Math.floor(n/26);} return name; };
  const number = ref => [...ref.matchAll(/[A-Z]/g)].reduce((n,[ch])=>n*26+ch.charCodeAt(0)-64,0);
  function paragraphText(p) { return elements(p,W,'t').map(t=>t.textContent).join(''); }
  async function open(blob,name) {
    const zip=await unzip(blob), kind=/\.xlsx$/i.test(name)?'sheet':'word';
    if (kind==='word') {
      const document=xml(await zip.text('word/document.xml'));
      const all=elements(document,W,'p');
      return { kind,zip,paragraphs:all.slice(0,300).map(paragraphText),visible:Math.min(all.length,300),hidden:Math.max(0,all.length-300) };
    }
    const workbook=xml(await zip.text('xl/workbook.xml'));
    const relations=xml(await zip.text('xl/_rels/workbook.xml.rels'));
    const strings=zip.records.has('xl/sharedStrings.xml') ? elements(xml(await zip.text('xl/sharedStrings.xml')),S,'si').map(si=>elements(si,S,'t').map(t=>t.textContent).join('')) : [];
    const rels=new Map(Array.from(relations.getElementsByTagName('*')).filter(e=>e.localName==='Relationship').map(e=>[e.getAttribute('Id'),e.getAttribute('Target')]));
    const sheets=[];
    for (const sheet of elements(workbook,S,'sheet')) {
      const target=rels.get(sheet.getAttributeNS(R,'id')); if(!target) continue;
      const url=new URL(target,'https://office.local/xl/workbook.xml'); const part=url.pathname.replace(/^\//,'');
      if(!zip.records.has(part)) continue;
      const document=xml(await zip.text(part)), cells={}, original={}; let rows=0,cols=0;
      for(const cell of elements(document,S,'c')) {
        const ref=cell.getAttribute('r'); if(!ref || !/^[A-Z]+\d+$/.test(ref)) continue;
        const r=Number(ref.match(/\d+/)[0]), c=number(ref.match(/^[A-Z]+/)[0]); rows=Math.max(rows,r); cols=Math.max(cols,c);
        if(r>60||c>16) continue;
        const formula=elements(cell,S,'f')[0], value=elements(cell,S,'v')[0];
        const text=formula?`=${formula.textContent}`:cell.getAttribute('t')==='s'?strings[Number(value?.textContent||0)]||'':cell.getAttribute('t')==='inlineStr'?elements(cell,S,'t').map(t=>t.textContent).join(''):value?.textContent||'';
        cells[ref]=text; original[ref]=text;
      }
      sheets.push({name:sheet.getAttribute('name')||'Лист',part,document,cells,original,rows:Math.max(12,Math.min(rows,60)),cols:Math.max(8,Math.min(cols,16)),hidden:rows>60||cols>16});
    }
    if(!sheets.length) throw new Error('Не удалось открыть листы Excel');
    return {kind,zip,sheets,sheet:0};
  }
  async function save(model) {
    if(model.kind==='word') {
      const document=xml(await model.zip.text('word/document.xml'));
      const all=elements(document,W,'p');
      model.paragraphs.forEach((value,i)=>{
        if(i>=model.visible) return;
        const p=all[i], texts=elements(p,W,'t');
        if(!texts.length) { const run=document.createElementNS(W,'w:r'), text=document.createElementNS(W,'w:t');run.append(text);p.append(run);texts.push(text); }
        texts[0].textContent=value; texts[0].setAttribute('xml:space','preserve');
        texts.slice(1).forEach(node=>node.textContent='');
      });
      const body=elements(document,W,'body')[0], section=Array.from(body.children).find(e=>e.localName==='sectPr');
      for(const value of model.paragraphs.slice(model.visible)) {
        const p=document.createElementNS(W,'w:p'), r=document.createElementNS(W,'w:r'), t=document.createElementNS(W,'w:t');
        t.setAttribute('xml:space','preserve');t.textContent=value;r.append(t);p.append(r);body.insertBefore(p,section||null);
      }
      model.zip.setText('word/document.xml',serialize(document));
      return model.zip.pack('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    }
    let hasFormula=false;
    for(const sheet of model.sheets) {
      const doc=sheet.document, sheetData=elements(doc,S,'sheetData')[0];
      if(!sheetData) throw new Error('Структура листа Excel повреждена');
      for(const [ref,value] of Object.entries(sheet.cells)) {
        if(value===sheet.original[ref] || (sheet.original[ref]===undefined && !value)) continue;
        const rowNumber=Number(ref.match(/\d+/)[0]), colNumber=number(ref.match(/^[A-Z]+/)[0]);
        let row=Array.from(sheetData.children).find(e=>e.localName==='row'&&Number(e.getAttribute('r'))===rowNumber);
        if(!row) {
          row=doc.createElementNS(S,'row');row.setAttribute('r',String(rowNumber));
          const next=Array.from(sheetData.children).find(e=>e.localName==='row'&&Number(e.getAttribute('r'))>rowNumber);
          sheetData.insertBefore(row,next||null);
        }
        let cell=Array.from(row.children).find(e=>e.localName==='c'&&e.getAttribute('r')===ref);
        if(!cell) {
          cell=doc.createElementNS(S,'c');cell.setAttribute('r',ref);
          const next=Array.from(row.children).find(e=>e.localName==='c'&&number((e.getAttribute('r')||'').match(/^[A-Z]+/)?.[0]||'')>colNumber);
          row.insertBefore(cell,next||null);
        }
        for(const child of Array.from(cell.children)) if(['f','v','is'].includes(child.localName)) child.remove();
        if(value.startsWith('=')) {
          cell.removeAttribute('t');const formula=doc.createElementNS(S,'f');formula.textContent=value.slice(1);cell.append(formula);hasFormula=true;
        } else if (/^-?\d+(\.\d+)?$/.test(value)) {
          cell.removeAttribute('t');const numberValue=doc.createElementNS(S,'v');numberValue.textContent=value;cell.append(numberValue);
        } else {
          cell.setAttribute('t','inlineStr');const inline=doc.createElementNS(S,'is'), text=doc.createElementNS(S,'t');
          text.textContent=value;text.setAttribute('xml:space','preserve');inline.append(text);cell.append(inline);
        }
      }
      model.zip.setText(sheet.part,serialize(doc));
    }
    if(hasFormula) {
      const workbook=xml(await model.zip.text('xl/workbook.xml'));
      let calc=elements(workbook,S,'calcPr')[0];if(!calc){calc=workbook.createElementNS(S,'calcPr');workbook.documentElement.append(calc);}
      calc.setAttribute('fullCalcOnLoad','1');model.zip.setText('xl/workbook.xml',serialize(workbook));
    }
    return model.zip.pack('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  window.FSHKOfficeLite={open,save,column,unzip};
})();
