// 🍳 ΚΟΥΖΙΝΑ «ΑΘΛΗΤΙΚΩΝ ΝΕΩΝ» της Μάθε Μπαλίτσα — τρέχει εδώ (χωριστό δημόσιο repository), ΟΧΙ στο site.
// Κάθε τρέξιμο: διαβάζει τα RSS (sources.json) → κρατά ό,τι αφορά τις δικές μας διοργανώσεις → ενώνει την ίδια είδηση από
// πολλές πηγές → ο ΔΙΚΟΣ ΤΗΣ κειμενογράφος (κλειδί NEWS_GEMINI_KEY ή NEWS_GROQ_KEY, ΟΧΙ το κλειδί των αναλύσεων) γράφει
// ολόκληρο άρθρο με δικά μας λόγια → αυτόματος έλεγχος ακρίβειας → γράφει data/*.json που διαβάζει το site.
// Κανόνες (ιδιοκτήτης 26/12): ίδια πληροφορία με την πηγή, τίποτα δεν αλλάζει/δεν προστίθεται απ' έξω, ξένο → ελληνικά,
// πιασάρικος αλλά αληθινός τίτλος, λέξεις-κλειδιά, δικό μας επιπλέον κείμενο ΜΟΝΟ από τα δεδομένα του site,
// 3–6 σύνδεσμοι μέσα στο κείμενο προς δικές μας σελίδες, «Πηγή» πάντα, φήμη = «Φήμη», ΚΑΜΙΑ φωτογραφία από πηγές.
import fs from "node:fs";
const SITE = "https://mathebalitsa.gr", DRY = process.env.DRY === "1", NOW = Date.now();
const MAX_RUN = +(process.env.NEWS_MAX_RUN || 4), MAX_DAY = +(process.env.NEWS_MAX_DAY || 30), FRESH_H = 8;
const UA = { "user-agent": "Mozilla/5.0 (compatible; MatheBalitsaNews/1.0; +https://mathebalitsa.gr/eidiseis)" };
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const wr = (f, o) => { if (!DRY) fs.writeFileSync(f, JSON.stringify(o, null, 1)); };
const REP = { at: NOW, feeds: {}, picked: 0, written: [], skipped: [], errors: [] };

