// Minimal DOM shim to smoke-test index.html's script logic in node (no browser available).
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, "..", "index.html"), "utf8");
const blocks = {};
for (const m of html.matchAll(/<script type="application\/json" id="(data-[a-z]+)">([\s\S]*?)<\/script>/g)) blocks[m[1]] = m[2];
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const created = [], byKey = {};
function el(key){
  const e = { key, _html: "", textContent: "", style: {}, dataset: {}, children: [], value: "",
    classList: { _s: new Set(), add(c){this._s.add(c)}, remove(c){this._s.delete(c)}, toggle(c,on){on?this._s.add(c):this._s.delete(c)}, contains(c){return this._s.has(c)} },
    setAttribute(k,v){ this["attr_"+k]=v }, getAttribute(k){ return this["attr_"+k] },
    appendChild(c){ this.children.push(c); return c }, insertAdjacentHTML(p,h){ this._html += h },
    getBoundingClientRect(){ return {left:0,top:0,right:100,bottom:20,width:100,height:20} },
    addEventListener(){}, click(){ this.onclick && this.onclick({preventDefault(){}}) } };
  Object.defineProperty(e, "innerHTML", { get(){return this._html}, set(v){ this._html = String(v); this.children = []; } });
  created.push(e); return e;
}
global.CSS = { escape: s => s };
global.requestAnimationFrame = f => f();
global.window = { addEventListener(){}, renderMathInElement: (el) => { if (!el) throw new Error("no el"); } };
global.renderMathInElement = window.renderMathInElement;
global.document = {
  getElementById: id => ({ textContent: blocks[id] }),
  querySelector: s => byKey[s] || (byKey[s] = el(s)),
  querySelectorAll: s => [],
  createElement: t => el(t),
  addEventListener(){}, fonts: null,
};
eval(js);
const $ = s => document.querySelector(s);
const step = (name, f) => { f(); console.log("ok  " + name, "| stats:", $("#stCov").innerHTML, "links", $("#stLinks").textContent, "gapR", $("#stGapR").textContent); };
step("initial Advanced ↔ AA SL", () => {});
for (const k of ["nesa:mav+me1","nesa:s4","nesa:s5","nesa:ms1","nesa:ms2","nesa:me1","nesa:mav","ib:aa","ib:ai","ib:myp"]) {
  step("left = " + k, () => { $("#leftCourse").onchange({ target: { value: k } }); });
}
step("right = AI", () => $("#rightCourse").onchange({ target: { value: "ib:ai" } }));
step("swap", () => $("#swap").onclick());
step("swap back", () => $("#swap").onclick());
// click every created card
const cards = created.filter(e => e.className && e.className.startsWith("card"));
let clicked = 0; for (const c of cards.slice(-60)) { c.onclick(); clicked++; }
console.log("ok  clicked", clicked, "cards; detail html length", $("#detailBody").innerHTML.length);
if (!/AI draft — teacher to review/.test($("#detailBody").innerHTML)) throw new Error("draft mark missing in detail");
console.log("ok  matrix html length", $("#mx").innerHTML.length, "features length", $("#feat").innerHTML.length);
if (/NaN|undefined/.test($("#mx").innerHTML + $("#feat").innerHTML)) throw new Error("NaN/undefined in output");
console.log("SMOKE PASS");
