/* =====================================================================
   SRI AMBALAVANAR COTTAGE · BOOKING SETTINGS
   Edit only this file to change rates, rooms, UPI or the database link.
   ===================================================================== */
window.SAC = {
  /* --- Live vacancy + room lock (your web app server) ---------------
     Leave empty = DEMO MODE: booking works, but the room lock is kept
     only in the guest's own browser and the cottage does not see it.
     Put the address of the web app server here (no / at the end), e.g.
     "https://app.sriambalavanarcottage.in"  or  "http://localhost:3000"
     The server's .env must list this website in ALLOWED_ORIGINS. */
  apiUrl: "https://ambalavanarcottageapp-fmqa.onrender.com",

  /* --- Payment ------------------------------------------------------- */
  upiId: "EZE0452502@CUB",          // City Union Bank merchant UPI (from the cottage QR stand)
  upiName: "SRI AMBALAVANAR COTTAGE",
  holdMinutes: 10,          // how long a room stays locked while the guest pays

  /* --- Cottage details on the GST invoice ----------------------------- */
  business: {
    name: "Sri Ambalavanar Cottage",
    legalName: "",          // owner name is not shown on the invoice
    gstin: "33EDFPM7582D1ZG",
    stateCode: "33",
    stateName: "Tamil Nadu",
    address1: "No 17/1, 17, Mayuranathar Sannathi,",
    address2: "Near Mayuranathar Temple, Mayiladuthurai, Tamil Nadu 609001",
    phone: "+91 90031 97704",
    email: "sriambalavanarcottage@gmail.com",
    whatsapp: "919003197704"
  },
  gstRate: 5,               // % (CGST half + SGST half). Rates below already INCLUDE GST.
  sac: "996311",

  /* --- Rates per night, GST included --------------------------------- */
  types: {
    D: { en: "Double", ta: "இரட்டை", ac: 2520, nonac: 1920, adults: 2, beds: { en: "Double bed", ta: "இரட்டைக் கட்டில்" }, kit: 2, photo: "room-twin.jpg" },
    T: { en: "Triple", ta: "மூவர்",  ac: 3780, nonac: 3180, adults: 3, beds: { en: "3 beds", ta: "3 கட்டில்கள்" }, kit: 3, photo: "room-ac.jpg" },
    S: { en: "Single", ta: "ஒற்றை",  ac: 1920, nonac: 1260, adults: 1, beds: { en: "Single bed", ta: "ஒற்றைக் கட்டில்" }, kit: 1, photo: "room-tv.jpg" }
  },
  extraBed: 500,            // per bed per night, GST included
  maxExtraBeds: 3,         // extra beds a room (each adds one adult)
  childFreeBelow: 12,

  /* --- Floor plan (from the cottage blueprint) ------------------------
     Each floor = back row, corridor, front row, drawn left to right.
     The main entrance is at the LEFT end of the ground-floor corridor.
     Special boxes (not bookable): SHOP = photo shop, HK = housekeeping
     room (G11), STAIRS = steps, REC = reception. */
  floors: [
    { id: "G", en: "Ground floor", ta: "தரைத் தளம்", entrance: true,
      back:  ["SHOP","HK","G10","G9","STAIRS","G8","G7","G6"],
      front: ["REC","G1","G2","G3","G4","G5"] },
    { id: "F", en: "First floor",  ta: "முதல் தளம்", entrance: false,
      back:  ["F13","F12","F11","F10","STAIRS","F9","F8","F7"],
      front: ["F1","F2","F3","F4","F5","F6"] }
  ],
  roomType: { G1: "T", F1: "T", F13: "S" }   // every other room is Double ("D")
};

window.SAC.isRoom = function (c) { return /^[A-Z]\d+$/.test(c); };
window.SAC.typeOf = function (room) { return window.SAC.roomType[room] || "D"; };
window.SAC.allRooms = function () {
  return window.SAC.floors.flatMap(function (f) { return f.back.concat(f.front); }).filter(window.SAC.isRoom);
};

/* Small client for the web app server's booking API (no library needed). */
window.SAC.live = function () { return !!window.SAC.apiUrl; };
window.SAC.rpc = function (fn, args) {
  return fetch(window.SAC.apiUrl.replace(/\/$/, "") + "/api/public/" + fn, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args || {})
  }).then(function (r) {
    return r.json().catch(function () { return null; }).then(function (j) {
      if (!r.ok) { var e = new Error((j && j.message) || ("HTTP " + r.status)); e.code = (j && j.error) || ""; throw e; }
      return j;
    });
  });
};

