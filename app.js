'use strict';
const KEY = 'nhon-trach-weekly-v1:' + location.pathname.replace(/index\.html$/, '');
const statuses = ['Chưa thực hiện','Đang thực hiện','Hoàn thành'];
const weekdays = ['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy','Chủ nhật'];
const $ = id => document.getElementById(id);
const form = $('form');
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function shift(date, days) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0,10);
}
const monday = date => shift(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
const display = date => date.split('-').reverse().join('/');
const searchKey = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1900-01-01' && value <= '9998-12-31' && !Number.isNaN(Date.parse(value)) && shift(value,0) === value;
const validTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
function validTask(t) {
  return t && typeof t.id === 'string' && t.id.length > 0 && t.id.length <= 100 &&
    validDate(t.date) && validTime(t.start) && (t.end === '' || (validTime(t.end) && t.end > t.start)) &&
    Number.isInteger(t.status) && t.status >= 0 && t.status < statuses.length &&
    ['title','place','people','owner'].every((key,i) => typeof t[key] === 'string' && t[key].length <= [300,200,500,150][i]) && t.title.trim();
}
function decode(raw) {
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !Array.isArray(data.tasks) || !data.tasks.every(validTask) ||
      new Set(data.tasks.map(t => t.id)).size !== data.tasks.length) throw Error('Tệp dữ liệu không hợp lệ.');
  return data.tasks;
}
const encode = tasks => JSON.stringify({version:1,tasks},null,2);
let week = monday(today());
let tasks = ['Họp nhóm chuẩn bị hoạt động','Khảo sát địa điểm sinh hoạt','Tổng hợp đề xuất hoạt động'].map((title,i)=>({
  id:'demo-'+i,date:shift(week,i*2),start:'08:00',end:'09:00',title,place:'Phòng sinh hoạt mẫu',
  people:'Nhóm tình nguyện mẫu',owner:'Phụ trách mẫu '+(i+1),status:2-i
}));
let broken = false;
function notice(message) { $('notice').textContent = message; }
function load() {
  let raw;
  try { raw = localStorage.getItem(KEY); }
  catch { notice('Trình duyệt đang chặn bộ nhớ cục bộ.'); return; }
  if (raw === null) return;
  try { tasks = decode(raw); broken = false; }
  catch { tasks = []; broken = true; notice('Dữ liệu cục bộ bị lỗi. Hãy phục hồi từ bản sao lưu.'); }
}
load();
function save(change, restoring = false) {
  try {
    const raw = localStorage.getItem(KEY);
    const current = restoring || raw === null ? tasks : decode(raw);
    const next = change(current);
    localStorage.setItem(KEY,encode(next));
    tasks = next;
    broken = false;
    return true;
  } catch (error) {
    notice(error.message || 'Không thể lưu vào trình duyệt.');
    return false;
  }
}
function el(tag, content, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (content !== undefined) node.textContent = content;
  return node;
}
function action(label, run) {
  const button = el('button',label);
  button.onclick = run;
  return button;
}
statuses.forEach((label,i)=>{
  $('filter').append(new Option(label,i));
  form.elements.status.append(new Option(label,i));
});
function weekly() {
  return tasks.filter(t=>t.date>=week && t.date<=shift(week,6))
    .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start,'en'));
}
const hours = t => t.end ? t.start+' – '+t.end : t.start;
function details(t) {
  return [['Địa điểm',t.place],['Thành phần',t.people],['Phụ trách',t.owner]]
    .filter(([,value])=>value).map(([label,value])=>label+': '+value);
}
function render() {
  const all = weekly();
  const range = display(week)+' – '+display(shift(week,6));
  $('range').textContent = $('hero-week').textContent = range;
  $('jump').value = week;
  $('add').disabled = $('backup').disabled = broken;
  $('stats').replaceChildren(...['Tổng công tác',...statuses].map((label,i)=>{
    const card = el('article',undefined,'stat');
    card.append(el('span',label),el('strong',i===0 ? all.length : all.filter(t=>t.status===i-1).length));
    return card;
  }));
  const term = searchKey($('search').value.trim());
  const status = $('filter').value;
  const visible = all.filter(t=>(status==='' || t.status===Number(status)) &&
    searchKey([t.title,t.place,t.people,t.owner].join(' ')).includes(term));
  $('calendar').replaceChildren(...weekdays.map((day,i)=>{
    const date = shift(week,i);
    const section = el('section',undefined,'day');
    const head = el('div',undefined,'day-head');
    head.append(el('strong',day),document.createElement('br'),el('time',display(date)));
    const body = el('div',undefined,'day-body');
    const entries = visible.filter(t=>t.date===date);
    if (!entries.length) body.append(el('p',term || status!=='' ? 'Không có mục phù hợp' : 'Chưa có lịch','empty'));
    for (const t of entries) {
      const card = el('article',undefined,'task');
      const main = el('div');
      main.append(el('h3',t.title),...details(t).map(line=>el('p',line)),el('span',statuses[t.status],'badge s'+t.status));
      const actions = el('div',undefined,'controls');
      actions.append(action('Sửa',()=>edit(t)),action('Xóa',()=>{
        if (confirm('Xóa công tác “'+t.title+'”?') && save(items=>items.filter(item=>item.id!==t.id))) {
          notice('Đã xóa công tác.');
          render();
        }
      }));
      card.append(el('strong',hours(t)),main,actions);
      body.append(card);
    }
    section.append(head,body);
    return section;
  }));
  printSheet(all,range);
}
const scheduleColumns = ['Ngày','Giờ','Nội dung và tiến độ','Địa điểm và thành phần'];
function scheduleRows(all) {
  const rows = [];
  weekdays.forEach((day,i)=>{
    const date = shift(week,i);
    const entries = all.filter(t=>t.date===date);
    for (const t of entries.length ? entries : [null]) {
      rows.push([day+'\n'+display(date),t ? hours(t) : '—',t ? t.title+'\n'+statuses[t.status] : 'Chưa có lịch',
        t ? details(t).join('\n') : '']);
    }
  });
  return rows;
}
function printSheet(all,range) {
  const table = el('table');
  const header = table.createTHead().insertRow();
  scheduleColumns.forEach(text=>header.append(el('th',text)));
  const body = table.createTBody();
  for (const cells of scheduleRows(all)) {
    const row = body.insertRow();
    cells.forEach(text=>row.append(el('td',text)));
  }
  $('print-sheet').replaceChildren(el('p','ĐOÀN PHƯỜNG NHƠN TRẠCH'),el('h1','LỊCH CÔNG TÁC TUẦN'),el('p',range),table);
}
function zipWordParts(parts) {
  const encoder = new TextEncoder();
  const files = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;

  // DOCX is a ZIP archive. Stored entries avoid a runtime dependency.
  for (const [filename, xml] of Object.entries(parts)) {
    const name = encoder.encode(filename);
    const data = encoder.encode(xml);
    let crc = 0xffffffff;
    for (const byte of data) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    crc ^= 0xffffffff;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(14, 33, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, data.length, true);
    central.setUint32(24, data.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);

    files.push(local.buffer, name, data);
    directory.push(central.buffer, name);
    offset += local.byteLength + name.length + data.length;
    directorySize += central.byteLength + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length / 2, true);
  end.setUint16(10, directory.length / 2, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...files, ...directory, end.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
}
function wordSchedule(all,range) {
  const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;'};
  const paragraph = (text, {bold=false, center=false, size=28, after=60}={}) => {
    const lines = text.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'')
      .split(/\r\n|\r|\n/).map(line=>'<w:t xml:space="preserve">'+line.replace(/[&<>]/g,char=>entities[char])+'</w:t>');
    return `<w:p><w:pPr><w:spacing w:after="${after}" w:line="360" w:lineRule="auto"/>${center ? '<w:jc w:val="center"/>' : ''}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr>${lines.join('<w:br/>')}</w:r></w:p>`;
  };
  const widths = [1550,1250,3600,3238];
  const tableRow = (cells, heading=false) => {
    const content = cells.map((cell,index)=>`<w:tc><w:tcPr><w:tcW w:w="${widths[index]}" w:type="dxa"/>${heading ? '<w:shd w:fill="E4F2EB"/>' : ''}</w:tcPr>${paragraph(cell,{bold:heading,size:24})}</w:tc>`).join('');
    return `<w:tr>${heading ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${content}</w:tr>`;
  };
  const borders = ['top','left','bottom','right','insideH','insideV']
    .map(edge=>`<w:${edge} w:val="single" w:sz="4" w:color="A8B9B0"/>`).join('');
  const grid = widths.map(width=>`<w:gridCol w:w="${width}"/>`).join('');
  const table = `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${tableRow(scheduleColumns,true)}${scheduleRows(all).map(cells=>tableRow(cells)).join('')}</w:tbl>`;
  return zipWordParts({
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraph('ĐOÀN PHƯỜNG NHƠN TRẠCH',{bold:true,center:true})}${paragraph('LỊCH CÔNG TÁC TUẦN',{bold:true,center:true,size:32})}${paragraph(range,{center:true,after:200})}${table}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`
  });
}
let editing = null;
function edit(t) {
  editing = t || null;
  form.reset();
  $('form-error').textContent = '';
  $('form-title').textContent = t ? 'Sửa công tác' : 'Thêm công tác';
  const values = t || {date:monday(today())===week ? today() : week,start:'08:00',status:0};
  for (const key of ['title','date','start','end','place','people','owner','status']) {
    form.elements[key].value = values[key] ?? '';
  }
  $('editor').showModal();
}
form.onsubmit = event=>{
  event.preventDefault();
  const t = Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
  t.id = editing?.id || (globalThis.crypto?.randomUUID?.() ?? Date.now()+'-'+Math.random().toString(36).slice(2));
  t.status = Number(t.status);
  if (!validTask(t)) {
    $('form-error').textContent = 'Kiểm tra nội dung, ngày và giờ. Giờ kết thúc phải sau giờ bắt đầu.';
    return;
  }
  if (!save(items=>{
    if (!editing) return [...items,t];
    const previous = items.find(item=>item.id===editing.id);
    if (JSON.stringify(previous)!==JSON.stringify(editing)) throw Error('Công tác đã thay đổi ở tab khác. Hãy mở lại để sửa.');
    return items.map(item=>item.id===t.id ? t : item);
  })) {
    $('form-error').textContent = $('notice').textContent;
    return;
  }
  week = monday(t.date);
  $('search').value = $('filter').value = '';
  $('editor').close();
  notice('Đã lưu công tác.');
  render();
};
function navigate(date) { week=monday(date); render(); }
$('prev').onclick = ()=>navigate(shift(week,-7));
$('next').onclick = ()=>navigate(shift(week,7));
$('today').onclick = ()=>navigate(today());
$('jump').onchange = event=>{ if(validDate(event.target.value)) navigate(event.target.value); };
$('search').oninput = $('filter').onchange = render;
$('add').onclick = ()=>edit();
$('close').onclick = ()=>$('editor').close();
$('print').onclick = ()=>window.print();
$('export-word').onclick = ()=>{
  const range = display(week)+' – '+display(shift(week,6));
  const url = URL.createObjectURL(wordSchedule(weekly(),range));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Lich_cong_tac_tuan_'+week+'.docx';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};
$('backup').onclick = ()=>{
  const url = URL.createObjectURL(new Blob([encode(tasks)],{type:'application/json'}));
  const link = el('a');
  link.href = url;
  link.download = 'lich-cong-tac-nhon-trach-'+today()+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('restore').onclick = ()=>$('file').click();
$('file').onchange = async event=>{
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const imported = decode(await file.text());
    if (confirm('Thay toàn bộ dữ liệu hiện tại bằng '+imported.length+' công tác trong bản sao lưu?') && save(()=>imported,true)) {
      $('search').value = $('filter').value = '';
      if (imported.length && !weekly().length) week = monday(imported.map(t=>t.date).sort()[0]);
      notice('Đã phục hồi dữ liệu.');
      render();
    }
  } catch { notice('Tệp sao lưu không hợp lệ. Dữ liệu hiện tại được giữ nguyên.'); }
};
window.addEventListener('storage',event=>{
  if (event.key===KEY) {
    if (event.newValue===null) { location.reload(); return; }
    load();
    render();
  }
});
render();