// ---------- 1) RSS ----------
const ent = (s) => String(s || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const strip = (s) => ent(s).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<figure[\s\S]*?<\/figure>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const tag = (x, t) => (x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i")) || [])[1] || "";
async function feed(S) {
  try { const r = await fetch(S.u, { headers: UA, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error("HTTP " + r.status); const t = await r.text();
    const out = (t.match(/<item[\s\S]*?<\/item>/g) || []).map((x) => ({ src: S.n, lang: S.lang, fan: !!S.fan, title: strip(tag(x, "title")), url: strip(tag(x, "link")).split("#")[0],
      d: Date.parse(strip(tag(x, "pubDate"))) || NOW, text: strip(tag(x, "content:encoded")) || strip(tag(x, "description")) })).filter((o) => o.title && /^https:\/\//.test(o.url) && (!S.path || o.url.includes(S.path)));
    REP.feeds[S.n + (S.lang === "en" ? " (en)" : "")] = out.length; return out; }
  catch (e) { REP.feeds[S.n] = "ERR " + e.message; return []; }
}

// ---------- 2) δεδομένα του site (δημόσια, από το CDN — όχι Firebase από εδώ) ----------
const LG = { pl: ["Premier League", "premier-league"], ll: ["La Liga", "la-liga"], sa: ["Serie A", "serie-a"], bl: ["Bundesliga", "bundesliga"], l1: ["Ligue 1", "ligue-1"], sl: ["Super League", "super-league"], pt: ["Primeira Liga", "primeira-liga"], tr: ["Süper Lig", "super-lig"], nl: ["Eredivisie", "eredivisie"], br: ["Brasileirão", "brasileirao"],
  bk_nbae: ["NBA Ανατολή", "nba"], bk_nbaw: ["NBA Δύση", "nba"], bk_eu: ["Ευρωλίγκα", "euroleague"], bk_gr: ["Basket League", "basket-league"] };
// 27/12: τα ελληνικά sites γράφουν και «ΝΒΑ» με ελληνικά γράμματα, ή μόνο το όνομα του αστέρα
const NBA_RE = /\bnba\b|ΝΒΑ(?![Α-Ωα-ω])|Αντετοκο[υύ]νμπο|Λεμπρ[όο]ν|Ντ[όο]ντσιτς|Γι[όο]κιτς|Ντουρ[άα]ντ|Γουεμπανι[άα]μα|Στ[έε]φεν Κ[άα]ρι|Σέι Γκίλτζιους|Τέιτουμ/i;
const NBA_EN = /\b(lakers|celtics|warriors|bucks|knicks|nets|76ers|sixers|cavaliers|cavs|pistons|pacers|hawks|hornets|wizards|raptors|nuggets|timberwolves|trail blazers|blazers|clippers|mavericks|mavs|rockets|grizzlies|pelicans|spurs|thunder|suns|kings|jazz|magic|heat|bulls)\b/i;
const KW = { pl: /premier league|πρέμιερ|πρεμιερ/i, ll: /la ?liga|λα λίγκα/i, sa: /serie a|σέριε/i, bl: /bundesliga|μπουντεσλίγκα/i, l1: /ligue ?1|λιγκ ?1/i, sl: /super ?league|σούπερ ?λιγκ/i, pt: /primeira|πορτογαλ/i, tr: /s[üu]per ?lig|τουρκ/i, nl: /eredivisie|ολλανδ/i, br: /brasileir|βραζιλ/i,
  bk_nbae: NBA_RE, bk_nbaw: NBA_RE, bk_eu: /euroleague|ευρωλίγκ|ευρωλιγκ/i, bk_gr: /basket ?league|gbl\b/i };
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ς/g, "σ").replace(/[^a-zα-ω0-9]+/g, " ").trim();
const trAnchor = (team) => "t-" + String(team || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zα-ω0-9]+/g, "-").replace(/^-|-$/g, ""); // ίδιο με το site
let STD = {}, TEAMS = [];
async function siteData() {
  try { const j = await (await fetch(SITE + "/.netlify/functions/standings-all", { headers: UA, signal: AbortSignal.timeout(15000) })).json(); STD = j.docs || {}; } catch (e) { REP.errors.push("βαθμολογίες: " + e.message); }
  for (const [k, d] of Object.entries(STD)) if (LG[k] && d && Array.isArray(d.teams)) for (const t of d.teams) TEAMS.push({ k, team: t.team, n: norm(t.team) });
  // 27/12 (ιδιοκτήτης: «να πιάσεις και το NBA… Πορτογαλία, Αγγλία, Τουρκία»): τα sites γράφουν «Ρόκετς», «Μπαρτσελόνα», όχι το πλήρες όνομα.
  //   Κάθε λέξη ονόματος (≥5 γράμματα) που ανήκει σε ΜΙΑ μόνο ομάδα γίνεται κι αυτή αναγνωριστικό (π.χ. «Λος Άντζελες» είναι σε δύο → όχι).
  const owners = new Map(); for (const t of TEAMS) for (const w of new Set(t.n.split(" "))) if (w.length >= 5 && !STOPW.has(w)) owners.set(w, (owners.get(w) || new Set()).add(t.n));
  for (const t of [...TEAMS]) for (const w of new Set(t.n.split(" "))) if (w !== t.n && owners.get(w)?.size === 1) TEAMS.push({ k: t.k, team: t.team, n: w, alias: 1 });
}
function table(k) { const d = STD[k]; if (!d || !d.teams) return []; const bk = k.startsWith("bk_");
  const R = d.teams.map((t) => ({ ...t, pts: bk ? 0 : 3 * (t.w || 0) + (t.d || 0) + (t.pen || 0), pc: (t.p ? (t.w || 0) / t.p : 0) }));
  R.sort(bk ? (a, b) => b.pc - a.pc || (b.w || 0) - (a.w || 0) : (a, b) => b.pts - a.pts || ((b.gf || 0) - (b.ga || 0)) - ((a.gf || 0) - (a.ga || 0)) || (b.gf || 0) - (a.gf || 0)); return R; }
// οι ΜΟΝΕΣ σελίδες που επιτρέπονται ως σύνδεσμοι (υπάρχουν στο site)
function allowedLinks(keys, teams) { const L = [];
  for (const k of new Set(keys)) { const [nm, pg] = LG[k]; L.push({ n: `Προγνωστικά ${nm.replace(/ (Ανατολή|Δύση)$/, "")}`, ne: `${nm.replace(/ (Ανατολή|Δύση)$/, "")} predictions`, h: `/prognostika/${pg}` },
      { n: `Βαθμολογία ${nm.replace(/ (Ανατολή|Δύση)$/, "")}`, ne: `${nm.replace(/ (Ανατολή|Δύση)$/, "")} standings`, h: `/prognostika/vathmologia-${pg}` }, { n: `Μεταγραφές ${nm.replace(/ (Ανατολή|Δύση)$/, "")}`, ne: `${nm.replace(/ (Ανατολή|Δύση)$/, "")} transfers`, h: `/prognostika/metagrafes-${pg}`, he: `/en/transfers/${pg}` }); }
  for (const t of teams) { const pg = LG[t.k][1]; L.push({ n: `Μεταγραφές ${t.team}`, ne: `${t.team} transfers`, h: `/prognostika/metagrafes-${pg}#${trAnchor(t.team)}`, he: `/en/transfers/${pg}#${trAnchor(t.team)}` }); }
  return [...new Map(L.map((l) => [l.h, l])).values()]; }

// ---------- 3) διάλεξε θέματα: μόνο δικές μας διοργανώσεις, ίδια είδηση από πολλές πηγές = ένα θέμα ----------
const toks = (s) => new Set(norm(s).split(" ").filter((w) => w.length > 3));
const sim = (a, b) => { const A = toks(a), B = toks(b); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };
function teamsIn(s) { const n = " " + norm(s) + " ", M = new Map(); for (const t of TEAMS) if (t.n.length > 2 && n.includes(" " + t.n + " ")) M.set(t.k + "|" + t.team, { k: t.k, team: t.team, n: norm(t.team) }); return [...M.values()]; }
function keysIn(s, teams) { const K = new Set(teams.map((t) => t.k)); for (const [k, re] of Object.entries(KW)) if (re.test(s)) K.add(k); return [...K]; }
const BAD = /(πέθανε|απεβίωσε|θρήνος|κηδεία|αυτοκτον|τροχαίο|εκτροπή|συνελήφθη|σύλληψη|καταγγελ|died|death|passed away|arrested|crash|suicide|stoixima|στοίχημα|bet365|προσφορά εγγραφής|novibet|stoiximan bonus)/i; // ευαίσθητα/διαφημιστικά: όχι αυτόματα
const spOf = (o) => (/^(BasketNews|RealGM)$/.test(o.src) || (o.keys || []).some((k) => /^bk_/.test(k)) || (o.teams || []).some((t) => /^bk_/.test(t.k)) ? "bk" : "fb");
// 29/12: ΔΙΑΦΟΡΕΤΙΚΟ όνομα (παίκτη/προπονητή) = ΔΙΑΦΟΡΕΤΙΚΟ θέμα, όσο κι αν μοιάζει η διατύπωση
//   («Στο προσκήνιο ο Βούτσοφ για τον ΠΑΟΚ» ≠ «Στο προσκήνιο ο Γιούρτσεβεν για τον ΠΑΟΚ» — 28/12 το 2ο έγραψε πάνω στο 1ο)
const likeTitle = (a, b) => { const A = dist(a), B = dist(b); let k = 0; for (const w of A) if (B.has(w)) k++; if (A.size && B.size && !k) return false; return k >= 2 || sim(a, b) >= 0.62; };
// 27/12 (ιδιοκτήτης): όχι «άχρηστα» θέματα — πού θα δείτε το ματς / τηλεοπτικό πρόγραμμα / βίντεο-τραγούδια / κουίζ / ψηφοφορίες
const JUNK = /π[οό][υύ] θα (δε[ιί]τε|παρακολουθ)|τηλεοπτικ[όο] πρ[όο]γραμμα|σε ποι[οα] καν[αά]λι|live streaming|πρόγραμμα μεταδόσεων|τραγο[υύ]δ|χριστουγεννι[αά]τικ[αο]? (τραγ|βίντεο|ευχ)|κουίζ|quiz|ψηφ[ιί]στε|δημοσκ[οό]πηση|ωροσκ[οό]π|where to watch|how to watch|tv channel|live stream/i;
// ονόματα από ελληνικά ΚΑΙ αγγλικά κείμενα σε κοινή «λατινική» μορφή, για να βρίσκουμε το ίδιο θέμα (Λουκάκου = Lukaku, Αντετοκούνμπο = Antetokounmpo)
const GRL = [["ου","u"],["μπ","b"],["ντ","d"],["γκ","g"],["γγ","g"],["τσ","ts"],["τζ","tz"],["αι","e"],["ει","i"],["οι","i"],["υι","i"],["αυ","av"],["ευ","ev"]], GR1 = { α:"a",β:"v",γ:"g",δ:"d",ε:"e",ζ:"z",η:"i",θ:"th",ι:"i",κ:"k",λ:"l",μ:"m",ν:"n",ξ:"x",ο:"o",π:"p",ρ:"r",σ:"s",τ:"t",υ:"i",φ:"f",χ:"h",ψ:"ps",ω:"o" };
const skel = (w) => { let x = norm(w); for (const [a, b] of GRL) x = x.split(a).join(b); x = [...x].map((c) => GR1[c] ?? c).join("");
  return x.replace(/ou/g, "u").replace(/mp|mb/g, "b").replace(/nt/g, "d").replace(/ck|c|q/g, "k").replace(/ph/g, "f").replace(/kh|ch/g, "h").replace(/y/g, "i").replace(/w/g, "u").replace(/j/g, "i").replace(/z/g, "s").replace(/ts/g, "s").replace(/^gi(?=[aeiou])/, "i").replace(/ic$/, "is").replace(/(.)\1+/g, "$1").replace(/[aeiou]+$/, ""); };
const namesX = (s) => new Set(String(s || "").split(/[^\p{L}\p{N}]+/u).filter((w) => /^\p{Lu}/u.test(w) && w.length > 3 && !STOPW.has(norm(w))).map(skel).filter((w) => w.length > 3));
const lev = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const sharedNames = (A, B) => { let n = 0; for (const a of A) for (const b of B) if (a === b || (Math.min(a.length, b.length) >= 5 && lev(a, b) <= (Math.min(a.length, b.length) >= 6 ? 2 : 1))) { n++; break; } return n; };
function pick(items, seen) {
  const ok = items.filter((o) => NOW - o.d < FRESH_H * 36e5 && !seen[o.url] && !BAD.test(o.title + " " + o.text.slice(0, 300)) && !JUNK.test(o.title));
  for (const o of ok) { o.teams = teamsIn(o.title + " " + o.text.slice(0, 600)); o.keys = keysIn(o.title + " " + o.text.slice(0, 600), o.teams); }
  // 27/12 (ιδιοκτήτης): το κοινό μας είναι η Ελλάδα — θέμα γίνεται ΜΟΝΟ ό,τι γράφουν τα ελληνικά sites. Οι ξένες πηγές μπαίνουν
  //   μόνο ως ΕΠΙΠΛΕΟΝ πηγή σε θέμα που ήδη γράφεται στην Ελλάδα (ίδια ονόματα), ποτέ μόνες τους.
  const rel = ok.filter((o) => o.lang !== "en" && o.keys.length);
  // 26/12: ίδιο θέμα ΜΟΝΟ με κοινά ονόματα (όχι μόνο ίδια ομάδα/«το 2026») και ΠΟΤΕ ποδόσφαιρο με μπάσκετ
  const C = []; for (const o of rel.sort((a, b) => b.d - a.d)) { const c = C.find((c) => spOf(c[0]) === spOf(o) && likeTitle(c[0].title, o.title)); if (c) { if (!c.some((x) => x.src === o.src)) c.push(o); } else C.push([o]); }
  let fx = 0; for (const f of ok.filter((o) => o.lang === "en")) { const NF = namesX(f.title + " " + f.text.slice(0, 400)); const c = C.find((c) => c.some((g) => sharedNames(NF, namesX(g.title + " " + g.text.slice(0, 600))) >= 2));
    if (c && !c.some((x) => x.src === f.src)) { f.teams = c[0].teams; f.keys = c[0].keys; c.push(f); fx++; } } REP.foreignJoined = fx;
  // 27/12 (ιδιοκτήτης): «γράφουμε μόνο για σοβαρά θέματα» (π.χ. όχι «τα νούμερα του Ζίβκοβιτς», όχι παρατσούκλια)
  //   • ποτέ «ελαφριά» (ευχές, γιορτές, σύζυγοι, social, απολογισμοί χρονιάς, παρατσούκλια, «δείτε»)
  //   • ελληνικό θέμα (Super League / Basket League): σοβαρή είδηση (μεταγραφή, προπονητής, τραυματισμός, τιμωρία, αποτέλεσμα…) ή το γράφουν 2+ ελληνικά sites
  //   • ΞΕΝΟ θέμα (NBA, Αγγλία, Ισπανία, Πορτογαλία, Τουρκία…): ΠΑΝΤΑ με επιβεβαίωση — 2+ ελληνικά sites, ή ελληνικό site + ξένη πηγή (σύγκριση πηγών)
  const local = (c) => c.some((o) => o.keys.some((k) => k === "sl" || k === "bk_gr") || o.teams.some((t) => t.k === "sl" || t.k === "bk_gr"));
  const T = (c) => c.map((o) => o.title).join(" | "), gr = (c) => new Set(c.filter((o) => o.lang !== "en" && !o.fan).map((o) => o.src)).size, en = (c) => c.some((o) => o.lang === "en");
  // 27/12β (ιδιοκτήτης: «δεν έχει έρθει τίποτα από Βαρκελώνη, Αγγλία, Ιταλία, NBA»): ξένο θέμα από ΕΝΑ ελληνικό site περνά όταν είναι σοβαρή είδηση
  // 1/1: μόνο ποδόσφαιρο/μπάσκετ — άλλα αθλήματα των ίδιων συλλόγων (βόλεϊ, πόλο, χάντμπολ…) δεν προτείνονται καν (ο κειμενογράφος τα αρνείται)
  const OTHER = /βόλε[ϊι]|(?:^|[^α-ωά-ώ])πόλο(?![α-ωά-ώ])|χάντμπολ|χαντμπολ|φούτσαλ|futsal|volley|handball|water ?polo|τένις|ποδηλασ|στίβο|κολύμβ|μπέιζμπολ|χόκεϊ/i;
  const serious = (c) => !OTHER.test(T(c)) && !FLUFF.test(T(c)) && (local(c) ? SERIOUS.test(T(c)) || gr(c) >= 2 : gr(c) >= 2 || (gr(c) >= 1 && en(c)) || SERIOUS.test(T(c)));
  const keep = C.filter(serious); REP.notSerious = C.length - keep.length; C.length = 0; C.push(...keep);
  const score = (c) => c.length * 3 + (c.some((o) => o.keys.includes("sl") || o.keys.includes("bk_gr") || o.teams.some((t) => t.k === "sl" || t.k === "bk_gr" || t.k === "bk_eu")) ? 4 : 0) - (c.every((o) => o.fan) ? 3 : 0) - (NOW - c[0].d) / 36e5 * 0.3;
  // 27/12 (ιδιοκτήτης): και ΜΕΓΑΛΑ ξένα θέματα (κυρίως NBA) από γνωστές διεθνείς πηγές, όχι ό,τι ανεβαίνει:
  //   θέμα μόνο από ξένες πηγές γίνεται ΜΟΝΟ αν (α) το γράφουν 2+ διαφορετικές ξένες πηγές (διασταύρωση) ΚΑΙ (β) είναι σοβαρή είδηση
  //   (ανταλλαγή, υπογραφή, τραυματισμός, απόλυση, ρεκόρ…) ΚΑΙ (γ) όχι «ελαφρύ». Έως FO_DAY τέτοια τη μέρα, 1 ανά γύρο.
  const used = new Set(C.flat().map((o) => o.url)), FO = [];
  for (const f of ok.filter((o) => o.lang === "en" && !used.has(o.url))) { const tx = f.title + " " + f.text.slice(0, 600); f.keys = keysIn(tx, []); if (NBA_EN.test(tx) && !f.keys.includes("bk_nbae")) f.keys.push("bk_nbae", "bk_nbaw"); if (!f.keys.length) continue;
    const NF = namesX(f.title + " " + f.text.slice(0, 400)), c = FO.find((c) => spOf(c[0]) === spOf(f) && c.some((g) => sharedNames(NF, namesX(g.title + " " + g.text.slice(0, 400))) >= 2));
    if (c) { if (!c.some((x) => x.src === f.src)) c.push(f); } else FO.push([f]); }
  // 27/12β: ή 2+ ξένες πηγές, ή ΜΙΑ από τις πολύ γνωστές (ESPN, BBC, Sky) για σοβαρή είδηση
  const BIG = /^(ESPN|BBC|Sky)/i, foOk = FO.filter((c) => !FLUFF.test(T(c)) && (new Set(c.map((o) => o.src)).size >= 2 || (SERIOUS.test(T(c)) && c.some((o) => BIG.test(o.src))))).sort((a, b) => b.length - a.length || b[0].d - a[0].d);
  REP.foreignOnly = { candidates: FO.length, kept: foOk.length }; for (const c of foOk) c.fo = 1;
  C.sort((a, b) => score(b) - score(a));
  for (const [i, c] of foOk.slice(0, 2).entries()) C.splice(Math.min(2 + i * 2, C.length), 0, c); // 27/12β: έως 2 διεθνή θέματα ανά γύρο (τα πιο «καυτά»)
  // 27/12: σε κάθε γύρο και ένα σοβαρό ξένο θέμα (NBA/Ευρώπη), αν υπάρχει — να μη γράφουμε μόνο για Ελλάδα
  { const fi = C.findIndex((c) => !local(c)); if (fi > 1) C.splice(1, 0, C.splice(fi, 1)[0]); const fj = C.findIndex((c, i) => i > 1 && !local(c)); if (fj > 3) C.splice(3, 0, C.splice(fj, 1)[0]); } // 27/12β: 2 ξένα ψηλά σε κάθε γύρο
  return C;
}
const SERIOUS = /χωρ[ιί]ς τ|φε[υύ]γει|τερματ[ιί]στηκε|θλ[αά]σ|στ[οό]χαστρ|ενισχυσ|απαγορε[υύ]|αντικαθ|υποβιβασ|\d+\s?[-–]\s?\d+|μεταγραφ|απ[οό]κτησ|αποκτ[αά]|συμφων|υπ[εέ]γραψ|υπογραφ|ανανε[ωώ]|αποχ[ωώ]ρ|αποχαιρ|απολ[υύ]|παρα[ιί]τ|προπονητ|τεχνικ[οό]σ? διευθυντ|τραυματ|χειρουργ|ν[οό]σ[οη]σ|εκτ[οό]ς|χ[αά]νει|επιστρ[εέ]φ|επιστροφ|τιμωρ|ποιν[ηή]|πρ[οό]στιμ|αποκλει|πρ[οό]κρισ|κλ[ηή]ρωσ|ρεκ[οό]ρ|ιστορικ|ανταλλαγ|δαν[εε]ισ|ν[ιί]κ[ηα]|ν[ιί]κησ|[ηή]ττ|ισοπαλ|ανατροπ|θρ[ιί]αμβ|σοκ|δηλ[ωώ]σ|δ[ηή]λωσε|αποστολ[ηή]|ενδεκ[αά]δ|πεντ[αά]δ|transfer|signs?\b|signed|deal|trade|injur|ruled out|suspend|fined|fired|sacked|appoint|record|triple-double|career-high|beat|wins?\b|loss/i;
const FLUFF = /β[ιί]ντεο [εέ]πος|τραγο[υύ]δ|κου[ιί]ζ|ευχ[ήέ]ς|γι[οό]ρτασ|χριστουγενν|πρωτοχρονι|σ[υύ]ζυγ|σ[υύ]ντροφ|σ[εέ]λφι|instagram|tiktok|viral|ποζ[αά]ρ|διακοπ[εέ]ς|γεν[εέ]θλι|τατου[αά]ζ|π[αά]ρτι|β[αά]φτισ|αρραβ|παρατσο[υύ]κλι|νο[υύ]μερα του|απολογισμ|η χρονι[αά] του|το 20\d\d σε|best of|top ?\d|δε[ιί]τε|\(vid|\(pics|φωτογραφ[ιί]ες|celebrat|wife|girlfriend|birthday|holiday/i;

// ---------- 4) ο κειμενογράφος (δικό του κλειδί) ----------
const RULES = `Είσαι συντάκτης της αθλητικής εφημερίδας «Μάθε Μπαλίτσα» (mathebalitsa.gr). Γράφεις ΟΛΟΚΛΗΡΟ άρθρο στα ελληνικά για την είδηση των ΠΗΓΩΝ.
ΚΑΝΟΝΕΣ (αυστηροί):
1. Ίδια πληροφορία με τις πηγές: ΚΑΘΕ στοιχείο τους μπαίνει (σκορ, σκόρερ, πόντοι, ποσά, ημερομηνίες, ποιος είπε τι). ΤΙΠΟΤΑ δεν αλλάζει, ΤΙΠΟΤΑ δεν προστίθεται από δική σου γνώση. Αν κάτι δεν το λένε οι πηγές, ΔΕΝ το γράφεις.
2. Δικά μας λόγια: ΟΧΙ αντιγραφή φράσεων. Αν η πηγή είναι ξένη, το γράφεις σε φυσικά ελληνικά (όχι κατά λέξη μετάφραση). Ονόματα παικτών/ομάδων στα ελληνικά όπως τα γράφει ο ελληνικός Τύπος.
3. Δηλώσεις: μόνο όσα λένε οι πηγές, σε «εισαγωγικά» με το όνομα, σύντομα.
3γ. Ονόματα διοργανώσεων/ομάδων στη σωστή πτώση, και μέσα σε σύνδεσμο: «της [Ευρωλίγκας](…)», «της Σούπερ Λίγκας» — ποτέ «της Ευρωλίγκα».
3β. Νούμερα ΠΑΝΤΑ με ψηφία (π.χ. «5 νίκες», «μέσο όρο 3,7», «2 εκατ. ευρώ») — ΠΟΤΕ με λέξεις («πέντε», «τρία κόμμα επτά»). (ιδιοκτήτης 29/12)
4. Φήμη/ενδιαφέρον/σενάριο = tag "rum" και το γράφεις καθαρά ως φήμη («σύμφωνα με το …»). Ποτέ σαν τετελεσμένο.
5. Δικό μας επιπλέον κείμενο: ΜΟΝΟ από τα «ΔΕΔΟΜΕΝΑ ΜΑΣ» που σου δίνω (θέση, ρεκόρ, βαθμοί). Αν δεν υπάρχουν, δεν γράφεις τέτοιο κομμάτι.
6. Τίτλος: πιασάρικος αλλά ΑΛΗΘΙΝΟΣ (όχι παραπλανητικός), έως 90 χαρακτήρες, με τις λέξεις που ψάχνει ο κόσμος (όνομα ομάδας/παίκτη).
7. Σύνδεσμοι μέσα στο κείμενο: 3 έως 6, μορφή [λέξεις](/διαδρομή), ΜΟΝΟ από τη λίστα «ΣΥΝΔΕΣΜΟΙ», ο καθένας μία φορά. Οι λέξεις του συνδέσμου είναι λέξεις που ΗΔΗ υπάρχουν φυσικά στην πρόταση (π.χ. το όνομα της ομάδας, «βαθμολογία», «μεταγραφές του Ολυμπιακού»). ΠΟΤΕ μη γράφεις πρόταση μόνο για να χωρέσεις σύνδεσμο.
9. Ίδια ορθογραφία ονομάτων σε όλο το άρθρο. Οι ΔΕΔΟΜΕΝΑ ΜΑΣ αφορούν το πρωτάθλημα· αν η πηγή δίνει άλλο αριθμό για κάτι διαφορετικό (π.χ. μόνο με τον προπονητή), γράψε καθαρά τι μετράει ο καθένας.
11. ΚΑΝΕΝΑ δικό μας συμπέρασμα, εκτίμηση, πρόβλεψη ή σχόλιο (όχι «αυτό σηματοδοτεί…», «φαίνεται ότι…», «θα είναι κρίσιμο…»). Μόνο ό,τι λένε οι πηγές, με δικά μας λόγια, χωρίς να χάνεται το νόημα. Τα ΔΕΔΟΜΕΝΑ ΜΑΣ μπαίνουν ως σκέτα στοιχεία (θέση, ρεκόρ), χωρίς σχόλιο.
10. Αν κάποια πηγή μιλάει για ΑΛΛΟ θέμα από το κύριο (π.χ. άλλο γεγονός της ίδιας ομάδας), ΑΓΝΟΗΣΕ την εντελώς.
8. Αν η είδηση είναι ευαίσθητη (θάνατος, τραγωδία, ποινική υπόθεση), διαφημιστική ή δεν αφορά ποδόσφαιρο/μπάσκετ: {"skip":true}.
ΑΠΑΝΤΑΣ ΜΟΝΟ με JSON: {"skip":false,"sp":"fb|bk","tag":"tr|rum|inj|res|con|gen","t":"τίτλος","te":"English title","x":"πρώτη παράγραφος 1-2 προτάσεις (η ουσία)","xe":"English lead",
"body":["παράγραφος", "## υπότιτλος (προαιρετικά)", "παράγραφος", ...  4 έως 8 στοιχεία],"bodyEn":[ίδιο σε αγγλικά, χωρίς συνδέσμους],"kw":["λέξεις-κλειδιά", 3-6],"slug":"latin-me-pavles-60-xar",
"sc":"π.χ. 131-85 μόνο αν είναι αποτέλεσμα αλλιώς \\"\\"","h":"γηπεδούχος αν αποτέλεσμα","a":"φιλοξενούμενη αν αποτέλεσμα","lk":[2-3 από τη λίστα ΣΥΝΔΕΣΜΟΙ ως {"n","ne","h","he"}]}`;
async function ai(prompt) {
  const G = process.env.NEWS_GEMINI_KEY, Q = process.env.NEWS_GROQ_KEY;
  if (G) for (const model of (process.env.NEWS_GEMINI_MODELS || "gemini-flash-latest,gemini-3.5-flash,gemini-flash-lite-latest").split(",")) {
    for (let k = 0; k < 2; k++) try { if (k) await new Promise((ok) => setTimeout(ok, 30000)); // 30/12: 503 «πολύ φόρτο» = προσωρινό → ξαναδοκιμή στο ίδιο μοντέλο μετά από 30″
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.trim()}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": G }, signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, responseMimeType: "application/json" } }) });
      const j = await r.json(); const t = j?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || ""; if (t) { (REP.wby ||= {})[model.trim()] = (REP.wby[model.trim()] || 0) + 1; return t; } REP.errors.push(`gemini ${model}: ${r.status} ${JSON.stringify(j.error || {}).slice(0, 120)}`); if (r.status !== 503) break; } catch (e) { REP.errors.push(`gemini ${model}: ${e.message}`); break; } }
  // 30/12 (ιδιοκτήτης): κι άλλοι κειμενογράφοι από ΑΛΛΗ εταιρεία, ίδιοι κανόνες + ίδιος επιμελητής (GitHub Models, δωρεάν μέσα στο GitHub)
  const GM = process.env.GH_MODELS_TOKEN;
  if (GM) for (const model of (process.env.NEWS_GH_MODELS || "openai/gpt-4.1,openai/gpt-4o,openai/gpt-4.1-mini").split(",")) {
    try { const r = await fetch("https://models.github.ai/inference/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + GM }, signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ model: model.trim(), temperature: 0.4, response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }] }) });
      const j = await r.json().catch(() => ({})); const t = j?.choices?.[0]?.message?.content || ""; if (t) { (REP.wby ||= {})[model.trim()] = (REP.wby[model.trim()] || 0) + 1; return t; } REP.errors.push(`github ${model}: ${r.status} ${JSON.stringify(j.error || {}).slice(0, 120)}`); } catch (e) { REP.errors.push(`github ${model}: ${e.message}`); } }
  if (Q) { try { const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + Q }, signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ model: process.env.NEWS_GROQ_MODEL || "openai/gpt-oss-120b", temperature: 0.4, response_format: { type: "json_object" }, messages: [{ role: "user", content: prompt }] }) });
      const j = await r.json(); const t = j?.choices?.[0]?.message?.content || ""; if (t) { (REP.wby ||= {}).groq = (REP.wby.groq || 0) + 1; return t; } REP.errors.push(`groq: ${r.status} ${JSON.stringify(j.error || {}).slice(0, 120)}`); } catch (e) { REP.errors.push("groq: " + e.message); } }
  return "";
}

