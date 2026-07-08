/* ============================================================================
   CivicPulse AI — Client-side NLP engine
   -----------------------------------------------------------------------------
   NOTE ON "AI": This is a static, browser-only prototype. There is no backend
   or LLM API. Language detection, translation and field extraction are done
   with curated heuristics + a Hindi/Hinglish -> English dictionary so the demo
   works fully offline. In production these steps would be served by a real
   translation/NLP API (e.g. Google Cloud Translation + an intent model).
============================================================================ */
window.CP = window.CP || {};
CP.NLP = (function () {

  // ---- Hindi (Devanagari) + Hinglish -> English lexicon -------------------
  const LEXICON = [
    { hi: ["पानी","जल"], hing: ["paani","pani","jal"], en: "water" },
    { hi: ["सप्लाई","आपूर्ति"], hing: ["supply","aapurti"], en: "supply" },
    { hi: ["नल"], hing: ["nal"], en: "tap" },
    { hi: ["टंकी"], hing: ["tanki"], en: "tank" },
    { hi: ["नहीं आ रहा","नहीं आया","नहीं आ रही"], hing: ["nahi aa raha","nahi aaya"], en: "not coming" },
    { hi: ["गंदा","दूषित"], hing: ["ganda","dushit"], en: "dirty / contaminated" },
    { hi: ["कचरा","कूड़ा","गंदगी"], hing: ["kachra","kooda","kuda","gandagi"], en: "garbage" },
    { hi: ["सफाई"], hing: ["safai"], en: "cleaning / sanitation" },
    { hi: ["नहीं उठाया","नहीं उठ रहा"], hing: ["nahi uthaya","utha nahi"], en: "not collected" },
    { hi: ["नाली","नाला"], hing: ["naali","nali","nala"], en: "drain" },
    { hi: ["सीवर","गटर","मैनहोल"], hing: ["sewer","gutter","manhole"], en: "sewer / manhole" },
    { hi: ["ओवरफ्लो","भर गया","बह रहा"], hing: ["overflow","bhar gaya","bah raha"], en: "overflow" },
    { hi: ["बिजली"], hing: ["bijli","bijlee"], en: "electricity" },
    { hi: ["लाइट","बत्ती","स्ट्रीट लाइट"], hing: ["light","batti","street light","streetlight"], en: "light" },
    { hi: ["खंभा","पोल"], hing: ["khamba","pole"], en: "pole" },
    { hi: ["खराब","बंद","काम नहीं कर रही","काम नहीं कर रहा"], hing: ["kharab","band","kaam nahi"], en: "not working / broken" },
    { hi: ["सड़क","रोड"], hing: ["sadak","sadk","road"], en: "road" },
    { hi: ["गड्ढा","गड्ढे"], hing: ["gaddha","gaddhe","pothole"], en: "pothole" },
    { hi: ["फुटपाथ"], hing: ["footpath"], en: "footpath" },
    { hi: ["खतरा","खतरनाक","असुरक्षित"], hing: ["khatra","khatarnak","asurakshit"], en: "danger / unsafe" },
    { hi: ["दुर्घटना","एक्सीडेंट"], hing: ["durghatna","accident"], en: "accident" },
    { hi: ["स्कूल","विद्यालय"], hing: ["school","vidyalaya"], en: "school" },
    { hi: ["दिन","दिनों","हफ्ते","हफ्ता","सप्ताह"], hing: ["din","dino","dinon","hafte","hafta","week"], en: "days/week" },
    { hi: ["से"], hing: [], en: "since" },
    { hi: ["तुरंत","जल्दी","इमरजेंसी","आपातकाल"], hing: ["turant","jaldi","emergency","urgent"], en: "urgent / immediately" },
    { hi: ["परेशान","परेशानी","समस्या","शिकायत","दिक्कत"], hing: ["pareshan","pareshani","samasya","shikayat","dikkat"], en: "problem / complaint" },
    { hi: ["पास","नजदीक","के पास"], hing: ["paas","pass","najdeek","nazdeek"], en: "near" },
    { hi: ["वार्ड"], hing: ["ward"], en: "ward" },
    { hi: ["इलाका","क्षेत्र","एरिया","कॉलोनी","नगर"], hing: ["ilaka","kshetra","area","colony","nagar"], en: "area" },
    { hi: ["और"], hing: ["aur"], en: "and" },
    { hi: ["है","हैं","रहा है","गया है"], hing: ["hai","hain"], en: "is" },
    { hi: ["मेरे","हमारे","मेरा","हमारा"], hing: ["mere","hamare","mera","hamara"], en: "our/my" },
    { hi: ["घर"], hing: ["ghar"], en: "house" },
    { hi: ["कृपया"], hing: ["kripya","please"], en: "please" },
  ];

  const HI_WORD_MAP = {
    "पानी":"water","जल":"water","की":"of","सप्लाई":"supply","आपूर्ति":"supply","नहीं":"not",
    "आ":"coming","रहा":"","रही":"","रहे":"","आया":"came","आई":"","पिछले":"last","दिन":"days",
    "दिनों":"days","से":"since","हफ्ते":"week","हफ्ता":"week","सप्ताह":"week","कचरा":"garbage",
    "कूड़ा":"garbage","गंदगी":"filth","सफाई":"cleaning","उठाया":"collected","नाली":"drain","नाला":"drain",
    "सीवर":"sewer","गटर":"gutter","बिजली":"electricity","लाइट":"light","बत्ती":"light","खंभा":"pole",
    "खराब":"broken","बंद":"off","काम":"work","सड़क":"road","रोड":"road","गड्ढा":"pothole","गड्ढे":"potholes",
    "फुटपाथ":"footpath","खतरा":"danger","खतरनाक":"dangerous","असुरक्षित":"unsafe","दुर्घटना":"accident",
    "स्कूल":"school","विद्यालय":"school","तुरंत":"immediately","जल्दी":"quickly","परेशान":"troubled",
    "परेशानी":"trouble","समस्या":"problem","शिकायत":"complaint","दिक्कत":"issue","पास":"near","नजदीक":"near",
    "के":"","वार्ड":"ward","इलाके":"area","इलाका":"area","क्षेत्र":"area","एरिया":"area","कॉलोनी":"colony",
    "नगर":"nagar","और":"and","है":"is","हैं":"are","गया":"has","मेरे":"our","हमारे":"our","मेरा":"my",
    "हमारा":"our","घर":"house","कृपया":"please","को":"","में":"in","पर":"on","हो":"","गई":"","टंकी":"tank",
    "नल":"tap","ओवरफ्लो":"overflow","भर":"filled","बह":"flowing","गंदा":"dirty","दूषित":"contaminated",
  };

  const HING_WORD_MAP = {
    "paani":"water","pani":"water","jal":"water","supply":"supply","nahi":"not","aa":"coming",
    "raha":"","rahi":"","aaya":"came","din":"days","dino":"days","dinon":"days","se":"since",
    "hafte":"week","hafta":"week","kachra":"garbage","kooda":"garbage","kuda":"garbage","gandagi":"filth",
    "safai":"cleaning","naali":"drain","nali":"drain","nala":"drain","sewer":"sewer","gutter":"gutter",
    "manhole":"manhole","bijli":"electricity","bijlee":"electricity","light":"light","batti":"light",
    "khamba":"pole","kharab":"broken","band":"off","kaam":"work","sadak":"road","sadk":"road","road":"road",
    "gaddha":"pothole","gaddhe":"potholes","pothole":"pothole","footpath":"footpath","khatra":"danger",
    "khatarnak":"dangerous","durghatna":"accident","accident":"accident","school":"school","turant":"immediately",
    "jaldi":"quickly","pareshan":"troubled","samasya":"problem","shikayat":"complaint","dikkat":"issue",
    "paas":"near","pass":"near","najdeek":"near","ward":"ward","ilaka":"area","area":"area","colony":"colony",
    "nagar":"nagar","aur":"and","hai":"is","hain":"are","mere":"our","hamare":"our","mera":"my","ghar":"house",
    "kripya":"please","tanki":"tank","nal":"tap","overflow":"overflow","ganda":"dirty","dushit":"contaminated",
  };

  function detectLanguage(text) {
    if (!text || !text.trim()) return { lang: "English", code: "en", confidence: 0 };
    const devanagari = (text.match(/[\u0900-\u097F]/g) || []).length;
    const latin = (text.match(/[A-Za-z]/g) || []).length;
    const total = devanagari + latin || 1;
    const devRatio = devanagari / total;

    if (devanagari > 0 && latin > 0 && devRatio > 0.15 && devRatio < 0.85) {
      return { lang: "Hinglish", code: "hi-Latn", confidence: 0.8 };
    }
    if (devRatio >= 0.4) {
      return { lang: "Hindi", code: "hi", confidence: Math.min(0.98, 0.6 + devRatio) };
    }

    const HING_ONLY = ["paani","pani","jal","nahi","aa","raha","rahi","aaya","din","dino","dinon",
      "se","hafte","hafta","kachra","kooda","kuda","gandagi","safai","naali","nali","nala","bijli",
      "bijlee","batti","khamba","kharab","band","kaam","sadak","sadk","gaddha","gaddhe","khatra",
      "khatarnak","durghatna","turant","jaldi","pareshan","samasya","shikayat","dikkat","paas",
      "pass","najdeek","ilaka","nagar","aur","hai","hain","mere","hamare","mera","ghar","kripya",
      "tanki","nal","ganda","dushit","mein","hua","hui","kar","rahe","nahin"];
    const lower = text.toLowerCase();
    let hits = 0;
    HING_ONLY.forEach((w) => {
      const m = lower.match(new RegExp("\\b" + w + "\\b", "g"));
      if (m) hits += m.length;
    });
    const words = lower.split(/\s+/).filter(Boolean).length || 1;
    const ratio = hits / words;
    if (hits >= 2 || ratio >= 0.25) return { lang: "Hinglish", code: "hi-Latn", confidence: Math.min(0.9, 0.5 + ratio) };
    return { lang: "English", code: "en", confidence: 0.95 };
  }

  function translateToEnglish(text, detected) {
    if (!text) return "";
    if (detected.lang === "English") return text;

    if (detected.lang === "Hindi") {
      const out = text.split(/\s+/).map((tok) => {
        const clean = tok.replace(/[।,.?!]/g, "");
        if (HI_WORD_MAP[clean] !== undefined) return HI_WORD_MAP[clean];
        if (/^[०-९\d]+$/.test(clean)) return convertDevanagariDigits(clean);
        return clean;
      }).filter((w) => w !== "").join(" ");
      return cleanup(out);
    }

    const out = text.split(/\s+/).map((tok) => {
      const clean = tok.toLowerCase().replace(/[।,.?!]/g, "");
      if (HING_WORD_MAP[clean] !== undefined) {
        return HING_WORD_MAP[clean] === "" ? "" : HING_WORD_MAP[clean];
      }
      if (/[\u0900-\u097F]/.test(tok)) {
        const c2 = tok.replace(/[।,.?!]/g, "");
        return HI_WORD_MAP[c2] !== undefined ? HI_WORD_MAP[c2] : c2;
      }
      return tok.replace(/[।]/g, "");
    }).filter((w) => w !== "").join(" ");
    return cleanup(out);
  }

  function convertDevanagariDigits(s) {
    const map = { "०":"0","१":"1","२":"2","३":"3","४":"4","५":"5","६":"6","७":"7","८":"8","९":"9" };
    return s.replace(/[०-९]/g, (d) => map[d] || d);
  }
  function cleanup(s) {
    s = s.replace(/\s+/g, " ").trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function extractFields(englishText, originalText, detected) {
    const t = (englishText || "").toLowerCase();

    const CAT = CP.CATEGORY_LOGIC;
    let catKey = null;
    for (const key in CAT) {
      if (t.includes(key)) { catKey = key; break; }
    }
    if (!catKey) {
      if (/water|tap|tank|supply/.test(t)) catKey = "water";
      else if (/garbage|trash|sanitation|cleaning|filth/.test(t)) catKey = "garbage";
      else if (/light|electric|bijli|pole/.test(t)) catKey = "light";
      else if (/drain|sewer|manhole|gutter|overflow/.test(t)) catKey = "drain";
      else if (/road|pothole|footpath/.test(t)) catKey = "road";
      else if (/danger|unsafe|accident/.test(t)) catKey = "electric";
    }
    const logic = catKey ? CAT[catKey] : { category: "Water Supply", dept: "General Administration", action: "Route to relevant department for review", base: 60 };

    let ward = "";
    const wardMatch = t.match(/ward\s*(?:no\.?|number)?\s*(\d{1,3})/) || originalText.match(/वार्ड\s*(?:नंबर|न\.?)?\s*([०-९\d]{1,3})/);
    if (wardMatch) ward = convertDevanagariDigits(wardMatch[1]);

    let area = "";
    const STOP = /\b(causing|hai|hain|mein|me|and|aur|near|paas|ward|is|the|for|from|se|not|nahi|water|garbage|light|drain|road|pothole)\b/i;
    const suffixMatch = originalText.match(/([A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s(?:Nagar|Colony|Chowk|Path|Market|Square|Town|Vihar|Road))/)
      || originalText.match(/([\u0900-\u097F]+\s?(?:कॉलोनी|नगर|चौक))/);
    if (suffixMatch) area = tidy(suffixMatch[1]);
    if (!area) {
      const nearMatch = originalText.match(/(?:near|paas|पास|के पास|nazdeek|nazdeek)\s+([A-Za-z\u0900-\u097F]+(?:\s[A-Za-z\u0900-\u097F]+){0,2})/i);
      if (nearMatch) {
        let cand = nearMatch[1];
        const parts = cand.split(/\s+/);
        const kept = [];
        for (const p of parts) { if (STOP.test(p)) break; kept.push(p); }
        cand = kept.join(" ");
        if (cand.trim()) area = tidy(cand);
      }
    }

    let durationDays = 0;
    const durMatch = t.match(/(\d+)\s*(day|days|week|weeks)/) || originalText.match(/([०-९\d]+)\s*(दिन|दिनों|हफ्ते|सप्ताह)/);
    if (durMatch) {
      const n = parseInt(convertDevanagariDigits(durMatch[1]), 10);
      durationDays = /week|हफ्ते|सप्ताह/.test(durMatch[2]) ? n * 7 : n;
    }

    const urgentSignal = /(urgent|immediately|emergency|danger|unsafe|accident|contaminated|5 days|days|week)/.test(t) || durationDays >= 3;

    let priority = logic.base + (urgentSignal ? 6 : 0) + Math.min(6, durationDays);
    priority = Math.max(35, Math.min(98, priority));
    const urgency = priority >= 85 ? "Critical" : priority >= 68 ? "High" : priority >= 45 ? "Medium" : "Low";
    const sentiment = priority >= 80 ? "Frustrated" : priority >= 55 ? "Concerned" : "Neutral";
    const impact = priority >= 85 ? "Ward-wide" : priority >= 60 ? "Localized" : "Individual";
    const eta = urgency === "Critical" ? "6–8 hrs" : urgency === "High" ? "24–48 hrs" : urgency === "Medium" ? "3–5 days" : "7+ days";

    const title = buildTitle(englishText, originalText, detected);

    return {
      category: logic.category, dept: logic.dept, action: logic.action,
      ward, area, priority, urgency, sentiment, impact, eta, title, durationDays,
    };
  }

  function buildTitle(englishText, originalText, detected) {
    let base = detected.lang === "English" ? originalText : englishText;
    base = base.replace(/\s+/g, " ").trim();
    if (base.length > 80) base = base.slice(0, 77) + "…";
    return base.charAt(0).toUpperCase() + base.slice(1);
  }

  function tidy(s) {
    return s.replace(/\s+/g, " ").trim()
      .split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  function analyzeTranscript(transcript) {
    const detected = detectLanguage(transcript);
    const english = translateToEnglish(transcript, detected);
    const fields = extractFields(english, transcript, detected);
    return {
      original: transcript.trim(),
      detected,
      english: english.trim(),
      fields,
      summary: buildSummary(fields, detected),
    };
  }

  function buildSummary(f, detected) {
    return `Classified as a ${f.urgency.toLowerCase()}-urgency ${f.category.toLowerCase()} issue`
      + `${f.area ? ` in ${f.area}` : ""}${f.ward ? `, ward ${f.ward}` : ""}. `
      + `Spoken in ${detected.lang}${detected.lang !== "English" ? " (auto-translated to English for official records)" : ""}. `
      + `Citizen tone reads as ${f.sentiment.toLowerCase()}, with ${f.impact.toLowerCase()} impact. `
      + `Routed to ${f.dept} with a target response window of ${f.eta}.`;
  }

  return { detectLanguage, translateToEnglish, extractFields, analyzeTranscript };
})();