/* v13: live rates + MD discount from the cottage app (the numbers above are only the fallback).
   A discount lowers the room rate (not the extra bed) for stays on its dates. */
window.SAC.discounts = [];
window.SAC.pctOn = function (type, day) {
  // v28: Weekends discount = Fri / Sat / Sun nights only; on those nights it wins over the every-day %
  var p = 0, w = -1, dow = new Date(String(day).slice(0, 10) + "T00:00:00Z").getUTCDay(), we = dow === 5 || dow === 6 || dow === 0;
  (window.SAC.discounts || []).forEach(function (d) {
    if (!(day >= d.from_day && day <= d.to_day && String(d.types).indexOf(type) >= 0)) return;
    if (d.weekend) { if (we && Number(d.pct) > w) w = Number(d.pct); }
    else if (Number(d.pct) > p) p = Number(d.pct);
  });
  return w >= 0 ? w : p;
};
/* v21: a room can have its own price set by the MD (else the room type price) */
window.SAC.roomRates = {};
window.SAC.baseOf = function (type, ac, room) {
  var t = window.SAC.types[type], o = room && window.SAC.roomRates[room], v = o && (ac ? o.ac_rate : o.nonac_rate);
  return v != null ? Number(v) : (ac ? t.ac : t.nonac);
};
window.SAC.rateOn = function (type, ac, day, room) {
  var base = window.SAC.baseOf(type, ac, room);
  return Math.round(base * (100 - window.SAC.pctOn(type, day))) / 100;
};
window.SAC.loadRates = function () {
  if (!window.SAC.live()) return Promise.resolve(false);
  return window.SAC.rpc("rates", {}).then(function (j) {
    (j && j.rates || []).forEach(function (r) { var t = window.SAC.types[r.type]; if (t) { t.ac = Number(r.ac); t.nonac = Number(r.nonac); } });
    if (j && j.extra_bed) window.SAC.extraBed = Number(j.extra_bed);
    window.SAC.discounts = (j && j.discounts) || [];
    window.SAC.roomRates = {}; (j && j.rooms || []).forEach(function (r) { window.SAC.roomRates[r.room] = r; });
    return true;
  }).catch(function () { return false; });
};

/* v23: dates always show as DD/MM/YYYY (the browser picker stays the same) */
(function () {
  var css = document.createElement("style");
  css.textContent = ".dmy-wrap{position:relative;display:block}.dmy-wrap>input[type=date]{color:transparent!important;width:100%}" +
    ".dmy-wrap>input[type=date]::-webkit-datetime-edit{opacity:0}.dmy-wrap>input[type=date]:focus{color:transparent!important}" +
    ".dmy-show{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center;padding-left:14px;pointer-events:none;font:inherit;font-weight:600;color:inherit}";
  document.head.appendChild(css);
  var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  function fmt(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v.slice(8, 10) + "/" + v.slice(5, 7) + "/" + v.slice(0, 4) : "DD/MM/YYYY"; }
  function enhance(el) {
    if (el.dataset.dmy) return; el.dataset.dmy = "1";
    var ink = getComputedStyle(el).color;
    var wrap = document.createElement("span"); wrap.className = "dmy-wrap";
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    var show = document.createElement("span"); show.className = "dmy-show"; wrap.appendChild(show);
    var cs = getComputedStyle(el); show.style.paddingLeft = (parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth)) + "px"; show.style.fontSize = cs.fontSize; show.style.color = ink;
    var paint = function () { show.textContent = fmt(desc.get.call(el)); };
    Object.defineProperty(el, "value", { configurable: true, get: function () { return desc.get.call(el); }, set: function (v) { desc.set.call(el, v); paint(); } });
    el.addEventListener("input", paint); el.addEventListener("change", paint);
    el.addEventListener("click", function () { try { el.showPicker(); } catch (e) {} });
    paint();
  }
  function run() { Array.prototype.forEach.call(document.querySelectorAll('input[type="date"]'), enhance); }
  run(); document.addEventListener("DOMContentLoaded", run);
})();