// ---------- 5) έλεγχος ακρίβειας: κάθε αριθμός του άρθρου πρέπει να υπάρχει στις πηγές ή στα δεδομένα μας ----------
const nums = (s) => (String(s).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(",", "."));
function check(A, srcText, ourText, allowed) {
  const why = [], pool = new Set([...nums(srcText), ...nums(ourText)]), all = [A.t, A.x, ...(A.body || [])].join(" ");
  for (const n of nums(all)) { const v = n.replace(/\.0+$/, ""); if (!pool.has(n) && !pool.has(v) && !/^(19|20)\d\d$/.test(n) && +n > 10) why.push("αριθμός " + n + " δεν υπάρχει στην πηγή"); }
  const links = [...all.matchAll(/\[[^\]]+\]\((\/[^)]*)\)/g)].map((m) => m[1]), ok = new Set(allowed.map((l) => l.h));
  for (const h of links) if (!ok.has(h)) why.push("σύνδεσμος εκτός λίστας " + h);
  if (links.length > 6) why.push("πάνω από 6 σύνδεσμοι");
  // 1/1: χωριστά μηνύματα + 2 παράγραφοι αρκούν (μικρή είδηση με 1 πηγή, όταν ο επιμελητής βγάλει τα άσχετα)
  if (!A.t) why.push("λείπει τίτλος"); else if (A.t.length > 110) why.push("τίτλος πάνω από 110");
  if (!A.x) why.push("λείπει εισαγωγή");
  if (!Array.isArray(A.body) || A.body.filter((p) => String(p || "").trim().length > 40).length < 2) why.push("λιγότερες από 2 παράγραφοι");
  if (!/^[a-z0-9-]{3,100}$/.test(A.slug || "")) why.push("κακό slug");
  return [...new Set(why)];
}

