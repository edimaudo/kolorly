import{a as m,m as y,s as h,b as v}from"./telemetry.js";const i=document.querySelector("#app");if(!i)throw new Error("Kolorly could not find its app container.");function b(e){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return e;const n=new Date(Number(t[1]),Number(t[2])-1,Number(t[3]));return new Intl.DateTimeFormat("en-CA",{day:"numeric",month:"short",year:"numeric"}).format(n)}function r(e){return e.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]??t)}function $(e){const t=`#${String(e.issueNumber).padStart(3,"0")}`,n=b(e.date),l=e.status==="COMPLETED"?`${e.isArchive?"Practice complete":"Completed"} · ${e.totalScore.toLocaleString("en-CA")} pts${!e.isArchive&&e.percentile?` · Top ${e.percentile}%`:""}`:e.status==="IN_PROGRESS"?`${e.isArchive?"Resume practice":"Resume round"} ${Math.min(e.currentRound,5)} of 5`:`${e.isArchive?"Archive palette":"5 daily swatches"} · ${e.averageAccuracyPct===null?"Be the first to set the pace":`Subreddit average ${e.averageAccuracyPct}%`}`,p=e.status==="COMPLETED"?e.isArchive?"View practice result":"View result card":e.status==="IN_PROGRESS"?e.isArchive?"Resume practice":"Resume challenge":e.isArchive?"Practice this palette":"Play today's palette",o=`${e.playedToday.toLocaleString("en-CA")} played today`,a=!e.isArchive&&e.streak>0?`<span class="streak-pill">${e.streak}-day streak</span>`:e.isArchive?"Practice only · no streak impact":"";i.innerHTML=`
    <section class="inline-card" aria-label="Kolorly daily colour challenge">
      <header class="inline-header">
        <div class="brand-lockup"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>kolorly</span></div>
        <div class="inline-meta"><span class="issue-badge">${t}</span><time datetime="${r(e.date)}">${r(n)}</time></div>
      </header>
      <div class="inline-specimen" style="--hero-l:${e.heroLightness}%">
        <div class="specimen-rings" aria-hidden="true"></div>
        <div class="specimen-label"><h1>Match the colour<br />Beat the clock</h1></div>
        <div class="specimen-chip" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>
      <div class="inline-footer">
        <p class="inline-status">${r(l)}</p>
        <button class="primary-button" id="play-button" type="button">${p}</button>
        ${o||a?`<div class="inline-footnote">${o?`<span>${r(o)}</span>`:""}${a}</div>`:""}
      </div>
    </section>
  `,i.querySelector("#play-button")?.addEventListener("click",u=>{e.status!=="COMPLETED"&&h();try{v(u,"game",{title:"Kolorly · Daily palette"})}catch(d){console.error("[kolorly] Could not open expanded mode",d);const s=document.createElement("p");s.className="inline-error",s.setAttribute("role","alert"),s.textContent="Kolorly could not open. Please try again.",i.querySelector(".inline-footer")?.append(s)}})}async function c(){try{const e=await m.init();$(e),y()}catch(e){i.innerHTML=`<section class="inline-error-card"><div class="brand-lockup"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>kolorly</span></div><h2>Today's palette is taking a breather.</h2><p>${r(e instanceof Error?e.message:"Please reload the post and try again.")}</p><button class="secondary-button" id="retry">Try again</button></section>`,i.querySelector("#retry")?.addEventListener("click",()=>{c()})}}c();
//# sourceMappingURL=splash.js.map
