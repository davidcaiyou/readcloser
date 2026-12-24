'use strict';
const languageNames={zh:'简体中文',en:'English',ja:'日本語',fr:'Français',es:'Español'};
const codes=Object.keys(languageNames);
const levels=['A1','A2','B1','B2','C1','C2'];
const languageUI={
  zh:['语言设置','界面语言','原文语言 · 仅本书','辅助语言','简化难度','优先用原文语言解释词义','自动识别','应用','取消','分块','词义','简易','语法','背景','译文'],
  en:['Languages','Interface','Book language · this book','Explanations','Reading level','Explain words in the book language first','Auto','Apply','Cancel','Chunks','Words','Simple ','Grammar','Context','Translation'],
  es:['Idiomas','Interfaz','Idioma de este libro','Explicaciones','Nivel de lectura','Explicar primero en el idioma del libro','Automático','Aplicar','Cancelar','Grupos','Palabras','@ sencillo','Gramática','Contexto','Traducción'],
  fr:['Langues','Interface','Langue de ce livre','Explications','Niveau de lecture','Expliquer d’abord dans la langue du livre','Auto','Appliquer','Annuler','Groupes','Lexique','@ simple','Grammaire','Contexte','Traduction'],
  ja:['言語設定','表示言語','原文の言語（この本のみ）','解説の言語','読解レベル','まず原文の言語で単語を説明する','自動判定','適用','キャンセル','区切り','語義','やさしい','文法','背景','翻訳']
};
const localizedNames={
  zh:['中文','英语','日语','法语','西班牙语'], en:['Chinese','English','Japanese','French','Spanish'],
  es:['Chino','Inglés','Japonés','Francés','Español'], fr:['Chinois','Anglais','Japonais','Français','Espagnol'],
  ja:['中国語','英語','日本語','フランス語','スペイン語']
};
let settings={};
try {settings=JSON.parse(localStorage.getItem('reader.languages')) || {}} catch {}
let readingCode='en',helperCode=codes.includes(settings.helper)?settings.helper:uiCode;
let readingLevel=levels.includes(settings.level)?settings.level:'B1',preferTarget=settings.preferTarget!==false;
let detectedCode='en', overrideCode='auto';
let segmenter,wordBreaker;
function detectLegacy(data) {
  if(codes.includes(data.language)) return data.language;
  // Older browser libraries only stored paragraphs, without EPUB metadata.
  const sample=data.chapters.slice(0,8).map(c=>c.paragraphs.slice(0,30).join(' ').slice(0,3000)).join(' ');
  if (/[ぁ-ヿ]/u.test(sample)) return 'ja';
  if (/\p{Script=Han}/u.test(sample)) return 'zh';
  const scores=['en','fr','es'].map(code=>{
    const tokens={en:/\b(the|of|and|with|from|is|to|his|her)\b/gi,
      fr:/\b(le|les|une|des|dans|du|elle|est|pour|avec|et|je)\b|[çœàèê]/gi,
      es:/\b(el|los|una|del|con|las|por|que|para|es|y|en)\b|[¿¡ñáíó]/gi};
    return [code,(sample.match(tokens[code])||[]).length];
  });
  return scores.sort((a,b)=>b[1]-a[1])[0][0];
}
function loadBookLanguage() {
  detectedCode=detectLegacy(book);
  overrideCode=codes.includes(state.language)?state.language:'auto';
  applyLanguage();
}
function applyLanguage() {
  readingCode=overrideCode==='auto'?detectedCode:overrideCode;
  segmenter=new Intl.Segmenter(readingCode,{granularity:'sentence'});
  wordBreaker=new Intl.Segmenter(readingCode,{granularity:'word'});
  for(const el of document.querySelectorAll('#title,#chapter,article,#quote')) el.lang=readingCode;
  const names=localizedNames[uiCode], strings=languageUI[uiCode];
  const language=names[codes.indexOf(readingCode)];
  const simple=strings[11].includes('@')?strings[11].replace('@',language):strings[11]+language;
  const labels=[strings[9],strings[10],simple,readingCode===helperCode?strings[14]:names[codes.indexOf(helperCode)],strings[12],strings[13]];
  document.querySelectorAll('#modes button').forEach((b,i)=>b.textContent=labels[i]);
  const btn=$('#languages');
  btn.textContent=readingCode.toUpperCase()+' → '+helperCode.toUpperCase();
  btn.title=strings[0];
  btn.setAttribute('aria-label',strings[0]+' · '+btn.textContent);
  btn.disabled=false;
  $('#title').textContent=bookLabel(book.title);
  document.title=bookLabel(book.title)+' · '+t('随句读');
}
function setupLanguageMenu() {
  const dialog=$('#languageSettings');
  const fields=['interfaceCode','sourceCode','targetCode','levelCode'].map(key=>$('#'+key));
  const [ui,source,target,level]=fields;
  function translateForm() {
    const code=ui.value, strings=languageUI[code];
    dialog.lang=code;
    dialog.querySelectorAll('[data-label]').forEach(el=>el.textContent=strings[el.dataset.label]);
    source.options[0].textContent=strings[6]+' · '+localizedNames[code][codes.indexOf(detectedCode)];
  }
  $('#languages').onclick=()=>{
    const values=[uiCode,overrideCode,helperCode,readingLevel];
    fields.forEach((el,i)=>{
      el.replaceChildren();
      if(i===1) el.add(new Option('','auto'));
      for(const code of i===3?levels:codes) el.add(new Option(languageNames[code]||code,code));
      el.value=values[i];
    });
    $('#preferTarget').checked=preferTarget;
    translateForm();
    dialog.showModal();
  };
  ui.onchange=translateForm;
  dialog.onkeydown=e=>{if(e.key==='Escape') e.stopPropagation()};
  $('#cancelLanguages').onclick=()=>dialog.close();
  $('#applyLanguages').onclick=()=>{
    remember();
    const y=window.scrollY;
    helperCode=target.value;
    overrideCode=state.language=source.value;
    readingLevel=level.value;
    preferTarget=$('#preferTarget').checked;
    try {localStorage.setItem('reader.languages',JSON.stringify({helper:helperCode,level:readingLevel,preferTarget}))} catch {}
    dialog.close();
    setUILanguage(ui.value);
    applyLanguage();
    render(state.index,y);
  };
}

// Older imported books use numbered placeholders when an EPUB has no heading.
function chapterLabel(title) {
  const match=/^章节 (\d+)$/.exec(title);
  if (!match) return title;
  const n=match[1];
  return {zh:'章节 '+n,en:'Chapter '+n,ja:'第'+n+'章',es:'Capítulo '+n,fr:'Chapitre '+n}[uiCode];
}
function bookLabel(title) {
  if (title!=='未命名') return title;
  return {zh:title,en:'Untitled',ja:'無題',es:'Sin título',fr:'Sans titre'}[uiCode];
}
