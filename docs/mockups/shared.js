// Example data shared by the three mockups, so they can be compared like for like.
// The figures are examples. The app's sample data follows M1 to M5 in docs/spec.md.
// "Today" is 22 Dec 2026.

window.MOCK = (() => {
  const TODAY = new Date(2026, 11, 22);

  const STAGES = [
    { key: "new", name: "New", prob: 10, fill: "#06D6A0", ink: "#073B4C", tint: "#D7F8F0", text: "#037A5C", open: true },
    { key: "qualified", name: "Qualified", prob: 25, fill: "#FFC145", ink: "#073B4C", tint: "#FFF5E1", text: "#8A5A00", open: true },
    { key: "proposal", name: "Proposal", prob: 50, fill: "#F78C6B", ink: "#073B4C", tint: "#FEEDE7", text: "#B4462A", open: true },
    { key: "negotiation", name: "Negotiation", prob: 75, fill: "#118AB2", ink: "#FFFFFF", tint: "#D9ECF3", text: "#0D6E8E", open: true },
    { key: "won", name: "Won", prob: 100, fill: "#073B4C", ink: "#CDD8DB", tint: "#073B4C", text: "#CDD8DB", open: false },
    { key: "lost", name: "Lost", prob: 0, fill: "#9DB0B6", ink: "#073B4C", tint: "#9DB0B6", text: "#073B4C", open: false },
  ];

  // [name, organization, main contact, value, close date "YYYY-MM-DD"]
  const OPEN = {
    new: [
      ["Fleet telematics pilot", "Summit Freight", "Owen Brady", 24000, "2027-02-12"],
      ["Clinic scheduling suite", "Meridian Clinics", "Dr. Leila Haddad", 52000, "2027-03-03"],
      ["Shelf sensor trial", "Oakline Retail", "Priya Nair", 18000, "2026-12-15"],
      ["Data warehouse refresh", "Kestrel Analytics", "Tom Whitaker", 45000, "2027-02-27"],
      ["Plant floor tablets", "Ridgeway Manufacturing", "Grace Okafor", 60000, "2027-03-20"],
      ["Member portal", "Pioneer Credit Union", null, 36000, "2027-01-30"],
      ["Campus Wi-Fi survey", "Brightpath Learning", "Daniel Reyes", 47000, "2027-03-14"],
      ["Cold-chain monitors", "Fieldstone Foods", "Hannah Cole", 28000, "2027-02-05"],
    ],
    qualified: [
      ["ERP rollout", "Harbor & Pine", "James Thornton", 85000, "2027-01-29"],
      ["Patient intake forms", "Cedar Health", "Ana Souza", 48000, "2027-02-18"],
      ["Route planning licences", "Bluefin Logistics", "Marcus Lee", 72000, "2026-12-19"],
      ["Loyalty app redesign", "Willow & Co", "Sophie Martin", 36000, "2027-01-22"],
      ["Supplier portal", "Atlas Components", "Ravi Patel", 64000, "2027-02-09"],
      ["Risk dashboard", "Granite Finance", "Elena Petrova", 55000, "2027-03-06"],
      ["Analytics training", "Lumen Software", "Chris Adams", 60000, "2027-01-15"],
    ],
    proposal: [
      ["Website redesign", "Northwind Traders", "Maria Lopez", 36000, "2026-12-18"],
      ["Warehouse barcode upgrade", "Summit Freight", "Owen Brady", 28000, "2027-01-08"],
      ["Telehealth add-on", "Meridian Clinics", "Dr. Leila Haddad", 42000, "2027-01-26"],
      ["Point-of-sale refresh", "Oakline Retail", "Priya Nair", 22000, "2027-01-12"],
      ["Quality inspection app", "Ridgeway Manufacturing", "Grace Okafor", 38000, "2027-02-02"],
      ["Course catalogue site", "Brightpath Learning", "Daniel Reyes", 24000, "2027-01-19"],
    ],
    negotiation: [
      ["Annual support renewal", "Lumen Software", "Chris Adams", 32000, "2026-12-12"],
      ["Dock scheduling", "Bluefin Logistics", "Marcus Lee", 18000, "2027-01-06"],
      ["Treasury reporting", "Granite Finance", "Elena Petrova", 26000, "2027-01-14"],
      ["Production line sensors", "Atlas Components", "Ravi Patel", 30000, "2026-12-30"],
      ["Gift card programme", "Willow & Co", "Sophie Martin", 14000, "2027-01-09"],
    ],
  };

  // Most recently closed first. The columns hold 24 won and 10 lost; these are the top cards.
  const CLOSED = {
    won: [
      ["Inventory sync", "Fieldstone Foods", "Hannah Cole", 38000, "2026-12-17"],
      ["Payroll integration", "Harbor & Pine", "James Thornton", 34000, "2026-12-09"],
      ["Lab results portal", "Cedar Health", "Ana Souza", 24000, "2026-12-03"],
      ["Freight tracking API", "Summit Freight", "Owen Brady", 72000, "2026-11-26"],
      ["Brand refresh", "Northwind Traders", "Maria Lopez", 56000, "2026-11-18"],
      ["Secure file exchange", "Pioneer Credit Union", "Nadia Rahman", 55000, "2026-11-04"],
    ],
    lost: [
      ["Kiosk network", "Oakline Retail", "Priya Nair", 41000, "2026-12-11"],
      ["Exam proctoring", "Brightpath Learning", "Daniel Reyes", 29000, "2026-11-20"],
      ["Fleet leasing tool", "Bluefin Logistics", "Marcus Lee", 52000, "2026-10-28"],
      ["CRM migration", "Kestrel Analytics", "Tom Whitaker", 38000, "2026-10-07"],
    ],
  };

  const COUNTS = { new: 8, qualified: 7, proposal: 6, negotiation: 5, won: 24, lost: 10 };
  const COLUMN_VALUE = { won: 1284500, lost: 386000 };

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const REVENUE = [62000, 71500, 84000, 78000, 96500, 104000, 118500, 112000, 131000, 148000, 183000, 96000];
  const WON = [1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3];
  const LOST = [1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1];

  const FUNNEL = [
    { key: "new", value: 2960000 },
    { key: "qualified", value: 2310000 },
    { key: "proposal", value: 1720000 },
    { key: "negotiation", value: 1390000 },
    { key: "won", value: 1040500 },
  ];

  // [description, for (contact or deal), kind, follow-up date]
  const FOLLOW_UPS = [
    ["Chase signed order form", "Annual support renewal", "deal", "2026-12-08"],
    ["Send revised quote", "Website redesign", "deal", "2026-12-12"],
    ["Book site visit", "Grace Okafor", "contact", "2026-12-15"],
    ["Confirm budget owner", "Route planning licences", "deal", "2026-12-17"],
    ["Share case study", "Priya Nair", "contact", "2026-12-19"],
    ["Call about pilot scope", "Fleet telematics pilot", "deal", "2026-12-21"],
    ["Send contract draft", "Production line sensors", "deal", "2026-12-22"],
    ["Check in after demo", "Ana Souza", "contact", "2026-12-23"],
    ["Pricing call", "ERP rollout", "deal", "2026-12-23"],
    ["Send security questionnaire", "Treasury reporting", "deal", "2026-12-28"],
    ["Intro to finance lead", "Elena Petrova", "contact", "2026-12-29"],
  ];
  const LATER_COUNT = 5;

  // [kind, text, for, when]
  const RECENT = [
    ["stage", "Moved from Qualified to Won", "Inventory sync", "Today 11:40"],
    ["call", "Walked through pricing tiers", "ERP rollout", "Today 10:15"],
    ["email", "Sent onboarding pack", "Hannah Cole", "Today 09:02"],
    ["stage", "Moved from Proposal to Negotiation", "Production line sensors", "Yesterday 16:48"],
    ["note", "Budget approved for Q1", "Grace Okafor", "Yesterday 14:20"],
    ["call", "Discussed scope and timeline", "Website redesign", "21 Dec 10:30"],
    ["stage", "Moved from Negotiation to Lost", "Kiosk network", "20 Dec 15:05"],
    ["email", "Shared revised proposal", "Telehealth add-on", "19 Dec 17:12"],
    ["note", "Prefers calls on Tuesdays", "Marcus Lee", "19 Dec 09:40"],
    ["stage", "Created in New", "Cold-chain monitors", "18 Dec 13:22"],
  ];

  // ---------- helpers ----------
  const stage = (k) => STAGES.find((s) => s.key === k);
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const isLate = (dateStr) => parse(dateStr) < TODAY;
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const short = (n) => n >= 1e6 ? "$" + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + "M" : n >= 1e3 ? "$" + Math.round(n / 1e3) + "k" : "$" + n;
  const dateLabel = (s) => { const d = parse(s); const m = MONTHS[d.getMonth()]; return d.getFullYear() === TODAY.getFullYear() ? `${d.getDate()} ${m}` : `${d.getDate()} ${m} ${d.getFullYear()}`; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const columns = STAGES.map((s) => {
    const rows = s.open ? OPEN[s.key] : CLOSED[s.key];
    const cards = rows.map(([name, org, contact, value, close]) => ({
      name, org, contact, value, close, prob: s.prob, late: s.open && isLate(close),
    }));
    const value = s.open ? cards.reduce((a, c) => a + c.value, 0) : COLUMN_VALUE[s.key];
    const expected = s.open ? cards.reduce((a, c) => a + Math.round((c.value * c.prob) / 100), 0) : null;
    return { ...s, cards, count: COUNTS[s.key], value, expected };
  });

  const openCols = columns.filter((c) => c.open);
  const openValue = openCols.reduce((a, c) => a + c.value, 0);
  const openCount = openCols.reduce((a, c) => a + c.count, 0);
  const expected = openCols.reduce((a, c) => a + c.expected, 0);
  const lateCount = openCols.reduce((a, c) => a + c.cards.filter((x) => x.late).length, 0);
  const followUps = FOLLOW_UPS.map(([text, about, kind, date]) => {
    const d = parse(date);
    const days = Math.round((d - TODAY) / 864e5);
    return { text, about, kind, date, label: dateLabel(date), overdue: d < TODAY, days };
  });
  const overdue = followUps.filter((f) => f.overdue);
  const upcoming = followUps.filter((f) => !f.overdue && f.days <= 7);

  const totals = {
    revenue12: REVENUE.reduce((a, b) => a + b, 0),
    won12: WON.reduce((a, b) => a + b, 0),
    revenueThisMonth: REVENUE[11],
    wonThisMonth: WON[11],
    openValue, openCount, expected,
    expectedShare: Math.round((expected / openValue) * 100),
    lateCount,
    overdueCount: overdue.length,
  };

  // Geometry for line and bar charts: returns points in a w x h box.
  function points(values, w, h, pad = { t: 10, r: 10, b: 24, l: 10 }, max) {
    const top = max ?? niceMax(Math.max(...values));
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    return values.map((v, i) => [pad.l + (iw * i) / (values.length - 1), pad.t + ih - (ih * v) / top]);
  }
  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  const path = (pts) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  // Smooth curve through points (Catmull-Rom to Bezier)
  function smooth(pts) {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }

  const ICONS = {
    dashboard: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
    pipeline: '<path d="M3 3h18v18H3zM9 3v18M15 3v18"/>',
    deals: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    orgs: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    note: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 13h6M9 17h4"/>',
    stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  };
  const icon = (name, size = 18, stroke = 2) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  const NAV = [
    ["dashboard", "Dashboard"], ["pipeline", "Pipeline"], ["deals", "Deals"], ["contacts", "Contacts"], ["orgs", "Organizations"],
  ];
  const view = () => (location.hash === "#pipeline" ? "pipeline" : "dashboard");

  return {
    TODAY, STAGES, MONTHS, REVENUE, WON, LOST, FUNNEL, RECENT, LATER_COUNT, NAV,
    columns, openCols, totals, followUps, overdue, upcoming,
    stage, money, short, dateLabel, esc, points, niceMax, path, smooth, icon, view,
    todayLabel: "22 Dec 2026",
  };
})();
