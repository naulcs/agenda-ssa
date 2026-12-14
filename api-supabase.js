// Dados do site público: Supabase.
{
const CFG=window.AGENDA_CONFIG||{};
const LOAD_ERROR="Não foi possível carregar a agenda agora.";
let sb=null,cb=null,isAdmin=false;
const REPEATED=/evento_repetido/;
const IMPORT_CHUNK=200;
/** Erro do banco com o texto para a tela: a trava de repetidos do supabase/repetidos.sql vira userMsg. */
function fail(error){const e=new Error(error.message);e.repeated=REPEATED.test(error.message||"");if(e.repeated)e.userMsg="Esse evento já está na agenda ou já foi sugerido. Obrigado!";return e}
async function q(p){const {data,error}=await p;if(error)throw fail(error);return data}
const clean=o=>{const c={};["titulo","data","data_fim","hora","local","bairro","categoria","preco","gratuito","link","descricao"].forEach(k=>{const v=o[k];c[k]=k==="gratuito"?!!v:(v===""||v==null?null:v)});return c};
async function loadAll(){
  let ev=sb.from("eventos").select("*").order("data");
  if(!isAdmin)ev=ev.gte("data",(()=>{const d=new Date();d.setDate(d.getDate()-60);return d.toISOString().slice(0,10)})());
  const {data,error}=await ev;
  if(error){cb.status(LOAD_ERROR,true);return}
  cb.events(data);
  if(isAdmin){const s=await sb.from("sugestoes").select("*").eq("status","pendente");cb.suggestions(s.data||[])}
}
async function setSession(session){
  isAdmin=false;
  if(session){const {data}=await sb.rpc("is_admin");isAdmin=data===true;if(!isAdmin){await sb.auth.signOut();const e=new Error();e.userMsg="Esta conta não é de administrador.";throw e}}
  cb.admin(isAdmin);await loadAll();
}
window.AgendaAPI={
  needsLogin:true,
  start(c){cb=c;
    if(!CFG.url||!CFG.anonKey||!window.supabase){c.status("Site ainda não conectado ao banco de dados (preencha config.js).");return}
    sb=window.supabase.createClient(CFG.url,CFG.anonKey);
    // Se a sessão salva falhar, abre a agenda como visitante em vez de ficar carregando para sempre.
    sb.auth.getSession().then(({data})=>setSession(data.session)).catch(()=>setSession(null)).catch(()=>c.status(LOAD_ERROR,true));
  },
  reload:()=>loadAll(),
  async suggest(o){if(!sb)throw new Error();const {error}=await sb.from("sugestoes").insert({...clean(o),contato:o.contato||null});if(error)throw fail(error)},
  async login(email,password){const {data,error}=await sb.auth.signInWithPassword({email,password});if(error){const e=new Error();e.userMsg="E-mail ou senha incorretos.";throw e}await setSession(data.session)},
  async logout(){await sb.auth.signOut();isAdmin=false;cb.admin(false);await loadAll()},
  async approve(s,o){const [ev]=await q(sb.from("eventos").insert({...clean(o),origem:"sugestao"}).select("id"));
    await q(sb.from("sugestoes").update({status:"aprovada",evento_id:ev.id,revisado_em:new Date().toISOString()}).eq("id",s.id));await loadAll()},
  async reject(s){await q(sb.from("sugestoes").update({status:"recusada",revisado_em:new Date().toISOString()}).eq("id",s.id));await loadAll()},
  async saveEvent(id,o){if(id)await q(sb.from("eventos").update(clean(o)).eq("id",id));else await q(sb.from("eventos").insert({...clean(o),origem:"admin"}));await loadAll()},
  async importEvents(list){let saved=0;
    try{for(let i=0;i<list.length;i+=IMPORT_CHUNK){const part=list.slice(i,i+IMPORT_CHUNK);await q(sb.from("eventos").insert(part.map(o=>({...clean(o),origem:"planilha"}))));saved+=part.length}}
    catch(err){err.saved=saved;throw err}
    finally{await loadAll()}
    return saved},
  async deleteEvent(id){await q(sb.from("eventos").delete().eq("id",id));await loadAll()}
};
}
