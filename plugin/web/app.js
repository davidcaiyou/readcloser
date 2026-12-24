'use strict';
const $ = selector => document.querySelector(selector);
const help = $('#help'), menu = $('#menu'), article = $('article');
const desktop = matchMedia('(min-width: 900px)');
let db, book, id, state, sentences, current, request, timer, scrollTimer;
let parts, selectedWord, live = false;
history.scrollRestoration = 'manual';

function notify(message) {
  clearTimeout(timer);
  $('#notice').textContent = message;
  $('#notice').hidden = false;
  timer = setTimeout(() => $('#notice').hidden = true, 4500);
}
async function api(path, body) {
  const response = await fetch(path, body === undefined ? {} : {method:'POST',body,
    headers:{'Content-Type':typeof body === 'string' ? 'application/json' : 'application/epub+zip'}});
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(t(result.error || '请求失败'));
  return result;
}
function asPromise(r) {
  return new Promise((resolve,reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function store(name) {return db.transaction(name,'readwrite').objectStore(name)}
function save() {
  if (!db || !state) return;
  // IndexedDB transactions can be interrupted by immediate navigation.
  try { localStorage.setItem('reader.resume', JSON.stringify({id,state})) } catch {}
  store('positions').put(state,id).onerror = () => notify('无法保存阅读进度');
}
function remember() {
  if (!state || help.matches(':modal') || menu.open) return;
  state.scroll = window.scrollY;
  save();
}
addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(remember,250);
});
addEventListener('pagehide', remember);

async function openBook(key, data) {
  if (state) remember();
  if (key === 'demo') data = await api('/demo');
  if (!data) data = await asPromise(store('books').get(key));
  if (!data?.chapters?.length) throw Error('没有找到可读章节');
  let saved = db && await asPromise(store('positions').get(key));
  try {
    const resume = JSON.parse(localStorage.getItem('reader.resume'));
    if (resume?.id === key && data.chapters[resume.state.index]) saved = resume.state;
  } catch {}
  id = key;
  book = data;
  state = {language:saved?.language,index:saved?.index ?? 0,scroll:saved?.scroll ?? 0,title:book.title};
  $('#title').textContent = bookLabel(book.title);
  $('#author').textContent = book.author;
  $('#edition').textContent = key === 'demo' ? '试读' : 'EPUB';
  loadBookLanguage();
  if (db) store('positions').put(key,'last');
  render(state.index,state.scroll);
}
function split(text) {
  const result = [];
  for (const {segment} of segmenter.segment(text)) {
    const prev = result.at(-1);
    if (prev && !['zh','ja'].includes(readingCode) && (/\b(?:Mr|Mrs|Ms|Dr|Prof|St|Dra|Sr|Sra|Srta|Mme|Mlle|[A-Z])\.$/.test(prev) ||
        (/[!?][”"]$/.test(prev) && /^[a-z]/.test(segment)))) {
      result[result.length-1] += ' ' + segment.trim();
    } else if (segment.trim()) result.push(segment.trim());
  }
  return result;
}
function progress() {
  const chapter = state.index + 1;
  $('#count').textContent = chapter+'/'+book.chapters.length+' 章';
  $('progress').max = book.chapters.length;
  $('progress').value = chapter;
}
function render(index, y=0) {
  resetChallenge();
  if (current !== undefined) clearSelection(false);
  state.index = index;
  state.scroll = y;
  const chapter = book.chapters[index];
  $('#chapter').textContent = chapterLabel(chapter.title);
  $('#prev').disabled = !index;
  $('#continue').hidden = $('#next').disabled = index === book.chapters.length-1;
  article.replaceChildren();
  sentences = [];
  for (const paragraph of chapter.paragraphs) {
    const p = document.createElement('p');
    let cursor=0;
    for (const text of split(paragraph)) {
      const span = document.createElement('span');
      const i = sentences.length;
      sentences.push(span);
      span.textContent = text;
      span.tabIndex = 0;
      span.setAttribute('role','button');
      span.onclick = () => select(i);
      span.onkeydown = e => {
        if (['Enter',' '].includes(e.key)) {e.preventDefault(); select(i)}
      };
      const begin=paragraph.indexOf(text,cursor);
      if (p.childNodes.length) p.append(begin>=cursor?paragraph.slice(cursor,begin):' ');
      cursor=(begin<0?cursor:begin)+text.length;
      p.append(span);
    }
    article.append(p);
  }
  vocabulary.render();
  progress();
  scrollTo(0,y);
  save();
}
$('#prev').onclick = () => render(state.index-1);
$('#continue').onclick = $('#next').onclick = () => render(state.index+1);

function options(title, rows) {
  $('#label').textContent = title;
  $('#items').replaceChildren();
  for (const [label,action,active] of rows) {
    const button = document.createElement('button');
    button.textContent = label;
    button.classList.toggle('active',!!active);
    button.onclick = () => {menu.close(); Promise.resolve().then(action).catch(e=>notify(e.message))};
    $('#items').append(button);
  }
  menu.showModal();
  $('#items .active')?.scrollIntoView({block:'nearest'});
}
$('#directory').onclick = () => book && options('目录', book.chapters.map((c,i) =>
  [(i+1)+'　'+chapterLabel(c.title),()=>render(i),i===state.index]));
$('#library').onclick = async () => {
  const rows = [['试读 · Big Two-Hearted River',()=>openBook('demo'),id==='demo']];
  if (db) for (const key of await asPromise(store('books').getAllKeys())) {
    const meta = await asPromise(store('positions').get(key));
    rows.push([bookLabel(meta?.title || key),()=>openBook(key),key===id]);
  }
  options('本机书架',rows);
};
function theme(size,dark) {
  document.documentElement.classList.toggle('dark',dark);
  document.documentElement.style.setProperty('--size',size+'px');
  try {localStorage.readerStyle = JSON.stringify([size,dark])} catch {}
  $('#font').onclick = () => options('阅读设置',[
    ...[19,23,27,32].map(n=>[n+' px',()=>theme(n,dark),size===n]),
    [dark?'切换至日间模式':'切换至夜间模式',()=>theme(size,!dark)]
  ]);
}
try {theme(...JSON.parse(localStorage.readerStyle))} catch {theme(23,false)}
$('#import').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  $('#import').disabled = true;
  notify('正在解析 EPUB…');
  try {
    const data = await api('/book',file);
    const key = file.name+'–'+file.size+'–'+file.lastModified;
    if (db) await asPromise(store('books').put(data,key));
    await openBook(key,data);
    notify(db?'已加入本机书架':'仅在本次会话中可读');
  } catch (error) {notify(error.message)}
  finally {$('#import').disabled=false}
};

let collapsed = false;
try { collapsed = localStorage.getItem('reader.collapsed') === 'true' } catch {}
function syncPanel() {
  // Share the same content between the desktop sidebar and mobile sheet.
  document.body.classList.toggle('collapsed',desktop.matches && collapsed);
  if (desktop.matches) {
    if (help.matches(':modal')) help.close();
    help.open = !collapsed;
    help.setAttribute('role','complementary');
  } else {
    help.removeAttribute('role');
    if (!help.matches(':modal')) {
      help.open = false;
      if (current !== undefined) help.showModal();
    } else if (current === undefined) help.close();
  }
}
function togglePanel(hide, anchor) {
  // Preserve the visible sentence when the text reflows to a different width.
  if (!anchor && window.scrollY) {
    const rect = article.getBoundingClientRect();
    anchor = document.elementFromPoint(rect.left+8,innerHeight/2)?.closest('article span,article p');
  }
  const top = anchor?.getBoundingClientRect().top;
  collapsed = hide;
  try { localStorage.setItem('reader.collapsed',String(hide)) } catch {}
  syncPanel();
  if (anchor) scrollBy(0,anchor.getBoundingClientRect().top-top);
  remember();
}
$('#collapse').onclick = () => {
  togglePanel(true);
  $('#expand').focus({preventScroll:true});
};
$('#expand').onclick = () => {
  togglePanel(false);
  $('#collapse').focus({preventScroll:true});
};
desktop.addEventListener('change', syncPanel);
syncPanel();
function clearSelection(restoreFocus=true) {
  vocabulary.lookup('');
  request = null;
  const line = sentences?.[current];
  current = undefined;
  line?.classList.remove('selected');
  help.classList.add('idle');
  syncPanel();
  if (line && restoreFocus) {
    line.focus({preventScroll:true});
    if (!desktop.matches) line.scrollIntoView({block:'nearest'});
    remember();
  }
}
help.oncancel = e => {e.preventDefault(); clearSelection()};
addEventListener('keydown',e=>{
  if (e.key==='Escape' && !$('#languageSettings').open && desktop.matches && !menu.open && current!==undefined) clearSelection();
});
for (const dialog of [menu,help]) {
  const dismiss = () => dialog===menu ? menu.close() : clearSelection();
  dialog.querySelector('.dismiss').onclick = dismiss;
  dialog.onclick = e => {
    if (e.target===dialog && dialog.matches(':modal') && !dialog.matches(':hover')) dismiss();
  };
}
function select(i, navigate=false, word="") {
  resetChallenge();
  sentences[current]?.classList.remove('selected');
  current=i;
  sentences[i].classList.add('selected');
  if (navigate) sentences[i].scrollIntoView({block:'center'});
  $('#previousSentence').disabled = i===0;
  $('#nextSentence').disabled = i===sentences.length-1;
  $('#question').value = '';
  selectedWord = '';
  parts = [sentences[i].textContent];
  quote();
  help.classList.remove('idle');
  if (desktop.matches && collapsed) togglePanel(false,sentences[i]);
  else syncPanel();
  $('#scroll').scrollTop=0;
  selectedWord=word;
  explain(word?'vocab':'chunks');
}
function quote() {
  $('#quote').replaceChildren();
  for (const part of parts) {
    const line = document.createElement('div');
    for (const {segment,isWordLike} of wordBreaker.segment(part)) {
      if (!isWordLike) {line.append(segment);continue}
      const word = document.createElement('span');
      word.textContent = segment;
      word.tabIndex = 0;
      word.setAttribute('role','button');
      word.classList.toggle('selected',segment===selectedWord);
      word.onclick = () => {
        selectedWord = segment;
        quote();
        explain('vocab');
      };
      word.onkeydown = e => {if(e.key==='Enter')word.click()};
      line.append(word);
    }
    $('#quote').append(line);
  }
}
// Conservative grouping for common inflections. Keep the surface form with every example.
const irregular = new Map(Object.entries({
  went:'go',gone:'go',had:'have',has:'have',was:'be',were:'be',been:'be',
  sat:'sit',stood:'stand',took:'take',taken:'take',got:'get',gotten:'get',
  threw:'throw',thrown:'throw',made:'make',said:'say',saw:'see',seen:'see',
  ran:'run',came:'come',knew:'know',known:'know',burnt:'burn',stuck:'stick',
  children:'child',men:'man',women:'woman',feet:'foot',teeth:'tooth',
  reading:'read',writing:'write',written:'write',wrote:'write',speaking:'speak',
  spoke:'speak',spoken:'speak',studying:'study',thinking:'think',thought:'think',
  looked:'look',looking:'look',found:'find',left:'leave',gave:'give',given:'give',
  brought:'bring',bought:'buy',told:'tell',felt:'feel',held:'hold',heard:'hear',
  lying:'lie',died:'die',dying:'die',leaves:'leaf',knives:'knife',
  lined:'line',loved:'love',moved:'move',closed:'close',used:'use',
  bedding:'bedding',nothing:'nothing',something:'something',morning:'morning'
}));
function wordLemma(word, language=readingCode) {
  if(language!=='en') return word.normalize('NFKC').toLowerCase().replace(/’/g,"'");
  const w=word.toLowerCase().replace(/’/g,"'").replace(/'s$/,'');
  if (irregular.has(w)) return irregular.get(w);
  if (/^[a-z]{3,}(ied|ies)$/.test(w)) return w.slice(0,-3)+'y';
  if (/(ches|shes|sses|xes|zzes)$/.test(w)) return w.slice(0,-2);
  if (/^[a-z]{3,}s$/.test(w) && !/(ss|us|is|as|ous|news)$/.test(w)) return w.slice(0,-1);
  if (/^[a-z]{3,}(ed|ing)$/.test(w)) {
    const base=w.replace(/(ed|ing)$/,'');
    if (/([bdgmnprt])\1$/.test(base)) return base.slice(0,-1);
    if (/(ch|sh|ck|nd|nt|lk|sk|mp|lp|rn|rk|st|ss|ll|ght|ow|ay|oy|ee|oo|ar|er)$/.test(base)) return base;
    if (/(iz|at|iv|ov|ak|ik|ud|anc|rit|rag|lo[sv])$/.test(base)) return base+'e';
  }
  return w;
}

async function jumpToExample(example) {
  if (id!==example.bookId) {
    if (example.bookId!=='demo' && (!db || !await asPromise(store('books').getKey(example.bookId))))
      throw Error('此浏览器没有这本书，请重新导入原 EPUB。');
    await openBook(example.bookId);
  }
  if (!book.chapters[example.index]) throw Error('找不到原章节，请确认书籍版本。');
  render(example.index);
  const line=sentences[example.position]?.textContent===example.sentence
    ? sentences[example.position] : sentences.find(el=>el.textContent===example.sentence);
  if (!line) throw Error('未找到对应原句，已打开原章节。');
  line.scrollIntoView({block:'center'});
  line.focus({preventScroll:true});
  line.animate([{backgroundColor:'var(--soft)'},{backgroundColor:'transparent'}],2400);
  remember();
}

async function recordLookup(job, data) {
  // Capture the source before waiting. The reader may already be in another book.
  try {
    await api('/record',JSON.stringify(data));
    await vocabulary.recorded(data.lemma);
    const meaning=await job.answer.catch(()=>'');
    if (meaning) {
      await api('/meaning',JSON.stringify({...data,meaning}));
      await vocabulary.recorded(data.lemma);
    }
  } catch (err) {
    notify('查词记录未更新：'+err.message);
  }
}

// Share in-flight work when a reader switches away and comes back.
const pending = new Map();
async function streamAnswer(body, job) {
  const response = await fetch('/help-stream', {
    method:'POST', headers:{'Content-Type':'application/json'}, body
  });
  if (response.status===404) return (await api('/help',body)).text;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  while (true) {
    const {value,done} = await reader.read();
    buffer += done ? '\n' : value;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      const item = JSON.parse(line);
      if (item.error) throw Error(t(item.error));
      if (typeof item.text==='string') return item.text;
      if (item.stage) job.stage=item.stage;
      if (typeof item.delta==='string' && item.delta) {
        job.partial+=item.delta;
        job.paint?.();
      }
    }
    if (done) throw Error('讲解连接已中断，请重试。');
  }
}
function getAnswer(payload) {
  const body = JSON.stringify(payload);
  if (!pending.has(body)) {
    const job = {stage:'sent',partial:''};
    pending.set(body,job);
    job.answer = streamAnswer(body,job).finally(()=>pending.delete(body));
  }
  return pending.get(body);
}
async function explain(mode,question='') {
  const ticket = request = Symbol();
  const exchange = $('#output');
  exchange.lang=mode==='simple'?readingCode:helperCode;
  let output = exchange;
  if (question) {
    const user = document.createElement('div');
    user.className = 'user-message';
    user.textContent = question;
    output = document.createElement('div');
    output.className = 'assistant-message';
    exchange.replaceChildren(user,output);
  }
  const sentence = sentences[current].textContent;
  if (!['ask','vocab'].includes(mode)) selectedWord='';
  // Punctuation offers an immediate reading aid before semantic chunks arrive.
  const preview = mode==='chunks' && parts.length===1;
  if (preview) parts=sentence.split(/(?<=[,;:—])\s+|(?<=[，、；：。！？])\s*/u).filter(Boolean);
  quote();
  for (const b of document.querySelectorAll('[data-mode]'))
    b.classList.toggle('active',b.dataset.mode===mode);
  const metadata = mode === 'context' ? {
    title: (book.title || '').slice(0, 200),
    author: (book.author || '').slice(0, 160),
    chapter: (book.chapters[state.index].title || '').slice(0, 200),
    chapterNumber: state.index + 1
  } : undefined;
  const job = getAnswer({language:readingCode,helper:helperCode,level:readingLevel,preferTarget,sentence,mode,question,word:selectedWord,book:metadata,
    before:sentences[current-1]?.textContent||'',after:sentences[current+1]?.textContent||''});
  const lookingUp=mode==='vocab' && /\p{L}/u.test(selectedWord) && selectedWord;
  vocabulary.lookup(lookingUp || '');
  if (lookingUp) recordLookup(job,{
    language:readingCode,helper:helperCode,word:selectedWord,lemma:wordLemma(selectedWord),sentence,bookId:id,title:book.title,
    chapter:book.chapters[state.index].title,index:state.index,position:current
  });
  const task = {
    chunks:'划分意群',vocab:selectedWord?'解释 “'+selectedWord+'”':'解释重点词语',
    simple:'用简易英语复述',zh:'翻译这句话',grammar:'梳理句子结构',
    context:'解释背景',ask:'回答你的问题'
  }[mode];
  const labels = {sent:'已提交选句',starting:'正在启动 Codex',generating:'正在'+task,checking:'正在核对分块与原文'};
  const status = document.createElement('div');
  status.className='activity';
  const label = document.createElement('span');
  const elapsed = document.createElement('small');
  elapsed.setAttribute('aria-hidden','true');
  status.append(label,elapsed);
  output.replaceChildren(status);
  if (preview && parts.length>1) output.append(t('已按标点暂分，可先顺着读。'));
  const start=performance.now();
  function update() {
    if (ticket!==request) return clearInterval(clock);
    const message=mode==='simple' && job.stage==='generating' && uiCode==='zh'
      ? '正在用简易'+localizedNames.zh[codes.indexOf(readingCode)]+'复述'
      : t(labels[job.stage] || labels.sent);
    if (label.textContent!==message) label.textContent=message;
    const seconds=Math.floor((performance.now()-start)/1000);
    elapsed.textContent=seconds ? seconds+' 秒' : '';
  }
  const clock=setInterval(update,300);
  update();
  if (mode!=='chunks') (lookingUp?$('#vocabLookup'):exchange).scrollIntoView({block:'nearest'});
  // Only move the answer pane if the reader has stayed at its bottom.
  const pane=$('#scroll');
  const answer=document.createElement('span');
  answer.className='streaming';
  let shown=0, boundaries=0;
  function paint() {
    if (request!==ticket || !job.partial) return;
    if (mode==='chunks') {
      // Reflow the original only at confirmed word boundaries. Never replace
      // the unread suffix with incomplete or paraphrased model text.
      const cut=job.partial.lastIndexOf('|');
      if (cut<=boundaries) return;
      boundaries=cut;
      const groups=job.partial.slice(0,cut).split('|').map(s=>s.trim()).filter(Boolean);
      let offset=0;
      for(const group of groups) {
        if (!sentence.startsWith(group,offset)) return;
        offset+=group.length;
        while (/\s/.test(sentence.charAt(offset))) offset++;
      }
      if (offset>=sentence.length) return;
      if (output.lastChild!==status) output.replaceChildren(status);
      parts=[...groups,sentence.slice(offset)];
      quote();
      return;
    }
    const follow=pane.scrollHeight-pane.clientHeight-pane.scrollTop<50;
    if (!shown) {
      clearInterval(clock);
      output.replaceChildren(answer);
    }
    answer.append(job.partial.slice(shown));
    shown=job.partial.length;
    if (follow) pane.scrollTop=pane.scrollHeight;
  }
  job.paint=paint;
  paint();
  try {
    const text=await job.answer;
    if (request!==ticket) return;
    if (mode==='chunks') {
      const segments = text.split('|').map(s=>s.trim()).filter(Boolean);
      if (segments.join('').replace(/\s/g,'')!==sentence.replace(/\s/g,'')) throw Error('未能完整分块，已保留原句。');
      parts=segments;
      quote();
      output.textContent=live?t('点选单词，查看它在这里的意思。'):t('点击「词义」查看本句重点词汇。');
    } else {
      if (shown && text===job.partial) answer.classList.remove('streaming');
      else output.textContent=text;
    }
  } catch(error) {
    if (request===ticket) {
      if (preview) { parts=[sentence]; quote() }
      if (shown) {
        answer.classList.remove('streaming');
        output.append('\n\n'+t('讲解中断，以上内容尚未完成。')+t(error.message));
      } else output.textContent=t(error.message);
    }
  } finally {
    clearInterval(clock);
    if (job.paint===paint) job.paint=null;
  }
  if(!shown && !lookingUp && request===ticket && mode!=='chunks') output.scrollIntoView({block:'nearest'});
}
$('#modes').onclick = e => {
  if (e.target.dataset.mode) {selectedWord='';explain(e.target.dataset.mode)}
};
$('form').onsubmit = e => {
  e.preventDefault();
  const input=$('#question');
  const q=input.value.trim();
  if (!q) return;
  input.value='';
  explain('ask',q);
};
$('#previousSentence').onclick = () => select(current-1,true);
$('#nextSentence').onclick = () => select(current+1,true);

async function init() {
  setupLanguageMenu();
  let key;
  try {
    const opening = indexedDB.open('EnglishReader',1);
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore('books');
      opening.result.createObjectStore('positions');
    };
    db = await asPromise(opening);
    key = await asPromise(store('positions').get('last'));
  } catch {notify('本机存储不可用，进度不会保存')}
  if(key && key!=='demo') {
    try {await openBook(key);return} catch {notify('无法恢复上次阅读，已切换到试读')}
  }
  await openBook('demo');
}
api('/status').then(s=>{
  live=s.ai;
  $('#status').textContent=live?'Codex 已启用':'离线阅读';
  $('.tip').textContent=live
    ? '点击句子分块阅读，再点单词查义。实时讲解会将本句、前后各一句、选词和问题发送给 Codex，消耗使用额度。仅「背景」会附上书名、作者、章节名和序号。'
    : '离线预设仅适用于试读书，需选择 EN → ZH、B1 并开启原文优先。';
}).catch(()=>$('#status').textContent='服务不可用');
addEventListener('DOMContentLoaded',()=>init().catch(e=>notify(e.message)));

// The book picks a line locally. Starting a lesson is a separate action.
let pickedLine, candidates=[];
function resetChallenge() {
  pickedLine=undefined;
  candidates=[];
  $('#challenge').hidden=true;
  $('#challengeQuote').textContent='';
  $('#buddyHint').hidden=false;
  $('#buddyPrompt').textContent=t('点我，挑一句试试');
}
function pickLine() {
  if (!sentences?.length) return;
  if (!candidates.length) {
    const lengths=sentences.map((line,i)=>({i,n:line.textContent.length}));
    const manageable=lengths.filter(({n})=>n>=8 && n<=260);
    candidates=(manageable.length>1?manageable:lengths)
      .sort((a,b)=>b.n-a.n).map(item=>item.i);
    if (candidates.length>1 && candidates[0]===pickedLine) candidates.push(candidates.shift());
  }
  pickedLine=candidates.shift();
  const sample=$('#challengeQuote');
  sample.lang=readingCode;
  sample.textContent=sentences[pickedLine].textContent;
  $('#buddyPrompt').textContent=t('先自己读一遍？');
  $('#buddyHint').hidden=true;
  $('#challenge').hidden=false;
  $('#anotherLine').hidden=sentences.length<2;
  sample.scrollTop=0;
}
$('#bookBuddy').onclick=pickLine;
$('#anotherLine').onclick=pickLine;
$('#readTogether').onclick=()=>{
  if (pickedLine!==undefined) select(pickedLine,true);
};
