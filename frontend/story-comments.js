(()=>{
 const make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
 window.MP_storyComments=async(host,id)=>{
  const section=make('section'),list=make('div'),form=make('form'),name=make('input'),text=make('textarea'),submit=make('button','Enviar comentario'),notice=make('p');
  section.className='mp-story-comments';
  list.className='mp-story-comments-list';
  notice.setAttribute('role','status');
  notice.hidden=true;
  section.append(make('h3','Comentarios'),list);
  name.placeholder='Tu nombre';name.autocomplete='name';name.required=true;name.maxLength=80;name.setAttribute('aria-label','Tu nombre para el comentario');
  text.placeholder='Escribe tu comentario';text.required=true;text.maxLength=1000;text.setAttribute('aria-label','Comentario del estado');
  submit.type='submit';
  form.append(name,text,submit,notice);
  section.append(form,make('small','Tu nombre y comentario serán públicos cuando el equipo los apruebe.'));
  host.append(section);
  form.onsubmit=async e=>{
   e.preventDefault();
   submit.disabled=true;
   notice.hidden=false;
   try{
    let visitor=localStorage.getItem('mp_story_visitor');
    if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(visitor||'')){visitor=crypto.randomUUID();localStorage.setItem('mp_story_visitor',visitor)}
    await MP.request('/rest/v1/rpc/comment_on_story',{method:'POST',auth:false,body:{story:id,visitor_key:visitor,author_name:name.value.trim(),comment_text:text.value.trim()}});
    text.value='';
    notice.textContent='Comentario enviado. Queda pendiente de revisión.';
   }catch(e){notice.textContent=e.message||'No se pudo enviar el comentario.'}
   finally{submit.disabled=false}
  };
  try{
   const rows=await MP.request('/rest/v1/story_comments?select=id,post_id,author,body,created_at&approved=eq.true&post_id=eq.'+encodeURIComponent(id)+'&order=created_at.desc&limit=20',{auth:false});
   for(const c of rows){const a=make('article');a.append(make('strong',c.author),make('p',c.body));list.append(a)}
   if(!rows.length)list.append(make('p','Todavía no hay comentarios publicados.'));
  }catch{list.append(make('p','No se pudieron cargar los comentarios.'))}
 };
 if(!document.getElementById('workspace'))return;
 const tab=make('section');tab.className='tab';tab.id='storyCommentsTab';tab.hidden=true;tab.append(make('h1','Comentarios de los estados'),make('p','Aprueba los comentarios para que aparezcan al público o elimínalos. Los usuarios del equipo pueden moderarlos.'));const list=make('div');tab.append(list);$('workspace').append(tab);
 async function load(){const rows=await MP.table('story_comments','?order=approved.asc,created_at.desc&limit=100');const posts=await MP.table('posts','?select=id,title');list.replaceChildren();for(const c of rows){const a=make('article');a.append(make('h3',(c.approved?'Publicado':'🔴 Pendiente de revisión')+' · '+(posts.find(p=>p.id===c.post_id)?.title||'Estado')),make('strong',c.author),make('p',c.body));a.append(button(c.approved?'Ocultar comentario':'Aprobar y publicar',async()=>{await MP.update('story_comments',c.id,{approved:!c.approved});await load()}),button('Eliminar comentario',async()=>{if(confirm('¿Eliminar este comentario?')){await MP.remove('story_comments',c.id);await load()}}));list.append(a)}if(!rows.length)list.append(make('p','No hay comentarios para revisar.'))}
 const nav=document.querySelector('#workspace nav');nav.append(button('💬 Comentarios de estados',async()=>{document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t!==tab);await load()}));tab.append(button('Actualizar comentarios',load));
})();
