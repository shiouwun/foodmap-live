(() => {
  const {icon,located,kind,symbols,colors,esc}=window.FM
  const base='./vendor/leaflet.'
  let promise,cleanup=()=>{},focus=()=>{},home=()=>{}
  function leaflet(){
    const resource=ext=>new Promise((resolve,reject)=>{
      const el=document.createElement(ext==='css'?'link':'script')
      if(ext==='css'){el.rel='stylesheet';el.href=base+ext}
      else el.src=base+ext
      el.onload=resolve;el.onerror=reject;document.head.append(el)
    })
    if(!promise)promise=Promise.all([resource('css'),resource('js')]).then(()=>window.L)
    return Promise.race([promise,new Promise((_,reject)=>setTimeout(reject,6000))])
  }
  function color(r,status){
    return status?({'已訪-推薦':'#4e7a64','已訪-普通':'#70849b','避雷':'#a03645'}[r.status]||colors[1]):colors[kind(r)]
  }
  function marker(r,route,status,n=1){
    const content=route?r.num:n>1?n:icon(symbols[kind(r)],17)
    return `<span class="pin ${route?'num':n>1?'cluster':''}" style="--pin:${route?'#bd4e2c':color(r,status)}"><b>${content}</b></span>`
  }
  function group(points,project,route){
    const groups=[]
    for(const r of points){
      const p=project(r)
      const g=!route&&groups.find(g=>Math.hypot(g.x-p.x,g.y-p.y)<43)
      if(g)g.rows.push(r)
      else groups.push({...p,rows:[r]})
    }
    return groups
  }
  const coords=r=>[+r.lat,+r.lng]
  function lines(rows){
    return rows.slice(1).flatMap((r,i)=>located(r)&&located(rows[i])?[[rows[i],r]]:[])
  }
  function startPoints(points,route) {
    if(route||points.length<45)return points
    const core=points.filter(r=>Math.abs(r.lat-25.046)<.034&&Math.abs(r.lng-121.533)<.046)
    return core.length>25?core:points
  }
  async function mount(el,rows,{route=false,status=false,select,add}){
    cleanup()
    const points=rows.filter(located)
    let disposed=false
    cleanup=()=>{disposed=true}
    if(!points.length){
      el.innerHTML=`<div class="empty">${icon('pin',32)}<strong>沒有可定位的地點</strong>編輯地點並補上經緯度，就能在這裡查看。</div>`
      return
    }
    el.innerHTML='<div class="canvas"></div><div class="mapNote" hidden></div>'
    const canvas=el.firstChild,note=el.lastChild
    const tell=t=>{note.textContent=t;note.hidden=false}
    const first=startPoints(points,route)
    let pending
    focus=r=>{pending=r}
    let L
    try{L=await leaflet()}catch{}
    if(disposed||!el.isConnected)return
    const controls=document.createElement('div')
    controls.className='mapBtns'
    el.append(controls)
    function buttons(actions){
      for(const [name,label,fn] of actions){
        const b=document.createElement('button')
        b.innerHTML=icon(name); b.title=label;b.setAttribute('aria-label',label);b.onclick=fn
        controls.append(b)
      }
    }
    if(L){
      const map=L.map(canvas,{zoomControl:false,attributionControl:false,maxZoom:19,minZoom:2})
      L.control.attribution({prefix:false}).addTo(map)
      const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
        attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:19
      })
      let loaded=0
      tiles.on('tileload',()=>{loaded++;note.hidden=true})
      tiles.on('tileerror',()=>{if(!loaded)tell('底圖暫無法載入 · 仍可查看座標')})
      tiles.addTo(map)
      const pins=L.layerGroup().addTo(map)
      if(add)map.on('contextmenu',event=>add({
        lat:event.latlng.lat.toFixed(6),lng:event.latlng.lng.toFixed(6)
      }))
      if(route)for(const pair of lines(rows))L.polyline(pair.map(coords),{color:'#bd4e2c',weight:4,dashArray:'7 8'}).addTo(map)
      const fit=list=>map.fitBounds(list.map(coords),{padding:[46,58],maxZoom:16,animate:false})
      home=()=>fit(points)
      focus=r=>map.setView(coords(r),18)
      function refresh(){
        pins.clearLayers()
        const project=r=>map.latLngToLayerPoint(coords(r))
        for(const g of group(points,project,route)){
          const r=g.rows[0],n=g.rows.length
          const title=n>1?n+' 個地點':r.name
          const m=L.marker(coords(r),{icon:L.divIcon({className:'marker',html:marker(r,route,status,n),iconSize:[36,40],iconAnchor:[18,35]}),title})
          m.bindTooltip(esc(title),{direction:'top',offset:[0,-30]})
          m.on('click',()=>n>1&&map.getZoom()<19?map.setView(coords(r),Math.min(19,map.getZoom()+2)):select(g.rows))
          pins.addLayer(m)
        }
      }
      fit(first);refresh();map.on('zoomend',refresh)
      if(pending)focus(pending)
      buttons([['plus','放大',()=>map.zoomIn()],['minus','縮小',()=>map.zoomOut()],['focus','顯示全部座標',home]])
      const ro=new ResizeObserver(()=>map.invalidateSize())
      ro.observe(el)
      cleanup=()=>{ro.disconnect();map.remove();disposed=true}
      return
    }
    tell('離線座標圖 · 無街道底圖')
    // Local equirectangular projection, with the same clustering and route gaps.
    let center,scale,drag
    function project(r){
      return {x:canvas.clientWidth/2+(r.lng-center[1])*scale*Math.cos(center[0]*Math.PI/180),
              y:canvas.clientHeight/2-(r.lat-center[0])*scale}
    }
    function paint(){
      const path=route?lines(rows).map(pair=>{
        const [a,b]=pair.map(project)
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#c95d3a" stroke-width="3" stroke-dasharray="7 6"/>`
      }).join(''):''
      canvas.innerHTML=`<svg width="100%" height="100%">${path}</svg>`
      for(const g of group(points,project,route)){
        const r=g.rows[0],n=g.rows.length
        const b=document.createElement('button')
        b.className='offlinePin';b.style.left=g.x+'px';b.style.top=g.y+'px'
        b.innerHTML=marker(r,route,status,n);b.title=r.name
        b.onclick=()=>{if(n>1&&scale<1e6){center=coords(r);scale*=3;paint()}else select(g.rows)}
        canvas.append(b)
      }
    }
    function fit(list){
      const range=key=>{
        const a=list.map(r=>+r[key]),lo=Math.min(...a),hi=Math.max(...a)
        return [(hi+lo)/2,Math.max(.002,hi-lo)]
      }
      const [lat,h]=range('lat'),[lng,w]=range('lng')
      center=[lat,lng];scale=Math.max(1,Math.min((canvas.clientHeight-110)/h,(canvas.clientWidth-94)/w));paint()
    }
    home=()=>fit(points)
    focus=r=>{center=coords(r);scale=50000;paint()}
    fit(first)
    if(pending)focus(pending)
    buttons([['plus','放大',()=>{scale*=2;paint()}],['minus','縮小',()=>{scale/=2;paint()}],['focus','顯示全部座標',home]])
    canvas.onpointerdown=e=>{if(e.target.closest('button'))return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,...center]}
    canvas.onpointermove=e=>{
      if(!drag)return
      center=[drag[2]+(e.clientY-drag[1])/scale,drag[3]-(e.clientX-drag[0])/scale/Math.cos(drag[2]*Math.PI/180)]
      paint()
    }
    canvas.onlostpointercapture=()=>{drag=null}
    const ro=new ResizeObserver(paint);ro.observe(el)
    cleanup=()=>{ro.disconnect();disposed=true}
  }
  async function picker(el,position,change){
    const L=await leaflet()
    if(!el.isConnected)return ()=>{}
    const map=L.map(el,{attributionControl:false,maxZoom:19,minZoom:2})
    L.control.attribution({prefix:false}).addTo(map)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:19
    }).addTo(map)
    let pin
    function mark(p){
      if(pin)pin.setLatLng(p)
      else pin=L.circleMarker(p,{radius:9,color:'white',weight:3,fillColor:'#c95d3a',fillOpacity:1}).addTo(map)
    }
    map.setView(located(position)?coords(position):[25.048,121.523],located(position)?17:12)
    if(located(position))mark(coords(position))
    map.on('click',({latlng})=>{
      mark(latlng)
      change(latlng.lat.toFixed(6),latlng.wrap().lng.toFixed(6))
    })
    return ()=>map.remove()
  }
  window.FM.maps={mount,picker,focus:r=>focus(r),clear:()=>{cleanup();focus=()=>{}}}
})()
