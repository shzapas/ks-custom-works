const form=document.querySelector('#login'),token=document.querySelector('#token'),status=document.querySelector('#status'),records=document.querySelector('#records'),logout=document.querySelector('#logout');
let active;
function clear(){active?.abort();active=null;token.value='';records.replaceChildren();logout.hidden=true;status.textContent='';}
logout.addEventListener('click',clear);
window.addEventListener('pagehide',clear);
form.addEventListener('submit',async e=>{
 e.preventDefault();active?.abort();records.replaceChildren();logout.hidden=false;
 const controller=new AbortController();active=controller;const secret=token.value;token.value='';status.textContent='Загрузка…';
 try{
 const res=await fetch('/api/admin/appointments',{headers:{Authorization:'Bearer '+secret},cache:'no-store',signal:controller.signal});
 if(active!==controller)return;
 if(!res.ok){status.textContent=res.status===401?'Доступ запрещён':'Панель недоступна';return;}
 const data=await res.json();if(active!==controller)return;
 for(const item of data.appointments){const card=document.createElement('article');for(const [label,value] of Object.entries({'Номер':item.id,'Статус':item.status,'Имя':item.details.name,'Телефон':item.details.phone,'Автомобиль':item.details.vehicle,'Услуга':item.details.service,'Комментарий':item.details.notes})){const p=document.createElement('p');p.textContent=label+': '+(value??'');card.append(p);}records.append(card);}
 status.textContent='Заявок: '+data.appointments.length;
 }catch{if(active===controller)status.textContent='Панель недоступна';}
});
