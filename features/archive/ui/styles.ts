/** All website CSS, built from the brand theme. One stylesheet for every page. */
import { toggleCss } from "../../../shared/config/toggles";
import { theme } from "../../../shared/brand/theme";

const { colors: c, fonts: f } = theme;

export const CSS = `
:root{color-scheme:light}
@view-transition{navigation:auto}
.panel{view-transition-name:panel}nav.tabs{view-transition-name:tabs}h1{view-transition-name:title}
::view-transition-group(*){animation-duration:.35s;animation-timing-function:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:${c.paper};color:${c.ink};font:17px/1.55 ${f.body};overflow-x:clip;min-height:100vh}
a{color:${c.ink}}
.doodles{position:fixed;inset:0;z-index:0;pointer-events:none}
.doodles svg{position:absolute;width:var(--s);height:var(--s);transform:rotate(var(--r));overflow:visible}
.doodles svg:nth-child(3n){animation:bob 6s ease-in-out infinite}
@keyframes bob{50%{transform:rotate(var(--r)) translateY(-4px)}}
main{position:relative;z-index:1;margin:64px auto;padding:0 18px}
.panel{background:${c.panel};border:2px solid ${c.ink};border-radius:22px;padding:30px 28px 26px;box-shadow:6px 6px 0 ${c.ink}}
/* File-folder tabs sitting on top of the panel; the current one joins the panel. */
nav.tabs{display:flex;gap:6px;padding-left:22px;position:relative;z-index:2}
nav.tabs a{font:700 15px ${f.body};text-decoration:none;border:2px solid ${c.ink};border-bottom:0;border-radius:14px 14px 0 0;padding:9px 18px 8px;margin-bottom:-2px;min-height:42px;display:inline-flex;align-items:center;transition:transform .15s}
nav.tabs a:hover{transform:translateY(-3px)}
nav.tabs a.end{margin-left:auto;margin-right:22px}
nav.tabs a[aria-current=page]{background:#fff;padding-bottom:10px;transform:none}
.trust{font-size:13px;color:${c.soft};margin:14px 0 0;line-height:1.5}
.ig{display:inline-flex;align-items:center;gap:6px;font-weight:700;text-decoration:none;font-size:14px}
.ig svg{width:18px;height:18px}
@media (max-width:760px){nav.tabs{padding-left:10px}nav.tabs a{padding:8px 13px 7px;font-size:14px}nav.tabs a.end{margin-right:10px}}
@media (max-width:480px){nav.tabs{gap:4px;padding-left:6px}nav.tabs a{padding:7px 9px 6px;font-size:13px}nav.tabs a.end{margin-right:6px}}
.aboutpage .me{display:flex;align-items:center;gap:22px;margin-bottom:8px}.aboutpage .me h1{margin-bottom:6px}
.face.big{width:150px;height:150px;box-shadow:6px 6px 0 ${c.ink}}
.aboutpage section{max-width:64ch;margin:22px 0}.aboutpage h2{font:700 30px/1.1 ${f.hand};margin:0 0 6px}.aboutpage p{margin:0 0 10px}
.aboutpage .contact{margin:26px 0 8px;font-weight:700}
@media (max-width:600px){.aboutpage .me{flex-direction:column;align-items:flex-start}.face.big{width:120px;height:120px}}
.back{display:inline-block;font:700 26px/1.2 ${f.hand};text-decoration:none;margin:24px 0 0}
.back:hover{text-decoration:underline}
h1{font:700 52px/1 ${f.hand};margin:2px 0 4px}
.under{display:block;width:210px;height:16px;margin:0 0 14px}
h2{font:700 32px/1.1 ${f.hand};margin:30px 0 12px}
.lede{font-size:17px;margin:0 0 20px}
label{display:block;font-weight:600;font-size:15px;margin:14px 0 6px}
input[type=email]{width:100%;font:16px ${f.body};padding:12px 14px;border:2px solid ${c.ink};border-radius:12px;background:#fff;color:${c.ink}}
input:focus,button:focus-visible,a:focus-visible{outline:3px solid ${c.sky};outline-offset:2px}
.consent{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.45;margin:16px 0 20px}
.consent input{width:20px;height:20px;margin-top:1px;accent-color:${c.ink};flex:none}
.consent label{margin:0;font-weight:400}
button{font:700 17px ${f.body};background:${c.ink};color:#fff;border:0;border-radius:999px;padding:14px 26px;cursor:pointer;box-shadow:4px 4px 0 ${c.coral};min-height:48px}
button:active{transform:translate(2px,2px);box-shadow:2px 2px 0 ${c.coral}}
.msg{font-size:14px;background:#fff1ec;border-radius:10px;padding:10px 12px;margin:0 0 16px}
.cards{display:flex;flex-direction:column;gap:18px;margin:0 0 8px}
.card{border:2px solid ${c.ink};border-radius:14px;padding:16px 20px;margin:0;background:#fff;display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:4px 28px}
.card .side{border-left:2px dashed #e4ddd2;padding-left:20px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.card .side .meta{margin:0}
@media (max-width:720px){.card{grid-template-columns:1fr}.card .side{border:0;border-top:2px dashed #e4ddd2;padding:10px 0 0;margin-top:8px}}
form{max-width:460px}
.label{font-weight:600;font-size:15px;margin:14px 0 6px}
.cities{display:flex;flex-wrap:wrap;gap:10px}
.pill{display:inline-block;margin:0}
.pill input{position:absolute;opacity:0;width:1px;height:1px}
.pill span{display:inline-flex;align-items:center;min-height:46px;padding:0 22px;border:2px solid ${c.ink};border-radius:999px;font-weight:700;cursor:pointer;background:#fff;box-shadow:3px 3px 0 var(--tint);transition:transform .12s}
.pill span:hover{transform:translateY(-2px)}
.pill input:checked+span{background:${c.ink};color:#fff}
.pill input:focus-visible+span{outline:3px solid ${c.sky};outline-offset:2px}
.hero .lede{max-width:60ch}
.join{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:0 34px;margin-top:6px;align-items:stretch}
.about{border-left:2px dashed #d9d0c3;padding-left:34px;margin-top:14px;display:flex;flex-direction:column}
.about p:last-child{margin-top:auto;margin-bottom:0}
.join form{max-width:none}
.join .trust{margin-bottom:0}
.about h3{font:700 28px/1.1 ${f.hand};margin:0 0 8px}
.about p{font-size:15px;margin:0 0 14px}.about .small{font-size:14px;color:${c.soft}}
.hi-head{display:flex;align-items:center;gap:12px;margin-bottom:10px}.hi-head h3{margin:0}
.face{flex:none;width:96px;height:96px;border-radius:50%;border:3px solid ${c.ink};object-fit:cover;background:${c.sun};display:grid;place-items:center;box-shadow:4px 4px 0 ${c.ink}}
.about .vision{font:700 30px/1.15 ${f.hand};color:${c.ink};margin:4px 0 16px}
.point::after{content:"\\2190";display:inline-block;color:${c.coral};font:700 1.5em/1 ${f.body};vertical-align:-0.08em}
@media (max-width:760px){.point::after{content:"\\2191"}}
@media (max-width:760px){.join{grid-template-columns:1fr}.about{border-left:0;border-top:2px dashed #d9d0c3;padding:18px 0 0;margin-top:24px}}
.list .lede{max-width:68ch}
.browse{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 18px}
.chip{display:inline-block;padding:5px 12px;border:2px solid ${c.ink};border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;color:${c.ink};background:#fff}
.chip:hover{background:${c.sun}}.chip.on{background:${c.ink};color:#fff}
.chip.toggle{display:inline-flex;align-items:center;gap:6px;cursor:pointer;background:${c.mint}}.chip.toggle input{width:16px;height:16px;margin:0;accent-color:${c.ink}}
.chip.toggle:has(input:checked){background:${c.ink};color:#fff}
${toggleCss()}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.faq{border-top:2px dashed #d9d0c3;margin-top:30px;padding-top:18px}
.faq h2{font:700 30px/1.1 ${f.hand};margin:0 0 6px}
.faq details{border-bottom:1px dashed #e4ddd2;padding:9px 0}
.faq summary{cursor:pointer;font-weight:700;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::before{content:"+";display:inline-block;width:1.2em;font-weight:800}
.faq details[open] summary::before{content:"\u2013"}
.faq p{margin:6px 0 2px 1.2em;font-size:15px;max-width:68ch}
.when{display:inline-block;font-size:12px;font-weight:700;background:${c.sun};border-radius:999px;padding:2px 10px}
.card h3{margin:0 0 2px;font-size:18px;line-height:1.3}
.card h3 a{text-decoration:none}.card h3 a:hover{text-decoration:underline}
.where{font-size:13px;color:${c.soft}}
.card p{margin:8px 0 0;font-size:15px}
.meta{font-size:13px;margin-top:8px;color:${c.soft}}.meta b{color:${c.ink}}
footer{font-size:13px;color:${c.soft};margin:24px 0 0}
@media (max-width:760px){main{max-width:none!important}.doodles .far{display:none}.doodles svg{width:calc(var(--s)*.7);height:calc(var(--s)*.7)}}
@media (max-width:520px){main{margin:40px auto}.panel{padding:24px 18px;box-shadow:4px 4px 0 ${c.ink}}h1{font-size:44px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}`;
