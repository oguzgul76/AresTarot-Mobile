'use strict';
const {locale:LOCALES,ui:UI,positions:POSITIONS,cards:CARDS}=window.ARES_DATA;
const SETTINGS={tr:'Ayarlar',en:'Settings',de:'Einstellungen',fr:'Paramètres',es:'Ajustes',it:'Impostazioni','pt-br':'Configurações',ru:'Настройки',ar:'الإعدادات',ja:'設定'};
const LANGS={'tr':'Türkçe','en':'English','de':'Deutsch','fr':'Français','es':'Español','it':'Italiano','pt-br':'Português','ru':'Русский','ar':'العربية','ja':'日本語'};
const DECKS=[['egyptian','Mısır','Firavunların gizemi'],['valentines','Sevgililer Günü','Kalbin sembolleri'],['vampires','Vampirler','Gölgelerin zarafeti'],['walking_dead','Ölüler Diyarı','Karanlık fantastik'],['african_masks','Afrika Maskeleri','Ritüel ve gelenek'],['dia_de_los_muertos','Día de los Muertos','Renkli ruhlar']];
const SPREADS=[['Günün Kartı',['Günün mesajı']],['Üç Kart',['Geçmiş','Şimdi','Olası gelecek']],['Dört Kart',['Konu','Gizli etki','Yol','Olasılık']],['Beş Kart',['Durum','Etki','Engel','Öneri','Olasılık']],['Kelt Haçı',['Durum','Engel','Temel','Geçmiş','Bilinç','Yakın olasılık','Sen','Çevre','Umut / korku','Sonuç']]];
const $=id=>document.getElementById(id);
const get=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('aresTarot.mobile.'+k))??fallback}catch{return fallback}};
const put=(k,v)=>{try{localStorage.setItem('aresTarot.mobile.'+k,JSON.stringify(v))}catch{}};
let readingQuestion='';
let lang=LANGS[get('locale','tr')]?get('locale','tr'):'tr', deck=0, spread=1, drawn=[], ordered=[], picked=[], mode='idle', timerToken=0, soundEnabled=get('sound',true), musicEnabled=get('music',true), volume=get('volume',20), started=false, modalType='';
const tr=s=>LOCALES[lang][UI[s]]??s,key=k=>LOCALES[lang][k]??LOCALES.tr[k]??'',fmt=(k,p={})=>key('template.'+k).replace(/\{(\w+)\}/g,(m,x)=>p[x]??m),
cardName=n=>key('card_name.'+n),posLabel=p=>key('position_label.'+POSITIONS[p])||tr(p);
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function img(n,d=deck){const im=new Image();im.src='assets/'+DECKS[d][0]+'/cards/'+(n===null?'backside':String(n).padStart(2,'0'))+'.webp';im.alt=n===null?'':cardName(n);im.loading='eager';im.decoding='async';return im}
function randint(n){const a=new Uint32Array(1),max=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(a)}while(a[0]>=max);return a[0]%n}
function shuffle(){const a=Array.from({length:78},(_,i)=>i+1);for(let i=a.length-1;i>0;i--){const j=randint(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const nativeAudio=location.hostname==='appassets.androidplatform.net'&&window.AresTarotAudio;

const FxFiles=['place','reveal','select','shuffle'], fxRaw={}, fxDecoded={};let fxContext=null, musicPending=false;
if(!nativeAudio)for(const name of FxFiles)fxRaw[name]=fetch('sfx/'+name+'.wav').then(r=>{if(!r.ok)throw Error('Audio');return r.arrayBuffer()}).catch(()=>null);
function webContext(){
 if(nativeAudio)return;
 const C=window.AudioContext||window.webkitAudioContext;
 if(!C)return;
 try{if(!fxContext)fxContext=new C(); if(fxContext.state!=='running')fxContext.resume().catch(()=>{});
 for(const name of FxFiles)if(!fxDecoded[name])fxDecoded[name]=Promise.resolve(fxRaw[name]).then(async b=>{if(!b){const r=await fetch('sfx/'+name+'.wav');if(!r.ok)throw Error('Audio');b=await r.arrayBuffer()}return fxContext.decodeAudioData(b.slice(0))}).catch(()=>{delete fxDecoded[name];return null});
 }catch{}
}
function fx(n){
 if(!soundEnabled)return;
 if(nativeAudio){try{nativeAudio.effect(n);return}catch{}}
 if(fxContext&&fxDecoded[n]){
  const t=performance.now();
  fxDecoded[n].then(b=>{if(!b||!soundEnabled||!fxContext||fxContext.state!=='running'||performance.now()-t>650)return;
    const src=fxContext.createBufferSource(),g=fxContext.createGain();src.buffer=b;g.gain.value=.20;src.connect(g);g.connect(fxContext.destination);src.start();
  }).catch(()=>{});return;
 }
 try{const a=new Audio('sfx/'+n+'.wav');a.volume=.20;a.play().catch(()=>{})}catch{}
}
function startMusic(){
 if(!musicEnabled)return;
 if(nativeAudio){try{nativeAudio.music(true,volume);started=true;return}catch{}}
 const a=$('music');a.volume=volume/100;
 if(!a.paused){started=true;return}
 if(musicPending)return;musicPending=true;
 a.play().then(()=>{started=musicEnabled;if(!musicEnabled)a.pause()}).catch(()=>{started=false}).finally(()=>{musicPending=false});
}
function stopMusic(){if(nativeAudio){nativeAudio.music(false,volume);started=false}else{$('music').pause();started=false}}
function changeMusicVolume(){if(nativeAudio){nativeAudio.music(musicEnabled,volume)}else $('music').volume=volume/100}
function audioGesture(e){if(!e.isTrusted)return;if(!nativeAudio)webContext();if(musicEnabled&&(!started||(!nativeAudio&&$('music').paused)))startMusic()}
document.addEventListener('pointerdown',audioGesture,{capture:true,passive:true});
document.addEventListener('touchend',audioGesture,{capture:true,passive:true});
document.addEventListener('click',audioGesture,{capture:true,passive:true});
document.addEventListener('keydown',audioGesture,{capture:true});

function staticText(){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.querySelectorAll('[data-tr]').forEach(n=>n.textContent=tr(n.dataset.tr));$('question').placeholder=tr('İstersen niyetini veya düşündüğün soruyu yaz… (isteğe bağlı)');$('locale').value=lang;$('locale').setAttribute('aria-label',tr('Dil'));$('settings').setAttribute('aria-label',SETTINGS[lang]);$('close').setAttribute('aria-label',tr('Kapat'))}
function controls(){staticText();$('decks').replaceChildren();DECKS.forEach((d,i)=>{let b=el('button','deck'+(deck===i?' active':''));b.append(img(1,i),el('strong','',tr(d[1])),el('small','',tr(d[2])));b.setAttribute('aria-pressed',String(i===deck));b.onclick=()=>{if(mode==='shuffle'||mode==='reveal')return;deck=i;reset();controls()};$('decks').append(b)});$('deck-name').textContent=tr(DECKS[deck][1]);$('spreads').replaceChildren();SPREADS.forEach((s,i)=>{let b=el('button','spread'+(spread===i?' active':''));b.append(el('b','',s[1].length),el('span','',tr(s[0])));b.setAttribute('aria-pressed',String(i===spread));b.onclick=()=>{if(mode==='shuffle'||mode==='reveal')return;spread=i;reset();controls()};$('spreads').append(b)});}
function stack(shuffleFlag=false){const d=el('div','stack'+(shuffleFlag?' shuffle':''));for(let i=0;i<3;i++)d.append(img(null));$('stage').replaceChildren(d)}
function updateCaption(s){$('table-caption').textContent=s}
function reset(){timerToken++;mode='idle';drawn=[];picked=[];ordered=[];readingQuestion='';$('stage').replaceChildren();stack();updateCaption(tr('Bir niyet, altı dünya, yetmiş sekiz sır.'));$('draw').disabled=false;$('save').disabled=true;$('expand').disabled=true;renderReading()}
function fan(){mode='fan';const shell=el('div','fan-shell'),pickedRow=el('div','picked');picked.forEach(()=>pickedRow.append(img(null)));const f=el('div','fan');ordered.forEach((n,i)=>{const b=el('button','');b.setAttribute('aria-label',tr('Yelpazeden bir kart seç')+' '+(i+1));b.disabled=picked.includes(n);b.append(img(null));b.onclick=()=>select(n);f.append(b)});const prev=$('stage').querySelector('.fan');const scroll=prev?prev.scrollLeft:0;shell.append(pickedRow,f);$('stage').replaceChildren(shell);f.scrollLeft=scroll;updateCaption(fmt('picking',{picked:picked.length,total:SPREADS[spread][1].length,instruction:tr('Yelpazeden bir kart seç')}));}
function select(n){if(mode!=='fan'||picked.includes(n))return;fx('select');picked.push(n);if(picked.length===SPREADS[spread][1].length)reveal(picked);else{fan();fx('place')}}
function draw(){if(mode==='shuffle'||mode==='reveal')return;timerToken++;const tok=timerToken;mode='shuffle';readingQuestion=$('question').value;drawn=[];picked=[];ordered=shuffle();$('draw').disabled=true;$('save').disabled=true;$('expand').disabled=true;stack(true);fx('shuffle');updateCaption(tr('Deste karıştırılıyor…'));setTimeout(()=>{if(tok!==timerToken)return;if($('manual').checked)fan();else reveal(ordered.slice(0,SPREADS[spread][1].length));},700);}
function reveal(ids){mode='reveal';const tok=timerToken;drawn=ids.map(n=>({number:n,reversed:$('reversed').checked&&randint(100)<35}));$('stage').replaceChildren();const c=el('div','cards n'+drawn.length);$('stage').append(c);updateCaption(tr('Kartlar sırlarını açıyor…'));drawn.forEach((q,i)=>{let b=cardButton(q,i);b.style.visibility='hidden';c.append(b);setTimeout(()=>{if(tok!==timerToken)return;b.style.visibility='visible';fx('reveal');if(i===drawn.length-1){mode='done';$('draw').disabled=false;$('save').disabled=false;$('expand').disabled=false;updateCaption(tr('Sembollerin dilini keşfet.'));renderReading()}},120+i*180)});}
function cardButton(q,i){const b=el('button','card');const im=img(q.number);if(q.reversed)im.classList.add('rev');b.append(im,el('span','position',posLabel(SPREADS[spread][1][i])+(spread===4&&i===0?' / '+posLabel(SPREADS[spread][1][1]):'')),el('span','name',cardName(q.number)));b.setAttribute('aria-label',posLabel(SPREADS[spread][1][i])+' · '+cardName(q.number));b.onclick=()=>openCard(q.number,q.reversed,deck);return b}
function redrawDone(){const c=el('div','cards n'+drawn.length);drawn.forEach((q,i)=>c.append(cardButton(q,i)));$('stage').replaceChildren(c);updateCaption(tr('Sembollerin dilini keşfet.'));renderReading()}
function norm(s){return s.toLowerCase().replace(/ı/g,'i').normalize('NFKD').replace(/\p{Mark}/gu,'')}
function topic(q){let s=' '+norm(q)+' ',best=0,id=6;for(let i=0;i<6;i++){const count=key('topic_keywords.'+i).split('|').filter(x=>x.trim()&&s.includes(norm(x.trim()))).length;if(count>best){best=count;id=i}}return id}
function addSynthesisLocalized(node,rec){
 const engine=window.AresTarotSynthesisLocales, spec=engine?.localePack[lang];if(!spec)return false;
 const u=spec.ui;
 const result=engine.synthesize({locale:lang,spread:rec.spread,drawn:rec.drawn,question:rec.question,cardName,cardMeaning:(n,r)=>key((r?'card_reversed.':'card_upright.')+n),reversedLabel:tr('Ters'),uprightLabel:tr('Düz')});
 const box=el('article','reading-card synthesis-card');
 box.append(el('h3','synthesis-title',result.title),el('small','synthesis-focus',u.focus+' · '+result.focus),el('p','synthesis-intro',result.intro));
 for(const part of result.paragraphs)box.append(el('h4','',part.heading),el('p','',part.text));
 box.append(el('h4','',u.overview),el('p','',result.outlook));
 box.append(el('h4','',u.nextStep),el('p','',result.nextStep),el('p','',result.topicStep));
 box.append(el('small','synthesis-note',u.note));node.append(box);return true;
}

function addSynthesisTR(node,rec){
 if(lang!=='tr')return addSynthesisLocalized(node,rec);
 if(!window.AresTarotSynthesisTR)return false;
 const engine=window.AresTarotSynthesisTR;
 const t=engine.classifyTR(rec.question,topic(rec.question));
 const result=engine.synthesize({spread:rec.spread,drawn:rec.drawn,topic:t,cardName,question:rec.question});
 const box=el('article','reading-card synthesis-card');
 box.append(el('h3','synthesis-title',result.title),el('small','synthesis-focus','Niyetin · '+result.focus),el('p','synthesis-intro',result.intro));
 for(const part of result.paragraphs){box.append(el('h4','',part.heading),el('p','',part.text))}
 box.append(el('h4','','Genel bakış'),el('p','',result.outlook));
 box.append(el('h4','','Bugün deneyebileceğin küçük adım'),el('p','',result.nextStep),el('p','',result.topicStep));
 box.append(el('small','synthesis-note','Sembolik, çevrimdışı yorumdur; kesin gelecek iddiası değildir.'));
 node.append(box);return true
}
function readingContent(node,rec={deck,spread,drawn,question:readingQuestion}){node.replaceChildren();const S=SPREADS[rec.spread];if(!rec.drawn.length){node.append(el('p','',tr('Bir niyet, altı dünya, yetmiş sekiz sır.')));return}node.append(el('h3','',tr(S[0])));if(rec.question.trim())node.append(el('p','',tr('Niyetin:')+' '+rec.question));let t=lang==='tr'?window.AresTarotSynthesisTR.classifyTR(rec.question,topic(rec.question)):topic(rec.question);const hasNewSummary=addSynthesisTR(node,rec);if(!hasNewSummary)node.append(el('h3','',tr('Odak')+' · '+key('topic_title.'+t)),el('p','',key('topic_focus.'+t)));else node.append(el('h3','',lang==='tr'?'Kartların tek tek mesajları':window.AresTarotSynthesisLocales.localePack[lang].ui.individualTitle));let families=new Map();for(const [i,q] of rec.drawn.entries()){let a=el('article','reading-card');let pos=S[1][i],theme=q.number<=22?'Büyük Arkana':['Değnek','Kupa','Kılıç','Tılsım'][Math.floor((q.number-23)/14)];families.set(theme,(families.get(theme)||0)+1);a.append(el('small','',posLabel(pos)+' · '+tr(q.reversed?'Ters':'Düz')),el('h3','',cardName(q.number)),el('p','',key((q.reversed?'card_reversed.':'card_upright.')+q.number)),el('p','',key('position_explanation.'+POSITIONS[pos])||key('template.default_position')));node.append(a)}if(!hasNewSummary){const main=[...families].sort((a,b)=>b[1]-a[1])[0][0],theme=key('theme_meaning.'+main);node.append(el('h3','',tr('Kartların birlikte mesajı')),el('p','',rec.drawn.length>1?fmt('summary_multi',{theme,first:cardName(rec.drawn[0].number),last:cardName(rec.drawn.at(-1).number)}):fmt('summary_single',{theme})));if(families.size>1)node.append(el('p','',fmt('summary_varied')));if(rec.drawn.some(x=>x.reversed))node.append(el('p','',fmt('summary_reversed')));}node.append(el('h3','',tr('Kendine sor')),el('p','',key('topic_question.'+t)),el('p','',tr('Sembolik, çevrimdışı yorumdur. Kesin gelecek iddiası veya profesyonel danışmanlık değildir.')))}
function renderReading(){const n=$('reading-body');n.replaceChildren();if(!drawn.length||mode!=='done'){n.append(el('p','',tr('Bir niyet, altı dünya, yetmiş sekiz sır.')));return}if(addSynthesisTR(n,{deck,spread,drawn,question:readingQuestion})){if(drawn.length===1){n.append(el('h3','',lang==='tr'?'Kartın ayrıntısı':window.AresTarotSynthesisLocales.localePack[lang].ui.detailTitle),el('p','',cardName(drawn[0].number)+' · '+key((drawn[0].reversed?'card_reversed.':'card_upright.')+drawn[0].number)))}else{let b=el('button','wide',tr('Yorumu Genişlet'));b.onclick=showReading;n.append(b)}return}n.append(el('h3','',tr(SPREADS[spread][0])),el('p','',cardName(drawn[0].number)+' · '+key((drawn[0].reversed?'card_reversed.':'card_upright.')+drawn[0].number)));if(drawn.length>1){let b=el('button','wide',tr('Yorumu Genişlet'));b.onclick=showReading;n.append(b)}}
function openModal(title,type,fn){modalType=type;$('modal-title').textContent=title;let body=$('modal-body');body.replaceChildren();fn(body);if(!$('modal').open)$('modal').showModal();body.scrollTop=0}
function showReading(){openModal(tr('AresTarot • Ayrıntılı Açılım'),'reading',body=>{let n=el('div','reading-full');readingContent(n);body.append(n)})}
function openCard(n,reversed,d){openModal(cardName(n),'card',body=>{let im=img(n,d);im.className='big-card'+(reversed?' rev':'');body.append(im,el('h3','',tr(reversed?'TERS KART':'DÜZ KART')),el('p','',key((reversed?'card_reversed.':'card_upright.')+n)));let b=el('button','wide',tr('Kapat'));b.onclick=()=>$('modal').close();body.append(b)})}
function save(){const journal=get('journal',[]);journal.unshift({date:new Date().toISOString(),deck,spread,question:readingQuestion,drawn:drawn.map(x=>({...x}))});put('journal',journal.slice(0,200));$('save').disabled=true;toast(tr('Kaydedildi'))}
function toast(s){const b=el('div','toast',s);document.body.append(b);setTimeout(()=>b.remove(),1600)}
function journal(){openModal(tr('Yerel açılım günlüğü'),'journal',body=>{const records=get('journal',[]);if(!records.length){body.append(el('p','',tr('✦  Yerel ve özel\nKartlar cihazında kalır.')));return}records.forEach(r=>{const item=el('div','journal-row');item.append(el('small','',new Date(r.date).toLocaleString(lang)),el('h3','',tr(DECKS[r.deck][1])+' · '+tr(SPREADS[r.spread][0])),el('p','',r.question));let b=el('button','',tr('Yorumu Genişlet'));b.onclick=()=>openModal(tr('Açılım günlüğü'),'saved',n=>{let rbody=el('div','reading-full');readingContent(rbody,r);n.append(rbody)});item.append(b);body.append(item)})})}
function guide(n=1){openModal(tr('AresTarot • 78 Kartın Rehberi'),'guide',body=>{const sel=el('select','guide-select');for(let i=1;i<=78;i++){const o=el('option','',i+' · '+cardName(i));o.value=i;sel.append(o)}sel.value=n;sel.onchange=()=>guide(Number(sel.value));const im=img(n);im.className='big-card';const art=el('div','guide-art');art.append(im);const copy=el('div','guide-copy');copy.append(el('h3','',tr('DÜZ KART')),el('p','',key('card_upright.'+n)),el('h3','',tr('TERS KART')),el('p','',key('card_reversed.'+n)));body.append(sel,art,copy);let row=el('div','guide-row'),a=el('button','',tr('Önceki Kart')),b=el('button','',tr('Sonraki Kart'));a.disabled=n===1;b.disabled=n===78;a.onclick=()=>guide(n-1);b.onclick=()=>guide(n+1);row.append(a,b);body.append(row)})}
function settings(){openModal(SETTINGS[lang],'settings',body=>{function line(label,type,value,callback){const r=el('label','settings-row',label),i=el('input');i.type=type;if(type==='checkbox')i.checked=value;else{i.min=0;i.max=100;i.value=value}i.oninput=()=>callback(type==='checkbox'?i.checked:Number(i.value));r.append(i);body.append(r)}line(tr('Müzik'),'checkbox',musicEnabled,v=>{musicEnabled=v;put('music',v);if(v)startMusic();else stopMusic()});line(tr('Fon müziği ses seviyesi'),'range',volume,v=>{volume=v;put('volume',v);changeMusicVolume()});line(tr('Efektler'),'checkbox',soundEnabled,v=>{soundEnabled=v;put('sound',v)});body.append(el('p','',tr('✦  Yerel ve özel\nKartlar cihazında kalır.')))})}
function safeBanner(r){try{const u=new URL(r.image_path,'https://heyares.com.tr'),t=new URL(r.target_url);if(u.protocol!=='https:'||!['heyares.com.tr','www.heyares.com.tr'].includes(u.hostname)||!/^\/Banner\/[A-Za-z0-9_.-]+\.(png|webp|jpg|jpeg)$/i.test(u.pathname)||u.search||u.hash||t.protocol!=='https:'||u.username||t.username)return null;return {url:u.href,target:t.href,title:String(r.title||'Sponsor')}}catch{return null}}
async function banner(){try{const r=await fetch('https://heyares.com.tr/Banner/sponsors.json',{cache:'no-store'});if(!r.ok)return;const j=await r.json(),today=new Date().toISOString().slice(0,10);let a=(j.sponsors||[]).filter(x=>x.active===1&&x.banner_type==='ares'&&(!x.start_date||x.start_date.slice(0,10)<=today)&&(!x.end_date||x.end_date.slice(0,10)>=today)&&(()=>{try{const a=typeof x.pages==='string'?JSON.parse(x.pages):(x.pages||['all']);return Array.isArray(a)&&a.some(v=>['all','tarot','AresTarot'].includes(v))}catch{return false}})()).map(safeBanner).filter(Boolean);if(!a.length)return;let i=0;function next(){let row=a[i++%a.length],im=new Image();im.onload=()=>{let link=$('sponsor');link.replaceChildren(im);link.href=row.target;$('sponsor-panel').classList.remove('hidden')};im.alt=row.title;im.src=row.url}next();setInterval(next,30000)}catch{}}
const PWA_STATUS={
 tr:['Çevrimdışı içerik hazırlanıyor','Çevrimdışı hazır','Çevrimdışı içerik eksik · çevrimiçi olunca devam edecek'],
 en:['Preparing offline content','Ready offline','Offline content incomplete · resumes online'],
 de:['Offline-Inhalte werden vorbereitet','Offline bereit','Offline-Inhalte unvollständig · online fortsetzen'],
 fr:['Préparation du contenu hors ligne','Prêt hors ligne','Contenu hors ligne incomplet · reprise en ligne'],
 es:['Preparando contenido sin conexión','Disponible sin conexión','Contenido sin conexión incompleto · se reanudará en línea'],
 it:['Preparazione contenuti offline','Pronto offline','Contenuti offline incompleti · ripresa online'],
 'pt-br':['Preparando conteúdo offline','Pronto offline','Conteúdo offline incompleto · continua online'],
 ru:['Подготовка офлайн-контента','Готово офлайн','Офлайн-контент не завершён · продолжится онлайн'],
 ar:['يتم إعداد المحتوى دون اتصال','جاهز دون اتصال','المحتوى غير مكتمل · سيستأنف عند الاتصال'],
 ja:['オフラインコンテンツを準備中','オフライン利用可能','オフラインコンテンツ未完了 · オンライン時再開']
};
let pwaInfo={count:0,total:498},pwaBusy=false,pwaNode=null;
function showPwaInfo(){
 if(!pwaNode)return; const txt=PWA_STATUS[lang]||PWA_STATUS.en;
 pwaNode.textContent=(pwaInfo.count===pwaInfo.total?txt[1]:(!navigator.onLine?txt[2]:txt[0]))+' · '+pwaInfo.count+'/'+pwaInfo.total;
 pwaNode.dataset.ready=String(pwaInfo.count===pwaInfo.total);
}
function pwaAsk(worker,type){return new Promise((resolve,reject)=>{
 const ch=new MessageChannel(),time=setTimeout(()=>{ch.port1.close();reject(Error('timeout'))},type==='ARES_CACHE_STATUS'?6000:45000);
 ch.port1.onmessage=e=>{clearTimeout(time);ch.port1.close();if(e.data?.error)reject(Error('batch'));else resolve(e.data)};
 worker.postMessage({type},[ch.port2]);
})}
async function pwaFill(){
 if(pwaBusy||!pwaNode)return;pwaBusy=true;
 try{const reg=await navigator.serviceWorker.ready, w=reg.active;if(!w)return;
  pwaInfo=await pwaAsk(w,'ARES_CACHE_STATUS');showPwaInfo();
  let stalled=0;
  while(navigator.onLine&&pwaInfo.count<pwaInfo.total&&stalled<3){
    const before=pwaInfo.count;pwaInfo=await pwaAsk(w,'ARES_CACHE_BATCH');showPwaInfo();
    stalled=pwaInfo.count===before?stalled+1:0;
    if(pwaInfo.failed)await new Promise(r=>setTimeout(r,1500));
  }
 }catch{}finally{pwaBusy=false;showPwaInfo();if(navigator.onLine&&pwaInfo.count<pwaInfo.total)setTimeout(pwaFill,15000)}
}
function startPwa(){
 if(location.hostname==='appassets.androidplatform.net'||!location.protocol.startsWith('http')||!('serviceWorker' in navigator))return;
 pwaNode=el('p','disclaimer');pwaNode.id='offline-status';pwaNode.setAttribute('role','status');pwaNode.style.marginTop='0';document.querySelector('main').append(pwaNode);showPwaInfo();
 navigator.serviceWorker.register('sw.js').then(pwaFill).catch(()=>setTimeout(startPwaRetry,10000));
 window.addEventListener('online',pwaFill);navigator.serviceWorker.addEventListener('controllerchange',pwaFill);window.addEventListener('offline',showPwaInfo);$('locale').addEventListener('change',showPwaInfo);
}
function startPwaRetry(){navigator.serviceWorker.register('sw.js').then(pwaFill).catch(()=>setTimeout(startPwaRetry,15000))}
for(const [id,label] of Object.entries(LANGS)){const o=el('option','',label);o.value=id;$('locale').append(o)}
$('locale').onchange=()=>{if(mode==='shuffle'||mode==='reveal'){$('locale').value=lang;return}lang=$('locale').value;put('locale',lang);controls();if(mode==='fan')fan();else if(mode==='done')redrawDone();else reset()};
$('draw').onclick=draw;$('reset').onclick=reset;$('save').onclick=save;$('expand').onclick=showReading;$('guide').onclick=()=>guide();$('journal').onclick=journal;$('settings').onclick=settings;$('close').onclick=()=>$('modal').close();$('go-table').onclick=()=>document.querySelector('.table-panel').scrollIntoView({behavior:'smooth',block:'center'});$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close()};$('manual').onchange=()=>{if(mode==='fan')reset()};$('reversed').onchange=()=>put('reversed',$('reversed').checked);$('reversed').checked=get('reversed',true);$('music').volume=volume/100;controls();reset();if(nativeAudio&&musicEnabled)startMusic();if(location.protocol.startsWith('http')){banner();startPwa()}

