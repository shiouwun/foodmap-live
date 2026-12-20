(() => {
  'use strict'
  const F=window.FM
  const {offline,icon,logo,storefront,kinds,symbols,colors,kind,illustration,uid,key,esc:e,located,maps}=F
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
  const modal=$('#modal'),view=$('#view'),tools=$('#tools')
  const names=['地圖探索','口袋清單','訂位管家','約會行程','靈感抽籤','匯入備份']
  const icons=['map','heart','calendar','route','dice','box']
  const status=['想吃','已訪-推薦','已訪-普通','避雷'],prices=['$','$$','$$$','$$$$']
  const days='一二三四五六日',bookStatus=['待預約','已預約','候補','已完成','已取消']
  const dataKey='foodmap.studio.v1'
  const state={page:0,db:null,filter:{},picked:new Set(),limit:30,split:true,mode:'類型',list:false,book:'即將到來',trip:'',importMode:'skip'}
  const db=()=>state.db,by=(g,id)=>db()[g].find(x=>x.id===id),restaurant=id=>by('restaurants',id)
  const active=()=>db().restaurants.filter(x=>!x.archived)
  const fmt=v=>Number(v||0).toLocaleString('zh-TW')
  const now=()=>new Date(Date.now()+28800000).toISOString()
  const today=()=>now().slice(0,10)
  const btn=(a,label,i='',cls='',id='',extra='')=>`<button type="button" class="${cls}" data-a="${a}" data-id="${e(id)}" ${extra}>${i?icon(i):''}${e(label)}</button>`
  const ib=(a,label,i,id='',cls='',disabled=false)=>btn(a,'',i,'square '+cls,id,`aria-label="${e(label)}" title="${e(label)}" ${disabled?'disabled':''}`)
  const options=(items,value,first)=> (first!==undefined?`<option value="">${e(first)}</option>`:'')+items.map(x=>{
    const [v,t]=Array.isArray(x)?x:[x,x]
    return `<option value="${e(v)}" ${String(v)===String(value)?'selected':''}>${e(t)}</option>`
  }).join('')
  const field=(label,name,v='',type='text',extra='',wide=false)=>`<label class="field ${wide?'wide':''}">${label}<input name="${name}" type="${type}" value="${e(v)}" ${extra}></label>`
  const area=(label,name,v='',placeholder='')=>`<label class="field wide">${label}<textarea name="${name}" rows="3" placeholder="${e(placeholder)}">${e(v)}</textarea></label>`
  const select=(label,name,items,v,first,extra='')=>`<label class="field">${label}<select name="${name}" ${extra}>${options(items,v,first)}</select></label>`
  const check=(name,v,title,on)=>`<label class="check"><input type="checkbox" name="${name}" value="${e(v)}" ${on?'checked':''}>${title}</label>`
  const sub=t=>`<h3 class="wide">${e(t)}</h3>`
  const empty=(title,desc,button='')=>`<div class="empty">${icon('heart',36)}<h3>${e(title)}</h3><p>${e(desc)}</p>${button}</div>`
  const url=s=>/^https?:\/\/[^/\s]/i.test(s||'')?s:''
  const link=(href,label,i='link')=>href?`<a class="button" href="${e(href)}" target="_blank" rel="noopener noreferrer">${icon(i,16)}${e(label)}</a>`:''
  const google=r=>url(r.maps)||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(located(r)?r.lat+','+r.lng:r.name+' '+(r.address||r.area||''))
  const {contacts}=F
  const bookTime=b=>b.date+'T'+b.time
  const upcoming=b=>!['已取消','已完成'].includes(b.status)&&bookTime(b)>=now().slice(0,16)
  function forPlace(rid){
    return db().bookings.filter(b=>b.restaurantId===rid).sort((a,b)=>
      Number(upcoming(b))-Number(upcoming(a))||bookTime(a).localeCompare(bookTime(b))*(upcoming(a)?1:-1))
  }
  let timer,saving=false,submit
  function toast(t){
    const el=$('#toast')
    ;(modal.open?modal:document.body).append(el)
    el.textContent=t;el.classList.add('show')
    clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),3500)
  }
  function close(){
    document.body.append($('#toast'));modal.close();submit=null
  }
  function dialog(title,html,handler,label='儲存'){
    document.body.append($('#toast'))
    modal.innerHTML=`<div class="dialogHead"><h2>${e(title)}</h2>${ib('close','關閉','close')}</div><form id="editor"><div class="formBody">${html}</div>${handler?`<footer>${btn('close','取消')}<button class="primary" type="submit">${e(label)}</button></footer>`:''}</form>`
    submit=handler
    if(!modal.open)modal.showModal()
    modal.scrollTop=0
    const place=$('#editor select[name=restaurantId]')
    if(place&&place.options.length>10){
      const choices=[...place.options]
      const search=document.createElement('input')
      search.type='search';search.placeholder='輸入店名或分區縮小範圍'
      search.setAttribute('aria-label','尋找餐廳')
      search.oninput=()=>{
        const hits=choices.filter(o=>o.value&&key(o.text).includes(key(search.value)))
        const selected=place.value
        place.replaceChildren(new Option(hits.length?'請選擇餐廳（'+hits.length+' 間）':'無符合的餐廳',''),...hits)
        place.value=hits.some(o=>o.value===selected)?selected:hits.length===1?hits[0].value:''
        place.dispatchEvent(new Event('change',{bubbles:true}))
      }
      place.required=true
      place.before(search)
    }
  }
  modal.addEventListener('cancel',event=>{event.preventDefault();if(!saving)close()})
  document.addEventListener('submit',async event=>{
    event.preventDefault()
    if(!submit||saving)return
    const fd=new FormData(event.target)
    try{await submit(Object.fromEntries(fd),fd)}catch(err){toast(err.message)}
  })
  async function api(path,method='GET',body){
    const kmz=body instanceof Blob
    const res=await fetch('/api/'+path,{method,headers:{'Content-Type':kmz?'application/vnd.google-earth.kmz':'application/json'},body:kmz?body:body?JSON.stringify(body):undefined})
    const value=await res.json()
    if(!res.ok)throw Error(value.error||'伺服器無法儲存')
    return value
  }
  function validate(data){
    for(const group of F.groups){
      if(!Array.isArray(data[group]))throw Error('清單格式有誤')
      const seen=new Set()
      for(const r of data[group]){
        if(typeof r.id!=='string'||!/^[\w-]{1,100}$/.test(r.id)||seen.has(r.id))throw Error('識別碼錯誤')
        seen.add(r.id)
        if(['restaurants','tags'].includes(group)&&!r.name?.trim())throw Error('請填寫名稱')
        if(group==='restaurants'&&(!Array.isArray(r.tags||[])||!Array.isArray(r.closed||[])))throw Error('餐廳欄位錯誤')
        if(['visits','bookings','trips'].includes(group)){
          if(!/^\d{4}-\d\d-\d\d$/.test(r.date)||!Number.isFinite(Date.parse(r.date)))throw Error('日期格式錯誤')
          if(group!=='trips'&&!data.restaurants.some(x=>x.id===r.restaurantId))throw Error('找不到關聯餐廳')
        }
        if(group==='bookings'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))throw Error('訂位時間錯誤')
        if(group==='trips'&&(!r.title?.trim()||!Array.isArray(r.stops)||r.stops.some(s=>
          !(s.restaurantId?data.restaurants.some(x=>x.id===s.restaurantId):s.name?.trim())||
          ![s.start,s.end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
        )))throw Error('行程欄位錯誤')
      }
    }
  }
  async function save(change,msg='已儲存',after){
    if(saving)return
    saving=true
    try{
      const next=structuredClone(db())
      const report=change(next)
      validate(next)
      if(offline){
        const prev=JSON.parse(localStorage.getItem(dataKey)||'null')
        if(prev&&prev.revision!==next.revision)throw Error('其他分頁已更新，請重新整理')
        next.revision++
        localStorage.setItem(dataKey,JSON.stringify(next))
      }else next.revision=(await api('state','PUT',next)).revision
      state.db=next
      close();render();after?.();toast(typeof report==='string'?report:msg)
    }catch(err){toast('未儲存 · '+err.message)}
    finally{saving=false}
  }
  function put(group,record,after){
    return save(next=>{
      const row=next[group].find(r=>r.id===record.id)
      if(row)Object.assign(row,record)
      else next[group].unshift({id:uid(),...record})
    },'已儲存',after)
  }
  function remove(group,id,after){
    if(!confirm('確定移除此筆紀錄？'))return
    return save(next=>{
      next[group]=next[group].filter(x=>x.id!==id)
      if(group==='tags')next.restaurants.forEach(r=>r.tags=(r.tags||[]).filter(t=>t!==id))
    },'已移除',after)
  }
  async function copy(text){
    try{await navigator.clipboard.writeText(text);toast('已複製到剪貼簿')}
    catch{dialog('請選取並複製',area('文字內容','copy',text));$('#editor textarea').select()}
  }
  // Monday is 0. Respect weekday ranges, multiple shifts and overnight hours.
  function opening(r,clock=now()){
    const day=(new Date(clock).getUTCDay()+6)%7
    const min=Number(clock.slice(11,13))*60+Number(clock.slice(14,16))
    const closed=(r.closed||[]).map(Number)
    const hours=String(r.hours||'').replace(/（[^）]*）/g,'').replaceAll('星期','週')
    const spans=[]
    let allowed=[0,1,2,3,4,5,6]
    const re=/週([一二三四五六日天])(?:\s*[-至~～]\s*週?([一二三四五六日天]))?|(\d{1,2}):(\d\d)\s*[-–~～至]\s*(\d{1,2}):(\d\d)/g
    for(const m of hours.matchAll(re)){
      if(m[1]){
        const a=days.indexOf(m[1].replace('天','日')),b=days.indexOf((m[2]||m[1]).replace('天','日'))
        allowed=Array.from({length:(b-a+7)%7+1},(_,i)=>(a+i)%7)
      }else spans.push([allowed,+m[3]*60 + +m[4],+m[5]*60 + +m[6]])
    }
    if(spans.some(([d,a,b])=>b<=a&&d.includes((day+6)%7)&&!closed.includes((day+6)%7)&&min<b))return '營業中'
    if(closed.includes(day))return '今日公休'
    if(/24\s*小時/.test(hours))return '營業中'
    if(!spans.length)return '時間未定'
    return spans.some(([d,a,b])=>d.includes(day)&&min>=a&&(b<=a||min<b))?'營業中':'休息中'
  }
  function hoursBadge(r){
    const s=opening(r)
    return `<span class="open ${s==='營業中'?'yes':''}" data-hours="${e(r.id)}">${s==='時間未定'?'營業時間未知':s+'（估）'}</span>`
  }
  function tags(r){
    return (r.tags||[]).map(id=>by('tags',id)).filter(Boolean).map(t=>`<span class="tag" style="--tag:${/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#4e7a64'}">${e(t.name)}</span>`).join('')
  }
  const badge=r=>`<span class="badge s${status.indexOf(r.status)}">${e(r.status||'想吃')}</span>`
  function bookingInfo(r,full=false,actions=true){
    const phones=String(r.phone||'').split(/\s*[\/／、\n]\s*/).map(p=>[p,p.replace(/[^\d+]/g,'')]).filter(x=>x[1].length>=5)
    const contacts=phones.map(([p,n])=>link('tel:'+n,p,'phone')).join('')+link(url(r.bookingUrl),r.platform?r.platform+' 訂位':'線上訂位')
    const lookup=full&&!url(r.bookingUrl)?link('https://www.google.com/search?q='+encodeURIComponent([r.name,r.area,'官方 訂位'].filter(Boolean).join(' ')),'找訂位頁','search'):''
    const info=[r.rule,r.deposit?'需訂金':r.deposit===false?'免訂金':'',r.request].filter(Boolean).join(' · ')
    const latest=actions&&forPlace(r.id)[0]
    return `<div class="booking"><div class="row"><b>${icon('calendar',16)} 訂位資訊</b>${latest?`<small>${e(latest.date)} ${e(latest.time)} · ${e(latest.status)}</small>`:''}</div>
    ${info?`<p>${e(info)}</p>`:''}<div class="row">${contacts||(!lookup?'<small>尚未填寫聯絡方式</small>':'')}${lookup}${actions?btn('book',full?'新增訂位':'訂位','plus','mini',r.id)+btn('cheat','小抄','copy','mini',r.id):''}</div></div>`
  }
  function history(id){
    const rows=forPlace(id)
    if(!rows.length)return ''
    return sub('這間店的訂位 · '+rows.length+' 筆')+`<div class="wide history">${rows.map(b=>`<article>
      <div class="row spread"><b>${e(b.date)}　${e(b.time)}</b><span class="badge ${upcoming(b)?'s1':'s2'}">${e(b.status)}</span></div>
      <p>${e([b.people+' 位',b.guest,b.code&&'編號 '+b.code,b.notes].filter(Boolean).join(' · '))}</p>
      <div class="row">${btn('editBook','編輯','edit','mini',b.id)}${btn('again','再訂一次','calendar','mini',b.id)}${btn('bookIcs','行事曆','download','mini',b.id)}${link(url(b.manageUrl),'管理訂位')}</div>
      </article>`).join('')}</div>`
  }
  function detail(id){
    const r=restaurant(id)
    if(!r)return
    const visits=db().visits.filter(v=>v.restaurantId===id).sort((a,b)=>b.date.localeCompare(a.date))
    dialog('餐廳詳情',`<div class="wide identity">${illustration(r)}<div><h2>${e(r.name)}</h2><p>${e([r.area,r.category,r.price].filter(Boolean).join(' · '))} ${r.rating?'★ '+e(r.rating):''}</p>${badge(r)} ${tags(r)}</div></div>
    <div class="row wide">${btn('edit','編輯','edit','primary',id)}${btn('addStop','加入行程','route','',id)}${btn('archive',r.archived?'還原':'封存','box','',id)}</div>
    <div class="wide prose"><p>${e(r.address||'尚無地址')}</p>${located(r)?`<small>${+r.lat}, ${+r.lng}</small>`:''}
    <div class="row">${link(google(r),'Google 地圖','pin')}${link(url(r.website),'官網／IG')}</div>
    <p>${e(r.hours||'未填營業時間')} ${hoursBadge(r)}</p>
    ${r.closed?.length?`<p>公休 · ${r.closed.map(d=>'週'+days[d]).join('、')}</p>`:''}
    ${r.source?`<small>來源 · ${e(r.source)} ${e(r.code)}</small>`:''}</div>
    <div class="wide">${bookingInfo(r,true)}</div>${history(id)}
    ${sub('必點推薦')}<p class="wide prose">${e(r.dishes||'尚未記錄')}</p>
    ${sub('個人心得')}<p class="wide prose">${e(r.notes||'尚未記錄')}</p>
    <div class="row wide spread"><h3>造訪紀錄</h3>${btn('visit','新增造訪','plus','',id)}</div>
    <div class="wide timeline">${visits.map(v=>`<article><b>${e(v.date)} · ${e(v.companion)} ${v.cost!==''&&v.cost!=null?'NT$ '+fmt(v.cost):''}</b><p class="prose">${e(v.notes)}</p>${btn('editVisit','編輯','','mini',v.id)}${btn('delVisit','移除','','mini',v.id)}</article>`).join('')||'<small>尚無造訪紀錄</small>'}</div>`)
  }
  function tagChecks(ids=[]){
    return db().tags.map(t=>check('tags',t.id,tags({tags:[t.id]}),ids.includes(t.id))).join('')
  }
  function edit(id,position={}){
    const r=restaurant(id)||position
    const choices=(k)=>[...new Set(active().map(x=>x[k]).filter(Boolean))].map(v=>`<option value="${e(v)}"></option>`).join('')
    dialog(id?'編輯餐廳':'新增餐廳',
      field('名稱 *','name',r.name,'text','required',true)+
      field('分區','area',r.area,'text','list="areas"')+field('類別','category',r.category,'text','list="categories"')+
      `<datalist id="areas">${choices('area')}</datalist><datalist id="categories">${choices('category')}</datalist>`+
      field('地址','address',r.address,'text','',true)+field('緯度','lat',r.lat,'number','step="any" min="-90" max="90"')+field('經度','lng',r.lng,'number','step="any" min="-180" max="180"')+
      field('Google 地圖連結','maps',r.maps,'url')+field('官網／IG','website',r.website,'url')+
      `<small class="wide" id="positionHint">貼上含地標座標的完整 Google 地圖網址會自動填入空白經緯度。</small>`+
      btn('pickLocation','在地圖點選位置','pin','wide')+'<div id="locationPicker" class="wide" hidden></div>'+
      field('營業時間','hours',r.hours,'text','placeholder="11:00-14:00、17:00-21:30"',true)+
      `<div class="wide">每週公休<div class="row">${[...days].map((d,i)=>check('closed',i,'週'+d,r.closed?.includes(i))).join('')}</div></div>`+
      sub('收藏與評價')+select('狀態','status',status,r.status)+select('價格區間','price',prices,r.price,'未設定')+
      select('個人評分','rating',[1,2,3,4,5].map(i=>[i,'★'.repeat(i)]),r.rating,'尚未評分')+field('新增標籤（以逗號分隔）','newTags')+
      `<div class="row wide">${tagChecks(r.tags)}</div>`+
      area('必點菜色','dishes',r.dishes)+area('心得筆記','notes',r.notes)+sub('訂位資訊')+
      field('電話','phone',r.phone,'tel')+select('訂位平台','platform',['inline','EZTABLE','OpenTable','iCHEF','FunNow','自訂網址'],r.platform,'未指定')+
      field('預約連結','bookingUrl',r.bookingUrl,'url','',true)+field('開放訂位規則','rule',r.rule,'text','placeholder="例：14 天前"')+
      select('訂金', 'deposit',[['yes','需付訂金'],['no','免訂金']],r.deposit===true?'yes':r.deposit===false?'no':'','未確認')+area('常見需求','request',r.request,'靠窗、慶生、素食、過敏'),
      (v,fd)=>{
        if(Boolean(v.lat)!==Boolean(v.lng))throw Error('請成對填寫經緯度')
        const names=v.newTags.split(/[,，、]/).map(t=>t.trim()).filter(Boolean)
        delete v.newTags
        v.name=v.name.trim();v.closed=fd.getAll('closed').map(Number);v.deposit=v.deposit?v.deposit==='yes':null;v.tags=fd.getAll('tags')
        const rid=id||uid()
        return save(next=>{
          for(const name of names){
            let t=next.tags.find(t=>key(t.name)===key(name))
            if(!t){t={name,color:'#4e7a64',id:uid()};next.tags.push(t)}
            if(!v.tags.includes(t.id))v.tags.push(t.id)
          }
          if(id)Object.assign(next.restaurants.find(x=>x.id===id),v)
          else next.restaurants.unshift({...v,id:rid})
        },'餐廳已儲存',()=>detail(rid))
      })
    const f=$('#editor').elements
    const picker=$('#locationPicker')
    const pick=$('[data-a=pickLocation]')
    let dispose
    modal.addEventListener('close',()=>dispose?.(),{once:true})
    pick.onclick=async()=>{
      if(!picker.hidden){dispose?.();dispose=null;picker.hidden=true;pick.textContent='在地圖點選位置';return}
      picker.hidden=false;pick.disabled=true
      try{
        dispose=await maps.picker(picker,{lat:f.lat.value,lng:f.lng.value},(a,b)=>{
          f.lat.value=a;f.lng.value=b
          $('#positionHint').textContent='已選取 '+a+', '+b+'。'+(f.maps.value?'請確認原地圖連結仍指向同一間店。':'')
        })
        pick.textContent='收合選點地圖'
        picker.scrollIntoView({block:'nearest'})
      }catch{picker.hidden=true;toast('無法載入選點地圖，請手動輸入座標。')}
      finally{pick.disabled=false}
    }
    f.maps.oninput=()=>{
      const pin=F.coordinates(f.maps.value)
      if(!f.lat.value&&!f.lng.value&&pin){
        f.lat.value=pin.lat;f.lng.value=pin.lng
        $('#positionHint').textContent='已從網址帶入地標座標，請確認位置後儲存。'
      }else if(!pin)$('#positionHint').textContent='網址未包含地標座標。仍可儲存連結，或自行填入經緯度。'
    }
  }
  function visit(restaurantId,v={}){
    const r=restaurant(restaurantId)
    dialog('造訪紀錄',field('日期','date',v.date||today(),'date','required')+field('同行對象','companion',v.companion)+field('花費（元）','cost',v.cost,'number','min="0"')+
      select('更新收藏狀態','verdict',status.slice(1),'','保留「'+(r.status||'想吃')+'」')+area('這次感想','notes',v.notes),
      ({verdict,...values})=>save(next=>{
        if(verdict)next.restaurants.find(x=>x.id===restaurantId).status=verdict
        if(v.id)Object.assign(next.visits.find(x=>x.id===v.id),values)
        else next.visits.unshift({id:uid(),...values,restaurantId})
      },'已記錄造訪',()=>detail(restaurantId)))
  }
  function tagManager(id){
    const t=by('tags',id)||{}
    dialog('管理標籤',field('標籤名稱','name',t.name,'text','required')+field('色票','color',t.color||'#4e7a64','color')+
      `<div class="wide">${db().tags.map(t=>`<div class="row spread pad">${tags({tags:[t.id]})}<span>${btn('tags','編輯','','mini',t.id)}${btn('delTag','移除','','mini',t.id)}</span></div>`).join('')}</div>`,
      v=>{
        if(db().tags.some(x=>x.id!==id&&key(x.name)===key(v.name)))throw Error('已有相同名稱的標籤')
        return put('tags',{...t,...v},()=>tagManager())
      },id?'更新標籤':'新增標籤')
  }
  function filters(){
    const f=state.filter
    const distinct=k=>[...new Set(db().restaurants.map(r=>r[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-TW'))
    dialog('篩選條件',select('分區','area',distinct('area'),f.area,'全部分區')+select('類別','category',distinct('category'),f.category,'全部類別')+
      select('收藏狀態','status',status,f.status,'全部狀態')+select('價格','price',prices,f.price,'不限')+
      select('標籤','tag',db().tags.map(t=>[t.id,t.name]),f.tag,'全部標籤')+select('最低評分','rating',[1,2,3,4,5],f.rating,'不限')+
      select('來源清單','source',distinct('source'),f.source,'全部來源')+select('訂位方式','contact',['線上訂位','電話','待補資料'],f.contact,'不限')+
      check('open','1','只看營業中（估算）',f.open)+check('coords','1','只看有座標',f.coords)+
      (state.page===1?check('archived','1','只看已封存',f.archived):'')+btn('reset','清除篩選','','wide'),
      v=>{if(!!f.archived!==!!v.archived)state.picked.clear();state.filter={q:f.q,kind:f.kind,...v};close();refresh()},'套用篩選')
  }
  const distanceTo=r=>state.origin&&located(r)?F.distance(state.origin,r):Infinity
  function proximity(r){
    const km=distanceTo(r)
    return !isFinite(km)?'':km<1?'約 '+Math.round(km*1000)+' m':'約 '+km.toFixed(1)+' km'
  }
  function nearest(){
    if(state.origin){state.origin=null;refresh();return}
    if(!navigator.geolocation)return toast('此瀏覽器不支援定位')
    if(state.locating)return
    state.locating=true;toast('正在取得位置…')
    navigator.geolocation.getCurrentPosition(({coords})=>{
      state.locating=false
      state.origin={lat:coords.latitude,lng:coords.longitude}
      if([0,1,4].includes(state.page))refresh()
      toast('已依直線距離排序，位置只用於本次瀏覽')
    },()=>{state.locating=false;toast('無法取得位置，請確認瀏覽器的位置權限。')},{timeout:10000,maximumAge:90000})
  }
  function results(){
    const f=state.filter,q=key(f.q)
    const rows=db().restaurants.filter(r=>Boolean(r.archived)===Boolean(f.archived&&state.page===1)&&
      (!f.kind||kind(r)===f.kind)&&(!q||key([r.name,r.area,r.address,r.category,r.notes,r.dishes,r.phone,r.source,...(r.tags||[]).map(id=>by('tags',id)?.name)].join(' ')).includes(q))&&
      ['area','category','status','price','source'].every(k=>!f[k]||r[k]===f[k])&&(!f.rating||+r.rating>=+f.rating)&&
      (!f.contact||(f.contact==='線上訂位'?url(r.bookingUrl):f.contact==='電話'?r.phone:!r.phone&&!url(r.bookingUrl)))&&
      (!f.tag||r.tags?.includes(f.tag))&&(!f.open||opening(r)==='營業中')&&(!f.coords||located(r)))
    return state.origin?rows.sort((a,b)=>distanceTo(a)-distanceTo(b)):rows
  }
  function toolbar(){
    const f=state.filter
    const count=Object.keys(f).filter(k=>!['q','kind'].includes(k)&&f[k]).length
    tools.innerHTML=`<div class="chips">${kinds.map((label,i)=>btn('kind',label,symbols[i],(f.kind||0)===i?'active':'',i)).join('')}${state.page!==4?btn('nearest',state.origin?'取消距離排序':'離我最近','focus',state.origin?'active':''):''}</div>
      <div class="row">${count||f.q||f.kind?btn('reset','清除','close','plain'):''}${btn('filter',count?'篩選 '+count:'篩選','filter',count?'accent':'')}
      ${state.page===1?ib('tags','管理標籤','tag')+ib('layout',state.list?'卡片檢視':'列表檢視',state.list?'grid':'list'):''}</div>`
  }
  function card(r,checkbox=true){
    const id=r.id
    return `<article class="card">
      <div class="identity">${illustration(r)}<div><button class="text name" data-a="detail" data-id="${e(id)}">${e(r.name)}</button><p>${e([r.area,r.category,r.price].filter(Boolean).join(' · '))}</p></div>
      ${checkbox?`<input aria-label="選取 ${e(r.name)}" type="checkbox" data-pick="${e(id)}" ${state.picked.has(id)?'checked':''}>`:''}</div>
      <div class="row">${badge(r)}${r.rating?'★ '+e(r.rating):''}${hoursBadge(r)}${tags(r)}${state.origin?`<small>${proximity(r)}</small>`:''}</div>
      <p class="line">${e(r.dishes||r.address||r.notes||'尚未補充店家資料')}</p>
      ${bookingInfo(r)}<div class="row">${btn('detail','詳情','right','mini',id)}${link(google(r),'地圖','pin')}${btn('addStop','加入行程','route','mini',id)}</div>
      </article>`
  }
  function batch(){
    const sel=state.picked
    dialog('批次管理 · '+sel.size+' 間',select('變更狀態','status',status,'','保留原狀態')+select('標籤操作','action',['加上','移除'])+
      `<div class="wide row">${tagChecks()||'可從口袋清單的標籤按鈕新增標籤'}</div>`,
      (v,fd)=>save(next=>{
        for(const r of next.restaurants.filter(x=>sel.has(x.id))){
          if(v.status)r.status=v.status
          const set=new Set(r.tags)
          for(const id of fd.getAll('tags'))v.action==='加上'?set.add(id):set.delete(id)
          r.tags=[...set]
        }
        sel.clear()
      }),'套用')
  }
  function mini(r){
    return `<article class="mapItem"><button class="text" data-a="detail" data-id="${e(r.id)}">${illustration(r)}<span><strong>${e(r.name)}</strong><small>${e([r.area,r.category,proximity(r)].filter(Boolean).join(' · ')||'未分類')}</small>${badge(r)}${r.rating?' ★ '+e(r.rating):''}</span></button>
    ${located(r)?ib('focus','在地圖上顯示','pin',r.id,'plain'):ib('detail','餐廳詳情','right',r.id,'plain')}</article>`
  }
  function mapPage(rows){
    const n=rows.filter(located).length,statusMode=state.mode==='狀態'
    view.innerHTML=`<div class="explore ${state.split?'':'collapsed'}">
      <div class="panel"><div class="row spread panelHead"><h3>探索清單 <small>${rows.length}</small></h3>
      <select id="mapSource" aria-label="來源清單">${options([...new Set(active().map(r=>r.source).filter(Boolean))],state.filter.source,'全部來源')}</select>${ib('toggle','收合清單','left','','plain')}</div>
      <div class="mapList">${rows.slice(0,state.limit).map(mini).join('')||empty('沒有符合的地點','試試其他條件',btn('reset','重設'))}${rows.length>state.limit?btn('more','載入更多','down','more'):''}</div>
      <small class="foot">${n} 間已定位 · ${rows.length-n} 間待補座標</small></div>
      <div class="mapWrap"><div id="map"></div><div class="mapTop">${btn('toggle',state.split?'收合清單':'顯示清單','panel','showPanel')}
      ${btn('page','匯入地圖','upload','mapImport',5)}${btn('mode','依'+state.mode+'分色','layers','mapMode')}</div>
      <div class="legend">${(statusMode?status:kinds.slice(1)).map((t,i)=>`<span><i style="background:${statusMode?['#c95d3a','#4e7a64','#70849b','#a03645'][i]:colors[i+1]}"></i>${e(t)}</span>`).join('')}</div></div></div>`
    $('#mapSource').onchange=ev=>{state.filter.source=ev.target.value;refresh()}
    maps.mount($('#map'),rows,{status:statusMode,add:pos=>edit('',pos),select:list=>list.length>1?dialog('同位置的地點','<div class="wide">'+list.map(mini).join('')+'</div>'):detail(list[0].id)})
    if(state.origin&&located(rows[0]||{}))maps.focus(rows[0])
  }
  function pocket(rows){
    const all=rows.length&&rows.every(r=>state.picked.has(r.id))
    view.innerHTML=`<div class="row pocketHead"><strong>${state.filter.archived?'已封存':'收藏'} ${rows.length} 間</strong>
      ${btn('pickAll',all?'取消全選':'全選結果','check','mini')}${btn('archived',state.filter.archived?'返回清單':'查看封存','box','mini')}
      </div>
      ${state.picked.size?`<div class="row selectedBar"><b>已選 ${state.picked.size} 間</b>${btn('batch','批次管理','tag','mini')}${state.filter.archived?'':btn('planSelection','排行程','route','primary mini')}${ib('clearPicked','取消所有勾選','close','','plain')}</div>`:''}
      <div class="cards ${state.list?'list':''}">${rows.slice(0,state.limit).map(r=>card(r)).join('')}</div>
      ${!rows.length?empty('這裡還沒有店家','調整篩選或新增一間店',btn('reset','清除篩選')):rows.length>state.limit?btn('more','載入更多','down','more'):''}`
  }
  function draw(rows){
    const eligible=rows.filter(r=>r.status!=='避雷'&&(!state.foodOnly||kind(r)!==4))
    view.innerHTML=`<div class="lucky box"><div><h2>今天吃什麼？</h2><p>從 ${eligible.length} 間店隨機抽出一家，已排除避雷與封存</p>
      <div class="wheel"><div id="disc">${Array.from({length:8},(_,i)=>`<span style="transform:rotate(${i*45+22.5}deg) translateY(-95px)">${icon(symbols[i%3+1],28)}</span>`).join('')}</div>${icon('heart',35)}</div>
      <div class="center">${check('foodOnly','1','排除其他類型',state.foodOnly)}</div>
      ${btn('spin','抽一家','dice','primary','',''+(eligible.length?'':'disabled'))}</div>
      <div id="winner">${empty(eligible.length?'留給味蕾一點驚喜':'暫無可抽選的店家',eligible.length?'抽出的餐廳會顯示在這裡':'請調整篩選條件')}</div></div>`
    $('[data-a="spin"]').onclick=event=>{
      const disc=$('#disc'),target=$('#winner'),button=event.currentTarget
      button.disabled=true
      const pick=eligible[Math.floor(Math.random()*eligible.length)]
      disc.animate([{transform:'rotate(0)'},{transform:'rotate('+(1440+Math.random()*360)+'deg)'}],{duration:1300,easing:'cubic-bezier(.15,.6,.2,1)',fill:'forwards'}).onfinish=()=>{
        button.disabled=false;target.innerHTML=card(pick,false)
        if(innerWidth<760)target.scrollIntoView({behavior:'smooth',block:'nearest'})
      }
    }
  }
  function cheat(v){
    const r=restaurant(v.restaurantId)
    return `您好，我想預訂「${r.name}」\n日期時間：${v.date} ${v.time}\n用餐人數：${v.people} 位\n訂位大名：${v.guest||'（請填寫）'}\n需求備註：${v.notes||'無'}\n謝謝！`
  }
  function book(rid,b={},only=false){
    if(!rid&&!active().length)return edit()
    const r=restaurant(rid)||active()[0]
    const choices=db().restaurants.filter(x=>!x.archived||x.id===rid).map(x=>[x.id,x.name+' · '+(x.area||'')])
    dialog(only?'訂位小抄':b.id?'編輯訂位':'新增訂位',
      select('餐廳','restaurantId',choices,r.id)+select('訂位狀態','status',bookStatus,b.status)+
      field('日期','date',b.date||today(),'date','required')+field('時間','time',b.time||'18:30','time','required')+
      field('人數','people',b.people||2,'number','min="1" required')+field('訂位大名','guest',b.guest)+
      field('提醒日（上午 9 點）','reminder',b.reminder,'date')+field('訂位編號','code',b.code)+
      field('確認信中的管理連結','manageUrl',b.manageUrl,'url','',true)+area('需求備註','notes',b.notes??r.request)+
      '<div class="wide" id="contact"></div>'+btn('copyCheat','複製訂位小抄','copy','wide')+
      '<small class="wide">透過店家平台或電話完成預約、修改或取消，再更新這裡的紀錄。提醒需將行事曆檔匯入裝置。</small>',
      v=>put('bookings',{...b,...v},()=>{if(state.page!==2)detail(v.restaurantId)}),'儲存紀錄')
    const form=$('#editor')
    const show=()=>{
      const current=Object.fromEntries(new FormData(form))
      const x=restaurant(current.restaurantId)
      if(!x){$('#contact').textContent='請先選擇要訂位的餐廳';return}
      const warnings=[]
      if(current.time&&current.date){
        const open=opening(x,bookTime(current)+':00Z')
        if(open!=='營業中')warnings.push(open==='時間未定'?'營業時間未確認':'依記錄估算，這個時段可能休息')
        const clash=db().bookings.find(row=>row.id!==b.id&&row.date===current.date&&
          !['已取消','已完成'].includes(row.status)&&Math.abs(Date.parse(bookTime(row)+'Z')-Date.parse(bookTime(current)+'Z'))<90*60000)
        if(clash)warnings.push('附近時段已有 '+restaurant(clash.restaurantId).name+' '+clash.time+' 的訂位紀錄')
        if(current.reminder&&current.reminder+'T09:00'>bookTime(current))warnings.push('提醒時間晚於用餐時間')
      }
      $('#contact').innerHTML=bookingInfo(x,true,false)+warnings.map(t=>`<p class="urgent">${e(t)}</p>`).join('')+link(url(current.manageUrl),'管理原訂位')
    }
    show()
    let defaults=r.request||''
    form.elements.restaurantId.onchange=()=>{
      const next=restaurant(form.elements.restaurantId.value)?.request||''
      if(form.elements.notes.value===defaults)form.elements.notes.value=next
      defaults=next
    }
    form.onchange=show
  }
  function bookings(){
    const tabs=['即將到來','歷史紀錄','全部']
    const entries=db().bookings.filter(b=>{
      const r=restaurant(b.restaurantId)
      return (state.book==='全部'||upcoming(b)===(state.book==='即將到來'))&&(!state.bstatus||state.bstatus===b.status)&&
        key([r.name,r.area,b.guest,b.code,b.notes,b.date].join(' ')).includes(key(state.bq))
    }).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)*(state.book==='歷史紀錄'?-1:1))
    tools.innerHTML=`<div class="chips">${tabs.map(t=>btn('bookTab',t,'',state.book===t?'active':'',t)).join('')}</div><select aria-label="訂位狀態" id="bstatus">${options(bookStatus,state.bstatus,'全部狀態')}</select>`
    $('#bstatus').onchange=event=>{state.bstatus=event.target.value;bookings()}
    view.innerHTML=entries.map(b=>{
      const r=restaurant(b.restaurantId)
      return `<article class="box reservation"><div><strong>${e(b.date)}</strong><h2>${e(b.time)}</h2><span class="badge">${e(b.status)}</span></div><div>
      <button class="name text" data-a="detail" data-id="${e(r.id)}">${e(r.name)}</button>
      <p>${e([b.guest,b.people+' 位',b.code&&'編號 '+b.code,b.notes].filter(Boolean).join(' · '))}</p>${b.reminder?`<small class="${b.reminder<=today()?'urgent':''}">提醒日 · ${e(b.reminder)}</small>`:''}
      ${bookingInfo(r,true,false)}</div><div class="row">${btn('editBook','編輯','edit','',b.id)}${btn('copyBook','小抄','copy','',b.id)}${btn('bookIcs','行事曆','download','',b.id)}${link(url(b.manageUrl),'管理訂位')}${btn('again','再訂一次','calendar','mini',b.id)}${btn('fromBooking','排行程','route','mini',b.id)}${btn('delBook','移除','','plain',b.id)}</div></article>`
    }).join('')||empty('目前沒有這類訂位','記下用餐時間、提醒日與特殊需求，匯入行事曆即可接收提醒。',btn('book','新增訂位','plus','primary'))
  }
  const summary=c=>`新增 ${c.added} · 更新 ${c.updated} · 略過 ${c.skipped} · 無效 ${c.invalid}`
  async function localImport(){
    if(offline)return save(next=>summary(F.merge(next,structuredClone({...window.foodmapSeed,backup:true}),state.importMode)))
    saving=true
    try{
      const {counts,state:incoming}=await api('import-local','POST',{mode:state.importMode,revision:db().revision})
      state.db=contacts(incoming);render();toast(summary(counts))
    }catch(err){toast(err.message)}finally{saving=false}
  }
  async function importFiles(files){
    if(!files.length)return
    if(files.reduce((n,f)=>n+f.size,0)>24*1024*1024)throw Error('每批檔案上限 24 MB')
    const parsed=[]
    for(const file of files){
      const kmz=/\.kmz$/i.test(file.name)
      if(kmz&&offline)throw Error('KMZ 請使用「開啟食光地圖」啟動本機版，或改匯入 KML。')
      const data=kmz?F.parse('map.kml',(await api('kmz','POST',file)).text):F.parse(file.name,await file.text())
      if(!data.restaurants.length&&!data.backup)throw Error(file.name+' 沒有可讀的地點')
      if(data.backup)validate(data)
      else for(const r of data.restaurants)r.source||=file.name.replace(/\.[^.]+$/,'')
      parsed.push(data)
    }
    const mode=state.importMode,preview=structuredClone(db()),rev=db().revision
    const detail=parsed.map((data,i)=>{
      const counts=F.merge(preview,data,mode)
      const layers=[...new Set(data.restaurants.flatMap(r=>r.labels||[]))]
      const n=data.restaurants.filter(located).length
      return `<div class="wide box"><h3>${e(files[i].name)}</h3><p>${summary(counts)}</p>
      <small>檔內有 ${n} 筆座標 · ${data.restaurants.length-n} 筆未定位</small>
      ${layers.length?`<p>圖層與標籤 · ${e(layers.slice(0,10).join('、'))}</p>`:''}
      ${data.backup?`<p>含 ${data.visits.length} 筆造訪、${data.bookings.length} 筆訂位、${data.trips.length} 份行程</p>`:''}
      <p>${e(data.restaurants.slice(0,4).map(r=>r.name).join('、'))}${data.restaurants.length>4?'…':''}</p></div>`
    }).join('')
    validate(preview)
    const changed=JSON.stringify(preview)!==JSON.stringify(db())
    dialog('確認匯入',detail+`<p class="wide">${changed?`匯入後共 ${preview.restaurants.length} 間店。${mode==='merge'?'相同店家的非空白欄位會更新，心得與標籤合併保留。':''}`:'沒有需要寫入的變更。'}</p>`,
      changed?()=>save(next=>{
        if(rev!==next.revision)throw Error('清單已更新，請重新選取檔案。')
        for(const g of F.groups)next[g]=preview[g]
      },'匯入完成'):close,changed?'確認匯入':'完成')
  }
  function imports(){
    view.innerHTML=`<div class="importGrid">
      <div class="box wide row spread"><div><h3>匯入方式</h3><p>以名稱搭配地址、座標或分區判斷重複。更新時保留原有心得。</p></div>
      <select aria-label="重複處理" id="dup">${options([['skip','略過重複'],['merge','更新合併'],['keep','全部保留']],state.importMode)}</select></div>
      <div class="box"><h2>匯入我的地圖</h2><label id="drop">${icon('upload',36)}<strong>拖曳到這裡，或點選檔案</strong><small>CSV、KML、${offline?'':'KMZ、'}GeoJSON、JSON</small>
      <input type="file" accept=".csv,.kml,${offline?'':'.kmz,'}.json,.geojson" multiple></label><p>先在 Google 我的地圖開啟地圖，從選單匯出 KML${offline?'':' 或 KMZ'}。匯入前會先預覽，圖層名稱會轉成標籤。</p>
      <div class="row">${link('https://www.google.com/mymaps','我的地圖','map')}${link('https://support.google.com/mymaps/answer/3109452?hl=zh-Hant','匯出教學')}</div></div>
      <div class="box"><h2>${offline?'離線清單快照':'本機既有清單'}</h2><div id="sources"></div>
      ${btn('local',offline?'匯入離線快照':'一鍵匯入兩份清單','download','primary')}<p>${offline?'直接開啟時僅讀取隨附快照。讀取最新版請啟動伺服器。':'唯讀存取上一層資料夾，原始檔案保持不變。'}</p></div>
      <div class="box wide"><h2>匯出與備份</h2><p>共 ${db().restaurants.length} 間店家（含封存）、${db().visits.length} 筆造訪、${db().bookings.length} 筆訂位、${db().trips.length} 份行程。</p>
      <div class="row">${btn('export','完整備份 JSON','download','primary','json')}${btn('export','餐廳 CSV','download','','csv')}${btn('export','地圖 KML','download','','kml')}</div>
      <p>兩種模式分開儲存。搬移所有資料時，請在另一模式匯入 JSON 並選「更新合併」。</p></div></div>`
    const el=$('#sources')
    const show=rows=>el.innerHTML=rows.map(x=>`<div class="source">${icon('box')}<span>${e(x.name)}</span><b>${x.count} 筆</b></div>`).join('')
    if(offline)show([{name:'洋流好店 台北順起來',count:window.foodmapSeed.restaurants.filter(x=>x.code).length},{name:'美食口袋名單',count:window.foodmapSeed.restaurants.filter(x=>!x.code).length}])
    else api('bootstrap-sources').then(x=>show(x.sources)).catch(err=>el.textContent=err.message)
    $('#dup').onchange=event=>state.importMode=event.target.value
    const drop=$('#drop'),read=files=>importFiles(Array.from(files)).catch(err=>toast('匯入失敗 · '+err.message))
    drop.ondragover=ev=>{ev.preventDefault();drop.classList.add('over')}
    drop.ondragleave=()=>drop.classList.remove('over')
    drop.ondrop=ev=>{ev.preventDefault();drop.classList.remove('over');read(ev.dataTransfer.files)}
    $('#drop input').onchange=ev=>{read(ev.target.files);ev.target.value=''}
  }
  function nav(){
    const dark=document.documentElement.classList.contains('dark')
    $('#sidebar').innerHTML=`<div class="brand">${logo}<div>食光地圖<small>FoodMap Studio</small></div></div>
      <nav>${names.map((n,i)=>btn('page',n,icons[i],i===state.page?'current':'',i)).join('')}</nav>
      <div class="sideFoot">${storefront}${btn('theme',dark?'淺色模式':'深色模式',dark?'sun':'moon','plain')}${btn('lockApp','鎖定網站','lock','plain')}
      <small><i></i>${offline?'離線 · 瀏覽器儲存':'本機同步已連線'}</small></div>`
  }
  function render(){
    nav()
    const p=state.page,search=[0,1,4].includes(p)
    document.title=names[p]+' · 食光地圖'
    $('header').innerHTML=`<div class="heading"><h1>${names[p]}</h1><p>${[
      '在地圖上按右鍵或長按，就能新增地點。','勾選幾間店，一起排行程或加上標籤。','搜尋預約紀錄，或沿用上次的訂位需求。','安排每一站的時間、交通和預算。','從符合篩選條件的店家中抽一家。','匯入我的地圖，或備份全部收藏。'
    ][p]}</p></div>
    ${search?`<label class="search">${icon('search')}<input type="search" id="q" value="${e(state.filter.q)}" placeholder="搜尋店名、分區、菜色…" aria-label="搜尋餐廳"></label>`:''}
    ${ib('theme','切換明暗模式',document.documentElement.classList.contains('dark')?'sun':'moon','','mobileTheme')}
    ${p===5?'':btn(p===2?'book':p===3?'trip':'edit',p===2?'新增訂位':p===3?'新增行程':'新增餐廳','plus','primary')}`
    if(search)$('#q').oninput=event=>{state.filter.q=event.target.value;refresh()}
    if(p===2){
      $('header .mobileTheme').insertAdjacentHTML('beforebegin',`<label class="search">${icon('search')}<input type="search" id="bq" value="${e(state.bq)}" placeholder="搜尋餐廳、大名、訂位編號…" aria-label="搜尋訂位"></label>`)
      $('#bq').oninput=event=>{state.bq=event.target.value;bookings()}
    }
    content()
  }
  function refresh(){state.limit=30;content()}
  function content(){
    maps.clear();tools.innerHTML=''
    view.className='v'+state.page
    if([0,1,4].includes(state.page)){
      toolbar()
      const rows=results()
      if(state.page===0)mapPage(rows)
      if(state.page===1)pocket(rows)
      if(state.page===4)draw(rows)
    }else if(state.page===2)bookings()
    else if(state.page===3)planner.render()
    else imports()
  }
  const planner=F.planner({$,db,state,by,restaurant,active,view,tools,btn,ib,field,select,options,area,dialog,sub,empty,today,fmt,save,put,remove,copy,detail,render,close,book,opening,google,link})
  const actions={
    ...planner.actions,
    lockApp:()=>{sessionStorage.removeItem('foodmap_unlocked');sessionStorage.removeItem('foodmap_key');localStorage.removeItem('foodmap_key');if($('#auth-gate')){window.foodmapSeed=null;state.db=null;if(modal.open)modal.close();location.reload();return}$('#auth-gate')?.removeAttribute('hidden');document.body.classList.add('auth-locked');if(modal.open)modal.close();$('#auth-input')?.focus()},
    page:id=>{state.page=+id;state.filter={};state.limit=30;state.picked.clear();render();scrollTo(0,0)},
    theme:()=>{const dark=document.documentElement.classList.toggle('dark');localStorage.setItem('foodmap.dark',dark?'1':'0');render()},
    kind:id=>{state.filter.kind=+id;refresh()},
    nearest,filter:filters,reset:()=>{if(state.filter.archived)state.picked.clear();state.filter={};close();$('#q').value='';refresh()},
    toggle:()=>{state.split=!state.split;$('.explore').classList.toggle('collapsed',!state.split);$('.showPanel').innerHTML=icon('panel')+(state.split?'收合清單':'顯示清單')},
    mode:()=>{state.mode=state.mode==='狀態'?'類型':'狀態';content()},
    focus:id=>{close();maps.focus(restaurant(id));if(innerWidth<761)$('#map').scrollIntoView({block:'center'})},
    more:()=>{
      const y=$('.mapList')?.scrollTop
      state.limit+=30
      if(state.page===0){
        const rows=results()
        $('.mapList').innerHTML=rows.slice(0,state.limit).map(mini).join('')+(rows.length>state.limit?btn('more','載入更多','down','more'):'')
        $('.mapList').scrollTop=y
      }else pocket(results())
    },
    layout:()=>{state.list=!state.list;content()},
    archived:()=>{state.picked.clear();state.filter={archived:!state.filter.archived};$('#q').value='';refresh()},
    clearPicked:()=>{state.picked.clear();pocket(results())},
    pickAll:()=>{
      const rows=results(),all=rows.every(x=>state.picked.has(x.id))
      for(const r of rows)all?state.picked.delete(r.id):state.picked.add(r.id)
      pocket(rows)
    },
    batch,edit,detail,close,tags:tagManager,delTag:id=>remove('tags',id,()=>tagManager()),
    archive:id=>put('restaurants',{id,archived:!restaurant(id).archived},()=>{if(state.picked.delete(id)&&state.page===1)pocket(results())}),
    visit:id=>visit(id),editVisit:id=>{const v=by('visits',id);visit(v.restaurantId,v)},
    delVisit:id=>{const rid=by('visits',id).restaurantId;remove('visits',id,()=>detail(rid))},
    book:id=>book(id),cheat:id=>book(id,{},true),bookTab:id=>{state.book=id;bookings()},
    editBook:id=>{const b=by('bookings',id);book(b.restaurantId,b)},
    again:id=>{const {restaurantId,people,guest,notes,time}=by('bookings',id);book(restaurantId,{people,guest,notes,time})},
    delBook:id=>remove('bookings',id),copyBook:id=>copy(cheat(by('bookings',id))),
    copyCheat:()=>{if($('#editor').reportValidity())copy(cheat(Object.fromEntries(new FormData($('#editor')))))},
    bookIcs:id=>F.calendar(db(),'bookings',by('bookings',id)),
    local:localImport,export:id=>F.backup(db(),id)
  }
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-a]')
    if(!b||saving)return
    try{await actions[b.dataset.a]?.(b.dataset.id)}catch(err){toast(err.message);console.error(err)}
  })
  document.addEventListener('change',ev=>{
    const el=ev.target
    if(el.dataset.pick){
      if(el.checked)state.picked.add(el.dataset.pick);else state.picked.delete(el.dataset.pick)
      pocket(results())
    }
    if(el.name==='foodOnly'){state.foodOnly=el.checked;draw(results())}
  })
  async function init(){
    try{
      document.documentElement.classList.toggle('dark',localStorage.getItem('foodmap.dark')==='1')
      state.foodOnly=true
      state.db=offline?(JSON.parse(localStorage.getItem(dataKey)||'null')||structuredClone(window.foodmapSeed)):await api('state')
      contacts(db())
      validate(db())
      render()
      setInterval(()=>{
        if(state.filter.open&&!modal.open&&[0,1,4].includes(state.page))content()
        else $$('[data-hours]').forEach(el=>{const r=restaurant(el.dataset.hours);if(r)el.outerHTML=hoursBadge(r)})
      },60000)
    }catch(err){
      view.innerHTML=empty('無法讀取資料',err.message+'。請確認本機伺服器或瀏覽器儲存權限後重試。',btn('retry','重試'))
      actions.retry=()=>location.reload()
      console.error(err)
    }
  }
  init()
})()
