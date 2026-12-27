(function(root){'use strict';
const localePack=root.AresTarotLocalePacks||{};
const trEngine=root.AresTarotSynthesisTR;
const positions=[['day'],['past','present','future'],['issue','hidden','path','possibility'],['situation','influence','obstacle','advice','possibility'],['situation','obstacle','foundation','past','conscious','near','self','environment','hopes','outcome']];
const groups=[[[0]],[[0,1],[2]],[[1,0],[2,3]],[[1,0],[2,3],[4]],[[1,0],[3,2],[4,5],[7,6],[8,9]]];
const adviceIndex=[0,1,2,3,6];
const tension=new Set(['uncertainty','pressure','conflict','isolation','instability']);
const fmt=(s,p)=>s.replace(/\{(\w+)\}/g,(m,k)=>String(p[k]??m));
function normalize(q){return String(q||'').slice(0,1500).toLocaleLowerCase().normalize('NFKD').replace(/\p{Mark}/gu,'').replace(/[^\p{Letter}\p{Number} ]+/gu,' ').replace(/\s+/g,' ').trim();}
function classify(locale,question){const s=normalize(question);const spec=localePack[locale];if(!spec)throw Error('LOCALE_MISSING');const has=x=>new RegExp(spec.patterns[x],'iu').test(s);
if(!s)return{id:'general',timing:false};
const relation=has('relation'),career=has('career'),money=has('money'),family=has('family'),timing=has('timing'),health=has('health'),neg=has('negReconcile'),reconcile=has('reconcile'),communication=has('communication'),separation=has('separation'),feelings=has('feelings'),choice=has('choice'),opportunity=has('opportunity'),change=has('change'),advance=has('advance'),wellbeing=has('wellbeing');
const domains=[relation,career,money,family].filter(Boolean).length;
let id='general';if(health)id='health';else if(domains>1&&(has('mixed')||((relation||family)&&(career||money))))id='mixed';else if(money)id='finances';else if(family)id=communication?'communication':'family';else if(relation||reconcile||neg)id=neg?(communication?'communication':'separation'):reconcile?'reconcile':separation?'separation':communication?'communication':feelings?'feelings':choice?'choice':'feelings';else if(career||opportunity||advance)id=change?'career_change':opportunity?'opportunity':advance?'advancement':choice?'choice':'career_change';else if(timing)id='timing';else if(choice)id='choice';else if(communication)id='communication';else if(wellbeing)id='wellbeing';return{id,timing};}
function synthesize({locale,spread,drawn,question,cardName,cardMeaning,reversedLabel,uprightLabel}){const spec=localePack[locale];const roles=positions[spread];if(!spec||!roles||drawn.length!==roles.length||new Set(drawn.map(q=>q.number)).size!==roles.length)throw Error('INVALID_READING');
const nodes=drawn.map((q,i)=>{const d=trEngine.DATA[q.number]?.[q.reversed?'reversed':'upright'];if(!d||typeof q.reversed!=='boolean')throw Error('INVALID_CARD');return{tag:d.tag,name:cardName(q.number)+' ('+(q.reversed?reversedLabel:uprightLabel)+')',role:spec.roles[roles[i]],meaning:cardMeaning(q.number,q.reversed),number:q.number,reversed:q.reversed};});
const {id,timing}=classify(locale,question), intent=spec.intents[id], u=spec.ui, a=nodes[adviceIndex[spread]];
const paragraphs=[];
if(String(question||'').trim())paragraphs.push({heading:u.questionHeading,text:fmt(u.questionAnchor,{card:a.name,tag:spec.tags[a.tag]})+' '+intent[2]+(timing&&id!=='timing'?' '+u.questionTiming:'' )});
const firstMeaning=text=>{const m=String(text||'').match(/^.*?[.!?。！？؟](?:\s|$|(?=[^ ]))/u);return m?m[0].trim():String(text||'');};
const sentence=n=>fmt(u.roleSentence,{role:n.role,card:n.name,tag:spec.tags[n.tag]})+' '+firstMeaning(n.meaning);
function bridge(a,b){const args={a:spec.tags[a.tag],b:spec.tags[b.tag]};return fmt(a.tag===b.tag?u.bridgeSame:tension.has(a.tag)&&tension.has(b.tag)?u.bridgeTension:tension.has(a.tag)||tension.has(b.tag)?u.bridgeSupport:u.bridgeDifferent,args);}
for(const g of groups[spread]){const ns=g.map(i=>nodes[i]);paragraphs.push({heading:ns.map(n=>n.role).join(' · '),text:ns.map(sentence).join(' ')+(ns.length===2?' '+bridge(ns[0],ns[1]):'')});}
const counts={};nodes.forEach(n=>counts[n.tag]=(counts[n.tag]||0)+1);const top=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]).slice(0,2).map(x=>spec.tags[x]).join(' · ');const t=nodes.filter(n=>tension.has(n.tag)).length;
const outlook=fmt(u.overviewText,{tags:top})+' '+(t===nodes.length?u.overviewTension:t?u.overviewMixed:u.overviewPositive)+(nodes.some(n=>n.reversed)?' '+u.reversedNote:'');
return{title:u.title,focus:intent[0],intro:intent[1],paragraphs,outlook,nextStep:a.meaning,topicStep:intent[3],intent:id,tags:nodes.map(n=>n.tag),cardIds:nodes.map(n=>n.number)};}
root.AresTarotSynthesisLocales={synthesize,classify,normalize,localePack,positions};
})(typeof window!=='undefined'?window:globalThis);