// ---------- 5β) 🖼 εικόνα θέματος (26/12): γήπεδο/κλειστό της ομάδας από Wikimedia Commons, ΜΟΝΟ ελεύθερη άδεια, με δημιουργό + άδεια ----------
// (ΟΧΙ πρόσωπα — μόνο χώροι/γήπεδα). Κρυφή μνήμη στο data/img-cache.json ώστε να μη ρωτάμε ξανά τα ίδια.
function NOPE_LATE(x) { return /graffit|mural|ultra[s ]|hooligan|tifo|pyro|flare|choreo|street[ _-]?art|gate[ _-]?\d|entrance|θύρα|supporters|vandal|riot/i.test(decodeURIComponent(String((x && (x.src || x.u)) || ""))); } // 2/1: όχι οπαδικά/γκράφιτι
const IMGC = Object.fromEntries(Object.entries(rd("data/img-cache.json", {})).filter(([k, v]) => v && !/^(fb|bk):/.test(k)).map(([k, v]) => [k, Array.isArray(v) ? v.filter((x) => !NOPE_LATE(x)) : v])), WUA = { "user-agent": "MatheBalitsaNews/1.0 (https://mathebalitsa.gr; info.mathebalitsa@gmail.com)" };
const WST = {}; // μετρητής απαντήσεων Wikimedia (για το report)
const WJ = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { headers: WUA, signal: AbortSignal.timeout(15000) }); WST[r.status] = (WST[r.status] || 0) + 1;
    if (r.ok) return await r.json(); if (r.status !== 429 && r.status < 500) return null; } catch { WST.err = (WST.err || 0) + 1; }
    await new Promise((res) => setTimeout(res, 2000 * (i + 1))); } return null; }; // 429/5xx: περιμένουμε και ξαναδοκιμάζουμε (ευγενικά προς τη Wikipedia)
