import{a as w,m as ue,r as H,e as de,b as pe,c as he}from"./telemetry.js";const C=(e,t=0,r=1)=>Math.min(r,Math.max(t,e)),me=e=>Math.round(C(e)*255),I=e=>me(e).toString(16).padStart(2,"0").toUpperCase();function ge(e,t,r){return`#${I(e)}${I(t)}${I(r)}`}function V(e,t,r){const s=(e%360+360)%360,i=C(t/100),n=C(r/100),c=(1-Math.abs(2*n-1))*i,u=c*(1-Math.abs(s/60%2-1)),m=n-c/2;let d;return s<60?d=[c,u,0]:s<120?d=[u,c,0]:s<180?d=[0,c,u]:s<240?d=[0,u,c]:s<300?d=[u,0,c]:d=[c,0,u],[d[0]+m,d[1]+m,d[2]+m]}function ye(e,t,r){const[s,i,n]=V(e,t,r);return ge(s,i,n)}function fe(e,t){const r=C(e),s=C(t);return{h:r*360,s:100,l:(1-s)*100}}function ve(e){const t=(e.totalScore/5e3*100).toFixed(1),r=`Kolorly #${String(e.issueNumber).padStart(3,"0")} — ${e.totalScore.toLocaleString("en-CA")}/5,000 (${t}%)`,s=e.rounds.map(n=>{const c=[`Target ${n.targetHex.toUpperCase()}`,`Your mix ${n.guessHex.toUpperCase()}`];return n.crowdCount>0&&c.push(`Community ${n.crowdAvgHex.toUpperCase()} (${n.crowdCount} guesses)`),n.timedOut&&c.push("Timed out"),c.push(`${n.accuracyPct.toFixed(1)}%`,`${n.roundScore.toLocaleString("en-CA")} pts`),`${n.round}. ${c.join(" · ")}`}),i=[r,...s];return!e.isArchive&&e.streak>0&&i.push(`Streak: ${e.streak} days`),i.join(`
`)}const a=document.querySelector("#app"),L=document.querySelector("#toast");if(!a)throw new Error("Kolorly could not find its app container.");const N=12e3,X="kolorly-hint-dismissed",W="kolorly-mixer-mode-v1";function be(){try{return localStorage.getItem(W)==="palette"?"palette":"sliders"}catch{return"sliders"}}let g=be(),T=null;const l={h:180,s:50,l:50};let v=null,O=null,D="#808080",k=0,f=!1,x=!1,z=null,M=1,_=0;function y(e){return e.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]??t)}function S(e,t){const r=document.querySelector("#skip-link");r&&(r.href=`#${e}`,r.textContent=t)}function J(){return'<button class="return-home-button" type="button" aria-label="Return to the Kolorly home page">Return to home page</button>'}function F(){a.querySelector(".return-home-button")?.addEventListener("click",e=>{try{pe(e,"home",{title:"Kolorly"})}catch(t){console.error("[kolorly] Could not return to the home page",t),b("Could not return to the home page. Please try again.")}})}function Q(e,t=!1){const r=Array.from({length:5},(s,i)=>{const n=t?i<e:i+1<e,c=!t&&i+1===e;return`<span class="round-dot${n?" done":""}${c?" current":""}" aria-hidden="true"></span>`}).join("");return`
    <div class="game-pill" role="group" aria-label="Round ${e} of 5">
      <span class="game-pill-label">ROUND ${e} OF 5</span>
      <div class="round-track" role="progressbar" aria-label="Round progress" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${e}" aria-valuetext="Round ${e} of 5">${r}</div>
    </div>`}function $e(){return`
    <div class="timer-dock">
      <div class="timer-wrap" role="timer" aria-label="Time remaining" aria-live="off">
        <span class="timer-count" id="timer-count">12</span>
        <div class="timer-track" aria-hidden="true"><div class="timer-fill" id="timer-fill"></div></div>
        <span class="sr-only" id="timer-announcement" role="status" aria-live="polite" aria-atomic="true">12 seconds remaining</span>
      </div>
    </div>`}function b(e){L&&(L.textContent=e,L.classList.add("visible"),window.clearTimeout(_),_=window.setTimeout(()=>L.classList.remove("visible"),2600))}function E(){k&&cancelAnimationFrame(k),k=0}function Z(e){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return e;const r=new Date(Number(t[1]),Number(t[2])-1,Number(t[3]));return new Intl.DateTimeFormat("en-CA",{day:"numeric",month:"short",year:"numeric"}).format(r)}function Y(){return ye(l.h,l.s,l.l)}function xe(e){if(e.dataset.spectrum==="full-hue-lightness")return;const t=e.getContext("2d",{alpha:!1});if(!t)return;const r=e.width,s=e.height,i=t.createImageData(r,s);for(let n=0;n<s;n+=1){const c=100-n/Math.max(1,s-1)*100;for(let u=0;u<r;u+=1){const m=u/Math.max(1,r-1)*360,[d,o,p]=V(m,100,c).map($=>Math.round($*255)),h=(n*r+u)*4;i.data[h]=d,i.data[h+1]=o,i.data[h+2]=p,i.data[h+3]=255}}t.putImageData(i,0,0),e.dataset.spectrum="full-hue-lightness"}function ee(){const e=l.h,t=l.s,r=l.l,s=a.querySelector("#hue-slider"),i=a.querySelector("#saturation-slider"),n=a.querySelector("#lightness-slider"),c=a.querySelector("#your-swatch"),u=a.querySelector("#sl-palette");if(s&&s.style.setProperty("--track","linear-gradient(90deg,#f00 0%,#ff0 16.6%,#0f0 33.3%,#0ff 50%,#00f 66.6%,#f0f 83.3%,#f00 100%)"),i&&i.style.setProperty("--track",`linear-gradient(90deg,hsl(${e} 0% ${r}%),hsl(${e} 100% ${r}%))`),n&&n.style.setProperty("--track",`linear-gradient(90deg,#000000,hsl(${e} ${t}% 50%),#ffffff)`),c&&c.style.setProperty("--swatch",Y()),u){const m=u.querySelector(".palette-spectrum");m&&xe(m);const d=u.querySelector(".palette-marker");d&&(d.style.left=`${e/360*100}%`,d.style.top=`${100-r}%`),u.setAttribute("aria-label",`Full-spectrum colour palette. Hue ${Math.round(e)} degrees. Lightness ${Math.round(r)} percent. Saturation is fixed at 100 percent. Use left and right arrows to change hue; use up and down arrows to change lightness.`)}D=Y()}function te(){const e={hue:`${Math.round(l.h)}°`,saturation:`${Math.round(l.s)}%`,lightness:`${Math.round(l.l)}%`},t=a.querySelector("#hue-value"),r=a.querySelector("#saturation-value"),s=a.querySelector("#lightness-value");t&&(t.textContent=e.hue),r&&(r.textContent=e.saturation),s&&(s.textContent=e.lightness),a.querySelector("#hue-slider")?.setAttribute("aria-valuetext",e.hue),a.querySelector("#saturation-slider")?.setAttribute("aria-valuetext",e.saturation),a.querySelector("#lightness-slider")?.setAttribute("aria-valuetext",e.lightness),a.querySelector("#sl-palette")?.setAttribute("aria-label",`Colour palette. Hue ${e.hue}; lightness ${e.lightness}; saturation is fixed at 100 percent. Use left and right arrows to change hue, and up and down arrows to change lightness.`)}function q(){const e=a.querySelector("#hue-slider"),t=a.querySelector("#saturation-slider"),r=a.querySelector("#lightness-slider");e&&(e.value=String(l.h)),t&&(t.value=String(l.s)),r&&(r.value=String(l.l)),ee(),te()}function re(e=!1){const t=e?" disabled":"";return g==="sliders"?`
      <div class="slider-list mixer-controls" id="mixer-controls">
        <div class="slider-control"><label for="hue-slider">Hue</label><input id="hue-slider" type="range" min="0" max="360" step="1" value="180" aria-describedby="slider-instructions"${t} /><output id="hue-value" for="hue-slider"></output></div>
        <div class="slider-control"><label for="saturation-slider">Saturation</label><input id="saturation-slider" type="range" min="0" max="100" step="1" value="50" aria-describedby="slider-instructions"${t} /><output id="saturation-value" for="saturation-slider"></output></div>
        <div class="slider-control"><label for="lightness-slider">Lightness</label><input id="lightness-slider" type="range" min="0" max="100" step="1" value="50" aria-describedby="slider-instructions"${t} /><output id="lightness-value" for="lightness-slider"></output></div>
      </div>`:`
    <div class="palette-mixer mixer-controls" id="mixer-controls">
      <div class="palette-square${e?" is-disabled":""}" id="sl-palette" role="group" aria-roledescription="two-axis colour picker" tabindex="${e?"-1":"0"}" aria-disabled="${e?"true":"false"}" aria-label="Colour palette. Use left and right arrows to change hue, and up and down arrows to change lightness. Saturation is fixed at 100 percent in this mode." aria-describedby="palette-announcement">
        <canvas class="palette-spectrum" width="300" height="300" aria-hidden="true"></canvas>
        <span class="palette-marker" aria-hidden="true"></span>
      </div>
      <output class="sr-only" id="palette-announcement" aria-live="polite" aria-atomic="true"></output>
    </div>`}function se(e=!1){return`
    <section class="studio${e?" is-locked":""}" aria-labelledby="studio-heading"${e?' aria-disabled="true"':""}>
      <div class="studio-top">
        <h2 class="studio-title" id="studio-heading" tabindex="-1">Studio mixer</h2>
        <div class="studio-tools">
          <div class="mixer-mode-switch" role="group" aria-label="Choose colour controls">
            <button class="mixer-mode-button" type="button" data-mixer-mode="palette" aria-pressed="${g==="palette"}"${e?" disabled":""}>Palette</button>
            <button class="mixer-mode-button" type="button" data-mixer-mode="sliders" aria-pressed="${g==="sliders"}"${e?" disabled":""}>Sliders</button>
          </div>
        </div>
      </div>
      <div class="hint-slot">${!e&&x?`<span class="hint-pill" id="hint-pill">${g==="palette"?"Choose a colour":"Drag sliders to match"}</span>`:""}</div>
      <p class="sr-only" id="slider-instructions">Adjust hue, saturation and lightness with the arrow keys or by dragging. Hue ranges from 0 to 360 degrees. Saturation and lightness range from 0 to 100 percent.</p>
      <div class="mixer-stage">${re(e)}</div>
    </section>`}function K(){const e=a.querySelector("#palette-announcement");e&&(e.textContent=`Selected colour: hue ${Math.round(l.h)} degrees, saturation 100 percent, lightness ${Math.round(l.l)} percent.`)}function G(e,t){const r=a.querySelector("#sl-palette");if(!r)return;const s=r.getBoundingClientRect();if(s.width<=0||s.height<=0)return;const i=fe((e-s.left)/s.width,(t-s.top)/s.height);l.h=Math.round(i.h),l.s=i.s,l.l=Math.round(i.l),q()}function ae(){if(g==="sliders"){const r=[{selector:"#hue-slider",key:"h"},{selector:"#saturation-slider",key:"s"},{selector:"#lightness-slider",key:"l"}];for(const s of r){const i=a.querySelector(s.selector);i&&(i.addEventListener("pointerdown",R,{once:!0}),i.addEventListener("keydown",R,{once:!0}),i.addEventListener("input",()=>{f||(l[s.key]=Number(i.value),ee(),te())}))}return}const e=a.querySelector("#sl-palette");if(!e)return;e.addEventListener("pointerdown",r=>{f||(R(),T=r.pointerId,e.setPointerCapture(r.pointerId),G(r.clientX,r.clientY))}),e.addEventListener("pointermove",r=>{T!==r.pointerId||f||G(r.clientX,r.clientY)});const t=r=>{T===r.pointerId&&(T=null)};e.addEventListener("pointerup",r=>{t(r),K()}),e.addEventListener("pointercancel",t),e.addEventListener("keydown",r=>{if(f)return;const s=r.shiftKey?10:1;let i=!0;switch(r.key){case"ArrowLeft":l.h=Math.max(0,l.h-s);break;case"ArrowRight":l.h=Math.min(360,l.h+s);break;case"ArrowDown":l.l=Math.max(0,l.l-s);break;case"ArrowUp":l.l=Math.min(100,l.l+s);break;case"Home":l.h=0;break;case"End":l.h=360;break;default:i=!1}i&&(r.preventDefault(),R(),q(),K())})}function we(){a.querySelectorAll("[data-mixer-mode]").forEach(e=>{e.addEventListener("click",()=>{if(f)return;const t=e.dataset.mixerMode;if(t!=="palette"&&t!=="sliders")return;g=t,g==="palette"&&(l.s=100);try{localStorage.setItem(W,g)}catch{}a.querySelectorAll("[data-mixer-mode]").forEach(i=>{i.setAttribute("aria-pressed",String(i.dataset.mixerMode===g))});const r=a.querySelector("#hint-pill");r&&(r.textContent=g==="palette"?"Choose a colour":"Adjust HSL values");const s=a.querySelector("#mixer-controls");s&&(s.outerHTML=re()),q(),ae(),e.focus(),H(`mixer_mode_${g}`)})})}function R(){if(x){x=!1;try{localStorage.setItem(X,"1")}catch{}a.querySelector("#hint-pill")?.remove()}}function oe(e,t){if(E(),document.body.classList.remove("results-page"),a.classList.remove("results-mode","single-state","reveal-mode"),a.classList.add("active-game"),v=e,z=null,f=!1,l.h=180,l.s=g==="palette"?100:50,l.l=50,e.status==="COMPLETED"){le(e);return}if(e.status==="IN_PROGRESS"&&e.roundStartedAt===null&&e.rounds.length>0){const s=e.rounds[e.rounds.length-1],{ok:i,round:n,...c}=e;ne(s,c);return}if(!e.round||e.roundStartedAt===null){a.classList.add("single-state"),a.innerHTML='<section class="error-state" role="status"><h2>Your next swatch is ready.</h2><p>Kolorly is restoring the round timer.</p><button class="primary-button" id="resume-round" type="button">Continue</button></section>',S("resume-round","Skip to continue"),a.querySelector("#resume-round")?.addEventListener("click",()=>{P()});return}const r=e.round;x=!1;try{x=localStorage.getItem(X)!=="1"}catch{x=!0}a.innerHTML=`
    <header class="round-heading">
      <div class="round-heading-copy"><p class="round-kicker">${e.isArchive?"ARCHIVE PRACTICE":`DAILY SWATCH · ${y(Z(e.date))}`}</p><h1 id="round-heading" tabindex="-1">${y(r.label)}</h1></div>
    </header>
    <div class="game-hud" aria-label="Game status">
      ${Q(e.currentRound)}
      ${$e()}
    </div>
    <section class="arena" aria-label="Colour comparison. Target colour above, your mix below.">
      <div class="swatch-pane target" style="--swatch:${r.targetHex}" id="target-swatch"><span class="swatch-label">TARGET</span></div>
      <div class="swatch-divider" aria-hidden="true"></div>
      <div class="swatch-pane yours" style="--swatch:${D}" id="your-swatch"><span class="swatch-label">YOUR MIX</span></div>
    </section>
    ${se(!1)}
    <footer class="action-footer game-actions">
      <button class="primary-button lock-button" id="lock-button" type="button">Lock in colour</button>
      ${J()}
    </footer>
  `,S("studio-heading","Skip to colour controls"),F(),a.querySelector("#round-heading")?.focus(),q(),we(),ae(),a.querySelector("#lock-button")?.addEventListener("click",()=>{ie(!1)}),Se(e.roundStartedAt)}function Se(e){E();const t=a.querySelector("#timer-fill"),r=a.querySelector("#timer-count"),s=a.querySelector("#timer-announcement");if(!t||!r)return;let i=12;const n=new Set([10,5,3,1]),c=()=>{const u=Math.max(0,N-(Date.now()-e)),m=u/N,d=Math.ceil(u/1e3),o=String(d);if(r.textContent!==o&&(r.textContent=o),s&&n.has(d)&&d!==i&&(s.textContent=`${d} seconds remaining`,i=d),t.style.transform=`scaleX(${m})`,t.classList.toggle("warn",u<=3e3&&u>1500),t.classList.toggle("critical",u<=1500),u<=0){k=0,ie(!0);return}k=requestAnimationFrame(c)};c()}async function ie(e){if(f||!v||v.status!=="IN_PROGRESS")return;f=!0;const t=v.currentRound;E(),a.querySelectorAll("input[type=range]").forEach(s=>{s.disabled=!0}),a.querySelectorAll("[data-mixer-mode]").forEach(s=>{s.disabled=!0}),a.querySelector("#sl-palette")?.setAttribute("aria-disabled","true");const r=a.querySelector("#lock-button");r&&(r.disabled=!0,r.textContent=e?"Time's up":"Locking colour…");try{const s=await w.submitRound(t,e?"#808080":D);z=s.result,v={...v,...s.session,ok:!0,round:null},he(s.result.round/5,"swatch_locked"),ne(s.result,s.session)}catch(s){f=!1,b(s instanceof Error?s.message:"Kolorly could not save this guess."),await P()}}function ne(e,t){E(),document.body.classList.remove("results-page"),f=!1,a.classList.remove("active-game","results-mode","single-state"),a.classList.add("reveal-mode");const r=e.guessHex;a.innerHTML=`
    <header class="round-heading">
      <div class="round-heading-copy"><p class="round-kicker">SWATCH ${e.round} REVEALED</p><h1 id="reveal-heading" tabindex="-1">Your match</h1></div>
    </header>
    <div class="game-hud reveal-hud" aria-label="Game progress">
      ${Q(e.round,!0)}
    </div>
    <section class="arena revealed" aria-label="Colour reveal. Target colour above, your mix below.">
      <div class="swatch-pane target" style="--swatch:${e.targetHex}">
        <span class="swatch-label">TARGET</span>
        ${e.crowdCount>0?`<span class="swatch-reticle" style="--crowd:${e.crowdAvgHex}" role="img" aria-label="Subreddit average colour ${e.crowdAvgHex}"></span>`:""}
      </div>
      <div class="swatch-divider" aria-hidden="true"></div>
      <div class="swatch-pane yours" style="--swatch:${r}">
        <div class="mix-meta"><strong>YOUR MIX</strong><span>${e.guessHex}</span></div>
      </div>
      <div class="match-badge" role="status" aria-live="polite" aria-atomic="true">
        <strong>${e.accuracyPct.toFixed(1)}% match</strong><span>+${e.roundScore.toLocaleString("en-CA")} pts</span>
      </div>
    </section>
    ${se(!0)}
    <footer class="action-footer game-actions">
      <button class="primary-button next-button" id="next-swatch" type="button">${t.status==="COMPLETED"?"See your results":"Next swatch"}</button>
      ${J()}
    </footer>
  `,S("next-swatch","Skip to continue"),q(),F(),a.querySelector("#reveal-heading")?.focus(),a.querySelector("#next-swatch")?.addEventListener("click",()=>{if(t.status==="COMPLETED"){const s={ok:!0,...t,round:null};le(s);return}P()}),t.status==="COMPLETED"&&de(t.totalScore)}async function P(){try{const e=await w.startRound(!0);v=e,oe(e)}catch(e){a.classList.add("single-state"),a.innerHTML=`<section class="error-state" role="alert"><h2>Couldn't load the next swatch.</h2><p>${y(e instanceof Error?e.message:"Please try again.")}</p><button class="primary-button" id="retry-round" type="button">Retry</button></section>`,S("retry-round","Skip to retry"),a.querySelector("#retry-round")?.addEventListener("click",()=>{P()})}}function U(e){return ve(e)}async function B(e){try{return await navigator.clipboard.writeText(e),!0}catch{const t=document.createElement("textarea");t.value=e,t.style.position="fixed",t.style.opacity="0",document.body.append(t),t.select();const r=document.execCommand("copy");return t.remove(),r}}function j(e,t){const r=t.crowdCount>0?`<div class="detail-value"><span>Community average</span><strong><i class="detail-colour-chip" style="--chip:${t.crowdAvgHex}" aria-hidden="true"></i>${t.crowdAvgHex}</strong></div>`:"";return`
    <div class="detail-heading"><strong>Swatch ${t.round}${t.triviaTitle?` · ${y(t.triviaTitle)}`:""}</strong><span>${t.accuracyPct.toFixed(1)}% match</span></div>
    <div class="detail-values">
      <div class="detail-value"><span>Target</span><strong><i class="detail-colour-chip" style="--chip:${t.targetHex}" aria-hidden="true"></i>${t.targetHex}</strong></div>
      <div class="detail-value"><span>Your mix</span><strong><i class="detail-colour-chip" style="--chip:${t.guessHex}" aria-hidden="true"></i>${t.guessHex}</strong></div>
      ${r}
    </div>
    ${t.triviaNote?`<p class="trivia-note">${y(t.triviaNote)}</p>`:""}
  `}function le(e){E(),document.body.classList.add("results-page"),a.classList.add("results-mode"),a.classList.remove("single-state","active-game","reveal-mode"),v=e,M=e.rounds.length?e.rounds[e.rounds.length-1].round:1;const t=Number((e.totalScore/50).toFixed(1)),r=e.isArchive?"Practice complete":"Today's palette, decoded",s=e.isArchive?"Archive practice":e.percentile===null?"Percentile pending":`Top ${e.percentile}%`,i=e.isArchive?"":e.playerCount>0?`of ${e.playerCount.toLocaleString("en-CA")} players`:"of today's players",n=[];e.isArchive||(n.push(`<span><strong>${y(s)}</strong> ${y(i)}</span>`),n.push(`<span><strong>${e.streak}-day streak</strong> ✦</span>`));const c=e.rounds.map(o=>{const p=o.crowdCount>0?`, community average ${o.crowdAvgHex}`:"",h=o.crowdCount>0?p:", no community average",$=`<span class="${o.crowdCount>0?"":"crowd-empty"}" style="${o.crowdCount>0?`background:${o.crowdAvgHex}`:""}"></span>`;return`
      <button class="review-tile" type="button" data-round="${o.round}" aria-pressed="${o.round===M}" aria-label="Round ${o.round}, ${o.accuracyPct.toFixed(0)} percent match. Target ${o.targetHex}, your mix ${o.guessHex}${h}">
        <span class="review-swatches " aria-hidden="true">
          <span style="background:${o.targetHex}"></span><span style="background:${o.guessHex}"></span>${$}
        </span>
        <small>${o.round} · ${o.accuracyPct.toFixed(0)}%</small>
      </button>
    `}).join(""),u=e.rounds.find(o=>o.round===M)??e.rounds[0],m=e.isArchive?"":e.earnedFlairs.map(o=>{const p=e.equippedFlairs.includes(o);return`<button class="outline-button ${p?"equipped":""}" type="button" data-flair="${y(o)}" ${p?"disabled":""}>${p?`✓ ${y(o)} equipped`:`Equip “${y(o)}”`}</button>`}).join(""),d=`
    <div class="share-heading"><h2>Share your result</h2></div>
    <div class="share-action-buttons">
      ${`<button class="primary-button share-button" id="share-button" type="button" ${e.hasCommented?"disabled":""}>${e.hasCommented?"Posted to comments ✓":"Post result to comments"}</button>`}
      <button class="outline-button copy-breakdown-button" id="copy-result" type="button">Copy colour breakdown</button>
    </div>
  `;a.innerHTML=`
    <section class="result-shell">
      <header class="result-topline"><div class="brand-lockup"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>kolorly</span></div><span class="issue-badge">#${String(e.issueNumber).padStart(3,"0")} · ${y(Z(e.date))}</span></header>
      <section class="result-hero" aria-labelledby="result-title">
        <h1 id="result-title" tabindex="-1">${r}</h1>
        <div class="score-line" aria-label="Final score and accuracy">
          <div class="score-metric score-points-metric">
            <div class="score-value-line"><strong class="score-points-value">${e.totalScore.toLocaleString("en-CA")}</strong><span class="score-points-total">/ 5,000</span></div>
            <span class="score-label">points earned</span>
          </div>
          <div class="score-metric score-accuracy-metric">
            <div class="score-value-line"><strong class="score-accuracy-value">${t.toFixed(1)}%</strong></div>
            <span class="score-label">accuracy</span>
          </div>
        </div>
        ${n.length?`<div class="result-stats">${n.join("")}</div>`:""}
      </section>
      ${e.isArchive?'<div class="practice-label">ARCHIVE PRACTICE · DOES NOT AFFECT STREAKS OR LEADERBOARDS</div>':""}
      <section class="result-review" aria-label="Your swatch results">
        <div class="result-section-title"><h2>Your five swatches</h2><span>Select a swatch to inspect it</span></div>
        <div class="review-strip">${c}</div>
        <section class="detail-drawer" id="detail-drawer" aria-live="polite">${u?j(e,u):"No swatches to inspect."}</section>
      </section>
      <aside class="result-side">
        <section class="community-actions" aria-label="Share your result">${d}</section>
        <section class="result-utilities" aria-label="Home and settings">
          <button class="return-home-button" type="button" aria-label="Return to the Kolorly home page">Return to home page</button>
        <details class="settings-section">
          <summary><span>Settings</span></summary>
          <div class="settings-section-body">
            <details class="scoring-explainer">
              <summary>How scoring works</summary>
              <div class="scoring-explainer-body">
                <p>Kolorly compares the target and your mix using a colour-difference measure designed to better reflect how people see colour. The technical name is <strong>CIEDE2000</strong>, and its result is written as <strong>ΔE₀₀</strong>. You do not need to interpret this number to play: your match percentage and points are the player-facing score. A lower difference means a closer colour match; 0 means the colours are identical.</p>
                <ol>
                  <li>Kolorly converts the target and your mix from sRGB into CIELAB colour values.</li>
                  <li>It calculates their CIEDE2000 colour difference, shown as ΔE₀₀.</li>
                  <li>It converts that difference into game accuracy: <code>clamp(100 − (ΔE₀₀ × 2.2), 0, 100)</code>.</li>
                  <li>Round points are <code>round(accuracy × 10)</code>, up to 1,000 points per swatch.</li>
                </ol>
                <p class="scoring-note">The 2.2 multiplier is Kolorly's game-scoring scale, not part of the CIEDE2000 standard. Each of the five swatches can earn up to 1,000 points, for a maximum score of 5,000. Points are your game score; accuracy expresses that score as a percentage.</p>
              </div>
            </details>
            ${m?`<details class="scoring-explainer flair-settings"><summary>Unlocked flair</summary><div class="scoring-explainer-body flair-actions" aria-label="Unlocked flair">${m}</div></details>`:""}
          </div>
        </details>
        </section>
      </aside>
    </section>
  `,S("result-title","Skip to results"),F(),a.querySelector("#result-title")?.focus(),a.querySelectorAll(".review-tile").forEach(o=>{o.addEventListener("click",()=>{const p=Number(o.dataset.round);M=p,a.querySelectorAll(".review-tile").forEach(A=>A.setAttribute("aria-pressed",String(A===o)));const h=e.rounds.find(A=>A.round===p),$=a.querySelector("#detail-drawer");h&&$&&($.innerHTML=j(e,h)),H("result_swatch_opened")})}),a.querySelector("#share-button")?.addEventListener("click",async()=>{const o=a.querySelector("#share-button");if(!(!o||e.hasCommented)){o.disabled=!0,o.textContent="Posting…",H("share_result");try{await w.share(),e.hasCommented=!0,o.textContent="Posted ✓",b("Your result is in the comments.")}catch(p){const h=await B(U(e));o.disabled=!1,o.textContent="Post result to comments",b(h?"Reddit could not post. Result copied instead.":p instanceof Error?p.message:"Could not post your result.")}}}),a.querySelector("#copy-result")?.addEventListener("click",async()=>{const o=await B(U(e));b(o?"Colour breakdown copied.":"Your browser blocked clipboard access.")}),a.querySelectorAll("[data-flair]").forEach(o=>{o.addEventListener("click",async()=>{const p=o.dataset.flair;if(p){o.disabled=!0,o.textContent="Equipping…";try{const h=await w.equipFlair(p);e.equippedFlairs=h.equippedFlairs,o.textContent=`✓ ${p} equipped`,o.classList.add("equipped"),H("flair_equipped"),b(`${p} flair equipped.`)}catch(h){o.disabled=!1,o.textContent=`Equip “${p}”`,b(h instanceof Error?h.message:"Flair could not be equipped.")}}})})}async function ce(){try{O=await w.init();const e=await w.startRound();v=e,oe(e,O),ue()}catch(e){a.classList.add("single-state"),a.innerHTML=`<section class="error-state" role="alert"><div class="brand-lockup"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>kolorly</span></div><h2>Kolorly couldn't load.</h2><p>${y(e instanceof Error?e.message:"Please reload this post and try again.")}</p><button class="primary-button" id="retry-app" type="button">Try again</button></section>`,S("retry-app","Skip to retry"),a.querySelector("#retry-app")?.addEventListener("click",()=>{ce()})}}ce();
//# sourceMappingURL=game.js.map
