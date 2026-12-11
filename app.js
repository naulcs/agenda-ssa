{
const CATS=["Festa","Show","Pagode","Axé","Samba","Eletrônica","Reggae","Rock","Forró","Teatro","Dança","Exposição","Cinema","Feira","Gastronomia","Esporte","Infantil","Religioso","Cultura popular","Outro"];
const BAIRROS=["Barra","Rio Vermelho","Pelourinho","Centro Histórico","Centro","Nazaré","Candeal","Boca do Rio","Pituaçu","Comércio","Santo Antônio","Ondina","Pituba","Itaigara","Caminho das Árvores","Stiep","Costa Azul","Armação","Patamares","Itapuã","Stella Maris","Ribeira","Bonfim","Graça","Vitória","Campo Grande","Dois de Julho","Garcia","Federação","Brotas","Paralela","Liberdade","Cajazeiras","Ilha de Itaparica","Outro"];
const PER=[["todos","Próximos"],["hoje","Hoje"],["fds","Fim de semana"],["7","Próximos 7 dias"],["30","Próximos 30 dias"],["gratis","Grátis"]];
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parse=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,(m||1)-1,d||1)};
const today=()=>ymd(new Date());
const addDays=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const fmtDay=s=>{const d=parse(s);const t=today();if(s===t)return"Hoje";if(s===addDays(1))return"Amanhã";return d.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"}).replace(/^./,c=>c.toUpperCase())};
const fmtShort=s=>parse(s).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const okUrl=u=>/^https:\/\//i.test(String(u||"").trim());

let sb=null,isAdmin=false,eventos=[],sugestoes=[],per="todos",modTab="pend",editing=null;

// filtros
$("#cat").innerHTML='<option value="">Todas as categorias</option>'+CATS.map(c=>`<option>${c}</option>`).join("");
$("#bairro").innerHTML='<option value="">Todos os bairros</option>'+BAIRROS.map(c=>`<option>${c}</option>`).join("");
$("#per").innerHTML=PER.map(([k,l])=>`<button class="chip" data-p="${k}" aria-pressed="${k===per}">${l}</button>`).join("");
try{const s=JSON.parse(localStorage.getItem("agssa-f")||"{}");if(s.cat)$("#cat").value=s.cat;if(s.bairro)$("#bairro").value=s.bairro;if(s.per)setPer(s.per)}catch(e){}
function saveF(){try{localStorage.setItem("agssa-f",JSON.stringify({cat:$("#cat").value,bairro:$("#bairro").value,per}))}catch(e){}}
function setPer(p){per=p;document.querySelectorAll("#per .chip").forEach(b=>b.setAttribute("aria-pressed",b.dataset.p===p))}
$("#per").addEventListener("click",e=>{const b=e.target.closest(".chip");if(!b)return;setPer(b.dataset.p);saveF();renderList()});
["#q","#cat","#bairro"].forEach(s=>$(s).addEventListener("input",()=>{saveF();renderList()}));

function inPeriod(ev){
  const t=today(),fim=ev.data_fim||ev.data;
  if(fim<t)return false;
  if(per==="hoje")return ev.data<=t&&fim>=t;
  if(per==="7")return ev.data<=addDays(7);
  if(per==="30")return ev.data<=addDays(30);
  if(per==="gratis")return !!ev.gratuito;
  if(per==="fds"){const d=new Date(),wd=d.getDay();const ini=wd===0?0:(wd===6?-1:5-wd);const sex=addDays(ini===-1?-1:ini);const dom=addDays(wd===0?0:7-wd);return ev.data<=dom&&fim>=(sex<t?t:sex)}
  return true;
}
function cardHtml(ev,admin){
  const dt=ev.data_fim&&ev.data_fim!==ev.data?`${fmtShort(ev.data)} a ${fmtShort(ev.data_fim)}`:fmtShort(ev.data);
  return `<article class="ev${admin==="pend"?" pend":""}">
  <div class="tags">${ev.categoria?`<span class="tag">${esc(ev.categoria)}</span>`:""}${ev.gratuito?'<span class="tag free">Grátis</span>':""}</div>
  <h3>${esc(ev.titulo)}</h3>
  <div class="meta">${admin?esc(dt)+" · ":""}${ev.hora?esc(ev.hora)+" · ":""}${esc(ev.local||"")}${ev.bairro?", "+esc(ev.bairro):""}</div>
  ${!ev.gratuito&&ev.preco?`<div class="meta">${esc(ev.preco)}</div>`:""}
  ${ev.descricao?`<p>${esc(ev.descricao)}</p>`:""}
  ${okUrl(ev.link)?`<a class="more" href="${esc(ev.link.trim())}" target="_blank" rel="noopener">Ingressos e mais informações</a>`:""}
  ${admin==="pend"?`<div class="small">Enviado em ${esc(new Date(ev.criado_em).toLocaleString("pt-BR"))}${ev.contato?" · Contato: "+esc(ev.contato):""}</div>
   <div class="row"><button class="btn" data-a="aprovar" data-id="${esc(ev.id)}">Aprovar</button><button class="btn alt" data-a="editarSug" data-id="${esc(ev.id)}">Editar e aprovar</button><button class="btn danger" data-a="recusar" data-id="${esc(ev.id)}">Recusar</button></div>`:""}
  ${admin==="evs"?`<div class="row"><button class="btn alt" data-a="editar" data-id="${esc(ev.id)}">Editar</button><button class="btn danger" data-a="excluir" data-id="${esc(ev.id)}">Excluir</button></div>`:""}
  </article>`;
}
function renderList(){
  const q=$("#q").value.trim().toLowerCase(),c=$("#cat").value,b=$("#bairro").value;
  const l=eventos.filter(ev=>inPeriod(ev)&&(!c||ev.categoria===c)&&(!b||ev.bairro===b)&&(!q||[ev.titulo,ev.local,ev.bairro,ev.descricao,ev.categoria].join(" ").toLowerCase().includes(q)))
    .sort((a,b)=>(a.data+(a.hora||"")).localeCompare(b.data+(b.hora||"")));
  $("#count").textContent=l.length?`${l.length} evento${l.length>1?"s":""}`:"Nenhum evento encontrado";
  const t=today(),groups={};
  l.forEach(ev=>{const k=ev.data<t?t:ev.data;(groups[k]=groups[k]||[]).push(ev)});
  $("#list").innerHTML=l.length?Object.keys(groups).sort().map(k=>`<div class="day"><h2>${esc(fmtDay(k))}</h2><div class="grid">${groups[k].map(e=>cardHtml(e)).join("")}</div></div>`).join("")
    :`<div class="empty">${eventos.length?"Nada com esses filtros. Tente outro período ou categoria.":"Ainda não há eventos cadastrados."}<br><br><a href="#sugerir">Sugerir um evento</a></div>`;
}

// formulários
const FIELDS=[
 ["titulo","Nome do evento","text",true,"full"],
 ["data","Data de início","date",true],
 ["data_fim","Data de término <small>(se durar mais de um dia)</small>","date",false],
 ["hora","Horário","time",false],
 ["categoria","Categoria","cat",true],
 ["local","Local","text",true],
 ["bairro","Bairro","bairro",false],
 ["preco","Preço <small>(ex.: R$ 40 a R$ 80)</small>","text",false],
 ["gratuito","Evento gratuito","check",false],
 ["link","Link para ingressos ou Instagram <small>(começando com https://)</small>","url",false,"full"],
 ["descricao","Descrição","area",false,"full"]
];
function formHtml(prefix,extra,btn){
  return FIELDS.map(([k,l,t,req,cls])=>{
    const id=prefix+k,r=req?" required":"";
    if(t==="cat")return `<label for="${id}">${l}<select id="${id}" name="${k}"${r}><option value="">Escolha</option>${CATS.map(c=>`<option>${c}</option>`).join("")}</select></label>`;
    if(t==="bairro")return `<label for="${id}">${l}<select id="${id}" name="${k}"><option value="">Escolha</option>${BAIRROS.map(c=>`<option>${c}</option>`).join("")}</select></label>`;
    if(t==="check")return `<label class="check" for="${id}"><input type="checkbox" id="${id}" name="${k}">${l}</label>`;
    if(t==="area")return `<label class="${cls||""}" for="${id}">${l}<textarea id="${id}" name="${k}" rows="4" maxlength="1200"></textarea></label>`;
    return `<label class="${cls||""}" for="${id}">${l}<input id="${id}" name="${k}" type="${t}"${r} maxlength="300"></label>`;
  }).join("")+extra+`<div class="full row">${btn}</div>`;
}
$("#fSug").innerHTML=formHtml("s_",`<label class="full" for="s_contato">Seu contato <small>(opcional, só a moderação vê)</small><input id="s_contato" name="contato" maxlength="200"></label><input name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">`,`<button class="btn pink" type="submit">Enviar sugestão</button>`);
$("#fEv").innerHTML=formHtml("e_","",`<button class="btn" type="submit">Salvar e publicar</button><button class="btn alt" type="button" id="cancelEv">Cancelar</button>`);
function readForm(f){const o={};FIELDS.forEach(([k,,t])=>{const el=f.elements[k];o[k]=t==="check"?el.checked:el.value.trim()});if(o.data_fim&&o.data_fim<o.data)o.data_fim="";if(o.link&&!okUrl(o.link))o.link="https://"+o.link.replace(/^\w+:\/\//,"");return o}
function fillForm(f,ev){FIELDS.forEach(([k,,t])=>{const el=f.elements[k];if(t==="check")el.checked=!!ev[k];else el.value=ev[k]||""})}
function msg(el,txt,cls){el.innerHTML=`<div class="note ${cls}"></div>`;el.firstChild.textContent=txt}

$("#fSug").addEventListener("submit",async e=>{
  e.preventDefault();const f=e.target;
  if(!sb){msg($("#sugMsg"),"O site ainda não está conectado ao banco de dados.","err");return}
  if(f.elements.site.value){f.reset();return}
  const o=clean(readForm(f));o.contato=f.elements.contato.value.trim()||null;
  const btn=f.querySelector("button[type=submit]");btn.disabled=true;
  try{const {error}=await sb.from("sugestoes").insert(o);if(error)throw error;f.reset();msg($("#sugMsg"),"Sugestão enviada! Ela aparece na agenda assim que for aprovada.","ok")}
  catch(err){msg($("#sugMsg"),"Não deu para enviar agora. Confira os campos e tente de novo.","err")}
  btn.disabled=false;
});

// moderação
function renderMod(){
  const pend=sugestoes.filter(s=>s.status==="pendente").sort((a,b)=>String(a.criado_em).localeCompare(String(b.criado_em)));
  $("#pendCount").textContent=pend.length?`(${pend.length})`:"";
  document.querySelectorAll("#modTabs [data-t]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.t===modTab));
  if(modTab==="pend"){
    $("#modList").innerHTML=pend.length?`<div class="grid">${pend.map(s=>cardHtml(s,"pend")).join("")}</div>`:'<div class="empty">Nenhuma sugestão esperando revisão.</div>';
  }else{
    const t=today(),l=[...eventos].sort((a,b)=>a.data.localeCompare(b.data));
    const fut=l.filter(e=>(e.data_fim||e.data)>=t),pas=l.filter(e=>(e.data_fim||e.data)<t);
    $("#modList").innerHTML=(fut.length?`<div class="grid">${fut.map(e=>cardHtml(e,"evs")).join("")}</div>`:'<div class="empty">Nenhum evento futuro publicado.</div>')
     +(pas.length?`<div class="day"><h2>Já aconteceram (${pas.length})</h2><div class="grid">${pas.map(e=>cardHtml(e,"evs")).join("")}</div></div>`:"");
  }
}
$("#modTabs").addEventListener("click",e=>{const b=e.target.closest("[data-t]");if(b){modTab=b.dataset.t;renderMod()}});
function openEv(ev,title,fromSug){editing={id:ev?.id||null,fromSug};$("#dlgT").textContent=title;$("#fEv").reset();if(ev)fillForm($("#fEv"),ev);$("#dlg").showModal()}
$("#newEv").addEventListener("click",()=>openEv(null,"Cadastrar evento"));
$("#cancelEv").addEventListener("click",()=>$("#dlg").close());
function pub(o){const c={};FIELDS.forEach(([k])=>c[k]=o[k]??(k==="gratuito"?false:null));return clean(c)}
function clean(o){const c={...o};for(const k in c)if(c[k]==="")c[k]=null;c.gratuito=!!c.gratuito;return c}
async function q(p){const {data,error}=await p;if(error)throw error;return data}
async function approve(s,data){
  const [ev]=await q(sb.from("eventos").insert({...pub(data),origem:"sugestao"}).select("id"));
  await q(sb.from("sugestoes").update({status:"aprovada",evento_id:ev.id,revisado_em:new Date().toISOString()}).eq("id",s.id));
  await loadAll();
}
$("#fEv").addEventListener("submit",async e=>{
  e.preventDefault();const o=readForm(e.target),btn=e.target.querySelector("button[type=submit]");btn.disabled=true;
  try{
    if(editing.fromSug){const s=sugestoes.find(x=>x.id===editing.id);await approve(s,o)}
    else if(editing.id)await q(sb.from("eventos").update(pub(o)).eq("id",editing.id));
    else await q(sb.from("eventos").insert({...pub(o),origem:"admin"}));
    await loadAll();
    $("#dlg").close();
  }catch(err){alertBox("Não foi possível salvar. Tente de novo.")}
  btn.disabled=false;
});
function alertBox(t){const d=document.createElement("div");d.className="note err";d.textContent=t;$("#modList").prepend(d);setTimeout(()=>d.remove(),5000)}
let confirmId=null;
$("#modList").addEventListener("click",async e=>{
  const b=e.target.closest("[data-a]");if(!b)return;const id=b.dataset.id,a=b.dataset.a;
  const s=sugestoes.find(x=>x.id===id),ev=eventos.find(x=>x.id===id);
  try{
    if(a==="aprovar"){b.disabled=true;await approve(s,s)}
    else if(a==="editarSug")openEv(s,"Revisar sugestão antes de publicar",true);
    else if(a==="recusar"){b.disabled=true;await q(sb.from("sugestoes").update({status:"recusada",revisado_em:new Date().toISOString()}).eq("id",id));await loadAll()}
    else if(a==="editar")openEv(ev,"Editar evento");
    else if(a==="excluir"){
      if(confirmId!==id){confirmId=id;b.textContent="Confirmar exclusão";setTimeout(()=>{if(confirmId===id){confirmId=null;b.textContent="Excluir"}},4000);return}
      confirmId=null;b.disabled=true;await q(sb.from("eventos").delete().eq("id",id));await loadAll();
    }
  }catch(err){b.disabled=false;alertBox("A ação falhou. Tente de novo.")}
});

// rotas
const HERO={sugerir:["Sugira um evento","Festa, show, feira, roda de samba, o que for. A gente revisa e publica."],moderar:["Moderação","Aprove sugestões do público e cadastre eventos."]};
const HERO_LOGIN=["Área do organizador","Entre com o e-mail e a senha de administrador."];
function route(){
  let v=(location.hash||"#agenda").slice(1);if(v==="admin")v="moderar";if(!["agenda","sugerir","moderar"].includes(v))v="agenda";
  const sec=v==="moderar"&&!isAdmin?"login":v;
  ["agenda","sugerir","moderar","login"].forEach(k=>$("#v-"+k).hidden=k!==sec);
  document.querySelectorAll("nav a").forEach(a=>{if(a.dataset.v===v)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  $("#heroAgenda").hidden=v!=="agenda";$("#heroOther").hidden=v==="agenda";
  const h=sec==="login"?HERO_LOGIN:HERO[v];if(h){$("#h1o").textContent=h[0];$("#po").textContent=h[1]}
  if(sec==="moderar")renderMod();
}
window.addEventListener("hashchange",route);
route();

// dados
const CFG=window.AGENDA_CONFIG||{};
async function loadEventos(){
  const {data,error}=await sb.from("eventos").select("*").gte("data",addDays(-60)).order("data");
  if(error){$("#count").textContent="Não foi possível carregar a agenda";return}
  eventos=data;renderList();
}
async function loadAll(){
  await loadEventos();
  if(!isAdmin)return;
  const {data:all}=await sb.from("eventos").select("*").order("data");if(all)eventos=all;
  const {data}=await sb.from("sugestoes").select("*").eq("status","pendente");
  sugestoes=data||[];renderList();renderMod();
}
async function setSession(session){
  isAdmin=false;
  if(session){const {data}=await sb.rpc("is_admin");isAdmin=data===true}
  $("#navMod").hidden=!isAdmin;
  if(session&&!isAdmin)msg($("#loginMsg"),"Esta conta não é de administrador.","err");
  await loadAll();route();
}
$("#fLogin").addEventListener("submit",async e=>{
  e.preventDefault();if(!sb)return;
  const {data,error}=await sb.auth.signInWithPassword({email:$("#l_email").value.trim(),password:$("#l_pass").value});
  if(error){msg($("#loginMsg"),"E-mail ou senha incorretos.","err");return}
  $("#loginMsg").innerHTML="";$("#l_pass").value="";await setSession(data.session);
});
$("#logout").addEventListener("click",async()=>{await sb.auth.signOut();await setSession(null);location.hash="#agenda"});
if(!CFG.url||!CFG.anonKey||!window.supabase){
  $("#count").textContent="Site ainda não conectado ao banco de dados";
  $("#status").textContent="Preencha config.js com os dados do Supabase.";
}else{
  sb=window.supabase.createClient(CFG.url,CFG.anonKey);
  sb.auth.getSession().then(({data})=>setSession(data.session));
}
}
