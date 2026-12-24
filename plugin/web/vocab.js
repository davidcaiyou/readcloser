'use strict';
const vocabulary = (() => {
  // Only static markup is parsed. All book and model text enters as text nodes.
  $('#library').insertAdjacentHTML('afterend','<button id="vocabOpen" aria-haspopup="dialog">生词本</button>');
  $('#output').insertAdjacentHTML('beforebegin','<section id="vocabLookup" hidden></section>');
  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="vocabulary" aria-labelledby="vocabTitle">
      <div class="row"><b id="vocabTitle">生词本</b>
        <button aria-label="关闭生词本" id="vocabClose"><svg><use href="#close"/></svg></button>
      </div>
      <div class="v-tabs">
        <button id="vocabSaved">我的生词</button><button id="vocabHistory">查词历史</button>
      </div>
      <div class="v-filters">
        <input id="vocabSearch" type="search" placeholder="搜索单词、释义或原句" aria-label="搜索单词、释义或原句">
        <select id="vocabLanguage" aria-label="按语言筛选"></select>
        <select id="vocabBook" aria-label="按书籍筛选"></select>
      </div>
      <div id="vocabRows"></div>
      <div class="v-export">
        <span id="vocabInfo" role="status"></span>
        <small>导出收藏</small><button data-export="md">Markdown</button><button data-export="csv">CSV</button>
      </div>
    </dialog>`);
  const dialog=$('#vocabulary'), panel=$('#vocabLookup'), rows=$('#vocabRows');
  const filter=$('#vocabBook'), search=$('#vocabSearch'), info=$('#vocabInfo');
  const languageFilter=$('#vocabLanguage');
  const nameOf=code=>localizedNames[uiCode][codes.indexOf(code)];
  const keyFor=(language,lemma)=>language+':'+lemma.normalize('NFKC').toLowerCase().replaceAll('’',"'");
  const breakers=new Map(codes.map(code=>[code,new Intl.Segmenter(code,{granularity:'word'})]));
  let words=[], byLemma=new Map(), savedOnly=true, chosen='', revision=0;
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    el.className=cls;
    if (text!==undefined) el.textContent=text;
    return el;
  };
  const pronunciations=new Map();
  function learnerIPA(raw) {
    return raw.replace(/\/([^/]+)\//g,(_,variant)=>{
      let stressed=false, nuclei=0;
      const text=variant.replace(/[ˈˌ]|[aeɔ][ɪi]|[ao]ʊ|[æɑɔəɚɝɛɪʊʌeiou]ː?/gu,token=>{
        if (token==='ˈ' || token==='ˌ') {
          stressed=true;
          return token;
        }
        nuclei++;
        const vowel=token==='ɝ' ? (stressed?'ɜːr':'ər') :
          ({'ɚ':'ər','ɛ':'e',i:'iː',u:'uː',ɑ:'ɑː',ɔ:'ɔː'}[token] || token);
        stressed=false;
        return vowel;
      }).replaceAll('ɹ','r').replaceAll('ɫ','l').replace(/bəl$/u,'bl');
      return '/'+(nuclei===1 ? text.replace(/[ˈˌ]/gu,'') : text)+'/';
    });
  }
  function loadIPA(el) {
    const lemma=el.dataset.word;
    if (!pronunciations.has(lemma)) {
      pronunciations.set(lemma,api('/ipa?word='+encodeURIComponent(lemma))
        .then(data=>learnerIPA(data.ipa || ''))
        .catch(()=>{pronunciations.delete(lemma); return ''}));
    }
    pronunciations.get(lemma).then(ipa=>{
      if (!ipa || !el.isConnected) return;
      el.textContent=ipa;
      el.title=t('美式音标 · US IPA');
    });
  }
  const visibleIPA=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      visibleIPA.unobserve(target);
      loadIPA(target.querySelector('.v-ipa'));
    }
  },{root:rows,rootMargin:'80px'});
  function pronunciation(lemma) {
    const el=node('span','v-ipa');
    el.dataset.word=lemma;
    return el;
  }
  function favorite(entry) {
    const button=node('button','v-star',entry?.saved ? '★ 已收藏' : '☆ 收藏');
    button.disabled=!entry;
    button.title=!entry ? '查词记录保存后即可收藏' : entry.saved ? '取消收藏' : '加入我的生词';
    button.setAttribute('aria-pressed',String(!!entry?.saved));
    button.onclick=async()=>{
      button.disabled=true;
      try {
        const result=await api('/favorite',JSON.stringify({lemma:entry.lemma,language:entry.language,helper:helperCode,saved:!entry.saved}));
        revision++;
        accept(result);
      } catch(err) {
        button.disabled=false;
        if(dialog.open) info.textContent=err.message;
        else panel.append(node('small','v-error',err.message));
      }
    };
    return button;
  }

  function example(ex) {
    const card=node('div','v-example');
    const quote=node('div','v-quote');
    quote.lang=ex.language;
    for (const {segment,isWordLike} of breakers.get(ex.language).segment(ex.sentence)) {
      quote.append(isWordLike && segment.toLowerCase()===ex.word.toLowerCase()
        ? node('mark','',segment) : segment);
    }
    card.append(quote);
    for (const translation of ex.translations || [ex]) {
      if (!translation.meaning) continue;
      const gloss=node('div','v-gloss',translation.meaning);
      gloss.lang=translation.helper;
      if (translation.helper!==helperCode || ex.translations?.length>1)
        gloss.prepend(node('small','v-lang',nameOf(translation.helper)));
      card.append(gloss);
    }
    const jump=node('button','v-jump',bookLabel(ex.title)+' · '+chapterLabel(ex.chapter)+'  ↗');
    jump.title='回到原文';
    jump.onclick=async()=>{
      if(dialog.open) dialog.close();
      try {await jumpToExample(ex)} catch(err) {notify(err.message)}
    };
    card.append(jump);
    return card;
  }

  function lookup(word) {
    const expanded=chosen===word && panel.querySelector('details')?.open;
    chosen=word || '';
    panel.replaceChildren();
    panel.hidden=!chosen;
    if (!chosen) return;
    const lemma=wordLemma(chosen), entry=byLemma.get(keyFor(readingCode,lemma));
    const heading=node('div','v-head');
    heading.append(node('span','v-lemma',lemma));
    if (readingCode==='en') {
      const ipa=pronunciation(lemma);
      heading.append(ipa);
      loadIPA(ipa);
    }
    if (entry) heading.append(node('small','', '查过 '+entry.count+' 次'));
    heading.append(favorite(entry));
    panel.append(heading);
    const prior=sources(entry?.examples.filter(ex=>ex.bookId!==id || ex.index!==state.index || ex.position!==current) || []);
    if (prior.length) {
      const previous=node('details','v-prior');
      previous.append(node('summary','', '看过的原句 · '+prior.length));
      previous.ontoggle=()=>{
        if (previous.open && previous.childElementCount===1) {
          for(const ex of prior) previous.append(example(ex));
        }
      };
      panel.append(previous);
      if (expanded) previous.open=true;
    }
  }

  // One source sentence may have glosses in multiple helper languages.
  function sources(examples) {
    const grouped = new Map();
    for(const ex of examples) {
      const key=JSON.stringify([ex.bookId,ex.index,ex.position,ex.sentence]);
      if (!grouped.has(key)) grouped.set(key,{...ex,count:0,translations:[]});
      const group=grouped.get(key);
      group.count+=ex.count;
      group.translations.push(ex);
      if (ex.meaning && (ex.helper===helperCode || !group.meaning)) group.meaning=ex.meaning;
    }
    return [...grouped.values()];
  }

  function display() {
    visibleIPA.disconnect();
    const query=search.value.trim().toLowerCase();
    const open=new Set([...rows.querySelectorAll('details[open]')].map(el=>el.dataset.lemma));
    const list=document.createDocumentFragment();
    let total=0;
    for (const entry of words) {
      if ((savedOnly && !entry.saved) || (languageFilter.value && languageFilter.value!==entry.language)) continue;
      const match=entry.lemma.toLowerCase().includes(query);
      const examples=sources(entry.examples.filter(ex=>
        (!filter.value || ex.bookId===filter.value) &&
        (match || [ex.word,ex.meaning,ex.sentence].some(t=>t?.toLowerCase().includes(query)))));
      if (!examples.length) continue;
      total++;
      const row=node('div','v-entry');
      const detail=node('details','');
      detail.dataset.lemma=keyFor(entry.language,entry.lemma);
      const header=node('summary','');
      const badge=node('small','v-lang',entry.language.toUpperCase());
      badge.title=nameOf(entry.language);
      header.append(badge,node('span','v-lemma',entry.lemma));
      if (entry.language==='en') {
        header.append(pronunciation(entry.lemma));
        visibleIPA.observe(header);
      }
      header.append(
        node('small','',examples.length+' 句 · 查过 '+examples.reduce((sum,ex)=>sum+ex.count,0)+' 次'),
        node('div','v-preview',examples[0].meaning || examples[0].sentence));
      detail.append(header);
      detail.ontoggle=()=>{
        if (detail.open && detail.childElementCount===1) {
          for (const ex of examples) detail.append(example(ex));
        }
      };
      detail.open=open.has(detail.dataset.lemma);
      row.append(detail,favorite(entry));
      list.append(row);
    }
    if (!total) {
      const message=query || filter.value || languageFilter.value ? '没有匹配的生词，试试其他关键词或书籍。' :
        savedOnly ? '点选分块中的单词，查义后点「☆ 收藏」，即可连同原句一起保存。' :
        '在随句读里点选单词，查过的词会自动出现在这里。';
      list.append(node('p','v-empty',message));
    }
    rows.replaceChildren(list);
    $('#vocabSaved').setAttribute('aria-pressed',String(savedOnly));
    $('#vocabHistory').setAttribute('aria-pressed',String(!savedOnly));
    info.textContent=total+' 个词';
  }

  function configure() {
    const language=languageFilter.value;
    languageFilter.replaceChildren(new Option(t('全部语言'),''));
    for (const code of codes) languageFilter.add(new Option(nameOf(code),code));
    languageFilter.value=language;
    const selected=filter.value;
    const books=new Map();
    for (const entry of words) {
      if (languageFilter.value && entry.language!==languageFilter.value) continue;
      for(const ex of entry.examples) books.set(ex.bookId,ex.title);
    }
    filter.replaceChildren(new Option('全部书籍',''));
    for (const [key,title] of books) filter.add(new Option(bookLabel(title),key));
    if(books.has(selected)) filter.value=selected;
    display();
  }
  function accept(data) {
    words=data.words;
    byLemma=new Map(words.map(entry=>[keyFor(entry.language,entry.lemma),entry]));
    if (dialog.open) configure();
    if (chosen) lookup(chosen);
    render();
  }
  async function refresh() {
    const ticket=++revision;
    try {
      const data=await api('/words');
      if (ticket===revision) accept(data);
    } catch(err) {
      if (dialog.open) info.textContent=err.message;
      else if (chosen) panel.append(node('small','v-error',err.message));
    }
  }

  $('#vocabOpen').onclick=()=>{
    configure();
    dialog.showModal();
    refresh();
  };
  $('#vocabClose').onclick=()=>dialog.close();
  dialog.onkeydown=e=>{if(e.key==='Escape') e.stopPropagation()};
  function resetList() { display(); rows.scrollTop=0 }
  $('#vocabSaved').onclick=()=>{ savedOnly=true; resetList() };
  $('#vocabHistory').onclick=()=>{ savedOnly=false; resetList() };
  search.oninput=filter.onchange=resetList;
  languageFilter.onchange=()=>{filter.value='';configure();rows.scrollTop=0};
  for (const button of dialog.querySelectorAll('[data-export]')) {
    button.onclick=async()=>{
      button.disabled=true;
      try {
        const {path}=await api('/export',JSON.stringify({format:button.dataset.export}));
        info.textContent='已导出到 '+path;
      } catch(err) {info.textContent=err.message}
      finally {button.disabled=false}
    };
  }

  // Highlight ranges without adding spans or changing sentence text.
  let highlights=new WeakMap(), markedLanguage, markedChapter, markedLemmas=new Set();
  function render() {
    if (!CSS.highlights || !window.Highlight) return;
    const lemmas=new Set(words.filter(entry=>entry.saved && entry.language===readingCode).map(entry=>entry.lemma));
    if (markedLanguage===readingCode && markedChapter===sentences && markedLemmas.size===lemmas.size &&
        [...lemmas].every(lemma=>markedLemmas.has(lemma))) return;
    markedLanguage=readingCode;
    markedChapter=sentences;
    markedLemmas=lemmas;
    CSS.highlights.delete('saved-word');
    highlights=new WeakMap();
    if (!sentences || !lemmas.size) return;
    const saved=new Highlight();
    sentences.forEach((span,i)=>{
      const text=span.firstChild;
      if (!text) return;
      const hits=[];
      for (const {segment,index,isWordLike} of wordBreaker.segment(text.data)) {
        if (!isWordLike || !lemmas.has(wordLemma(segment))) continue;
        const range=new Range();
        range.setStart(text,index);
        range.setEnd(text,index+segment.length);
        saved.add(range);
        hits.push({range,word:segment,i});
      }
      if (hits.length) highlights.set(span,hits);
    });
    CSS.highlights.set('saved-word',saved);
  }
  article.addEventListener('click',event=>{
    const hits=highlights.get(event.target);
    if (!hits || !event.detail) return;
    for (const {range,word,i} of hits) {
      if (![...range.getClientRects()].some(r=>event.clientX>=r.left && event.clientX<=r.right &&
          event.clientY>=r.top && event.clientY<=r.bottom)) continue;
      event.stopPropagation();
      select(i,false,word);
      return;
    }
  },true);
  refresh();
  return {refresh,render,lookup,recorded:refresh};
})();
