(() => {
  const groups=['restaurants','tags','visits','bookings','trips']
  const uid=()=>crypto.randomUUID().replaceAll('-','')
  const key=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/\s/g,'').replaceAll('臺','台')
  const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
  const located=r=>[r.lat,r.lng].every((v,i)=>v!=null&&v!==''&&Math.abs(+v)<=[90,180][i])
  // Only a pinned place or an explicit coordinate query is an address.
  // The @lat,lng part of many Google URLs is just the camera position.
  function coordinates(input){
    let text=String(input||'').trim()
    try{text=decodeURIComponent(text)}catch{}
    const pair=text.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/)||
      text.match(/(?:^|[?&](?:q|query|destination)=)\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)(?:$|[&\s])/i)
    if(!pair)return
    const r={lat:+pair[1],lng:+pair[2]}
    if(located(r))return r
  }
  const fields={
    name:'名稱 店名 餐廳名稱 title 名称',area:'分區 行政區 區域 district route',category:'類別 類型 分類 type',
    address:'地址 location',lat:'緯度 纬度 latitude',lng:'經度 经度 lon longitude',maps:'Google地圖連結 地圖連結 googlemaps url mapurl googlemapsurl',
    phone:'電話 tel',notes:'備註 說明 描述 description note comment',source:'活動名稱 來源',code:'編號',website:'官網',hours:'營業時間',
    status:'狀態',rating:'評分',price:'價格',dishes:'必點菜色 推薦招牌',bookingUrl:'預約連結 訂位網址',
    rule:'開放訂位規則',request:'訂位需求',platform:'訂位平台',deposit:'需訂金',closed:'公休日'
  }
  function place(input) {
    const raw=new Map(Object.entries(input).map(([k,v])=>[key(k),v]))
    const r={}
    for(const [k,names] of Object.entries(fields)){
      const v=[k,...names.split(' ')].map(n=>raw.get(key(n))).find(x=>x!=null&&x!=='')
      if(v!=null)r[k]=String(v).trim()
    }
    const wkt=String(raw.get('wkt')).match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)/i)
    if(wkt)[,r.lng,r.lat]=wkt
    if(!r.lat&&!r.lng)Object.assign(r,coordinates(r.maps))
    if(!r.name)r.name=r.address
    const labels=raw.get('標籤')||raw.get('tags')||raw.get('labels')||raw.get('圖層')
    if(labels)r.labels=String(labels).split(/[,，、;；]/).map(t=>t.trim()).filter(Boolean)
    if(r.closed)r.closed=r.closed.split(/[,、 ]/).map(Number).filter(x=>x>=0&&x<7)
    if(r.deposit)r.deposit=['true','是','1'].includes(r.deposit)
    return r
  }
  function csv(text) {
    const header=text.split(/\r?\n/)[0]
    const sep=header.includes('\t')?'\t':header.includes(';')&&!header.includes(',')?';':','
    const rows=[]
    let cell='',row=[],quoted=false
    for(let i=0;i<=text.length;i++){
      const c=text[i]??'\n'
      if(c==='"'){
        if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted
      }else if(!quoted&&(c===sep||c==='\n'||c==='\r')){
        row.push(cell);cell=''
        if(c!==sep){if(row.some(Boolean))rows.push(row);row=[]}
      }else cell+=c
    }
    if(quoted)throw Error('CSV 引號未成對')
    const keys=rows.shift()
    return rows.map(values=>place(Object.fromEntries(keys.map((k,i)=>[k,values[i]]))))
  }
  function kml(text) {
    if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('不支援含 DTD 的 KML')
    const doc=new DOMParser().parseFromString(text,'application/xml')
    if(doc.querySelector('parsererror'))throw Error('KML 格式有誤')
    const all=(p,k)=>Array.from(p.getElementsByTagNameNS('*',k))
    const val=(p,k)=>all(p,k)[0]?.textContent?.trim()||''
    const direct=(p,k)=>[...p.children].find(el=>el.localName===k)?.textContent?.trim()||''
    const source=direct(all(doc,'Document')[0]||doc.documentElement,'name')
    if(!all(doc,'Placemark').length&&all(doc,'NetworkLink').length)throw Error('此檔只含網路連結，請從「我的地圖」重新匯出並取消勾選隨時更新。')
    return all(doc,'Placemark').map(p=>{
      const desc=val(p,'description')
      const raw=Object.create(null)
      Object.assign(raw,{name:direct(p,'name'),address:val(p,'address'),source})
      for(let parent=p.parentElement;parent;parent=parent.parentElement){
        if(parent.localName==='Folder'){raw.圖層=direct(parent,'name');break}
      }
      for(const d of [...all(p,'Data'),...all(p,'SimpleData')])raw[d.getAttribute('name')]=val(d,'value')||d.textContent
      const clean=desc.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'').replaceAll('&amp;','&')
      for(const line of clean.split('\n')){
        const m=line.match(/^([^：:]+)[：:](.*)$/)
        if(m)raw[m[1].trim()]=m[2].trim()
      }
      if(!raw.編號)raw.description=clean
      const link=desc.match(/href=["']([^"']+)/i)
      if(link&&/google\.[^/]+\/maps|goo\.gl\//i.test(link[1]))raw.maps=link[1].replaceAll('&amp;','&')
      const point=all(p,'Point')[0]
      if(point)[raw.lng,raw.lat]=val(point,'coordinates').split(',')
      const r=place(raw)
      if(r.code&&r.name?.endsWith(' ('+r.code+')'))r.name=r.name.slice(0,-r.code.length-3)
      return r
    })
  }
  function parse(filename,text) {
    const ext=filename.toLowerCase().split('.').pop()
    text=text.replace(/^\uFEFF/,'')
    if(ext==='csv'||ext==='kml')return {restaurants:(ext==='csv'?csv:kml)(text)}
    const json=JSON.parse(text)
    if(groups.every(g=>Array.isArray(json[g])))return {...json,backup:true}
    const rows=json.features||json.restaurants||json.stores||json.data||(Array.isArray(json)?json:[json])
    return {restaurants:rows.map(o=>{
      const props=o.properties||o
      const r=place({...props.Location,...props})
      if(o.geometry?.type==='Point'&&o.geometry.coordinates?.length>=2){
        const [lng,lat]=o.geometry.coordinates
        if(lng||lat)Object.assign(r,{lng,lat})
      }
      return r
    })}
  }
  function same(a,b) {
    if(key(a.name)!==key(b.name))return false
    if(a.address&&b.address)return key(a.address)===key(b.address)
    if(located(a)&&located(b))return Math.abs(a.lat-b.lat)<.0005&&Math.abs(a.lng-b.lng)<.0005
    return !a.area||!b.area||key(a.area)===key(b.area)
  }
  // Remap references for each file so keeping a second copy never reuses IDs.
  function merge(db,data,mode) {
    const count={added:0,updated:0,skipped:0,invalid:0}
    const ids=new Map(), tags=new Map()
    const byName=new Map()
    const index=r=>{
      const k=key(r.name)
      if(!byName.has(k))byName.set(k,[])
      byName.get(k).push(r)
    }
    db.restaurants.forEach(index)
    const byId=new Map(db.restaurants.map(r=>[r.id,r]))
    const getId=(g,id)=>/^[a-z0-9_-]{1,100}$/i.test(id||'')&&!db[g].some(x=>x.id===id)?id:uid()
    if(data.backup){
      for(const t of data.tags){
        const old=db.tags.find(x=>x.id===t.id||key(x.name)===key(t.name))
        const id=old?.id||getId('tags',t.id)
        if(!old)db.tags.push({...t,id})
        else if(mode==='merge')Object.assign(old,t,{id})
        tags.set(t.id,id)
      }
    }
    for(const raw of data.restaurants){
      const r={...raw}
      if(!r.name?.trim()||((String(r.lat??'')||String(r.lng??''))&&!located(r))){count.invalid++;continue}
      if(data.backup)r.tags=(r.tags||[]).map(id=>tags.get(id)).filter(Boolean)
      const old=mode!=='keep'&&((data.backup&&byId.get(r.id))||byName.get(key(r.name))?.find(x=>same(x,r)))
      if(!data.backup&&r.labels&&(!old||mode==='merge')){
        r.tags=[...new Set(r.labels.map(name=>{
          let tag=db.tags.find(t=>key(t.name)===key(name))
          if(!tag){tag={id:uid(),name,color:'#4e7a64'};db.tags.push(tag)}
          return tag.id
        }))]
        delete r.labels
      }
      if(old){
        ids.set(r.id,old.id)
        if(mode==='skip'){count.skipped++;continue}
        for(const [k,v] of Object.entries(r)){
          if(['id','__proto__','constructor','prototype'].includes(k)||v==null||v==='')continue
          if(k==='tags') old.tags=[...new Set([...(old.tags||[]),...v])]
          else if(['notes','dishes'].includes(k)&&old[k]){
            if(!old[k].includes(v))old[k]+='\n'+v
          }else if(!(k==='status'&&v==='想吃'&&old.status))old[k]=v
        }
        count.updated++
      }else{
        const id=getId('restaurants',r.id)
        ids.set(r.id,id)
        const added={status:'想吃',tags:[],...r,id}
        db.restaurants.push(added);index(added);byId.set(id,added);count.added++
      }
    }
    if(data.backup){
      const link=x=>{
        if(!x.restaurantId)return x
        const restaurantId=ids.get(x.restaurantId)
        if(!restaurantId)throw Error('備份缺少關聯餐廳')
        return {...x,restaurantId}
      }
      for(const g of ['visits','bookings','trips'])for(const raw of data[g]){
        const row=link({...raw})
        if(g==='trips')row.stops=(row.stops||[]).map(link)
        const old=db[g].find(x=>x.id===row.id)
        if(!old||mode==='keep')db[g].push({...row,id:getId(g,row.id)})
        else if(mode==='merge')Object.assign(old,row)
      }
    }
    return count
  }
  function download(name,text,type='text/plain'){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}))
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function backup(db,type){
    const rows=db.restaurants.map(r=>({...r,labels:(r.tags||[]).map(id=>db.tags.find(t=>t.id===id)?.name).filter(Boolean).join('、')}))
    const name='食光地圖-'+new Date().toISOString().slice(0,10)+'.'+type
    if(type==='json')return download(name,JSON.stringify(db,null,2),'application/json')
    const cols=[...Object.keys(fields),'labels']
    const label=k=>k==='labels'?'標籤':fields[k].split(' ')[0]
    if(type==='csv'){
      const cell=v=>'"'+String(v??'').replace(/^[=+@\t\r]|^-(?!\d)/,"'$&").replaceAll('"','""')+'"'
      const lines=[cols.map(label),...rows.map(r=>cols.map(k=>r[k]))]
      return download(name,'\uFEFF'+lines.map(row=>row.map(cell).join(',')).join('\r\n'),'text/csv')
    }
    const xml=rows.map(r=>`<Placemark><name>${esc(r.name)}</name><address>${esc(r.address)}</address><ExtendedData>${cols.filter(k=>r[k]!=null).map(k=>`<Data name="${k}"><value>${esc(r[k])}</value></Data>`).join('')}</ExtendedData>${located(r)?`<Point><coordinates>${+r.lng},${+r.lat},0</coordinates></Point>`:''}</Placemark>`).join('')
    download(name,`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${xml}</Document></kml>`,'application/vnd.google-earth.kml+xml')
  }
  function calendar(db,group,item) {
    const isBooking=group==='bookings'
    const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
    const time=(d,t)=>Date.parse(d+'T'+t+':00+08:00')
    const escape=s=>String(s??'').replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/\r?\n/g,'\\n')
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FoodMap Studio//TW//ZH']
    const events=isBooking?[item]:item.stops
    events.forEach((s,i)=>{
      const r=db.restaurants.find(x=>x.id===s.restaurantId)||s
      const start=time(item.date,s.time||s.start)
      let end=isBooking?start+5400000:time(item.date,s.end)
      if(end<=start)end+=86400000
      const title=(isBooking?'訂位 '+s.people+' 人':item.title+' '+(i+1))+'・'+r.name
      lines.push('BEGIN:VEVENT','UID:'+item.id+'-'+escape(s.id||i)+'@foodmap.local','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:'+escape(title),'LOCATION:'+escape(r.address||r.name),'DESCRIPTION:'+escape([s.guest,s.status,item.companion,!isBooking&&item.notes,s.transport,s.notes].filter(Boolean).join(' ')))
      if(isBooking&&s.reminder)lines.push('BEGIN:VALARM','TRIGGER;VALUE=DATE-TIME:'+stamp(time(s.reminder,'09:00')),'ACTION:DISPLAY','DESCRIPTION:訂位提醒','END:VALARM')
      lines.push('END:VEVENT')
    })
    lines.push('END:VCALENDAR')
    const encoder=new TextEncoder()
    const folded=lines.map(line=>{
      let out='',n=0
      for(const c of line){
        const size=encoder.encode(c).length
        if(n+size>75){out+='\r\n ';n=1}
        out+=c;n+=size
      }
      return out
    })
    download('食光地圖-'+item.date+'.ics',folded.join('\r\n')+'\r\n','text/calendar')
  }
  // Supply missing contact fields only on the two matching local entries.
  function contacts(data){
    for(const r of data.restaurants){
      if(r.source!=='美食口袋名單'||r.bookingUrl!==undefined)continue
      let entry
      if(r.name==='Second Floor Cafe 貳樓（淡水站前店）'&&r.address?.includes('淡水區中山路8號')){
        entry={lat:25.1691036,lng:121.4449511,phone:'02-2626-0133',website:'https://www.secondfloorcafe.com/淡水站前店.php',
          bookingUrl:'https://inline.app/booking/-KXKjbMyZzEgAYIwbVnO:inline-live-2ndfloor/-NSdx1T_bAlfsDEzMd9A',
          rule:'每月 1 日開放下個月，用餐 2 小時，座位保留 10 分鐘。'}
      }else if(r.name==="Sarabeth's 紐約早餐女王（天母 SOGO 店）"&&r.address?.includes('中山北路六段77號')){
        entry={lat:25.1049605,lng:121.5242388,phone:'02-2833-5669',website:'https://sarabeth.com.tw/taipei-sogo-tianmu',
          bookingUrl:'https://inline.app/booking/-KJxyHXZ0xQ8OHEI_vL-/-KwKN2n4hP6-jlzpJp1G?language=zh-tw',
          rule:'開放一個月內訂位，當天需提前 2 小時，8 人以上請來電。'}
      }
      if(entry&&(r.lat!=null||r.lng!=null)){delete entry.lat;delete entry.lng}
      if(entry)for(const [k,v] of Object.entries({...entry,platform:'inline'}))r[k]||=v
    }
    return data
  }
  Object.assign(window.FM,{uid,key,esc,located,coordinates,parse,merge,backup,calendar,groups,contacts})
})()
