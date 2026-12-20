(() => {
  const paths = {
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
    heart:'M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6z',
    calendar:'M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1M7 3v4m10-4v4M3 10h18M9 15l2 2 4-4',
    route:'M6 8a2.6 2.6 0 1 0-.1 0H16c6 0 6 8 0 8H8m-2-2a3 3 0 1 0 .1 0',
    dice:'M8 2l12 4q2 1 1 4l-4 11L3 16 6 4zM9 7h.1m6 10h.1M12 12h.1M16 9h.1M8 15h.1',
    box:'M3 8h18v13H3zM2 4h20v4H2zM9 12h6',
    sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
    plus:'M12 5v14M5 12h14', minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
    filter:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
    pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    coffee:'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 1 1 0 6h-2M6 3v2m4-2v2m4-2v2',
    meal:'M4 3v6q3 5 6 0V3M7 3v18M19 21V3q-6 3-5 11h5',
    cake:'M3 20h18V10L12 5l-9 5zM3 11h18M3 15q2 3 5 0t5 0 5 0l3 1M12 5V2',
    shop:'M5 12v9h14v-9M3 8l2-5h14l2 5q0 6-6 2-3 4-6 0-6 4-6-2ZM9 21v-6h6v6',
    arrow:'M5 12h14m-6-6 6 6-6 6', right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
    up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
    focus:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4M12 12h.1',
    phone:'M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 3-5 2Q4 17 3 6q0-3 2-3Z',
    edit:'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4',
    check:'M4 12l5 5L20 6',copy:'M8 8h13v13H8zM16 5V3H3v13h2',
    upload:'M12 16V3M6 9l6-6 6 6M4 15v6h16v-6',
    download:'M12 3v13M6 10l6 6 6-6M4 16v5h16v-5',
    tag:'M3 4h9l10 10-8 8L3 11zM8 8h.1', link:'M10 14 21 3M13 3h8v8M9 5H4v15h15v-5',
    time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    panel:'M3 4h18v16H3zM10 4v16', layers:'M2 8l10-5 10 5-10 5zM2 13l10 5 10-5M2 17l10 5 10-5'
  }
  function icon(name,size=19) {
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
  }
  const logo = `<svg width="45" height="49" viewBox="0 0 48 52" aria-hidden="true"><path fill="#c95d3a" d="M24 50C17 44 3 32 3 22A21 21 0 0 1 45 22C45 32 31 44 24 50Z"/><path stroke="#fff9ee" stroke-width="2.8" stroke-linecap="round" fill="none" d="M12 12v7a5 5 0 0 0 10 0v-7m-5 0v22m14 0V21"/><ellipse cx="31" cy="18" rx="5" ry="7.5" fill="#fff9ee"/></svg>`
  const storefront = `<svg viewBox="0 0 204 148" class="storefront" aria-hidden="true">
  <path fill="#e8c89d" opacity=".26" d="M12 121Q-4 91 29 87Q28 33 79 50Q144-19 177 64Q211 68 190 121Z"/>
  <g stroke="#674d3e" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9 129h184m-128 6h24m-38 0h8m80-4h23" fill="none"/>
  <path fill="#ffefce" d="M45 45h117v83H45z"/><path fill="#9d6145" d="M41 42h125v6H41z"/>
  <path fill="#98b4a3" d="M54 77h54v34H54zm64-2h33v53h-33z"/><path fill="#f8dfb4" d="M123 80h23v31h-23zM51 109h60v5H51z"/>
  <path d="M80 77v32m-26-19h54m15 27h3M46 49l-9 15h133l-8-15z" fill="#fff3dd"/>
  ${Array.from({length:10},(_,i)=>`<path d="M${46+i*11.6} 49h11.6L${50.3+i*13.3} 64q-6 12-13.3 0Z" fill="${i%2?'#fff4d6':'#da7149'}"/>`).join('')}
  <path fill="#fbe4b6" d="M79 22h50v19H79z"/><path fill="#c06040" d="M98 28h10q0 10-5 10t-5-10m10 1q6 1 0 5"/>
  <path d="M102 18q-5-4 0-9m6 11q-3-3 0-6M58 102h16m17 0h11m-42-5 6-4m19-9 5-4m40 13 8-6" fill="none"/>
  <path fill="#7e9e72" d="M29 115q-27-27-3-16-5-38 6-28 6 4 2 28 17-25 14-6l-14 22Zm143-2q-24-19-9-20 7 0 9 9-6-32 7-28 5 1-2 29 21-24 13-5l-11 16Z"/>
  <path fill="#d89262" d="M19 112h24l-4 16H22zm145-1h22l-3 17h-16z"/>
  <path d="M86 129l5-25h16l4 25m-20-6h18" fill="#f3c380"/><path d="M95 110h8m-9 5h9" fill="none"/>
  </g></svg>`
  const kinds = ['全部','餐飲','咖啡','甜點','其他']
  const symbols = ['grid','meal','coffee','cake','shop']
  const colors = ['#c95d3a','#c95d3a','#54816b','#cd8641','#837099']
  function kind(r) {
    const c=r.category||''
    return /咖啡|茶館|飲料|茶藝|茶店|酒吧/.test(c)?2:/甜|糕|餅|點心|烘焙|麵包|冰品/.test(c)?3:
      /餐|食|菜|吃|麵|飯|鍋|燒|料理|餃|排|壽司|早餐|小攤|漢堡/.test(c)?1:4
  }
  // Small original illustrations for categories without store photographs.
  function illustration(r) {
    const n=kind(r), variant=Array.from(r.name).reduce((s,c)=>s+c.codePointAt(0),0)%3
    const bg=['','#f3dfcb','#d8e6db','#fae3c1','#e8e0ec'][n]
    const shapes=[
      '',
      `<path d="M10 36q30-22 54 0l-8 17q-20 17-39 0z" fill="#db7957"/><ellipse cx="37" cy="35" rx="27" ry="10" fill="#fff1cf"/><path d="M16 36q10-8 20 0t20 0m-38 5q6-6 17 0t18 0" fill="none"/><ellipse cx="31" cy="31" rx="11" ry="8" fill="ivory"/><circle cx="31" cy="31" r="4" fill="#f2ad39"/><path d="M42 35 61 10M47 37l18-22M18 48q19 12 39 0"/>`,
      `<ellipse cx="35" cy="49" rx="27" ry="11" fill="#f9f3db"/><path d="M51 30q20-6 9 9l-11 4" fill="none" stroke-width="4"/><path d="M15 28q0 26 19 25 20 0 20-25Z" fill="${['#fff8e8','#df925e','#80a69a'][variant]}"/><ellipse cx="34.5" cy="28" rx="19.5" ry="9" fill="#fff5dc"/><ellipse cx="34.5" cy="29" rx="16" ry="6.5" fill="#a66840"/><path d="M35 34q-17-9-2-7 10-6 2 7" stroke="none" fill="#fbe7c1"/><path d="M29 16q-5-5 0-9m10 10q-4-4 0-7" fill="none"/>`,
      `<ellipse cx="36" cy="53" rx="28" ry="8" fill="#fff8ec"/><path fill="#ffecc0" d="M13 34 47 20l11 11v21l-45 1Z"/><path fill="#d68a65" d="M13 41h45v5H13z"/><path fill="#fff7eb" d="M13 34q2-6 9-6 18-13 28-7l8 10q-14 8-45 3Z"/><path fill="#ce5d48" d="M35 26q-9-14 5-12 15 4-5 12Z"/><path d="M39 14l-4-5m4 5 6-5"/>`,
      `<path fill="#ffedc7" d="M15 29h43v28H15z"/><path fill="#9dbea8" d="M20 34h15v15H20zm21 0h11v23H41z"/><path fill="#fff7df" d="M11 26l8-11h35l8 11q-6 10-13 2-6 7-13 0-6 7-13 0-7 7-12-2Z"/><path fill="#dd8058" d="M11 26l8-11h7l-3 13q-5 6-12-2m25 2V15h8l5 13q-6 7-13 0"/>`
    ]
    return `<svg class="art" viewBox="0 0 72 72" aria-hidden="true" style="background:${bg}"><circle cx="37" cy="36" r="29" fill="#fff" opacity=".23"/><g stroke="#674733" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" transform="rotate(${(variant-1)*5} 36 36)">${shapes[n]}</g></svg>`
  }
  Object.assign(window.FM,{icon,logo,storefront,kinds,symbols,colors,kind,illustration})
})()
