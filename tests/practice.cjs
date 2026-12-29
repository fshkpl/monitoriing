/* Сквозная проверка практики и взрослых освобождённых: node tests/practice.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const store=new Map(),handlers={},app={innerHTML:''},books=[];
const document={getElementById:id=>id==='app'?app:null,documentElement:{classList:{toggle(){}}},
  createElement(){return {click(){},remove(){}}},addEventListener(type,fn){handlers[type]=fn},body:{append(){}},hidden:false};
const sandbox={document,window:{FSHK_CONFIG:{},confirm:()=>true,scrollTo(){}},crypto:webcrypto,Date,Intl,Blob,TextEncoder,
  URL:{createObjectURL:()=>`blob:local`,revokeObjectURL(){}},
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  FormData:class{constructor(form){this.form=form}get(k){return this.form.fields?.[k]??''}getAll(k){return this.form.fields?.[k]??[]}},
  setTimeout,clearTimeout,setInterval,clearInterval,console};
sandbox.window.FSHKXLSX={workbook(sheets){books.push(sheets);return new Blob(['xlsx']);}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),sandbox);
const saved=()=>JSON.parse(store.get('fshk-demo'));
async function click(dataset,nav=false){const node={dataset};await handlers.click({target:{closest:q=>q===(nav?'[data-nav]':'[data-action]')?node:null}})}
async function submit(id,fields,dataset={}){await handlers.submit({preventDefault(){},target:{id,fields,dataset}})}
const localDay=()=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Qyzylorda',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),p=k=>parts.find(x=>x.type===k).value;return `${p('year')}-${p('month')}-${p('day')}`};
(async()=>{
  const today=localDay(),year=Number(today.slice(0,4))-(Number(today.slice(5,7))<9?1:0);
  const weekdays=Array.from({length:18},(_,i)=>{const d=new Date(`${today}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-i);return d;})
    .filter(d=>d.toISOString().slice(0,10)>=`${year}-09-01`&&![0,6].includes(d.getUTCDay()));
  const markDay=weekdays[0].toISOString().slice(0,10),otherDay=weekdays[1].toISOString().slice(0,10);
  await click({nav:'attendance'},true);
  await handlers.change({target:{id:'att-month',value:markDay.slice(0,7)}});
  await click({action:'att-day',day:markDay});
  assert.match(app.innerHTML,/data-action="att-practice-open"/);
  await click({action:'att-practice-open'});
  await submit('att-practice-form',{start:markDay,end:markDay,students:['demo-s1','demo-s2','demo-s3']},{period:''});
  assert.equal(saved().studentPractice.filter(p=>!p.deleted_at).length,3);
  assert.match(app.innerHTML,/На практике/);
  await click({action:'att-practice-open'});
  await submit('att-practice-form',{start:markDay,end:markDay,students:['demo-s1']},{period:''});
  assert.equal(saved().studentPractice.filter(p=>!p.deleted_at).length,3);
  await click({action:'close-modal'});
  await click({action:'att-mark',id:'demo-s1',status:''});
  await click({action:'att-mark',id:'demo-s2',status:'sick'});
  await click({action:'att-mark',id:'demo-s3',status:'absent'});
  const tomorrow=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  if(tomorrow<`${year+1}-09-01`){
    await click({action:'att-practice-open'});
    await submit('att-practice-form',{start:tomorrow,end:tomorrow,students:['demo-s4']},{period:''});
  }
  await click({nav:'attendance-analytics'},true);
  assert.match(app.innerHTML,/Производственная практика/);
  assert.match(app.innerHTML,/Нет на практике/);
  assert.match(app.innerHTML,/Больничный на практике/);
  await click({action:'att-export',kind:'practice'});
  const practiceBook=books.at(-1);
  assert.deepEqual(Array.from(practiceBook,s=>s.name),['По студентам','Исключения','Периоды','Состав группы']);
  const practiceRows=practiceBook[0].rows;
  assert.ok(practiceRows.some(r=>r[2]==='Арина Смирнова'&&r[3]===1&&r[4]===0&&r[5]===0));
  assert.ok(practiceRows.some(r=>r[2]==='Виктор Орлов'&&r[5]===1));
  assert.ok(practiceRows.some(r=>r[2]==='Мария Иванова'&&r[4]===1));
  assert.ok(!practiceRows.some(r=>r[2]==='Данияр Садыков'));
  await click({action:'att-open-group',id:'demo-g1'});
  await handlers.change({target:{id:'att-month',value:markDay.slice(0,7)}});
  await click({action:'att-day',day:markDay});
  await click({action:'att-practice-open'});
  const period=saved().studentPractice.find(p=>p.student_id==='demo-s1'&&!p.deleted_at);
  await click({action:'att-practice-edit',id:period.id});
  assert.match(app.innerHTML,/Сохранить период/);
  await submit('att-practice-form',{start:markDay,end:markDay},{period:period.id});
  assert.equal(saved().studentPractice.find(p=>p.id===period.id).end_on,markDay);
  await handlers.change({target:{id:'demo-role',value:'d4'}});
  await click({nav:'attendance'},true);
  await handlers.change({target:{id:'att-month',value:markDay.slice(0,7)}});
  await click({action:'att-day',day:markDay});
  assert.doesNotMatch(app.innerHTML,/data-action="att-practice-open"/);
  const before=saved().attendanceMarks.find(m=>m.student_id==='demo-s1'&&m.day===markDay)?.status||null;
  await click({action:'att-mark',id:'demo-s1',status:'sick'});
  assert.equal(saved().attendanceMarks.find(m=>m.student_id==='demo-s1'&&m.day===markDay)?.status||null,before);
  await handlers.change({target:{id:'demo-role',value:'d2'}});
  await click({nav:'attendance'},true);
  await handlers.change({target:{id:'att-month',value:markDay.slice(0,7)}});
  await click({action:'att-day',day:markDay});
  await click({action:'att-practice-open'});
  await submit('att-practice-form',{start:markDay,end:markDay,students:['demo-s5']},{period:''});
  assert.ok(saved().studentPractice.some(p=>p.student_id==='demo-s5'&&!p.deleted_at));
  await handlers.change({target:{id:'demo-role',value:'d1'}});
  await click({nav:'attendance'},true);
  await handlers.change({target:{id:'att-month',value:otherDay.slice(0,7)}});
  await click({action:'att-day',day:otherDay});
  const otherRow=app.innerHTML.match(/class="att-student [^"]*">[\s\S]*?data-id="demo-s1"[\s\S]*?<\/div>/)?.[0]||'';
  assert.doesNotMatch(otherRow,/Нет на практике/);
  await handlers.change({target:{id:'att-month',value:markDay.slice(0,7)}});
  await click({action:'att-day',day:markDay});
  await click({action:'att-student-open',id:'demo-s1'});
  await submit('att-student-form',{full_name:'Арина Смирнова',excluded:'on'},{id:'demo-s1'});
  assert.match(app.innerHTML,/Взрослые освобождённые: 1/);
  assert.match(app.innerHTML,/1П-21 \(5\)/);
  assert.doesNotMatch(app.innerHTML,/Выбывшие: 1/);
  await click({action:'att-export',kind:'roster'});
  const rosterBook=books.at(-1),adult=rosterBook[0].rows.find(r=>r[1]==='Арина Смирнова');
  assert.equal(adult[2],'Взрослый освобождённый');
  assert.ok(adult.slice(3).every(v=>v===''||v===0));
  await click({nav:'attendance-analytics'},true);
  await handlers.change({target:{id:'att-analytics-group',value:'demo-g1'}});
  const membership=app.innerHTML.match(/class="att-metric membership"[\s\S]*?<\/div>/)?.[0]||'';
  assert.match(membership,/<strong>5<\/strong>/);
  assert.match(membership,/Включая взрослых освобождённых: 1/);
  assert.match(app.innerHTML,/Отмечено за [\s\S]*?из студентов для ведомости/);
  await handlers.change({target:{dataset:{attLine:'absent'},checked:true}});
  assert.equal(JSON.parse(store.get('fshk-attendance-lines:d1')).absent,true);
  await click({nav:'attendance'},true);
  await click({nav:'attendance-analytics'},true);
  assert.match(app.innerHTML,/data-att-line="absent" checked/);
  await click({action:'att-export',kind:'year'});
  assert.ok(books.at(-1).find(s=>s.name==='Состав группы').rows.some(r=>r[1]==='Арина Смирнова'&&r[2]==='Взрослый освобождённый'));
  assert.ok(!books.at(-1).find(s=>s.name==='По студентам').rows.some(r=>r[1]==='Арина Смирнова'));
  console.log('PASS: практика по студентам, исключения, права, взрослая категория и Excel');
  process.exit(0);
})().catch(error=>{console.error(error);process.exit(1)});
