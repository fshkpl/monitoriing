/* Сквозная проверка ведомости в демо без сети: node tests/attendance.cjs */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const store=new Map(),handlers={},app={innerHTML:''},nodes={};
const downloads=[];
const document={getElementById:id=>id==='app'?app:nodes[id]||null,documentElement:{classList:{toggle(){}}},
  createElement(){return {click(){downloads.push(this.download)},remove(){}}},addEventListener(type,fn){handlers[type]=fn},body:{append(){}},hidden:false};
const URLMock={createObjectURL:()=>`blob:local`,revokeObjectURL(){}};
let restoredScroll=null;
const sandbox={document,window:{FSHK_CONFIG:{},confirm:()=>true,scrollY:410,scrollTo:(_x,y)=>{restoredScroll=y}},crypto:webcrypto,Date,Intl,Blob,TextEncoder,URL:URLMock,
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  FormData:class {constructor(form){this.form=form}get(k){return this.form.fields?.[k]??''}getAll(k){return this.form.fields?.[k]??[]}},
  setTimeout,clearTimeout,setInterval,clearInterval,console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../xlsx-export.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),sandbox);
async function click(dataset,nav=false){const node={dataset};await handlers.click({target:{closest:q=>q===(nav?'[data-nav]':'[data-action]')?node:null}})}
async function submit(id,fields,dataset={}){await handlers.submit({preventDefault(){},target:{id,fields,dataset}})}
const saved=()=>JSON.parse(store.get('fshk-demo'));
const localDay=()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Qyzylorda',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),v=k=>p.find(x=>x.type===k).value;return `${v('year')}-${v('month')}-${v('day')}`};
(async()=>{
  await click({nav:'attendance'},true);
  assert.match(app.innerHTML,/Посещаемость/);
  assert.match(app.innerHTML,/Арина Смирнова/);
  const studentName=app.innerHTML.indexOf('Арина Смирнова');
  const studentMark=app.innerHTML.indexOf('data-action="att-mark" data-id="demo-s1"');
  const studentNote=app.innerHTML.indexOf('data-action="att-notes-open" data-id="demo-s1"');
  const studentEdit=app.innerHTML.indexOf('data-action="att-student-open" data-id="demo-s1"');
  assert.ok(studentName>=0&&studentName<studentMark&&studentMark<studentNote&&studentNote<studentEdit);
  const today=localDay();
  const markDay=Array.from({length:Number(today.slice(8))},(_,i)=>`${today.slice(0,7)}-${String(i+1).padStart(2,'0')}`)
    .reverse().find(day=>![0,6].includes(new Date(`${day}T12:00:00Z`).getUTCDay()));
  await click({action:'att-day',day:markDay});
  await click({action:'att-mark',id:'demo-s1',status:'left_early'});
  assert.equal(saved().attendanceMarks.find(x=>x.student_id==='demo-s1'&&x.day===markDay).status,'left_early');
  assert.equal(restoredScroll,410);
  assert.match(app.innerHTML,/Ушли с занятий: [1-9]/);
  const startYear=Number(today.slice(0,4))-(Number(today.slice(5,7))<9?1:0);
  const sundayMonth=Array.from({length:12},(_,i)=>new Date(Date.UTC(startYear,8+i,1)).toISOString().slice(0,7))
    .find(month=>new Date(`${month}-01T12:00:00Z`).getUTCDay()===0);
  await handlers.change({target:{id:'att-month',value:sundayMonth}});
  await click({action:'att-holidays-open'});
  const calendar=app.innerHTML.match(/<div class="att-holiday-grid"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(calendar);
  assert.match(calendar,/Пн[\s\S]*Вт[\s\S]*Ср[\s\S]*Чт[\s\S]*Пт[\s\S]*Сб[\s\S]*Вс/);
  assert.equal((calendar.match(/class="att-holiday-empty"/g)||[]).length,6);
  assert.match(calendar,new RegExp(`value="${sundayMonth}-01"[^>]*checked`));
  assert.doesNotMatch(calendar,new RegExp(`value="${sundayMonth}-02"[^>]*checked`));
  const weekendDays=Array.from({length:new Date(Date.UTC(Number(sundayMonth.slice(0,4)),Number(sundayMonth.slice(5)),0)).getUTCDate()},(_,i)=>`${sundayMonth}-${String(i+1).padStart(2,'0')}`)
    .filter(day=>[0,6].includes(new Date(`${day}T12:00:00Z`).getUTCDay()));
  await submit('att-holidays-form',{holiday:weekendDays.filter(day=>day!==`${sundayMonth}-01`)});
  assert.equal(saved().attendanceHolidays.find(h=>h.group_id==='demo-g1'&&h.day===`${sundayMonth}-01`)?.is_off,false);
  await click({action:'att-holidays-open'});
  const opened=app.innerHTML.match(/<div class="att-holiday-grid"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.doesNotMatch(opened,new RegExp(`value="${sundayMonth}-01"[^>]*checked`));
  await submit('att-holidays-form',{holiday:weekendDays});
  assert.equal(saved().attendanceHolidays.find(h=>h.group_id==='demo-g1'&&h.day===`${sundayMonth}-01`)?.is_off,true);
  await handlers.change({target:{id:'att-month',value:today.slice(0,7)}});
  await click({action:'att-day',day:markDay});
  await click({action:'att-student-open',id:'demo-s1'});
  await submit('att-student-form',{full_name:'Арина Смирнова',excluded:'on'},{id:'demo-s1'});
  assert.equal(saved().students.find(x=>x.id==='demo-s1').excluded,true);
  assert.doesNotMatch(app.innerHTML,/data-action="att-mark" data-id="demo-s1"/);
  await click({action:'att-holidays-open'});
  await submit('att-holidays-form',{holiday:[markDay]});
  assert.match(app.innerHTML,/Этот день отмечен серым как выходной/);
  await click({action:'att-holidays-open'});
  await submit('att-holidays-form',{holiday:Array.from({length:new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate()},(_,i)=>`${today.slice(0,7)}-${String(i+1).padStart(2,'0')}`)
    .filter(day=>[0,6].includes(new Date(`${day}T12:00:00Z`).getUTCDay()))});
  await click({action:'att-student-open'});
  await submit('att-student-form',{full_name:'Новый Студент',excluded:''},{id:''});
  assert.ok(saved().students.some(s=>s.full_name==='Новый Студент'));
  await click({action:'att-import-open'});
  await handlers.change({target:{id:'att-import-file',files:[{text:async()=> 'Группа;ФИО\n1ЖМ-1;Тестовый Студент\n'}]}});
  assert.match(app.innerHTML,/1 студентов · 1 групп/);
  await click({action:'att-import-run'});
  assert.ok(saved().groups.some(g=>g.name==='1ЖМ-1'));
  await click({nav:'groups'},true);
  await click({action:'edit-group',id:'demo-g2'});
  await submit('group-form',{name:'2 ЭГС-9А',academic_year:saved().groups.find(g=>g.id==='demo-g2').academic_year,course:'2'},{id:'demo-g2'});
  assert.equal(saved().groups.find(g=>g.id==='demo-g2').name,'2ЭГС-9А');
  await click({action:'new-group'});
  await submit('group-form',{name:'3ЖМ-1',academic_year:saved().groups.find(g=>g.id==='demo-g2').academic_year,course:'3'},{id:''});
  await click({nav:'attendance'},true);
  const options=app.innerHTML.match(/<select id="att-group"[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(options);
  assert.ok(options.indexOf('1 курс')<options.indexOf('2 курс')&&options.indexOf('2 курс')<options.indexOf('3 курс'));
  assert.match(options,/2ЭГС-9А/);
  assert.match(app.innerHTML,/Выберите день/);
  await click({nav:'attendance-analytics'},true);
  assert.match(app.innerHTML,/Группы по посещаемости/);
  assert.match(app.innerHTML,/Пришли и ушли/);
  await click({action:'att-export',kind:'analytics'});
  assert.ok(downloads.some(name=>name.endsWith('_аналитика.xlsx')));
  await click({action:'att-export',kind:'year'});
  assert.ok(downloads.some(name=>name.includes('учебный_год')&&name.endsWith('.xlsx')));
  await click({action:'att-presentation-open'});
  await submit('att-presentation-form',{section:['summary','groups','left']});
  assert.ok(downloads.some(name=>name.endsWith('.html')));
  await handlers.change({target:{id:'demo-role',value:'d4'}});
  await click({nav:'attendance'},true);
  assert.match(app.innerHTML,/1П-21/);
  assert.doesNotMatch(app.innerHTML,/data-action="att-student-open"/);
  assert.doesNotMatch(app.innerHTML,/>\+ Студент</);
  assert.doesNotMatch(app.innerHTML,/data-nav="groups"/);
  assert.doesNotMatch(app.innerHTML,/2ЭГС-9 · архив/);
  assert.doesNotMatch(app.innerHTML,/data-nav="attendance-analytics"/);
  for(const id of ['d3','d5']){await handlers.change({target:{id:'demo-role',value:id}});assert.doesNotMatch(app.innerHTML,/data-nav="groups"/);}
  await handlers.change({target:{id:'demo-role',value:'d2'}});
  assert.match(app.innerHTML,/data-nav="groups"/);
  await click({nav:'attendance'},true);
  await click({action:'att-student-open'});await submit('att-student-form',{full_name:'Первый Тестовый'},{id:''});
  await click({action:'att-student-open'});await submit('att-student-form',{full_name:'Второй Тестовый'},{id:''});
  const first=saved().students.find(s=>s.full_name==='Первый Тестовый'),second=saved().students.find(s=>s.full_name==='Второй Тестовый');
  sandbox.window.confirm=()=>false; // Browser prompts may be suppressed: student removal still works.
  await click({action:'att-student-open',id:first.id});await click({action:'att-student-remove',id:first.id});
  await click({action:'att-student-open',id:second.id});await click({action:'att-student-remove',id:second.id});
  assert.ok(saved().students.find(s=>s.id===first.id).removed_at&&saved().students.find(s=>s.id===second.id).removed_at);
  assert.equal(saved().studentEvents.filter(e=>e.event_type==='departed'&&[first.id,second.id].includes(e.student_id)).length,2);
  await click({nav:'attendance-analytics'},true);
  assert.match(app.innerHTML,/Движение студентов/);
  const recent=[];for(let offset=0;offset<14&&recent.length<3;offset++){
    const date=new Date(`${today}T12:00:00Z`);date.setUTCDate(date.getUTCDate()-offset);
    const day=date.toISOString().slice(0,10);if(day<`${startYear}-09-01`)break;
    if(![0,6].includes(date.getUTCDay()))recent.push(day);
  }
  if(recent.length===3){
    await click({action:'att-open-group',id:'demo-g1'});
    for(const day of recent){if(!app.innerHTML.includes(`value="${day.slice(0,7)}"`))await handlers.change({target:{id:'att-month',value:day.slice(0,7)}});await click({action:'att-day',day});await click({action:'att-mark',id:'demo-s2',status:'absent'});}
    await click({nav:'attendance-analytics'},true);
    assert.ok(/Прогулы: 3 учебных дня подряд/.test(app.innerHTML));
    await click({action:'att-risk-open',id:'demo-s2'});
    await submit('att-case-form',{status:'closed',note:'Связались со студентом'},{id:'demo-s2'});
    await click({action:'att-risk-tab',tab:'closed'});
    assert.match(app.innerHTML,/Связались со студентом|Закрытые: 1/);
  }
  const previous={profiles:[{id:'d1',full_name:'Директор',role:'director',active:true},{id:'d4',full_name:'Куратор',role:'teacher',active:true,is_curator:true}],me:{id:'d1'},
    settings:{analytics_roles:[]},tasks:[],assignments:[],events:[],attachments:[],conversations:[],members:[],messages:[],notifications:[],groupCurators:[{group_id:'g1',user_id:'d4'}],
    groups:[{id:'g1',name:'1ЖМ-1',academic_year:'2026/2027',course:1,active:true},{id:'g3',name:'3М-2',academic_year:'2026/2027',course:3,active:true}],
    students:[{id:'s1',group_id:'g1',full_name:'Тестовый Студент',excluded:false,removed_at:null}],attendanceMarks:[{id:'a1',group_id:'g1',student_id:'s1',day:'2027-05-12',status:'present'}],attendanceHolidays:[],
    studentNotes:[{id:'n1',student_id:'s1',author_id:'d4',body:'История сохраняется',created_at:'2027-05-12T12:00:00Z'}],
    studentPractice:[{id:'p1',group_id:'g1',student_id:'s1',start_on:'2027-05-12',end_on:'2027-05-20'}]};
  const futureStore=new Map([['fshk-demo',JSON.stringify(previous)]]);
  const NativeDate=Date;class FutureDate extends NativeDate {constructor(...args){super(...(args.length?args:['2027-08-31T20:00:00Z']))}static now(){return new NativeDate('2027-08-31T20:00:00Z').valueOf()}}
  const futureSandbox={...sandbox,Date:FutureDate,localStorage:{getItem:k=>futureStore.get(k)||null,setItem:(k,v)=>futureStore.set(k,v),removeItem:k=>futureStore.delete(k)}};
  const code=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
  vm.runInNewContext(code,futureSandbox);
  const rolled=JSON.parse(futureStore.get('fshk-demo'));
  assert.ok(rolled.groups.some(g=>g.name==='2ЖМ-1'&&g.active&&g.academic_year==='2027/2028'));
  assert.equal(rolled.groups.find(g=>g.id==='g3').active,false);
  assert.equal(rolled.groups.find(g=>g.id==='g1').active,false);
  const moved=rolled.students.find(s=>s.origin_student_id==='s1');assert.ok(moved);
  assert.ok(rolled.groupCurators.some(c=>c.group_id===moved.group_id&&c.user_id==='d4'));
  assert.ok(rolled.studentNotes.some(n=>n.student_id===moved.id&&n.origin_note_id==='n1'));
  assert.ok(rolled.attendanceMarks.some(m=>m.id==='a1'));
  assert.equal(rolled.studentPractice.find(p=>p.id==='p1')?.group_id,'g1');
  assert.ok(!rolled.studentPractice.some(p=>p.group_id===moved.group_id));
  vm.runInNewContext(code,futureSandbox);
  assert.equal(JSON.parse(futureStore.get('fshk-demo')).students.filter(s=>s.origin_student_id==='s1').length,1);
  console.log('PASS: отметки, исключение взрослых, выходные, импорт, отчёты, доступ куратора и перевод 1 сентября');
})().catch(e=>{console.error(e);process.exitCode=1});