const FREE = /^(cc[ -]?by|cc[ -]?by[ -]?sa|cc0|public domain|pd|attribution|gfdl)/i;
// 🖼 26/12 (β): ΕΝΑΛΛΑΓΕΣ. Για κάθε ομάδα κρατάμε ΠΟΛΛΕΣ φωτογραφίες του γηπέδου/κλειστού της (από μακριά, από ψηλά, μέσα, ώρα αγώνα)
// + γενικές φωτογραφίες αγωνιστικών χώρων ανά άθλημα. Η ίδια φωτογραφία δεν ξαναμπαίνει σε πρόσφατο άρθρο· κάποια άρθρα βγαίνουν ΧΩΡΙΣ φωτογραφία
// (μόνο τα χρώματά μας). ΟΧΙ κοντινά πορτρέτα, σήματα, χάρτες, φανέλες.
const NOPE = /graffit|mural|ultra[s ]|hooligan|tifo|pyro|flare|choreo|street[ _-]?art|gate[ _-]?\d|entrance|θύρα|supporters|fans?[ _]|banner|sticker|vandal|riot|volleyball|handball|rugby|portrait|headshot|selfie|close[- ]?up|signing|autograph|press[ _]conference|logo|crest|badge|emblem|wappen|escudo|\bkit\b|jersey|shirt|\bmap\b|diagram|plan\b|ticket|\.svg$|\.png$|\.gif$|\.tiff?$/i;
const fileInfo = (ii, title, what) => { if (!/\.(jpe?g|png|webp)$/i.test(String(title || ""))) return null; /* 1/1: μόνο φωτογραφίες (όχι ήχος .ogg, βίντεο, pdf, svg) */ const md = ii?.extmetadata || {}, lic = String(md.LicenseShortName?.value || "").trim();
  let by = String(md.Artist?.value || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(); const am = by.match(/No machine-readable author provided\.?\s*(\S+)\s+assumed/i); if (am) by = am[1]; by = by.replace(/\s*\(.*$/, "").slice(0, 50).trim(); // καθαρό όνομα δημιουργού
  if (!ii?.thumburl || !FREE.test(lic) || /fair use|non-free/i.test(lic) || NOPE.test(title) || NOPE.test(String(md.ImageDescription?.value || "").replace(/<[^>]+>/g, " ")) || (ii.width && ii.height && (ii.width < 1000 || ii.height > ii.width * 1.05))) return null;
  return { u: ii.thumburl, by: by || "Wikimedia Commons", lic, src: ii.descriptionurl, what }; };
async function catFiles(cat, what, n = 15) { // αρχεία μιας κατηγορίας του Commons, μόνο ελεύθερα & οριζόντια
  const R = await WJ(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtitle=${encodeURIComponent("Category:" + cat)}&gcmtype=file&gcmlimit=50&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1200`);
  return Object.values(R?.query?.pages || {}).map((p) => fileInfo(p.imageinfo?.[0], p.title || "", what)).filter(Boolean).slice(0, n); }
async function teamPool(team, sp) {
  const key = `v2:${sp}:${team}`, c = IMGC[key]; if (Array.isArray(c) && NOW - (IMGC[key + ":t"] || 0) < 30 * 864e5) return c; if (c === null && NOW - (IMGC[key + ":t"] || 0) < 7 * 864e5) return [];
  let out = [];
  const wikiIds = async (lang, q) => { const R = await WJ(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=6&gsrsearch=${encodeURIComponent(q)}&prop=pageprops&ppprop=wikibase_item`);
    return Object.values(R?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).map((p) => p.pageprops?.wikibase_item).filter(Boolean); };
  const tries = [() => wikiIds("el", `${team} ${sp === "bk" ? "καλαθοσφαιρική ομάδα" : "ποδοσφαιρική ομάδα"}`), () => wikiIds("en", `${team} ${sp === "bk" ? "basketball club" : "football club"}`),
    async () => ((await WJ(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=el&uselang=el&type=item&limit=8&search=${encodeURIComponent(team)}`))?.search || []).map((x) => x.id),
    async () => { const w = team.split(/\s+/); if (w.length < 2) return []; return wikiIds("el", `${w[w.length - 1]} ${sp === "bk" ? "μπάσκετ ομάδα" : "ποδοσφαιρική ομάδα"}`); }];
  try { for (const tr of tries) { const ids = (await tr()).slice(0, 8); if (!ids.length) continue;
      const E = await WJ(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|sitelinks|labels|aliases&languages=el|en&ids=${ids.join("|")}`);
      const nrm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").toLowerCase(), tn = nrm(team); // «Π.Α.Ο.Κ.» = «ΠΑΟΚ»
      // ταίριασμα ονόματος: ολόκληρο, ή το ΠΡΟΣΩΝΥΜΙΟ (τελευταία λέξη: «Βοστώνη Σέλτικς» = «Μπόστον Σέλτικς»), ή η πρώτη λέξη για ελληνικές ομάδες
      const tt = tn.split(/[^a-zα-ω0-9]+/).filter((w) => w.length >= 4), labs = (e) => [e.labels?.el?.value, e.labels?.en?.value, ...((e.aliases?.el || []).map((x) => x.value))].map((l) => " " + nrm(l).split(/[^a-zα-ω0-9]+/).join(" ") + " ");
      const score = (e) => { const L = labs(e); if (L.some((l) => l.includes(" " + tn + " ") || l.includes(tn))) return 3; if (tt.length > 1 && L.some((l) => l.includes(" " + tt[tt.length - 1] + " "))) return 2; if (tt.length && L.some((l) => l.includes(" " + tt[0]))) return 1; return 0; };
      const named = (e) => score(e) > 0; // ΠΡΕΠΕΙ να έχει το όνομα της ομάδας
      const CLUB = sp === "bk" ? ["Q13393265", "Q847017", "Q12973014"] : ["Q476028", "Q103229495", "Q847017", "Q15944511"];
      const club = ids.map((id) => E?.entities?.[id]).filter((e) => e && named(e) && (e.claims?.P31 || []).some((c) => CLUB.includes(c.mainsnak?.datavalue?.value?.id)) && e.claims?.P115)
        .sort((a, b) => score(b) - score(a) || Object.keys(b.sitelinks || {}).length - Object.keys(a.sitelinks || {}).length)[0];
      if (!club) continue;
      // ΣΗΜΕΡΙΝΟ γήπεδο: «προτιμώμενο», αλλιώς όποιο δεν έχει ημερομηνία λήξης (P582), αλλιώς το τελευταίο — όχι το ιστορικό
      const P115 = club.claims.P115.filter((c) => c.mainsnak?.datavalue?.value?.id && c.rank !== "deprecated");
      const cur = P115.find((c) => c.rank === "preferred") || P115.filter((c) => !(c.qualifiers && c.qualifiers.P582)).pop() || P115[P115.length - 1];
      const venue = cur?.mainsnak?.datavalue?.value?.id; if (!venue) continue;
      const V = await WJ(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|labels|aliases&languages=el|en&ids=${venue}`), ve = V?.entities?.[venue];
      const what = ve?.labels?.el?.value || ve?.labels?.en?.value || "";
      // λέξεις του ονόματος του γηπέδου (π.χ. Karaiskakis, Toumba, Luz): φωτογραφία της κατηγορίας μπαίνει ΜΟΝΟ αν το όνομα αρχείου τις έχει
      const vTok = [...new Set([ve?.labels?.en?.value, ve?.labels?.el?.value, ...((ve?.aliases?.en || []).map((x) => x.value))].join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-zα-ω0-9]+/).filter((w) => w.length >= 4 && !/^(stadium|stadio|stade|arena|hall|park|sports|olympic|indoor|ground|centre|center|γηπεδο|σταδιο|κλειστο|γυμναστηριο|ολυμπιακο)$/.test(w)))];
      const file = (ve?.claims?.P18 || [])[0]?.mainsnak?.datavalue?.value, cat = (ve?.claims?.P373 || [])[0]?.mainsnak?.datavalue?.value;
      if (file) { const I = await WJ(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1200&titles=File:${encodeURIComponent(file)}`);
        const f = fileInfo(Object.values(I?.query?.pages || {})[0]?.imageinfo?.[0], "File:" + file, what); if (f) out.push(f); }
      if (cat && vTok.length) { const re = new RegExp(vTok.map((w) => w.replace(/[^a-zα-ω0-9]/g, "")).join("|"), "i"); out.push(...(await catFiles(cat, what, 30)).filter((f) => re.test(decodeURIComponent(f.src || "").normalize("NFD").replace(/[\u0300-\u036f]/g, ""))).slice(0, 15)); }
      if (out.length) break; }
    // εφεδρικό: η ομάδα υπάρχει αλλά δεν δηλώνει γήπεδο → αναζήτηση στο Commons «<όνομα ομάδας> stadium/arena», μόνο αρχεία με το όνομα της ομάδας στον τίτλο
    if (!out.length) for (const tr of tries.slice(0, 2)) { const ids = (await tr()).slice(0, 8); if (!ids.length) continue;
      const E = await WJ(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|sitelinks|labels|aliases&languages=el|en&ids=${ids.join("|")}`);
      const nrm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").toLowerCase(), tn = nrm(team);
      const SPORTY = sp === "bk" ? /basket|καλαθ|μπασκ/i : /football|soccer|ποδοσφ|F\.?C\.?/i;
      const club = ids.map((id) => E?.entities?.[id]).filter((e) => e && [e.labels?.el?.value, e.labels?.en?.value].some((l) => nrm(l).includes(tn)) && SPORTY.test([e.labels?.en?.value, e.labels?.el?.value].join(" ") + " " + JSON.stringify(e.claims?.P641 || "")) || (e && [e.labels?.el?.value, e.labels?.en?.value].some((l) => nrm(l).includes(tn)) && (e.claims?.P641 || []).some((c) => c.mainsnak?.datavalue?.value?.id === (sp === "bk" ? "Q5372" : "Q2736"))))
        .sort((a, b) => Object.keys(b.sitelinks || {}).length - Object.keys(a.sitelinks || {}).length)[0];
      const en = club?.labels?.en?.value; if (!en) continue;
      const tok = nrm(en).replace(/\b(fc|bc|bk|kk|sc|afc|cf|ac|club|football|basketball|b c|f c)\b/g, " ").split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
      if (!tok.length) continue; const re = new RegExp(tok.join("|"), "i");
      for (const q of [`${tok.join(" ")} ${sp === "bk" ? "arena" : "stadium"}`, `${tok.join(" ")} ${sp === "bk" ? "basketball" : "football"} match`]) {
        const R = await WJ(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=25&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1200`);
        out.push(...Object.values(R?.query?.pages || {}).filter((pp) => re.test(nrm(pp.title || "")) && GEN_OK[sp].test(pp.title || "") && !GEN_NO.test(pp.title || "")).map((pp) => fileInfo(pp.imageinfo?.[0], pp.title || "", "")).filter(Boolean)); }
      out = out.slice(0, 12); if (out.length) break; }
  } catch {}
  out = out.filter((v, i, a) => a.findIndex((x) => x.u === v.u) === i);
  IMGC[key] = out.length ? out : null; IMGC[key + ":t"] = NOW; return out;
}
// γενικοί αγωνιστικοί χώροι ανά άθλημα (από μακριά, από ψηλά, μέσα, ώρα αγώνα) — όποια κατηγορία δεν υπάρχει απλώς βγάζει 0
const GEN_Q = { fb: ["Greece football stadium", "Super League Greece stadium", "UEFA stadium aerial view", "European football stadium night", "football stadium stands fans Europe", "UEFA Champions League stadium match"],
  bk: ["EuroLeague arena", "Greece basketball arena interior", "basketball arena interior game", "indoor basketball arena crowd", "EuroBasket arena"] };
