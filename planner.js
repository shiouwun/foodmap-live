(() => {
  const F=window.FM
  const {uid,esc:e,icon,located,maps}=F
  const minutes=t=>{const [h,m]=t.split(':');return +h*60 + +m}
  const clock=n=>[Math.floor(n/60)%24,n%60].map(x=>String(x).padStart(2,'0')).join(':')
  const duration=(a,b)=>(minutes(b)-minutes(a)+1440)%1440
  const speeds={'步行':4.5,'捷運':30,'公車':18,'開車':32}
  function haversine(a,b){
    const rad=n=>n*Math.PI/180
    const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2
    return 12742*Math.asin(Math.min(1,Math.sqrt(h)))
  }
  F.distance=haversine
  F.planner=ctx=>{
    const {$,db,state,by,restaurant,active,view,tools,btn,ib,field,select,options,area,dialog,sub,empty,today,fmt,save,put,remove,copy,detail,render,close,book,opening,google,link}=ctx
    const current=()=>by('trips',state.trip)||db().trips[0]
    const choices=()=>db().trips.map(t=>[t.id,t.date+' · '+t.title])
    const matching=(day,s)=>db().bookings.find(b=>b.restaurantId===s.restaurantId&&b.date===day&&b.time===s.start&&b.status!=='已取消')
    function planSelection(){
      const selected=Array.from(state.picked,restaurant).filter(r=>r&&!r.archived)
      if(!selected.length)return
      dialog('用收藏排行程',
        field('行程名稱','title','週末約會','text','required',true)+
        field('日期','date',today(),'date','required')+field('出發時間','start','11:30','time','required')+
        select('順序','order',['從第一站就近安排','照勾選順序'])+select('交通方式','transport',Object.keys(speeds))+
        field('每站停留（分）','stay',60,'number','min="1" max="720" required')+
        field('轉場緩衝（分）','buffer',10,'number','min="0" max="180" required')+
        field('同行人數','people',2,'number','min="1" required')+field('每人預算（元）','budget','','number','min="0"')+
        '<div class="wide history" id="draft"></div><small class="wide">依直線距離估時，沒有座標的路段只加緩衝。建立後可調整各站時間與費用。</small>',
        values=>{
          const {title,date,people,budget}=values
          const t={id:uid(),title,date,people,budget,stops:build(values)}
          return put('trips',t,()=>{state.picked.clear();state.trip=t.id;state.page=3;render();scrollTo(0,0)})
        },'建立行程')
      function build(v){
        const pending=selected.slice()
        let prev,time=minutes(v.start)
        const stops=[]
        while(pending.length){
          let index=0
          if(v.order==='從第一站就近安排'&&prev&&located(prev)){
            let best=Infinity
            pending.forEach((p,i)=>{
              if(!located(p))return
              const d=haversine(prev,p)
              if(d<best){index=i;best=d}
            })
          }
          const [r]=pending.splice(index,1)
          if(prev){
            time+=Number(v.buffer)
            if(located(r)&&located(prev))time+=Math.ceil(haversine(prev,r)*60/speeds[v.transport])
          }
          const start=clock(time)
          time+=Number(v.stay)
          if(time>1440)throw Error('行程超過午夜，請減少站點或調整時間與交通方式。')
          stops.push({id:uid(),restaurantId:r.id,transport:v.transport,start,end:clock(time),cost:0,duration:Number(v.stay)})
          prev=r
        }
        return stops
      }
      const form=$('#editor')
      form.oninput=()=>{
        if(!form.checkValidity())return
        try{
          const values=Object.fromEntries(new FormData(form))
          const {rows}=stats({date:values.date,stops:build(values)})
          $('#draft').innerHTML=rows.map(r=>`<article><b>${r.start} – ${r.end}</b>　${e(r.name)}${r.leg?`<p>${e(r.leg)}</p>`:''}
            ${r.openingState!=='營業中'?`<small>${r.openingState==='時間未定'?'營業時間待確認':'預計抵達時可能休息'}</small>`:''}</article>`).join('')
        }catch(err){$('#draft').textContent=err.message}
      }
      form.oninput()
    }
    function trip(id,rid,reservation){
      const t=by('trips',id)||{id:uid(),stops:[]}
      if(reservation){
        const b=reservation
        t.title=restaurant(b.restaurantId).name+' 約會'
        t.date=b.date;t.people=b.people
        t.stops.push({id:uid(),restaurantId:b.restaurantId,start:b.time,end:clock(minutes(b.time)+90),duration:90,transport:'步行',cost:0})
      }
      dialog(id?'編輯行程':'建立行程',
        (reservation?`<p class="wide">已帶入 ${e(reservation.time)} 的訂位，預留 90 分鐘。變更行程日期不會改動訂位。</p>`:'')+
        field('行程標題','title',t.title,'text','required placeholder="週末早午餐散步"',true)+
        field('日期','date',t.date||today(),'date','required')+field('同行對象','companion',t.companion)+
        field('每人目標預算（元）','budget',t.budget,'number','min="0"')+field('總人數','people',t.people||2,'number','min="1" required')+
        area('行程備註','notes',t.notes),
        v=>{state.trip=t.id;return put('trips',{...t,...v},()=>{
          if(rid)stop(rid)
          if(reservation){state.page=3;render()}
        })},rid?'下一步 · 加入餐廳':'儲存行程')
    }
    function stop(rid,index=null,custom=false){
      const t=current()
      if(!t)return trip('',rid)
      const edit=index!==null
      const s=edit?t.stops[index]:{}
      const start=s.start||(t.stops.length?clock(minutes(t.stops.at(-1).end)+15):'11:30')
      const end=s.end||clock(minutes(start)+60)
      const places=db().restaurants.filter(r=>!r.archived||r.id===rid||r.id===s.restaurantId)
      const type=custom?'自訂景點':'餐廳'
      dialog((edit?'編輯':'加入')+type,
        (!edit?select('指定行程','trip',choices(),t.id)+btn('tripFor','另建新行程','plus','',rid):'')+
        (custom?field('景點名稱','name',s.name,'text','required',true)+field('地址','address',s.address,'text','',true)+
        field('緯度','lat',s.lat,'number','min="-90" max="90" step="any"')+field('經度','lng',s.lng,'number','min="-180" max="180" step="any"'):
        select('選擇餐廳','restaurantId',places.map(r=>[r.id,r.name+' · '+(r.area||'')]),s.restaurantId||rid,'請選擇','required'))+
        select('前往此站的交通方式','transport',Object.keys(speeds),s.transport)+
        field('開始時間','start',start,'time','required')+field('結束時間','end',end,'time','required')+
        field('停留分鐘','duration',duration(start,end),'number','min="1" max="1439" required')+
        field('預估人均花費（元）','cost',s.cost||0,'number','required min="0"')+area('備註','notes',s.notes),
        v=>{
          if(custom&&(!!v.lat!==!!v.lng||!v.name.trim()))throw Error('請填寫名稱，座標需成對輸入')
          if(!duration(v.start,v.end))throw Error('請檢查起迄時間')
          const target=v.trip||t.id
          delete v.trip
          const record={id:s.id||uid(),...v,duration:duration(v.start,v.end)}
          return save(next=>{
            const steps=next.trips.find(x=>x.id===target).stops
            if(edit)steps[index]=record
            else steps.push(record)
            state.trip=target
          },'已加入行程',()=>{if(state.page!==3){state.page=3;render()}})
        })
      const f=$('#editor').elements
      const sync=()=>{f.end.value=clock(minutes(f.start.value)+Number(f.duration.value))}
      f.start.oninput=f.duration.oninput=()=>{if(f.start.value&&f.duration.validity.valid)sync()}
      f.end.oninput=()=>{if(f.start.value&&f.end.value)f.duration.value=duration(f.start.value,f.end.value)}
      if(f.trip)f.trip.onchange=()=>{
        const last=by('trips',f.trip.value).stops.at(-1)
        f.start.value=last?clock(minutes(last.end)+15):'11:30';sync()
      }
    }
    function stats(t){
      let money=0,stay=0,km=0,travel=0,missing=0
      const rows=t.stops.map((s,i)=>{
        const r=restaurant(s.restaurantId)||s
        money+=Number(s.cost)||0;stay+=duration(s.start,s.end)
        const reservation=s.restaurantId&&matching(t.date,s)
        const openingState=s.restaurantId&&opening(r,t.date+'T'+s.start+':00Z')
        return {...s,name:r.name,address:r.address,lat:r.lat,lng:r.lng,num:i+1,mins:0,reservation,openingState}
      })
      rows.forEach((r,i)=>{
        if(!i)return
        const prev=rows[i-1]
        let mins=0
        if(located(prev)&&located(r)){
          const d=haversine(prev,r)
          mins=Math.ceil(d*60/(speeds[r.transport]||4.5));km+=d;travel+=mins
          r.leg=`${r.transport} · ${d.toFixed(2)} 公里 · 約 ${mins} 分`
        }else{missing++;r.leg=`${r.transport} · 缺座標，距離未計`}
        r.mins=mins
        if(minutes(r.start)<minutes(prev.start)+duration(prev.start,prev.end)+mins)r.warning='時間重疊或轉場不足'
      })
      return {rows,money,stay,km,travel,missing}
    }
    function reflow(){
      const t=current(),{rows}=stats(t)
      dialog('依站序重排時間',
        field('第一站開始','start',rows[0].start,'time','required')+
        field('每段額外緩衝（分）','buffer',10,'number','required min="0" max="180"')+
        '<p class="wide">沿用停留時間，依直線距離估算交通。缺座標的路段只計緩衝。遇到同時段訂位會固定該站，請留意衝突提示。</p><div class="wide history" id="schedule"></div>',
        values=>{
          const stops=calculate(values)
          return save(next=>{next.trips.find(x=>x.id===t.id).stops=stops},'行程時間已更新')
        },'套用新時間')
      function calculate(values){
        let time=minutes(values.start)
        return rows.map((r,i)=>{
          if(i)time+=r.mins+Number(values.buffer)
          if(r.reservation)time=minutes(r.start)
          const start=clock(time)
          time+=duration(r.start,r.end)
          if(time>1440)throw Error('超過午夜，請提早出發或分成兩天安排行程。')
          return {...t.stops[i],start,end:clock(time)}
        })
      }
      function preview(){
        const form=$('#editor')
        if(!form.checkValidity())return
        try{
          const stops=calculate(Object.fromEntries(new FormData(form)))
          $('#schedule').innerHTML=stats({...t,stops}).rows.map((r,i)=>`<article><b>${r.start} – ${r.end}</b>　${e(r.name)}
            ${rows[i].reservation?'<span class="badge s1">固定訂位</span>':''}${r.warning?`<p class="urgent">${e(r.warning)}</p>`:''}</article>`).join('')
        }catch(error){$('#schedule').textContent=error.message}
      }
      $('#editor').oninput=preview;preview()
    }
    const position=r=>located(r)?r.lat+','+r.lng:[r.name,r.address].filter(Boolean).join(' ')
    function directions(rows){
      const part=r=>encodeURIComponent(position(r))
      const url='https://www.google.com/maps/dir/?api=1&origin='+part(rows[0])+'&destination='+part(rows.at(-1))+
        (rows.length>2?'&waypoints='+rows.slice(1,-1).map(part).join('%7C'):'')
      return url.length<=2048?url:''
    }
    function routeLinks(rows){
      const routes=[]
      for(let i=0;i<rows.length-1;i+=4){
        const segment=rows.slice(i,i+5)
        const url=directions(segment)
        if(url)routes.push(link(url,rows.length<=5?'Google 路線':`第 ${i+1}–${i+segment.length} 站`,'route'))
        else for(let j=1;j<segment.length;j++)routes.push(link(directions(segment.slice(j-1,j+1)),`第 ${i+j}–${i+j+1} 站`,'route'))
      }
      return routes.join('')
    }
    function itinerary(){
      const t=current(),{rows,money,stay,km,travel,missing}=stats(t)
      return [`${t.date} · ${t.title}`,t.companion,t.notes,...rows.flatMap(r=>[r.leg&&'↓ '+r.leg,r.warning,
        `${r.num}. ${r.start}–${r.end} ${r.name}（${duration(r.start,r.end)} 分，NT$ ${fmt(r.cost)}／人）`,r.address,r.notes,google(restaurant(r.restaurantId)||r)]),
        `每人 NT$ ${fmt(money)} · ${t.people||1} 人共 NT$ ${fmt(money*(t.people||1))}`,
        `停留 ${stay} 分 · 直線 ${km.toFixed(2)} 公里 · 移動約 ${travel} 分`,missing?missing+' 段未計距離':''].filter(Boolean).join('\n')
    }
    function change(i,delta){
      if(!delta&&!confirm('確定從行程移除此站？'))return
      const t=current()
      save(next=>{
        const rows=next.trips.find(x=>x.id===t.id).stops
        const [row]=rows.splice(+i,1)
        if(delta)rows.splice(+i+delta,0,row)
      },'已更新行程')
    }
    const moods=['約會浪漫','療癒放鬆','熱鬧聚餐','在地深度','打卡踩點','快速解饞']
    const flavors=['清爽','濃郁','酥脆','甜品','鮮甜海鮮','炭火肉香','和風醬香','咖啡茶香','辣味']
    const inferred=r=>{
      const text=[r.name,r.category,r.dishes,r.notes,r.area].join(' ')
      const has=(re)=>re.test(text)
      return {moods:r.moods||[...(has(/甜點|咖啡|茶|冰|蛋糕/)?['療癒放鬆','約會浪漫']:[]),...(has(/市場|老街|巷|在地/)?['在地深度']:[]),...(has(/燒肉|聚餐|居酒屋/)?['熱鬧聚餐']:[]),...(has(/拉麵|小吃|麵/)?['快速解饞']:[]),...(has(/名店|人氣|地標/)?['打卡踩點']:[])],flavors:r.flavors||[...(has(/咖啡|茶|抹茶/)?['咖啡茶香']:[]),...(has(/甜點|蛋糕|布丁|冰/)?['甜品']:[]),...(has(/炸|酥|天婦羅|可樂餅/)?['酥脆']:[]),...(has(/海鮮|壽司|魚|章魚/)?['鮮甜海鮮']:[]),...(has(/燒肉|牛舌|牛排|和牛/)?['炭火肉香','濃郁']:[]),...(has(/辣|麻辣/)?['辣味']:[]),...(has(/麵|壽喜燒|和食/)?['和風醬香']:[]),...(has(/冷麵|柚子|沙拉/)?['清爽']:[])]}
    }
    let comboOffset=0,comboLimit=6,lastCombos=[]
    function combo(){
      comboOffset=0;comboLimit=6
      tools.innerHTML=`<div class="row comboFilters">${select('地區','region',['全部','雙北','東京','大阪','日田','大分','其他'],'全部')}${select('心情','mood',['不限',...moods],'不限')}${select('口味','flavor',['不限',...flavors],'不限')}${select('站數','stops',['2','3','4','5'],'3')}${field('出發時間','start','11:00','time')}${field('同行人數','people','2','number','min="1" max="30"')}${field('每人預算上限','budget','','number','min="0"')}${select('節奏','pace',['輕鬆慢慢吃','經典順路','爆吃踩點'],'經典順路')}<button type="button" class="primary" data-a="makeCombos">產生行程</button></div>`
      view.innerHTML='<div id="comboResults"></div>'
      $('#tools').onchange=()=>makeCombos()
      $('#tools').oninput=()=>makeCombos()
      makeCombos()
    }
    function makeCombos(){
      const form=$('#tools');if(!form)return
      const val=n=>form.querySelector(`[name="${n}"]`)?.value||''
      const region=val('region'),mood=val('mood'),flavor=val('flavor'),n=+val('stops')||3,budget=+val('budget')||Infinity
      const regionOf=r=>r.region||(/台北|新北|基隆|桃園/.test((r.address||'')+(r.area||''))?'雙北':'其他')
      const rows=active().filter(r=>r.lat!=null&&r.lng!=null&&regionOf(r)===(region==='全部'?regionOf(r):region)&&(+String(r.budget||'').replace(/[^0-9]/g,'')||Infinity)<=budget&&(!mood||mood==='不限'||inferred(r).moods.includes(mood))&&(!flavor||flavor==='不限'||inferred(r).flavors.includes(flavor)))
      const candidates=rows.sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'))
      const choose=(x,k)=>{let z=1;for(let i=1;i<=k;i++)z=z*(x-i+1)/i;return Math.round(z)}
      const total=choose(candidates.length,n)
      const results=[]
      for(let seed=0;seed<candidates.length&&results.length<18;seed++){
        const first=candidates[seed],route=[first],pool=candidates.filter(x=>x!==first)
        while(route.length<n&&pool.length){const prev=route.at(-1);pool.sort((a,b)=>haversine(prev,a)-haversine(prev,b));route.push(pool.shift())}
        if(route.length===n&&!results.some(x=>x.map(r=>r.id).sort().join('|')===route.map(r=>r.id).sort().join('|')))results.push(route)
      }
      const root=$('#comboResults');if(!root)return
      lastCombos=results
      root.innerHTML=`<p class="comboCount">共找出 ${total.toLocaleString('zh-TW')} 種符合條件的組合 · 展示 ${Math.min(comboLimit,results.length)} 組</p><div class="comboGrid">${results.slice(comboOffset,comboOffset+comboLimit).map((route,index)=>{
        let time=minutes(val('start')||'11:00'),km=0,cost=route.reduce((s,r)=>s+(+String(r.budget||'').replace(/[^0-9]/g,'')||700),0),legs=[]
        route.forEach((r,i)=>{let mins=i?Math.ceil(haversine(route[i-1],r)*60/(region==='雙北'?24:30)):0;if(i)km+=haversine(route[i-1],r);let end=time+55;legs.push(`<li><b>${clock(time)}–${clock(end)}</b> ${e(r.name)}<small>${e(r.dishes||r.notes||'推薦品項依現場供應')} · ${e(r.notes||'精選店家')}</small>${i?`<p>乘車方式：${mins<15?'步行':'捷運 / JR・地鐵'} · 約 ${mins} 分　${link('https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(route[i-1].lat+','+route[i-1].lng)+'&destination='+encodeURIComponent(r.lat+','+r.lng),'查看此段路線','route')}</p>`:''}</li>`);time=end+(i<n-1?20:0)})
        const title=`${region==='全部'?regionOf(route[0]):region} ${mood==='不限'?'美食':mood}散步 ${index+1}`
        const text=title+'\n'+route.map((r,i)=>`${i+1}. ${r.name}｜${r.dishes||r.category}`).join('\n')+`\n約 ${km.toFixed(1)} km · 每人約 NT$ ${cost}`
        return `<article class="comboCard"><h3>${e(title)}</h3><div class="chips"><span>${e(mood==='不限'?'順路探索':mood)}</span><span>${e(flavor==='不限'?'店家特色':flavor)}</span><span>${e(region==='全部'?regionOf(route[0]):region)}</span></div><p>總預估 ${n*55+(n-1)*20} 分 · ${km.toFixed(1)} km · 每人約 NT$ ${cost}</p><ol>${legs.join('')}</ol><div class="row">${btn('adoptCombo','採用此行程','route','primary',encodeURIComponent(JSON.stringify({title,route,start:val('start'),people:val('people')})))}${link('https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(route[0].lat+','+route[0].lng)+'&destination='+encodeURIComponent(route.at(-1).lat+','+route.at(-1).lng)+'&waypoints='+route.slice(1,-1).map(r=>encodeURIComponent(r.lat+','+r.lng)).join('%7C'),'在地圖查看','pin')}<button data-a="copyCombo" data-id="${encodeURIComponent(text)}">複製行程文字</button></div></article>`
      }).join('')}</div><div class="row pad">${btn('comboBatch','換一批','dice')}${comboLimit<results.length?btn('comboMore','顯示更多','down'):''}</div>`
    }
    function adoptCombo(payload){const x=JSON.parse(decodeURIComponent(payload)),start=x.start||'11:00',t={id:uid(),title:x.title,date:today(),people:+x.people||2,stops:[]};let time=minutes(start);x.route.forEach((r,i)=>{if(i)time+=20;t.stops.push({id:uid(),restaurantId:r.id,start:clock(time),end:clock(time+55),duration:55,transport:i?'捷運':'步行',cost:Math.round((+String(r.budget||'').replace(/[^0-9]/g,'')||700)),notes:r.dishes||''});time+=55});put('trips',t,()=>{state.trip=t.id;state.page=3;render();scrollTo(0,0)})}
    function show(){
      const t=current()
      if(!t){view.innerHTML=empty('第一站，想去哪裡？','建立行程後，從口袋清單加入餐廳，或加上散步和看展的時間。',btn('trip','建立行程','plus','primary'));return}
      state.trip=t.id
      const {rows,money,stay,km,travel,missing}=stats(t)
      tools.innerHTML=`<select id="tripSelect" aria-label="切換行程">${options(choices(),t.id)}</select><button type="button" data-a="combo">靈感組合行程</button>
      <div class="row">${btn('trip','編輯','edit','',t.id)}${btn('copyTrip','複製行程','copy')}
      ${btn('tripIcs','行事曆','download','','',rows.length?'':'disabled')}${btn('delTrip','移除','','plain',t.id)}</div>`
      $('#tripSelect').onchange=ev=>{state.trip=ev.target.value;render()}
      view.innerHTML=`<div class="box tripTitle"><h2>${e(t.title)}</h2><p>${e([t.date,t.companion,t.notes].filter(Boolean).join(' · '))}</p>
        <div class="metrics"><div>每人預算使用<b class="${t.budget&&money>+t.budget?'urgent':''}">${fmt(money)} / ${t.budget?fmt(t.budget):'未設'}</b></div>
        <div>${e(t.people||1)} 人總花費<b>NT$ ${fmt(money*(t.people||1))}</b></div>
        <div>總停留<b>${stay} 分</b></div><div>直線距離 · 移動估時<b>${km.toFixed(2)} km · ${travel} 分</b></div></div>
        ${missing?`<small>${missing} 段缺少座標，未計入距離和移動時間。</small>`:''}
        ${rows.length>1?`<div class="row pad">${btn('reflow','重排時間','time','mini')}${routeLinks(rows)}</div>`:''}</div>
        <div class="plan"><div class="box"><div class="row">${btn('addStop','餐廳','plus','primary')}${btn('custom','自訂景點','plus')}</div>
        <div class="timeline">${rows.map((r,i)=>`${i?`<small>${e(r.leg)}</small>`:''}<article><small>${r.num}　${e(r.start)} – ${e(r.end)} · ${duration(r.start,r.end)} 分</small>
        <h3>${r.restaurantId?btn('detail',r.name,'','text name',r.restaurantId):e(r.name)}</h3><p>每人 NT$ ${fmt(r.cost)} ${e(r.notes)}</p>${r.warning?`<p class="urgent">${r.warning}</p>`:''}
        ${r.openingState&&r.openingState!=='營業中'?`<p class="${r.openingState==='時間未定'?'':'urgent'}">${r.openingState==='時間未定'?'營業時間待確認':'依紀錄估算，抵達時可能休息'}</p>`:''}
        <div class="row pad">${link(google(restaurant(r.restaurantId)||r),'地圖','pin')}
        ${r.reservation?btn('editBook',r.reservation.status+' · '+r.reservation.people+' 位','calendar','mini accent',r.reservation.id):r.restaurantId?btn('bookStop','安排訂位','calendar','mini',i):''}</div>
        <div class="row">${ib('up','上移','up',i,'',!i)}${ib('down','下移','down',i,'',i===rows.length-1)}
        ${btn('editStop','編輯','edit','mini',i)}${btn('delStop','移除','','mini',i)}</div></article>`).join('')||'<p>加入第一站，開始安排時間軸。</p>'}</div></div>
        <div class="mapWrap"><div id="map"></div></div></div>`
      maps.mount($('#map'),rows,{route:true,select:([r])=>r.restaurantId?detail(r.restaurantId):stop('',r.num-1,true)})
    }
    return {render:show,actions:{combo,makeCombos,adoptCombo,comboBatch:()=>{comboOffset=(comboOffset+6)%Math.max(6,lastCombos.length);makeCombos()},comboMore:()=>{comboLimit+=6;makeCombos()},copyCombo:id=>copy(decodeURIComponent(id)),
      planSelection,reflow,fromBooking:id=>trip('','',by('bookings',id)),
      bookStop:i=>{const t=current(),s=t.stops[i];book(s.restaurantId,{date:t.date,time:s.start,people:t.people||2})},
      trip:id=>trip(id),tripFor:id=>trip('',id),delTrip:id=>remove('trips',id),
      addStop:id=>stop(id),custom:()=>stop('',null,true),editStop:i=>stop('',+i,!current().stops[i].restaurantId),
      up:i=>change(i,-1),down:i=>change(i,1),delStop:i=>change(i,0),
      copyTrip:()=>copy(itinerary()),tripIcs:()=>F.calendar(db(),'trips',current())
    }}
  }
})()
