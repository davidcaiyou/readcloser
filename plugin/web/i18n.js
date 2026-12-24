'use strict';

// Locale-independent data (e.g. EPUB text and AI replies) is never a translation key.
(() => {
  const codes = ['zh', 'en', 'ja', 'fr', 'es'];
  let code = navigator.language.toLowerCase().split('-')[0];
  try {
    code = localStorage.readerUI || (localStorage.getItem('reader.resume') ? 'zh' : code);
  } catch {}
  if (!codes.includes(code)) code = 'zh';

  // Simplified Chinese | English | Japanese | French | Spanish
  const strings = new Map();
  for (const line of `
随句读|ReadCloser|ReadCloser|ReadCloser|ReadCloser
帮我挑一句|Pick a sentence for me|一文を選んで|Choisis une phrase|Elige una frase
点我，挑一句试试|Tap me for a sentence|タップして一文に挑戦|Clique pour une phrase|Tócame para elegir una frase
也可以直接点击左侧的句子，按意群顺读。|Or select any sentence on the left to read it in chunks.|左の文を選んで、意味のまとまりごとに読めます。|Ou sélectionne une phrase à gauche pour la lire par groupes de sens.|O selecciona una frase a la izquierda para leerla por partes.
先自己读一遍？|Try it on your own first?|まずは自分で読んでみる？|Tu essaies de lire sans aide ?|¿Pruebas primero sin ayuda?
换一句|Another one|別の文|Une autre|Otra frase
一起拆读|Read together|一緒に読む|Lire ensemble|Leer juntos
书架|Library|本棚|Livres|Libros
阅读设置|Reading settings|読書設定|Réglages de lecture|Ajustes de lectura
导入 EPUB|Import EPUB|EPUB を追加|Importer EPUB|Importar EPUB
展开随句读|Open ReadCloser|ReadCloserを開く|Ouvrir ReadCloser|Abrir ReadCloser
收起随句读|Hide ReadCloser|ReadCloserを閉じる|Masquer ReadCloser|Ocultar ReadCloser
正在打开…|Opening…|開いています…|Ouverture…|Abriendo…
点击句子分块阅读，点选分块中的单词查看释义|Select a sentence to read it in chunks. Select a word to see its meaning.|文を選ぶと意味のまとまりごとに読めます。語を選ぶと意味が表示されます。|Sélectionnez une phrase pour la lire par groupes de sens, puis un mot pour voir sa définition.|Elige una frase para leerla por partes y toca una palabra para ver su significado.
继续下一章 →|Next chapter →|次の章へ →|Chapitre suivant →|Capítulo siguiente →
目录|Contents|目次|Sommaire|Índice
章节进度|Chapter progress|章の進捗|Progression par chapitre|Progreso por capítulos
上一章|Previous chapter|前の章|Chapitre précédent|Capítulo anterior
下一章|Next chapter|次の章|Chapitre suivant|Capítulo siguiente
关闭|Close|閉じる|Fermer|Cerrar
取消选句|Clear selection|選択を解除|Désélectionner|Quitar selección
随句读，随时精读。|Read freely. Look closer.|Read freely. Look closer.|Read freely. Look closer.|Read freely. Look closer.
点击左侧原文中的句子，按意群顺读。|Select a sentence on the left to read it in chunks.|左の文を選ぶと、意味のまとまりごとに読めます。|Sélectionnez une phrase à gauche pour la lire par groupes de sens.|Elige una frase a la izquierda para leerla por partes.
遇到生词，点一下就能看语境释义。|Select a word to see what it means here.|語を選ぶと、文脈に合った意味を確認できます。|Sélectionnez un mot pour connaître son sens dans le texte.|Toca una palabra para ver qué significa en ese contexto.
追问|Ask about this sentence|この文について質問|Poser une question|Preguntar sobre la frase
关于这句，还想问什么？|Ask about this sentence…|この文について質問…|Une question sur cette phrase ?|¿Qué quieres saber de esta frase?
追问 ↑|Ask ↑|質問 ↑|Envoyer ↑|Enviar ↑
上一句|Previous|前の文|Précédente|Anterior
下一句|Next|次の文|Suivante|Siguiente
试读|Sample|試し読み|Extrait|Muestra
本机书架|Local library|この端末の本棚|Bibliothèque locale|Biblioteca local
切换至日间模式|Light mode|ライトモード|Mode clair|Modo claro
切换至夜间模式|Dark mode|ダークモード|Mode sombre|Modo oscuro
正在解析 EPUB…|Reading EPUB…|EPUB を読み込んでいます…|Lecture du fichier EPUB…|Leyendo EPUB…
已加入本机书架|Added to your library|本棚に追加しました|Ajouté à votre bibliothèque|Añadido a tu biblioteca
仅在本次会话中可读|Available only for this session|このセッションでのみ読めます|Disponible uniquement pour cette session|Disponible solo durante esta sesión
生词本|Words|単語帳|Lexique|Glosario
关闭生词本|Close vocabulary|単語帳を閉じる|Fermer le lexique|Cerrar glosario
我的生词|Saved words|保存した単語|Mots enregistrés|Palabras guardadas
查词历史|Lookups|検索履歴|Historique|Historial
搜索单词、释义或原句|Find words, meanings or examples|単語・意味・例文を検索|Mot, définition ou exemple|Palabra, significado o ejemplo
按书籍筛选|Filter by book|本で絞り込む|Filtrer par livre|Filtrar por libro
按语言筛选|Filter by language|言語で絞り込む|Filtrer par langue|Filtrar por idioma
全部语言|All languages|すべての言語|Toutes les langues|Todos los idiomas
全部书籍|All books|すべての本|Tous les livres|Todos los libros
导出收藏|Export saved words|保存した単語を出力|Exporter les favoris|Exportar favoritas
美式音标 · US IPA|US English · IPA|アメリカ英語の発音記号|Anglais américain · API|Inglés americano · AFI
★ 已收藏|★ Saved|★ 保存済み|★ Ajouté|★ Guardada
☆ 收藏|☆ Save|☆ 保存|☆ Ajouter|☆ Guardar
查词记录保存后即可收藏|You can save this word once the lookup is recorded.|検索履歴に記録されると保存できます。|Attendez l’enregistrement de la recherche pour ajouter ce mot.|Podrás guardar la palabra cuando se registre la consulta.
取消收藏|Remove from saved words|保存を解除|Retirer des favoris|Quitar de favoritas
加入我的生词|Save word|単語帳に保存|Ajouter aux favoris|Guardar palabra
回到原文|Go to passage|原文に戻る|Revenir au texte|Volver al texto
没有匹配的生词，试试其他关键词或书籍。|No matches. Try a different search or book.|該当する単語がありません。別の語句や本で検索してください。|Aucun résultat. Essayez un autre terme ou un autre livre.|Sin resultados. Prueba con otro término u otro libro.
点选分块中的单词，查义后点「☆ 收藏」，即可连同原句一起保存。|Select a word, then choose ☆ Save to keep it with its sentence.|単語を選んで「☆ 保存」を押すと、原文と一緒に保存されます。|Sélectionnez un mot, puis ☆ Ajouter pour le garder avec sa phrase.|Elige una palabra y pulsa ☆ Guardar para conservarla con su frase.
在随句读里点选单词，查过的词会自动出现在这里。|Words you look up in the reading guide appear here.|読書ガイドで調べた単語がここに表示されます。|Les mots consultés dans le guide apparaîtront ici.|Aquí aparecerán las palabras que consultes en la guía.
已提交选句|Sentence sent|文を送信しました|Phrase envoyée|Frase enviada
正在启动 Codex|Starting Codex…|Codex を起動中…|Démarrage de Codex…|Iniciando Codex…
正在核对分块与原文|Checking against the original…|原文と照合中…|Vérification du texte…|Comparando con el original…
正在划分意群|Grouping phrases…|文を区切っています…|Découpage de la phrase…|Dividiendo la frase…
正在解释重点词语|Explaining key words…|重要語を解説中…|Explication des mots clés…|Explicando palabras clave…
正在用简易英语复述|Simplifying…|やさしく言い換えています…|Reformulation…|Simplificando…
正在翻译这句话|Translating…|翻訳中…|Traduction…|Traduciendo…
正在梳理句子结构|Explaining the structure…|文の構造を解説中…|Analyse de la phrase…|Analizando la estructura…
正在解释背景|Explaining the context…|背景を解説中…|Explication du contexte…|Explicando el contexto…
正在回答你的问题|Answering your question…|回答を作成中…|Rédaction de la réponse…|Preparando la respuesta…
已按标点暂分，可先顺着读。|Start reading with these preliminary breaks based on punctuation.|まずは句読点で区切って読んでみましょう。|Commencez par lire les groupes délimités par la ponctuation.|Puedes empezar a leer siguiendo la puntuación.
点选单词，查看它在这里的意思。|Select a word to see what it means here.|語を選ぶと、ここでの意味がわかります。|Sélectionnez un mot pour voir son sens ici.|Toca una palabra para ver qué significa aquí.
点击「词义」查看本句重点词汇。|Select Vocabulary to see key words.|「語彙」で重要語を確認できます。|Consultez le vocabulaire de cette phrase.|Consulta el vocabulario de esta frase.
讲解中断，以上内容尚未完成。|The connection closed before the answer was complete. |回答が途中で中断されました。|La réponse a été interrompue. |La respuesta se interrumpió. 
Codex 已启用|Codex enabled|Codex 有効|Codex activé|Codex activo
离线阅读|Offline|オフライン|Hors ligne|Sin conexión
服务不可用|Service unavailable|接続できません|Service indisponible|Servicio no disponible
离线预设仅适用于试读书，需选择 EN → ZH、B1 并开启原文优先。|Offline help is limited to the sample with EN → ZH, B1 and book-language-first definitions.|オフライン解説は試し読みの EN → ZH、B1、原文優先の場合のみ利用できます。|Hors ligne, seul l’extrait avec EN → ZH, B1 et les définitions en langue originale d’abord est disponible.|Sin conexión, solo hay ayuda para la muestra con EN → ZH, B1 y definiciones primero en el idioma del libro.
点击句子分块阅读，再点单词查义。实时讲解会将本句、前后各一句、选词和问题发送给 Codex，消耗使用额度。仅「背景」会附上书名、作者、章节名和序号。|Select a sentence, then a word. Live help sends the sentence, adjacent sentences, selected word and question to Codex and uses your quota. Only context requests include the title, author and chapter details.|文を選び、語を選ぶと意味を確認できます。リアルタイム解説は対象の文と前後の文、選択語、質問を Codex に送り、利用枠を消費します。背景の解説に限り、書名・著者・章の情報も送信します。|Sélectionnez une phrase, puis un mot. L’aide en direct envoie à Codex la phrase, les phrases voisines, le mot et la question, et utilise votre quota. Seul le contexte inclut le titre, l’auteur et le chapitre.|Elige una frase y luego una palabra. La ayuda en directo envía a Codex la frase, las frases contiguas, la palabra y la pregunta, y consume tu cuota. Solo el contexto incluye título, autor y capítulo.
请求失败|Request failed.|リクエストに失敗しました。|Échec de la requête.|Error en la solicitud.
无法保存阅读进度|Unable to save your place.|読書位置を保存できません。|Impossible de mémoriser votre position.|No se pudo guardar la posición.
没有找到可读章节|No readable chapters found.|読める章がありません。|Aucun chapitre lisible.|No hay capítulos legibles.
此浏览器没有这本书，请重新导入原 EPUB。|Import the original EPUB again in this browser.|このブラウザに元の EPUB を再度読み込んでください。|Réimportez le fichier EPUB dans ce navigateur.|Vuelve a importar el EPUB original en este navegador.
找不到原章节，请确认书籍版本。|Chapter not found. Check the book edition.|章が見つかりません。本の版を確認してください。|Chapitre introuvable. Vérifiez l’édition.|No se encuentra el capítulo. Comprueba la edición.
未找到对应原句，已打开原章节。|Sentence not found. Its chapter is open.|文が見つからないため、該当する章を開きました。|Phrase introuvable. Le chapitre correspondant est ouvert.|No se encontró la frase. Se abrió el capítulo.
讲解连接已中断，请重试。|Connection lost. Try again.|接続が切れました。もう一度お試しください。|Connexion interrompue. Réessayez.|Se perdió la conexión. Inténtalo de nuevo.
未能完整分块，已保留原句。|Could not split the sentence. The original is shown.|区切れなかったため原文を表示しています。|Découpage impossible. La phrase d’origine est affichée.|No se pudo dividir la frase. Se muestra el original.
本机存储不可用，进度不会保存|Local storage unavailable. Progress will not be saved.|端末に保存できないため、読書位置は記録されません。|Stockage indisponible. Votre progression ne sera pas enregistrée.|Almacenamiento no disponible. No se guardará el progreso.
无法恢复上次阅读，已切换到试读|Could not resume. Showing the sample.|前回の本を開けないため、試し読みを表示します。|Reprise impossible. Affichage de l’extrait.|No se pudo reanudar la lectura. Se muestra el ejemplo.
EPUB 包含无效的文件路径。|Invalid path in EPUB.|EPUB 内のパスが無効です。|Chemin EPUB non valide.|Ruta inválida en el EPUB.
无法识别 EPUB 文本编码。|Unknown EPUB encoding.|EPUB の文字コードが不明です。|Encodage EPUB inconnu.|Codificación de EPUB desconocida.
不支持包含自定义 XML 实体的 EPUB。|EPUBs with custom XML entities are unsupported.|独自 XML エンティティを含む EPUB は非対応です。|Les entités XML personnalisées ne sont pas prises en charge.|No se admiten entidades XML personalizadas.
EPUB 内部文件过多。|Too many files in this EPUB.|EPUB 内のファイルが多すぎます。|Trop de fichiers dans cet EPUB.|El EPUB contiene demasiados archivos.
不支持加密的 EPUB。|Encrypted EPUBs are unsupported.|暗号化された EPUB は非対応です。|Les EPUB chiffrés ne sont pas pris en charge.|No se admiten EPUB cifrados.
不支持此 EPUB 的压缩格式。|Unsupported EPUB compression.|未対応の EPUB 圧縮形式です。|Compression EPUB non prise en charge.|Compresión EPUB no compatible.
EPUB 文本过大（单文件 4 MiB，累计 32 MiB）。|Text limit exceeded (4 MiB per file, 32 MiB total).|テキスト容量超過（1 ファイル 4 MiB、合計 32 MiB）。|Texte trop volumineux (4 Mio par fichier, 32 Mio au total).|Texto demasiado grande (4 MiB por archivo, 32 MiB en total).
找不到 EPUB 内容索引。|Missing EPUB content index.|EPUB の目次情報がありません。|Index EPUB introuvable.|No se encuentra el índice del EPUB.
未找到可读文字，请选择含文字正文的未加密 EPUB。|Choose an unencrypted EPUB with readable text.|文字を含む暗号化されていない EPUB を選んでください。|Choisissez un EPUB non chiffré contenant du texte.|Selecciona un EPUB sin cifrar que contenga texto.
EPUB 文件超过 64 MiB。|EPUB exceeds 64 MiB.|EPUB が 64 MiB を超えています。|L’EPUB dépasse 64 Mio.|El EPUB supera los 64 MiB.
无法读取 EPUB，请检查文件是否完整且未加密。|Check that the EPUB is complete and unencrypted.|EPUB が破損または暗号化されていないか確認してください。|Vérifiez que l’EPUB est complet et non chiffré.|Comprueba que el EPUB esté completo y sin cifrar.
分块与原文不一致，请重试。|Chunks differ from the original. Try again.|原文と一致しません。もう一度お試しください。|Les groupes diffèrent du texte initial. Réessayez.|Los fragmentos difieren del original. Inténtalo de nuevo.
Codex 暂时无法生成讲解，请检查网络和 codex login status。|Codex is unavailable. Check your connection and codex login status.|Codex に接続できません。ネットワークと codex login status を確認してください。|Codex indisponible. Vérifiez la connexion et codex login status.|Codex no disponible. Comprueba la conexión y codex login status.
还有讲解正在生成，请稍后重试。|Other answers are in progress. Try again shortly.|別の回答を作成中です。しばらくしてからお試しください。|Réponses en cours. Réessayez dans un instant.|Hay respuestas en curso. Vuelve a intentarlo en un momento.
无效请求|Invalid request.|無効なリクエストです。|Requête non valide.|Solicitud no válida.
请求格式不正确|Invalid request format.|リクエストの形式が無効です。|Format de requête incorrect.|Formato de solicitud no válido.
请选取有效的句子（最多 8000 字符）。|Select a sentence of up to 8,000 characters.|8,000 文字以内の文を選んでください。|Choisissez une phrase de 8 000 caractères maximum.|Elige una frase de hasta 8000 caracteres.
当前为离线阅读。实时讲解需启用已登录的 Codex CLI。|Offline. Sign in to Codex CLI and restart the reader for live help.|オフラインです。リアルタイム解説には Codex CLI へのログインと再起動が必要です。|Hors ligne. Connectez-vous à Codex CLI et relancez le lecteur.|Sin conexión. Inicia sesión en Codex CLI y reinicia el lector.
书籍信息格式不正确|Invalid book information.|本の情報が無効です。|Informations du livre non valides.|Datos del libro no válidos.
处理失败或超时，请重试。|Request failed or timed out. Try again.|処理失敗またはタイムアウトです。もう一度お試しください。|Échec ou délai dépassé. Réessayez.|Error o tiempo agotado. Inténtalo de nuevo.
请从本地阅读器访问|Use the local reader.|ローカルのリーダーから開いてください。|Utilisez le lecteur local.|Usa el lector local.
无法读取生词库，请检查本地目录权限。|Cannot read vocabulary. Check folder permissions.|単語帳を読めません。フォルダの権限を確認してください。|Lecture du lexique impossible. Vérifiez les autorisations du dossier.|No se pudo leer el glosario. Comprueba los permisos de la carpeta.
文件为空或过大，EPUB 最大 64 MiB。|File empty or too large. EPUB limit is 64 MiB.|ファイルが空か、上限の 64 MiB を超えています。|Fichier vide ou trop volumineux. Limite EPUB de 64 Mio.|El archivo está vacío o supera el límite de 64 MiB.
生词数据无效|Invalid vocabulary data.|単語データが無効です。|Données du lexique non valides.|Datos de vocabulario no válidos.
生词库写入失败，请检查磁盘空间和权限。|Check disk space and permissions to save vocabulary.|単語帳を保存できません。空き容量と権限を確認してください。|Vérifiez l’espace libre et les autorisations pour enregistrer le lexique.|Comprueba el espacio y los permisos para guardar el glosario.
未找到|Not found.|見つかりません。|Introuvable.|No se encontró.
请提供有效的单词。|Select a valid word.|有効な語を選んでください。|Sélectionnez un mot valide.|Selecciona una palabra válida.
语言无效。|Invalid language.|言語が無効です。|Langue non valide.|Idioma no válido.
原文位置无效。|Invalid passage location.|原文の位置が無効です。|Emplacement du passage non valide.|Ubicación del texto no válida.
未找到这个单词，请先查词。|Look up the word first.|先に単語を調べてください。|Consultez d’abord ce mot.|Primero consulta la palabra.
收藏状态无效。|Invalid saved status.|保存状態が無効です。|État d’enregistrement non valide.|Estado de guardado no válido.
仅支持 CSV 或 Markdown。|Only CSV and Markdown are supported.|CSV と Markdown のみ対応しています。|Seuls CSV et Markdown sont pris en charge.|Solo se admiten CSV y Markdown.
请先收藏单词。|Save a word first.|先に単語を保存してください。|Enregistrez d’abord un mot.|Primero guarda una palabra.
`.trim().split('\n')) {
    const row=line.split('|');
    strings.set(row[0],row);
  }

  function t(raw) {
    if (typeof raw !== 'string') return raw;
    const pick=(...options)=>options[codes.indexOf(code)-1];
    if (raw==='正在用简易英语复述' && code==='zh') return '正在简化原句';
    if (code==='zh') return raw;
    if (strings.has(raw)) return strings.get(raw)[codes.indexOf(code)];
    if (raw.startsWith('生词字段无效（')) return t('生词数据无效');
    if (raw.startsWith('试读 · ')) return t('试读')+raw.slice(2);
    if (raw.startsWith('已导出到 ')) return pick('Exported to ','出力先：','Exporté dans ','Exportado a ')+raw.slice(5);
    if (raw.startsWith('查词记录未更新：')) return pick('Lookup not saved. ','記録できません。','Échec de l’enregistrement. ','No se guardó la consulta. ')+t(raw.slice(8));
    let m;
    if ((m=raw.match(/^正在解释 “(.+)”$/u))) return pick('Explaining “$1”…','「$1」を解説中…','Explication de « $1 »…','Explicando «$1»…').replace('$1',()=>m[1]);
    if ((m=raw.match(/^(\d+\/\d+) 章$/))) return pick('Chapter ','第','Chapitre ','Capítulo ')+m[1]+(code==='ja'?' 章':'');
    if ((m=raw.match(/^(\d+) 秒$/))) return m[1]+(code==='ja'?' 秒':' s');
    if ((m=raw.match(/^(\d+) 个词$/))) return m[1]+pick(m[1]==='1'?' word':' words',' 語',m[1]==='1'?' mot':' mots',m[1]==='1'?' palabra':' palabras');
    if ((m=raw.match(/^看过的原句 · (\d+)$/))) return pick('Earlier examples','以前の例文','Exemples précédents','Ejemplos anteriores')+' · '+m[1];
    if ((m=raw.match(/^(?:(\d+) 句 · )?查过 (\d+) 次$/))) {
      const [,n,k]=m;
      const examples=n ? n+pick(n==='1'?' example':' examples',' 文',n==='1'?' exemple':' exemples',n==='1'?' ejemplo':' ejemplos')+' · ' : '';
      return examples+k+pick(k==='1'?' lookup':' lookups',' 回検索',k==='1'?' recherche':' recherches',k==='1'?' consulta':' consultas');
    }
    return raw;
  }

  const originals = new WeakMap();
  function localize(node, attr) {
    const value=attr ? node.getAttribute(attr) : node.data;
    if (!value) return;
    const cache=originals.get(node) || {};
    const old=cache[attr];
    const source=old?.result===value ? old.source : value;
    if (!/[\p{Script=Han}]/u.test(source)) return;
    const result=t(source);
    cache[attr]={source,result};
    originals.set(node,cache);
    if (result===value) return;
    if (attr) node.setAttribute(attr,result);
    else node.data=result;
  }
  const attrs=['title','aria-label','placeholder'];
  const skip='article,#author,#chapter,#quote,#modes,.v-quote,.v-gloss,.v-preview,.v-lemma,.user-message,[translate="no"],script,style,svg,#languageSettings';
  function visit(node) {
    if (!node.isConnected) return;
    if (node.nodeType===Node.TEXT_NODE) {
      const parent=node.parentElement;
      if (!parent || parent.closest(skip+',.v-jump,.v-ipa,#vocabBook option:not([value=""])')) return;
      if (parent.closest('#output') && !parent.closest('.activity')) return;
      if (parent.closest('#items') && !/^(试读 · Big Two-Hearted River|切换至[日夜]间模式)$/.test(node.data) && !originals.has(node)) return;
      localize(node,'');
    } else if (node.nodeType===Node.ELEMENT_NODE && !node.closest(skip)) {
      for (const attr of attrs) localize(node,attr);
      for (const child of node.childNodes) visit(child);
    }
  }
  function setUILanguage(next) {
    if (!codes.includes(next)) return;
    code=next;
    window.uiCode=code;
    document.title=document.title.replace(/(?:随句读|ReadCloser)$/,t('随句读'));
    try { localStorage.readerUI=code } catch {}
    document.documentElement.lang=code==='zh'?'zh-CN':code;
    document.documentElement.style.setProperty('--ipa-label',JSON.stringify(({zh:'美 ',en:'US ',ja:'米 ',fr:'US ',es:'EE. UU. '})[code]));
    visit(document.documentElement);
  }
  window.t=t;
  window.setUILanguage=setUILanguage;
  setUILanguage(code);
  const placeholder=document.getElementById('title');
  if (placeholder?.textContent==='正在打开…') placeholder.textContent=t('正在打开…');
  new MutationObserver(records=>{
    for (const record of records) {
      if (record.type==='childList') {
        if (record.target.closest?.(skip)) continue;
        for (const child of record.addedNodes) visit(child);
      } else if (record.type==='attributes') {
        if (!record.target.closest(skip)) localize(record.target,record.attributeName);
      } else visit(record.target);
    }
  }).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributeFilter:attrs});
})();
