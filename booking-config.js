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
  apiUrl: "https://ambalavanarcottageapp.onrender.com",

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
  var p = 0;
  (window.SAC.discounts || []).forEach(function (d) { if (day >= d.from_day && day <= d.to_day && String(d.types).indexOf(type) >= 0 && Number(d.pct) > p) p = Number(d.pct); });
  return p;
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
