// Prints a made-up Money Tracker backup (dates relative to today) for demos and screenshots.
// Usage: node scripts/sample-data.mjs > sample-backup.json, then Import backup in either app.
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = new Date();
now.setHours(12, 0, 0, 0);
const day = (offset) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return iso(d);
};
const monday = -((now.getDay() + 6) % 7); // offset of this week's Monday

let n = 0;
const rec = (fields) => ({ id: `sample-${++n}`, notes: '', createdAt: Date.now() - (1000 - n) * 60_000, ...fields });
const peso = (p) => Math.round(p * 100);

const allowances = [0, -7, -14, -21].map((w) =>
  rec({ amount: peso(1500), date: day(monday + w), notes: w === 0 ? 'Weekly allowance' : '' }),
);

const spend = [
  // [days from this Monday, category, description, pesos]
  [0, 'Transport', 'Jeepney fare', 26], [0, 'Food', 'Canteen lunch', 85], [0, 'Food', 'Milk tea', 120],
  [1, 'Transport', 'Jeepney fare', 26], [1, 'School', 'Photocopies', 35], [1, 'Food', 'Canteen lunch', 90],
  [2, 'Transport', 'Tricycle', 40], [2, 'Personal Stuff', 'Shampoo', 79.75], [2, 'Food', 'Siomai rice', 65],
  [3, 'Transport', 'Jeepney fare', 26], [3, 'Food', 'Canteen lunch', 85],
  [-7, 'Transport', 'Jeepney fare', 26], [-7, 'Food', 'Canteen lunch', 85], [-6, 'Food', 'Burger and fries', 150],
  [-6, 'Transport', 'Jeepney fare', 26], [-5, 'School', 'Notebook', 45], [-5, 'Food', 'Canteen lunch', 85],
  [-4, 'Personal Stuff', 'Load', 100], [-4, 'Transport', 'Jeepney fare', 52], [-3, 'Food', 'Snacks', 60.5],
  [-2, 'Food', 'Pizza with friends', 180], [-1, 'Transport', 'Bus fare', 75],
  [-13, 'Food', 'Canteen lunch', 85], [-12, 'School', 'Project materials', 210], [-10, 'Transport', 'Jeepney fare', 52],
  [-9, 'Food', 'Milk tea', 110], [-20, 'Food', 'Canteen lunch', 80], [-18, 'Personal Stuff', 'Haircut', 150],
];
const expenses = spend
  .filter(([d]) => monday + d <= 0) // nothing in the future
  .map(([d, category, description, p]) => rec({ amount: peso(p), category, description, date: day(monday + d) }));

const investments = [
  rec({ name: 'Index Fund', amount: peso(1000), date: day(-60) }),
  rec({ name: 'Index Fund', amount: peso(1000), date: day(-30) }),
  rec({ name: 'Digital Savings', amount: peso(1500), date: day(-45) }),
  rec({ name: 'Gold', amount: peso(500), date: day(-20) }),
];

const subscriptions = [
  rec({ name: 'Music streaming', amount: peso(69), cycle: 'Monthly', nextDue: day(3), category: 'Personal Stuff', active: true }),
  rec({ name: 'Cloud storage', amount: peso(49), cycle: 'Monthly', nextDue: day(16), category: 'School', active: true }),
  rec({ name: 'Video streaming', amount: peso(149), cycle: 'Monthly', nextDue: day(-2), category: 'Personal Stuff', active: true }),
  rec({ name: 'Language app', amount: peso(1290), cycle: 'Yearly', nextDue: day(120), category: 'School', active: false }),
];

const data = { allowances, expenses, investments, subscriptions, categories: ['Transport', 'Food', 'School', 'Personal Stuff'] };
console.log(JSON.stringify({ app: 'money-tracker', version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2));