const GEN_OK = { fb: /stadium|stadion|stade|estadio|stadio|pitch|football|soccer|goal|γήπεδο|στάδιο/i, bk: /basketball|arena|court|hoop|hall|κλειστό|μπάσκετ/i };
const GEN_NO = /construction|high[ _]school|college|texas|tricycle|street|playground|school|alouettes|rugby|american football|gridiron|\bnfl\b|\bcfl\b|cricket|baseball|lacrosse|volleyball|handball|futsal|ncaa/i;
async function genPool(sp) { const key = `gen:${sp}`, c = IMGC[key]; if (Array.isArray(c) && c.length && NOW - (IMGC[key + ":t"] || 0) < 30 * 864e5) return c;
  let out = []; for (const q of GEN_Q[sp] || []) { const R = await WJ(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=25&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1200`);
    out.push(...Object.values(R?.query?.pages || {}).filter((p) => GEN_OK[sp].test(p.title || "") && !GEN_NO.test(p.title || "")).map((p) => fileInfo(p.imageinfo?.[0], p.title || "", "")).filter(Boolean).slice(0, 8)); }
  out = out.filter((v, i, a) => a.findIndex((x) => x.u === v.u) === i); IMGC[key] = out.length ? out : null; IMGC[key + ":t"] = NOW; return out; }
// διάλεξε: ποτέ φωτογραφία από τα 40 πιο πρόσφατα άρθρα· περίπου 1 στα 5 άρθρα ΧΩΡΙΣ φωτογραφία (μόνο τα χρώματά μας)
const recentImg = () => new Set(index.items.slice(0, 40).map((o) => o.img && o.img.u).filter(Boolean));
const hashN = (t) => [...String(t)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
async function pickImage(teams, sp, slug) {
  if (hashN(slug) % 5 === 0) return null; // κάποια άρθρα χωρίς εικόνα
  const used = recentImg(); let pool = [];
  for (const t of teams.slice(0, 2)) pool.push(...(await teamPool(t, sp)));
  let fresh = pool.filter((x) => !used.has(x.u));
  if (!fresh.length) fresh = (await genPool(sp)).filter((x) => !used.has(x.u));
  if (!fresh.length) return null;
  const pk = fresh[hashN(slug + NOW) % fresh.length]; used.add(pk.u); return pk; }
// ---------- 6) κύριο ----------
// 26/12 (ιδιοκτήτης): ΤΙΠΟΤΑ δεν βγαίνει κατευθείαν. Ροή:
//   «write» (κάθε 20′): νέο θέμα → ΠΡΟΧΕΙΡΟ στην ουρά (data/q). Αν το θέμα υπάρχει ήδη (στην ουρά ή δημοσιευμένο 48 ωρών) →
//            ΔΕΝ γράφεται δεύτερο άρθρο· οι νέες πηγές «δένονται» με το ίδιο θέμα (ένα θέμα = ένα άρθρο).
//   «review» (6 φορές τη μέρα): για κάθε πρόχειρο/θέμα με νέες πηγές → (ξανα)γράφεται με ΟΛΕΣ τις πηγές μαζί → 2ος έλεγχος
//            από «επιμελητή» (στοιχεία μόνο από τις πηγές, τίποτα σημαντικό να λείπει, φήμη = φήμη) + έλεγχος αριθμών/συνδέσμων →
//            μόνο τότε δημοσιεύεται (ή ενημερώνεται το ήδη δημοσιευμένο, με «Ενημέρωση»).
const MODE = process.env.MODE === "review" ? "review" : process.env.MODE === "img" ? "img" : "write";
const seen = rd("data/seen.json", {}), index = rd("data/index.json", { items: [] }), all = rd("data/all.json", { items: [] }), Q = rd("data/queue.json", { items: [] });
const FO_DAY = +(process.env.NEWS_FO_DAY || 6), foDay = (() => { const x = rd("data/fo.json", {}); return x.day === new Date(NOW).toISOString().slice(0, 10) ? x : { day: new Date(NOW).toISOString().slice(0, 10), n: 0 }; })();
const today = new Date(NOW).toISOString().slice(0, 10), doneToday = all.items.filter((o) => new Date(o.up).toISOString().slice(0, 10) === today).length;
const HASKEY = !!(process.env.NEWS_GEMINI_KEY || process.env.NEWS_GROQ_KEY);
const parse = (raw) => { try { return JSON.parse(String(raw).replace(/^```json|```$/g, "").trim()); } catch { return null; } };
const srcBlock = (S) => S.map((o) => `### ${o.src} (${o.lang === "en" ? "αγγλικά" : "ελληνικά"}${o.fan ? ", οπαδικό site" : ""}) — ${new Date(o.d).toISOString()}\nΤΙΤΛΟΣ: ${o.title}\nΚΕΙΜΕΝΟ: ${String(o.text || "").slice(0, 5000)}`).join("\n\n");
const ourData = (keys, teams) => keys.filter((k) => STD[k]).map((k) => { const R = table(k), bk = k.startsWith("bk_"); const mine = R.map((t, i) => ({ t, i })).filter(({ t }) => teams.some((x) => x.team === t.team));
  return mine.length ? `${LG[k][0]}: ` + mine.map(({ t, i }) => `${t.team} ${i + 1}η θέση (${t.p} αγώνες, ${bk ? `${t.w}-${t.l}` : `${t.pts} βαθμοί, ${t.w}-${t.d}-${t.l}, γκολ ${t.gf}-${t.ga}`})`).join(" · ") : ""; }).filter(Boolean).join("\n");
// ίδιο θέμα; (τίτλοι πηγών/άρθρου μοιάζουν, ή ίδια ομάδα + κοινές λέξεις)
// 26/12: πιο αυστηρό — ίδια ομάδα ΔΕΝ αρκεί (π.χ. «ΠΑΟΚ sold out» ≠ «ΠΑΟΚ: Ζίβκοβιτς»). Θέλει 2+ κοινές «ξεχωριστές» λέξεις
// (όχι ονόματα ομάδων/γενικές λέξεις) ή πολύ ίδιους τίτλους.
const GEN = new Set("μετα μετά μεσα μέσα αγωνα αγώνα αγωνας ομαδα ομάδα ομαδασ πρωταθλημα league super basket παικτησ παίκτης προπονητησ προπονητής νικη νίκη ηττα ήττα γηπεδο video βιντεο εικονεσ pic photos τελοσ τέλος σημερα αυριο ωρα ωρα πριν μετά ποτε πότε θελει θέλει ειναι είναι εχει έχει".split(" ").map(norm));
// 27/12: μετράνε ΜΟΝΟ ονόματα (λέξεις με κεφαλαίο: παίκτες, προπονητές, πόλεις) — όχι «Χωρίς», «κόντρα», «Βίντεο» κλπ.
const STOPW = new Set("χωρισ κοντρα μετα πριν μεσα πωσ γιατι οταν οπου ποιοσ ποια ποιο ολα ολοι ολεσ βιντεο video live τελικο τελικοσ σημερα αυριο χθεσ αγωνασ αγωνα ματσ ντερμπι νικη ηττα ισοπαλια ομαδα παικτησ προπονητησ μεταγραφη μεταγραφεσ ρεκορ γκολ σκορ δηλωσεισ δηλωση εκτακτο επισημο φημη ανακοινωση στον στην στο στουσ στισ στα απο για και του τησ των τον την".split(" "));
const dist = (s) => { const T = new Set(TEAMS.flatMap((t) => t.n.split(" "))); return new Set(String(s || "").split(/[^\p{L}\p{N}]+/u).filter((w) => /^\p{Lu}/u.test(w)).map(norm).filter((w) => w.length > 3 && !GEN.has(w) && !STOPW.has(w) && !T.has(w))); };
const sameTopic = (T, teamsA, x) => T.some((t) => likeTitle(t, x.title));
const topicOf = (x) => [...Q.items, ...index.items.filter((o) => NOW - (o.up || 0) < 48 * 36e5)].find((o) => sameTopic([o.t, (o.srcT || [])[0]].filter(Boolean), o.teams || [], x)); // μόνο με τον ΚΥΡΙΟ τίτλο του θέματος (όχι «αλυσίδα» από δεμένες πηγές)
// ✋ 26/12 (ιδιοκτήτης): ΚΑΝΕΝΑ άρθρο χωρίς έγκριση. Κάθε νέο θέμα (ή νέα στοιχεία σε δημοσιευμένο) πάει στο data/pending.json →
//   το site το στέλνει στο Telegram με ✅/❌ → η απάντηση γυρνάει από το /.netlify/functions/news-approvals. Ό,τι δεν εγκριθεί ΔΕΝ βγαίνει.
//   Απορριφθέν θέμα: αν ξαναβγεί με νέα στοιχεία, ρωτάμε ΜΙΑ φορά ακόμα («είχες πει όχι»)· μετά τίποτα.
const hid = (t) => [...String(t)].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36);
const REJ = rd("data/rejected.json", { items: [] }); REJ.items = REJ.items.filter((o) => NOW - (o.at || 0) < 14 * 864e5);
let APPR = { ok: {}, no: {} }, APPR_OK = false;
try { const r = await fetch(SITE + "/.netlify/functions/news-approvals?t=" + Math.floor(NOW / 6e4), { headers: UA, signal: AbortSignal.timeout(15000) }); if (r.ok) { APPR = await r.json(); APPR_OK = true; } } catch {}
const cleanU = (u) => String(u || "").replace(/[?&](utm_[a-z]+|fbclid|gclid)=[^&#]*/gi, "").replace(/[?&]$/, "").replace(/\?&/, "?");
const cleanQ = () => { for (const q of Q.items) { if ((q._s || []).length > 1) { const main = q.t; q._s = q._s.filter((o, i) => i === 0 || likeTitle(main, o.title)); q.srcT = q._s.map((o) => o.title); } for (const o of q._s || []) o.url = cleanU(o.url); } }; // καλείται ΜΕΤΑ το siteData (ονόματα ομάδων εκτός)
Q.items = Q.items.filter((q) => !(q.failed && NOW - q.failed > 3 * 864e5)); // 1/1: εγκεκριμένο που απέτυχε 3 φορές: φαίνεται 3 μέρες στο email και μετά φεύγει
for (const q of Q.items) { if (!q.id) q.id = hid((q.slug || q.t) + "|" + (q.at || NOW)); if (APPR.ok && APPR.ok[q.id]) q.ap = "ok"; else if (APPR.no && APPR.no[q.id]) q.ap = "no"; }
{ const ok = Object.keys(APPR.ok || {}), no = Object.keys(APPR.no || {}), ids = new Set(Q.items.map((q) => q.id)); console.log(`✋ εγκρίσεις: διαβάστηκαν ${APPR_OK ? "ναι" : "ΟΧΙ"} · ✅ ${ok.length} (στην ουρά ${ok.filter((i) => ids.has(i)).length}) · ❌ ${no.length} · νεότερα ✅: ${ok.sort((a, b) => APPR.ok[b] - APPR.ok[a]).slice(0, 5).map((i) => i + (ids.has(i) ? "" : "(εκτός ουράς)")).join(", ")}`); } // 27/12: για να φαίνεται αμέσως αν ένα ✅ δεν έφτασε
for (const q of [...Q.items]) if (q.ap === "no") { // ❌ απορρίφθηκε
  if (!q.upd) REJ.items.push({ t: q.t, srcT: (q.srcT || []).slice(0, 3), teams: q.teams || [], at: NOW, again: q.rej ? 1 : 0 });
  Q.items.splice(Q.items.indexOf(q), 1); REP.skipped.push({ t: q.t, why: "❌ ο ιδιοκτήτης δεν το ήθελε" }); }
for (const q of [...Q.items]) if (!q.ap && !q.upd && NOW - (q.at || NOW) > 24 * 36e5) { Q.items.splice(Q.items.indexOf(q), 1); REP.skipped.push({ t: q.t, why: "⌛ 24 ώρες χωρίς απάντηση — παλιό πια" }); } // 27/12
const rejOf = (x) => REJ.items.find((o) => sameTopic([o.t, (o.srcT || [])[0]].filter(Boolean), o.teams || [], x));

if (MODE === "write") {
  await siteData(); cleanQ();
  const items = (await Promise.all(rd("sources.json", []).map(feed))).flat(), clusters = pick(items, seen); REP.picked = clusters.length; let n = 0;
  for (const c of clusters) {
    const T = topicOf(c[0]) || c.slice(1).map(topicOf).find(Boolean);
    if (T) { // 🔗 ίδιο θέμα: δένουμε τις νέες πηγές με το υπάρχον — ΟΧΙ δεύτερο άρθρο
      const known = new Set((T.src || []).map((s) => s.u).concat((T._s || []).map((s) => s.url)));
      const add = c.filter((o) => !known.has(o.url)); for (const o of c) seen[o.url] = NOW;
      if (add.length) { const q = T._s ? T : (Q.items.find((x) => x.slug === T.slug) || (Q.items.push({ id: hid(T.slug + "|" + NOW), slug: T.slug, upd: 1, t: T.t, teams: T.teams || [], keys: T.keys || [], srcT: T.srcT || [], src: T.src || [], _s: [], at: NOW }), Q.items[Q.items.length - 1]));
        q._s = [...(q._s || []), ...add.map((o) => ({ src: o.src, lang: o.lang, fan: o.fan, title: o.title, url: o.url, d: o.d, text: o.text.slice(0, 5000) }))].slice(-8); q.srcT = [...(q.srcT || []), ...add.map((o) => o.title)].slice(-8); q.more = 1;
        REP.skipped.push({ t: c[0].title, why: `δέθηκε με το θέμα «${T.t}» (+${add.length} πηγές)` }); }
      continue; }
    const R0 = rejOf(c[0]); if (R0) { for (const o of c) seen[o.url] = NOW; if (R0.again) { REP.skipped.push({ t: c[0].title, why: "απορρίφθηκε 2 φορές από τον ιδιοκτήτη" }); continue; } R0.again = 1; R0.ask = 1; }
    if (c.fo && foDay.n >= FO_DAY) { REP.skipped.push({ t: c[0].title, why: `όριο ${FO_DAY} διεθνών θεμάτων τη μέρα` }); continue; }
    if (n >= MAX_RUN || doneToday + Q.items.filter((x) => !x.upd && x.ap === "ok").length >= MAX_DAY) continue; // όριο: δημοσιευμένα + εγκεκριμένα (όχι όσα περιμένουν απάντηση)
    if (!HASKEY) break;
    const teams = [...new Map(c.flatMap((o) => o.teams).map((t) => [t.k + t.team, t])).values()].slice(0, 4), keys = [...new Set(c.flatMap((o) => o.keys))].slice(0, 3);
    for (const o of c) seen[o.url] = NOW;
    if (c.fo) { foDay.n++; wr("data/fo.json", foDay); } // διεθνές θέμα (μόνο ξένες πηγές, διασταυρωμένο)
    Q.items.push({ id: hid(c[0].title + "|" + NOW), ...(R0 ? { rej: 1 } : {}), ...(c.fo ? { fo: 1 } : {}), slug: "", t: c[0].title, teams: teams.map((t) => t.team), tk: teams, keys, srcT: c.map((o) => o.title).slice(0, 8), _s: c.map((o) => ({ src: o.src, lang: o.lang, fan: o.fan, title: o.title, url: o.url, d: o.d, text: o.text.slice(0, 5000) })), at: NOW, more: 1 });
    REP.written.push({ slug: "(στην ουρά για έλεγχο)", t: c[0].title, src: c.map((o) => o.src).join(", ") }); n++;
  }
}

const REVIEW = `Είσαι ο ΕΠΙΜΕΛΗΤΗΣ της «Μάθε Μπαλίτσα». Σου δίνω ΠΗΓΕΣ, ΔΕΔΟΜΕΝΑ ΜΑΣ και ένα ΑΡΘΡΟ (JSON). Έλεγξε αυστηρά:
1. Κάθε στοιχείο του άρθρου (αριθμοί, ονόματα, ημερομηνίες, δηλώσεις, ποιος/πού/πότε) υπάρχει στις ΠΗΓΕΣ ή στα ΔΕΔΟΜΕΝΑ ΜΑΣ;
2. Λείπει κάτι ΣΗΜΑΝΤΙΚΟ που λένε οι πηγές;  3. Φήμη γραμμένη σαν τετελεσμένο;  4. Αντιγραμμένες φράσεις από τις πηγές;  4β. Δικά μας συμπεράσματα/εκτιμήσεις/σχόλια που ΔΕΝ λένε οι πηγές (βγάλ' τα);
5. Λάθη ελληνικών, διαφορετική ορθογραφία του ίδιου ονόματος, σύνδεσμοι σε αφύσικες φράσεις;
6. Το άρθρο μιλάει για ΕΝΑ θέμα; Αν ανακατεύει άλλο γεγονός (από πηγή άσχετη με το κύριο θέμα), βγάλ' το.
Αν όλα σωστά: {"ok":true}. Αλλιώς: {"ok":false,"problems":["…"],"fixed":{ΟΛΟΚΛΗΡΟ το διορθωμένο άρθρο στο ίδιο σχήμα: ΠΑΝΤΑ t, x, body, tag — ποτέ κενά}}. Διορθώνεις, ΔΕΝ πετάς το άρθρο. ΜΟΝΟ JSON.`;
let pub = 0, upd = 0;
// 27/12: ένας γύρος την ώρα (08:00–23:00) που ΚΑΙ μαζεύει ΚΑΙ γράφει τα εγκεκριμένα (έως 5 ανά γύρο)
if ((MODE === "review" || (MODE === "write" && Q.items.some((x) => x.ap === "ok"))) && HASKEY) {
  if (MODE === "review") { await siteData(); cleanQ(); }
  for (const q of [...Q.items]) {
    if (q.ap !== "ok") continue; // ✋ μόνο ό,τι ενέκρινε ο ιδιοκτήτης
    if (q.failed) continue; // 3 αποτυχίες → περιμένει (φαίνεται στο email), δεν ξανακαίει κειμενογράφους
    if (pub + upd >= (MODE === "review" ? 8 : 5)) break; // λίγα ανά έλεγχο (όρια δωρεάν κειμενογράφου)
    const S = q._s || [], old = q.upd ? rd(`data/a/${q.slug}.json`, null) : null;
    const tk = q.tk || TEAMS.filter((t) => (q.teams || []).includes(t.team)), keys = q.keys || [], allowed = allowedLinks(keys, tk), our = ourData(keys, tk);
    const srcText = (old ? `### ΤΟ ΗΔΗ ΔΗΜΟΣΙΕΥΜΕΝΟ ΑΡΘΡΟ ΜΑΣ (κράτα ό,τι ισχύει, πρόσθεσε τα νέα)\n${old.t}\n${old.x}\n${(old.body || []).join("\n")}\n\n` : "") + srcBlock(S);
    const raw = await ai(`${RULES}\n\nΠΗΓΕΣ:\n${srcText}\n\nΔΕΔΟΜΕΝΑ ΜΑΣ (από το mathebalitsa.gr):\n${our || "(κανένα)"}\n\nΣΥΝΔΕΣΜΟΙ (μόνο αυτοί):\n${allowed.map((l) => `${l.h} = ${l.n}`).join("\n")}`);
    if (!raw) { REP.errors.push("κειμενογράφος: δεν απάντησε — ξανά στον επόμενο έλεγχο"); break; }
    let A = parse(raw); const drop = (why) => { REP.skipped.push({ t: q.t, why }); if (!q.upd && q.ap === "ok") { q.tries = (q.tries || 0) + 1; if (q.tries >= 3) { q.failed = NOW; q.failWhy = String(why).slice(0, 160); } return; } /* 1/1: εγκεκριμένο → ΔΕΝ σβήνεται, ξαναδοκιμή στον επόμενο γύρο */ if (!q.upd) Q.items.splice(Q.items.indexOf(q), 1); else { q._s = []; q.more = 0; } };
    if (!A) { drop("μη έγκυρη απάντηση"); continue; } if (A.skip) { drop("ευαίσθητο/εκτός θέματος"); continue; }
    if (old) A.slug = old.slug;
    let why = check(A, srcText, our, allowed);
    // 2ος έλεγχος: επιμελητής
    const rv = parse(await ai(`${REVIEW}\n\nΠΗΓΕΣ:\n${srcText}\n\nΔΕΔΟΜΕΝΑ ΜΑΣ:\n${our || "(κανένα)"}\n\nΣΥΝΔΕΣΜΟΙ (μόνο αυτοί):\n${allowed.map((l) => l.h).join("\n")}\n\nΑΡΘΡΟ:\n${JSON.stringify({ t: A.t, x: A.x, body: A.body, tag: A.tag })}`));
    if (!rv) { REP.errors.push("επιμελητής: δεν απάντησε — ξανά στον επόμενο έλεγχο"); break; }
    // 1/1: ό,τι λείπει από τη διόρθωση του επιμελητή (π.χ. εισαγωγή) μένει από το αρχικό άρθρο
    if (!rv.ok) { if (rv.fixed && rv.fixed.t && Array.isArray(rv.fixed.body)) { A = { ...A, ...Object.fromEntries(Object.entries(rv.fixed).filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && !v.length))), slug: A.slug }; why = check(A, srcText, our, allowed); REP.skipped.push({ t: q.t, why: "ο επιμελητής διόρθωσε: " + (rv.problems || []).slice(0, 2).join(" · ") }); } else why.push("ο επιμελητής βρήκε: " + (rv.problems || []).slice(0, 2).join(" · ")); }
    if (why.length) { drop(why.slice(0, 3).join(" · ")); continue; }
    let slug = old ? old.slug : A.slug.slice(0, 90).replace(/-+$/, ""); if (!old && fs.existsSync(`data/a/${slug}.json`)) slug += "-" + String(NOW).slice(-5);
    const srcAll = [...(old ? old.src : []), ...S.map((o) => ({ n: o.src, u: o.url }))].filter((v, i, a) => a.findIndex((x) => x.u === v.u) === i);
    const inT = (t) => (A.t + " " + (A.kw || []).join(" ")).includes(t);
    // 1/1 (email «πηγές από άλλο άθλημα»): αν ΟΛΕΣ οι πηγές λένε στη διεύθυνσή τους το άθλημα, αυτό νικάει την ετικέτα του κειμενογράφου
    { const us = srcAll.map((x) => String(x.u || "").toLowerCase()), FB = /\/(football|podosfairo|soccer|superleague|premier-league)\b/, BK = /\/(basket|basketball|mpasket|nba|euroleague)\b/;
      if (us.length && us.every((u) => FB.test(u) && !BK.test(u))) A.sp = "fb"; else if (us.length && us.every((u) => BK.test(u) && !FB.test(u))) A.sp = "bk"; }
    let img = old ? old.img || null : await pickImage((q.teams || []).filter(inT), A.sp === "bk" ? "bk" : "fb", slug);
    const plainMd = (v) => (v == null ? v : String(v).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")); A.x = plainMd(A.x); A.xe = plainMd(A.xe); A.t = plainMd(A.t); A.te = plainMd(A.te); // 2/1: η εισαγωγή/τίτλος είναι σκέτο κείμενο (οι σύνδεσμοι μόνο στο σώμα)
    const art = { slug, ...(img ? { img } : {}), sp: A.sp === "bk" ? "bk" : "fb", tag: A.tag || "gen", t: A.t, te: A.te, x: A.x, xe: A.xe, body: A.body, bodyEn: A.bodyEn, kw: (A.kw || []).slice(0, 6),
      ...(A.sc ? { sc: A.sc, h: A.h, a: A.a } : {}), lk: (A.lk || []).filter((l) => allowed.some((x) => x.h === l.h)).slice(0, 3), src: srcAll, srcT: [...(q.srcT || [])].slice(-8), teams: q.teams || [], keys, lg: keys[0] && LG[keys[0]] ? LG[keys[0]][0].replace(/ (Ανατολή|Δύση)$/, "").replace("NBA", "NBA") : (A.sp === "bk" ? "Basket League" : ""),
      d: Math.max(...S.map((o) => o.d), old ? old.d : 0), up: old ? old.up : NOW, ...(old ? { mod: NOW } : {}), pr: srcAll.length, checked: NOW };
    wr(`data/a/${slug}.json`, art);
    index.items = [{ ...art, body: undefined, bodyEn: undefined }, ...index.items.filter((o) => o.slug !== slug)].slice(0, 60);
    all.items = [{ slug, t: art.t, up: art.up, ...(art.mod ? { mod: art.mod } : {}) }, ...all.items.filter((o) => o.slug !== slug)];
    Q.items.splice(Q.items.indexOf(q), 1); REP.written.push({ slug, t: art.t + (old ? " (ενημέρωση)" : ""), src: srcAll.map((s) => s.n).join(", ") }); old ? upd++ : pub++;
  }
}
if (process.env.MODE === "img") { await siteData(); for (const k of Object.keys(IMGC)) delete IMGC[k]; // χειροκίνητο, με φρέσκια αναζήτηση: ξαναδιαλέγει εικόνες για όλα τα άρθρα της λίστας, με εναλλαγές
  for (const it of index.items) { delete it.img; }
  for (const it of [...index.items].reverse()) { const A = rd(`data/a/${it.slug}.json`, null); if (!A) continue; delete A.img;
    const inT = (t) => (A.t + " " + (A.kw || []).join(" ")).includes(t); let tm = (A.teams && A.teams.length ? A.teams : TEAMS.map((t) => t.team)).filter(inT);
    const img = await pickImage(tm, A.sp === "bk" ? "bk" : "fb", A.slug);
    console.log("🖼", A.slug, "←", tm.slice(0, 2).join(", ") || "(γενική)", "→", img ? `${img.what || "γενική"} · ${img.by} · ${img.lic} · ${decodeURIComponent(img.u.split("/").pop().split("?")[0])}` : "χωρίς εικόνα");
    if (img) { A.img = img; it.img = img; } wr(`data/a/${A.slug}.json`, A); }
  for (const sp of ["fb", "bk"]) { const g = await genPool(sp); console.log("γενικές φωτογραφίες", sp, g.length, g.slice(0, 12).map((x) => decodeURIComponent(x.u.split("/").pop().split("?")[0])).join(" | ")); }
  for (const k of Object.keys(IMGC).filter((k) => /^v2:(fb|bk):/.test(k) && Array.isArray(IMGC[k]))) console.log("ομάδα", k, IMGC[k].length, IMGC[k].slice(0, 6).map((x) => decodeURIComponent(x.u.split("/").pop().split("?")[0])).join(" | ")); }
if (process.env.MODE === "teams") { await siteData(); for (const k of Object.keys(IMGC)) if (IMGC[k] === null) { delete IMGC[k]; delete IMGC[k + ":t"]; } const rep = { at: NOW, ok: [], none: [] }, seenT = new Set(); // 📸 φωτογραφίες για ΟΛΕΣ τις ομάδες μας (κρυφή μνήμη 30 ημερών)
  for (const t of TEAMS) { const sp = t.k.startsWith("bk_") ? "bk" : "fb", key = `v2:${sp}:${t.team}`; if (seenT.has(key)) continue; seenT.add(key);
    const pool = await teamPool(t.team, sp); (pool.length ? rep.ok : rep.none).push(`${t.team} (${LG[t.k] ? LG[t.k][0] : t.k}) ${pool.length || ""}`.trim());
    await new Promise((r) => setTimeout(r, 600)); }
  rep.wikimedia = WST; wr("data/img-report.json", rep); console.log("Wikimedia απαντήσεις:", JSON.stringify(WST)); console.log(`📸 ομάδες με φωτογραφίες: ${rep.ok.length} · χωρίς: ${rep.none.length}`); console.log("ΧΩΡΙΣ:", rep.none.join(" | ")); }
Q.items = Q.items.filter((q) => NOW - (q.at || NOW) < 36 * 36e5); // πρόχειρα πάνω από 36 ώρες: παλιά είδηση, φεύγουν
for (const [u, t] of Object.entries(seen)) if (NOW - t > 7 * 864e5) delete seen[u];
// 📣 26/12: για κάθε δημοσιευμένο άρθρο, έτοιμο υλικό για το social bot: εικόνες (κάθετη 1080x1350, τετράγωνη 1080x1080, οριζόντια 1200x630),
//    μικρό κείμενο και ΠΑΝΤΑ λινκ στο άρθρο της εφημερίδας μας. Το Social Studio το διαβάζει από εδώ (δεν αλλάζουμε τα αρχεία του).
const OG = (sl, f) => `${SITE}/.netlify/functions/og-image?news=${sl}&f=${f}`, TAGH = (t) => "#" + String(t).replace(/[^A-Za-zΑ-Ωα-ωΆ-ώ0-9]/g, "");
{ let fixN = 0; for (const it of index.items) { if (fixN >= 3) break; if (!(it.img && NOPE_LATE(it.img))) continue; const A = rd(`data/a/${it.slug}.json`, null); if (!A) continue; fixN++;
    const inT = (t) => (A.t + " " + (A.kw || []).join(" ")).includes(t); const tm = (A.teams && A.teams.length ? A.teams : TEAMS.map((t) => t.team)).filter(inT);
    delete A.img; delete it.img; const img = await pickImage(tm, A.sp === "bk" ? "bk" : "fb", A.slug); if (img && !NOPE_LATE(img)) { A.img = img; it.img = img; } { const ai = (all.items || []).find((o) => o.slug === it.slug); if (ai) { delete ai.img; if (A.img) ai.img = A.img; } }
    console.log("🖼 αλλαγή οπαδικής εικόνας:", A.slug, "→", img ? decodeURIComponent(img.u.split("/").pop().split("?")[0]) : "χωρίς εικόνα"); wr(`data/a/${A.slug}.json`, A); } }
const social = index.items.slice(0, 40).map((o) => ({ slug: o.slug, up: o.up, mod: o.mod || null, sp: o.sp, tag: o.tag,
  link: `${SITE}/eidiseis/${o.slug}`, img: { pt: OG(o.slug, "pt"), sq: OG(o.slug, "sq"), og: OG(o.slug, "og") },
  text: `${o.t}\n\n${String(o.x || "").slice(0, 180).replace(/\s+\S*$/, "")}${String(o.x || "").length > 180 ? "…" : ""}\n\n👉 Όλο το άρθρο: ${SITE}/eidiseis/${o.slug}\n${[...new Set((o.teams || []).slice(0, 3).map(TAGH))].join(" ")} #ΜάθεΜπαλίτσα`.trim(),
  textEn: `${o.te || o.t}\n\n👉 ${SITE}/en/news/${o.slug}`, credit: o.img ? `Φωτ.: ${o.img.by} / Wikimedia (${o.img.lic})` : "" }));
wr("data/social.json", { at: NOW, items: social });
index.at = NOW; all.at = NOW; Q.at = NOW;
// 🏷 26/12: ο τίτλος που φαίνεται ΣΤΗ ΣΕΛΙΔΑ της πηγής (og:title) — η ροή RSS μερικές φορές έχει άλλον/παλιό τίτλο
const pageTitle = async (u) => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) }); if (!r.ok) return ""; const h = (await r.text()).slice(0, 200000);
  // πρώτα ο τίτλος που ΒΛΕΠΕΙ ο αναγνώστης (H1 του άρθρου, ≥20 χαρακτήρες)· αλλιώς ο og:title
  const h1 = [...h.matchAll(/<h1[^>]*>([\s\S]{8,400}?)<\/h1>/gi)].map((x) => x[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).find((t) => t.length >= 20);
  const m = h1 ? [0, h1] : (h.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{8,200})["']/i) || h.match(/<meta[^>]+content=["']([^"']{8,200})["'][^>]+property=["']og:title["']/i));
  const dec = (t) => t.replace(/&#(\d+);/g, (x, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (x, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&apos;/g, "'").replace(/&nbsp;/g, " ");
  return m ? dec(m[1].replace(/<[^>]+>/g, "")).replace(/\s+\|\s+[^|]{2,40}$/, "").replace(/\s+/g, " ").trim() : ""; } catch { return ""; } }; // μόνο « | Όνομα site» κόβεται στο τέλος
