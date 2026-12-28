/* Small, dependency-free XLSX writer for administrative reports. */
(() => {
  'use strict';
  const encoder = new TextEncoder();
  const xml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  const col = n => {let result='';while(n){n--;result=String.fromCharCode(65+n%26)+result;n=Math.floor(n/26);}return result;};
  const u16 = (view,at,n) => view.setUint16(at,n,true);
  const u32 = (view,at,n) => view.setUint32(at,n>>>0,true);
  function crc32(bytes) {let n=-1;for(const byte of bytes){n^=byte;for(let i=0;i<8;i++)n=n&1?n>>>1^0xedb88320:n>>>1;}return (n^-1)>>>0;}
  function zip(entries) {
    const parts=[],directory=[];let offset=0,centralSize=0;
    for(const [path,body] of entries){
      const name=encoder.encode(path),content=encoder.encode(body),checksum=crc32(content);
      const local=new Uint8Array(30+name.length),l=new DataView(local.buffer);
      u32(l,0,0x04034b50);u16(l,4,20);u16(l,6,0x800);u32(l,14,checksum);u32(l,18,content.length);u32(l,22,content.length);u16(l,26,name.length);local.set(name,30);
      const central=new Uint8Array(46+name.length),c=new DataView(central.buffer);
      u32(c,0,0x02014b50);u16(c,4,20);u16(c,6,20);u16(c,8,0x800);u32(c,16,checksum);u32(c,20,content.length);u32(c,24,content.length);u16(c,28,name.length);u32(c,42,offset);central.set(name,46);
      parts.push(local,content);directory.push(central);offset+=local.length+content.length;centralSize+=central.length;
    }
    const end=new Uint8Array(22),e=new DataView(end.buffer);
    u32(e,0,0x06054b50);u16(e,8,entries.length);u16(e,10,entries.length);u32(e,12,centralSize);u32(e,16,offset);
    return new Blob([...parts,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  function worksheet(rows) {
    if(!rows.length) rows=[['Нет данных']];
    const width=Math.max(1,...rows.map(r=>r.length)),bounds=Array.from({length:width},(_,i)=>Math.min(58,Math.max(12,...rows.slice(0,150).map(r=>String(r[i]??'').length+3))));
    const cols=bounds.map((n,i)=>`<col min="${i+1}" max="${i+1}" width="${n}" customWidth="1"/>`).join('');
    const content=rows.map((row,r)=>`<row r="${r+1}">${row.map((value,c)=>{
      const ref=col(c+1)+(r+1),style=r===0?1:r%2===0?2:0;
      return typeof value==='number'&&Number.isFinite(value)
        ? `<c r="${ref}" s="${style}"><v>${value}</v></c>`
        : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const last=col(width)+rows.length;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>${cols}</cols><sheetData>${content}</sheetData><autoFilter ref="A1:${last}"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
  }
  function workbook(sheets) {
    if(!Array.isArray(sheets)||!sheets.length)throw new Error('Для Excel нужен хотя бы один лист');
    const entries=[
      ['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sheet,i)=>`<sheet name="${xml(String(sheet.name||`Лист ${i+1}`).slice(0,31).replace(/[\[\]*/?:\\]/g,'_'))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml','<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Aptos"/><color rgb="FF192B3D"/></font><font><b/><sz val="11"/><name val="Aptos"/><color rgb="FFFFFFFF"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF28517F"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F0F4"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
    ];
    sheets.forEach(sheet=>entries.push([`xl/worksheets/sheet${entries.filter(([p])=>p.startsWith('xl/worksheets/')).length+1}.xml`,worksheet(sheet.rows)]));
    return zip(entries);
  }
  window.FSHKXLSX={workbook};
})();
