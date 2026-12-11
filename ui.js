{
const API=window.AgendaAPI;
const CATS=["Festa","Show","Pagode","Axé","Samba","Eletrônica","Reggae","Rock","Forró","Teatro","Dança","Exposição","Cinema","Feira","Gastronomia","Esporte","Infantil","Religioso","Cultura popular","Outro"];
const BAIRROS=["Barra","Boca do Rio","Bonfim","Brotas","Cajazeiras","Caminho das Árvores","Campo Grande","Candeal","Centro","Centro Histórico","Comércio","Costa Azul","Dois de Julho","Federação","Garcia","Graça","Ilha de Itaparica","Itaigara","Itapuã","Liberdade","Nazaré","Ondina","Paralela","Patamares","Pelourinho","Pituaçu","Pituba","Ribeira","Rio Vermelho","Santo Antônio","Stella Maris","Stiep","Vitória","Outro"];
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parse=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,(m||1)-1,d||1)};
const today=()=>ymd(new Date());
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const WD=["dom","seg","ter","qua","qui","sex","sáb"],MO=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const longDay=s=>{const d=parse(s);return d.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"}).replace(/^./,c=>c.toUpperCase())};
const okUrl=u=>/^https:\/\//i.test(String(u||"").trim());
const I={clock:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
pin:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
tix:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/></svg>'};

let eventos=[],sugestoes=[],isAdmin=false,loaded=false,dia="",modTab="pend",editing=null;

// filtros
$("#cat").innerHTML='<option value="">Todas as categorias</option>'+CATS.map(c=>`<option>${c}</option>`).join("");
$("#bairro").innerHTML='<option value="">Todos os bairros</option>'+BAIRROS.map(c=>`<option>${c}</option>`).join("");
try{const s=JSON.parse(localStorage.getItem("agssa-f")||"{}");if(s.cat)$("#cat").value=s.cat;if(s.bairro)$("#bairro").value=s.bairro;if(s.free)$("#free").setAttribute("aria-pressed","true")}catch(e){}
function saveF(){try{localStorage.setItem("agssa-f",JSON.stringify({cat:$("#cat").value,bairro:$("#bairro").value,free:$("#free").getAttribute("aria-pressed")==="true"}))}catch(e){}}
const onF=()=>{saveF();renderList()};
$("#cat").addEventListener("change",onF);$("#bairro").addEventListener("change",onF);
$("#q").addEventListener("input",renderList);
$("#fSearch").addEventListener("submit",e=>{e.preventDefault();$("#bar").scrollIntoView({behavior:"smooth"})});
$("#free").addEventListener("click",e=>{const b=e.currentTarget;b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!=="true");onF()});
$("#clear").addEventListener("click",()=>{$("#q").value="";$("#cat").value="";$("#bairro").value="";$("#free").setAttribute("aria-pressed","false");dia="";onF()});
$("#days").addEventListener("click",e=>{const b=e.target.closest(".day");if(!b)return;dia=b.dataset.d===dia?"":b.dataset.d;renderList()});

const fim=ev=>ev.data_fim||ev.data;
const upcoming=()=>{const t=today();return eventos.filter(e=>fim(e)>=t)};
function weekend(){const d=new Date(),w=d.getDay();const sex=w===0?addDays(-2):w===6?addDays(-1):addDays(5-w);const dom=w===0?today():addDays(7-w);return [sex<today()?today():sex,dom]}
function match(ev){
  const q=$("#q").value.trim().toLowerCase(),c=$("#cat").value,b=$("#bairro").value,free=$("#free").getAttribute("aria-pressed")==="true";
  if(c&&ev.categoria!==c)return false;if(b&&ev.bairro!==b)return false;if(free&&!ev.gratuito)return false;
  if(q&&![ev.titulo,ev.local,ev.bairro,ev.descricao,ev.categoria].join(" ").toLowerCase().includes(q))return false;
  if(dia==="fds"){const [a,z]=weekend();return ev.data<=z&&fim(ev)>=a}
  if(dia)return ev.data<=dia&&fim(ev)>=dia;
  return true;
}
function renderDays(){
  const t=today(),set=new Map();
  upcoming().forEach(e=>{const k=e.data<t?t:e.data;set.set(k,(set.get(k)||0)+1)});
  const ks=[...set.keys()].sort().slice(0,30);
  $("#days").innerHTML=`<button class="day wide" data-d="" aria-pressed="${!dia}"><small>ver</small><b>Tudo</b></button><button class="day wide" data-d="fds" aria-pressed="${dia==="fds"}"><small>este</small><b>Fim de semana</b></button>`+
   ks.map(k=>{const d=parse(k);return `<button class="day" data-d="${k}" aria-pressed="${dia===k}"><small>${k===t?"hoje":WD[d.getDay()]}</small><b>${d.getDate()}</b><em>${MO[d.getMonth()]} · ${set.get(k)}</em></button>`}).join("");
}
function meta(ev){
  const tbc=/a confirmar/i;
  const hora=ev.hora?esc(ev.hora.replace(":00","h").replace(":","h")):(tbc.test(ev.descricao||"")?'<span class="tbc">Horário a confirmar</span>':"");
  const local=esc(ev.local||"")+(ev.bairro&&ev.bairro!==ev.local?` · ${esc(ev.bairro)}`:"");
  const preco=ev.gratuito?"":esc(ev.preco||"");
  return `<div class="mt">${hora?`<div>${I.clock}<span>${hora}${ev.data_fim&&ev.data_fim!==ev.data?` · até ${parse(ev.data_fim).getDate()} de ${MO[parse(ev.data_fim).getMonth()]}`:""}</span></div>`:(ev.data_fim&&ev.data_fim!==ev.data?`<div>${I.clock}<span>Até ${parse(ev.data_fim).getDate()} de ${MO[parse(ev.data_fim).getMonth()]}</span></div>`:"")}
  ${local?`<div>${I.pin}<span>${local}</span></div>`:""}${preco&&!/^esgotado$/i.test(preco)?`<div>${I.tix}<span>${preco}</span></div>`:""}</div>`;
}
function desc(ev){const d=(ev.descricao||"").replace(/\s*Horário a confirmar\.?\s*/i," ").trim();return d}
function card(ev,mode){
  const d=parse(ev.data),out=/^esgotado$/i.test(ev.preco||"");const ds=desc(ev);
  return `<article class="ev${mode==="pend"?" pend":""}">
  <div class="dt"><small>${WD[d.getDay()]}</small><b>${d.getDate()}</b><em>${MO[d.getMonth()]}</em></div>
  <div class="tags">${ev.categoria?`<span class="tag">${esc(ev.categoria)}</span>`:""}${ev.gratuito?'<span class="tag free">Grátis</span>':""}${out?'<span class="tag out">Esgotado</span>':""}</div>
  <h3>${esc(ev.titulo)}</h3>${meta(ev)}
  ${ds?`<p>${esc(ds)}</p>`:""}
  ${okUrl(ev.link)?`<a class="more" href="${esc(ev.link.trim())}" target="_blank" rel="noopener">Ingressos e informações →</a>`:""}
  ${mode==="pend"?`<p class="small">Enviado em ${esc(new Date(ev.criado_em||0).toLocaleString("pt-BR"))}${ev.contato?" · Contato: "+esc(ev.contato):""}</p>
   <div class="act"><button class="btn" data-a="aprovar" data-id="${esc(ev.id)}">Aprovar</button><button class="btn ghost" data-a="editarSug" data-id="${esc(ev.id)}">Editar e aprovar</button><button class="btn no" data-a="recusar" data-id="${esc(ev.id)}">Recusar</button></div>`:""}
  ${mode==="evs"?`<div class="act"><button class="btn ghost" data-a="editar" data-id="${esc(ev.id)}">Editar</button><button class="btn no" data-a="excluir" data-id="${esc(ev.id)}">Excluir</button></div>`:""}
  </article>`;
}
function renderList(){
  renderDays();
  const filt=$("#q").value||$("#cat").value||$("#bairro").value||$("#free").getAttribute("aria-pressed")==="true"||dia;
  $("#clear").hidden=!filt;
  if(!loaded)return;
  const t=today(),l=upcoming().filter(match).sort((a,b)=>(a.data+(a.hora||"99")).localeCompare(b.data+(b.hora||"99")));
  $("#count").textContent=l.length?`${l.length} evento${l.length>1?"s":""}${filt?" encontrados":" nos próximos dias"}`:"";
  const g={};l.forEach(e=>{const k=dia&&dia!=="fds"?dia:(e.data<t?t:e.data);(g[k]=g[k]||[]).push(e)});
  $("#list").innerHTML=l.length?Object.keys(g).sort().map(k=>`<section class="group"><div class="gh"><h2>${esc(longDay(k))}</h2>${k===t?'<span class="today">Hoje</span>':""}<span>${g[k].length} evento${g[k].length>1?"s":""}</span></div><div class="grid">${g[k].map(e=>card(e)).join("")}</div></section>`).join("")
   :`<div class="empty"><b>${eventos.length?"Nada com esses filtros":"A agenda ainda está vazia"}</b>${eventos.length?"Tente outro dia, categoria ou bairro.":"Conhece um evento? Mande pra gente."}<br><br><a class="btn sun" href="#sugerir">Sugerir um evento</a></div>`;
  const n=upcoming().length;$("#kick").innerHTML=n?`<b>${n}</b> eventos na agenda`:"Festas, shows e cultura na cidade";
}

// formulários
const FIELDS=[["titulo","Nome do evento","text",true,"full"],["data","Data","date",true],["data_fim","Termina em <small>(se durar mais de um dia)</small>","date",false],["hora","Horário","time",false],["categoria","Categoria","cat",true],["local","Local","text",true],["bairro","Bairro","bairro",false],["preco","Preço <small>(ex.: a partir de R$ 40)</small>","text",false],["gratuito","É gratuito","check",false],["link","Link de ingressos ou Instagram","url",false,"full"],["descricao","Descrição","area",false,"full"]];
function formHtml(p,extra,btn){return FIELDS.map(([k,l,t,req,cls])=>{const id=p+k,r=req?" required":"";
  if(t==="cat"||t==="bairro"){const L=t==="cat"?CATS:BAIRROS;return `<label for="${id}"><span>${l}</span><select class="inp" id="${id}" name="${k}"${r}><option value="">Escolha</option>${L.map(c=>`<option>${c}</option>`).join("")}</select></label>`}
  if(t==="check")return `<label class="chk" for="${id}"><input type="checkbox" id="${id}" name="${k}">${l}</label>`;
  if(t==="area")return `<label class="${cls||""}" for="${id}"><span>${l}</span><textarea class="inp" id="${id}" name="${k}" rows="4" maxlength="1200"></textarea></label>`;
  return `<label class="${cls||""}" for="${id}"><span>${l}</span><input class="inp" id="${id}" name="${k}" type="${t}"${r} maxlength="300"${t==="url"?' placeholder="https://"':""}></label>`}).join("")+extra+`<div class="full row">${btn}</div>`}
$("#fSug").innerHTML=formHtml("s_",`<label class="full" for="s_contato">Seu contato <small>(opcional, só a moderação vê)</small><input class="inp" id="s_contato" name="contato" maxlength="200"></label><input name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">`,`<button class="btn sun" type="submit">Enviar sugestão</button>`);
$("#fEv").innerHTML=formHtml("e_","",`<button class="btn" type="submit">Salvar e publicar</button><button class="btn ghost" type="button" id="cancelEv">Cancelar</button>`);
function readForm(f){const o={};FIELDS.forEach(([k,,t])=>{const el=f.elements[k];o[k]=t==="check"?el.checked:el.value.trim()});if(o.data_fim&&o.data_fim<=o.data)o.data_fim="";if(o.link&&!okUrl(o.link))o.link="https://"+o.link.replace(/^\w+:\/\//,"");return o}
function fillForm(f,ev){FIELDS.forEach(([k,,t])=>{const el=f.elements[k];if(t==="check")el.checked=!!ev[k];else el.value=ev[k]||""})}
function msg(el,txt,cls){el.innerHTML=`<div class="note ${cls}"></div>`;el.firstChild.textContent=txt}

$("#fSug").addEventListener("submit",async e=>{
  e.preventDefault();const f=e.target;if(f.elements.site.value){f.reset();return}
  const o=readForm(f);o.contato=f.elements.contato.value.trim();
  const b=f.querySelector("[type=submit]");b.disabled=true;
  try{await API.suggest(o);f.reset();msg($("#sugMsg"),"Sugestão enviada! Ela entra na agenda assim que for aprovada.","ok")}
  catch(err){msg($("#sugMsg"),String(err&&err.userMsg||"Não deu para enviar agora. Confira os campos e tente de novo."),"err")}
  b.disabled=false;
});

// moderação
function renderMod(){
  const pend=sugestoes.filter(s=>s.status==="pendente").sort((a,b)=>String(a.criado_em).localeCompare(String(b.criado_em)));
  $("#pendCount").textContent=pend.length;$("#pendCount").hidden=!pend.length;$("#tabPend").textContent=pend.length;$("#tabEvs").textContent=eventos.length;
  document.querySelectorAll("#modTabs [data-t]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.t===modTab));
  if(modTab==="pend"){$("#modList").innerHTML=pend.length?`<div class="grid" style="margin-top:16px">${pend.map(s=>card(s,"pend")).join("")}</div>`:'<div class="empty"><b>Tudo em dia</b>Nenhuma sugestão esperando revisão.</div>';return}
  const t=today(),l=[...eventos].sort((a,b)=>a.data.localeCompare(b.data)),fut=l.filter(e=>fim(e)>=t),pas=l.filter(e=>fim(e)<t);
  $("#modList").innerHTML=(fut.length?`<div class="grid" style="margin-top:16px">${fut.map(e=>card(e,"evs")).join("")}</div>`:'<div class="empty"><b>Nenhum evento futuro</b>Cadastre o primeiro.</div>')+(pas.length?`<section class="group"><div class="gh"><h2>Já aconteceram</h2><span>${pas.length}</span></div><div class="grid">${pas.map(e=>card(e,"evs")).join("")}</div></section>`:"");
}
$("#modTabs").addEventListener("click",e=>{const b=e.target.closest("[data-t]");if(b){modTab=b.dataset.t;renderMod()}});
function openEv(ev,title,fromSug){editing={id:ev?.id||null,fromSug};$("#dlgT").textContent=title;$("#fEv").reset();if(ev)fillForm($("#fEv"),ev);$("#dlg").showModal()}
$("#newEv").addEventListener("click",()=>openEv(null,"Cadastrar evento"));
$("#cancelEv").addEventListener("click",()=>$("#dlg").close());
function flash(t){const d=document.createElement("div");d.className="note err";d.textContent=t;$("#modList").prepend(d);setTimeout(()=>d.remove(),5000)}
$("#fEv").addEventListener("submit",async e=>{
  e.preventDefault();const o=readForm(e.target),b=e.target.querySelector("[type=submit]");b.disabled=true;
  try{if(editing.fromSug)await API.approve(sugestoes.find(x=>x.id===editing.id),o);else await API.saveEvent(editing.id,o);$("#dlg").close()}
  catch(err){flash("Não foi possível salvar. Tente de novo.")}
  b.disabled=false;
});
let confirmId=null;
$("#modList").addEventListener("click",async e=>{
  const b=e.target.closest("[data-a]");if(!b)return;const id=b.dataset.id,a=b.dataset.a;
  const s=sugestoes.find(x=>x.id===id),ev=eventos.find(x=>x.id===id);
  try{
    if(a==="aprovar"){b.disabled=true;await API.approve(s,s)}
    else if(a==="editarSug")openEv(s,"Revisar antes de publicar",true);
    else if(a==="recusar"){b.disabled=true;await API.reject(s)}
    else if(a==="editar")openEv(ev,"Editar evento");
    else if(a==="excluir"){if(confirmId!==id){confirmId=id;b.textContent="Confirmar exclusão";setTimeout(()=>{if(confirmId===id){confirmId=null;b.textContent="Excluir"}},4000);return}
      confirmId=null;b.disabled=true;await API.deleteEvent(id)}
  }catch(err){b.disabled=false;flash("A ação falhou. Tente de novo.")}
});

// login (só no site público)
$("#fLogin").addEventListener("submit",async e=>{e.preventDefault();
  try{await API.login($("#l_email").value.trim(),$("#l_pass").value);$("#l_pass").value="";$("#loginMsg").innerHTML=""}
  catch(err){msg($("#loginMsg"),String(err&&err.userMsg||"E-mail ou senha incorretos."),"err")}});
$("#logout").addEventListener("click",async()=>{await API.logout();location.hash="#agenda"});

// rotas
function route(){
  let v=(location.hash||"#agenda").slice(1);if(v==="admin")v="moderar";if(!["agenda","sugerir","moderar"].includes(v))v="agenda";
  const sec=v==="moderar"&&!isAdmin?(API.needsLogin?"login":"agenda"):v;
  ["agenda","sugerir","moderar","login"].forEach(k=>$("#v-"+k).hidden=k!==sec);
  $("#hero").hidden=sec!=="agenda";$("#bar").hidden=sec!=="agenda";
  document.querySelectorAll("nav.links a").forEach(a=>{if(a.dataset.v===v)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  if(sec==="moderar")renderMod();
}
window.addEventListener("hashchange",()=>{route();scrollTo(0,0)});
route();renderList();

API.start({
  events(l){eventos=l;loaded=true;renderList();if(isAdmin)renderMod()},
  suggestions(l){sugestoes=l;renderMod()},
  admin(v){isAdmin=v;$("#navMod").hidden=!v;$("#logout").hidden=!v||!API.needsLogin;route()},
  status(t){$("#count").textContent=t;$("#list").innerHTML=""}
});
}