for (const q of Q.items) if (!q.ap && !q.upd && (q.pt || 0) < 3 && (q._s || [])[0]) { const t = await pageTitle(q._s[0].url); q.pt = 3; if (t && t.length >= 12) { q.t = t; q._s[0].title = t; q.srcT = [t, ...(q.srcT || []).slice(1)]; } }
// ✋ αναμονή έγκρισης: ό,τι δεν έχει απαντηθεί ακόμα (το site το στέλνει στο Telegram)
wr("data/pending.json", { at: NOW, apprOk: APPR_OK, items: Q.items.filter((q) => !q.ap && (q._s || []).length).map((q) => ({ id: q.id, kind: q.upd ? "upd" : q.rej ? "rej" : "new", t: q.t, slug: q.slug || "",
  src: [...new Set((q._s || []).map((o) => o.src))].slice(0, 6), urls: (q._s || []).slice(0, 3).map((o) => o.url), at: q.at || NOW })) });
wr("data/rejected.json", REJ);
wr("data/img-cache.json", IMGC); wr("data/seen.json", seen); wr("data/index.json", index); wr("data/all.json", all); wr("data/queue.json", Q);
const hist = rd("data/report.json", { runs: [] }); REP.mode = MODE; REP.queue = Q.items.length; hist.last = REP; if (MODE === "review" || pub + upd) hist.lastReview = { at: NOW, pub, upd, q: Q.items.length };
hist.runs = [{ at: NOW, m: MODE, w: REP.written.length, s: REP.skipped.length, e: REP.errors.length }, ...(hist.runs || [])].slice(0, 100); wr("data/report.json", hist);
console.log(`📰 ${MODE === "review" ? "ΕΛΕΓΧΟΣ" : "ΣΥΛΛΟΓΗ"} · πηγές: ${Object.entries(REP.feeds).map(([k, v]) => k + " " + v).join(" · ") || "-"}`);
console.log(`📰 θέματα: ${REP.picked} · ${MODE === "review" ? `δημοσιεύτηκαν ${pub} · ενημερώθηκαν ${upd}` : `νέα πρόχειρα ${REP.written.length}`} · στην ουρά ${Q.items.length} · σήμερα δημοσιευμένα ${doneToday + pub}/${MAX_DAY}`);
for (const w of REP.written) console.log("✅", w.t, "←", w.src);
for (const s of REP.skipped) console.log("⏭", s.t, "—", s.why);
for (const e of REP.errors) console.log("⚠", e);
if (!HASKEY) console.log("⚠ δεν υπάρχει κλειδί κειμενογράφου (NEWS_GEMINI_KEY ή NEWS_GROQ_KEY)");
