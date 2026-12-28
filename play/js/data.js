// Crumbybara: all content and numbers live here.
const DATA = {};

// Every thing that can be carried. price = 0 means it is an ingredient.
DATA.items = {
  wheat:    { name: 'Wheat' },        berry:    { name: 'Berries', price: 5 }, egg: { name: 'Eggs', price: 9 },
  rice:     { name: 'Rice' },         yuzu:     { name: 'Yuzu' },        tea:    { name: 'Tea leaves' },  honey: { name: 'Honey' },
  cocoa:    { name: 'Cocoa' },        milk:     { name: 'Milk' },        cinnamon: { name: 'Cinnamon' },
  sugar:    { name: 'Sugar cane' },   coconut:  { name: 'Coconut' },     mango:  { name: 'Mango' },       starfruit: { name: 'Starfruit' },
  bread:    { name: 'Pond loaf',      price: 14 },
  tart:     { name: 'Berry tart',     price: 22 },
  cupcake:  { name: 'Cupcake',        price: 32 },
  mochi:    { name: 'Mochi',          price: 42 },
  yuzucake: { name: 'Yuzu cake',      price: 80 },
  matcha:   { name: 'Matcha roll',    price: 135 },
  castella: { name: 'Honey castella', price: 220 },
  hotcocoa: { name: 'Hot cocoa',      price: 340 },
  cinnaroll:{ name: 'Cinnamon swirl', price: 560 },
  brownie:  { name: 'Fudge brownie',  price: 900 },
  cheesecake:{ name: 'Snowy cheesecake', price: 1450 },
  donut:    { name: 'Moon donut',     price: 2200 },
  macaroon: { name: 'Coco macaroon',  price: 3600 },
  mangopie: { name: 'Mango pie',      price: 5800 },
  starcake: { name: 'Starlight cake', price: 9500 },
};

const grow = (id, item, x, z) => ({ id, kind: 'grow', item, x, z, w: 3.6, d: 3 });
const make = (id, out, need, x, z) => ({ id, kind: 'make', item: out, need, x, z, w: 3, d: 1.7, solid: true });
const shelf = (id, item, x, z) => ({ id, kind: 'shelf', item, x, z, w: 2.6, d: 1.1, solid: true });
const reg = (id, x, z, q) => ({ id, kind: 'reg', x, z, q, w: q[0] ? 1.1 : 2.2, d: q[0] ? 2.2 : 1.1, solid: true });
const cashier = (id, r, x, z) => ({ id, kind: 'cashier', reg: r, x, z, w: 1.7, d: 1.7 });
const helper = (id, x, z) => ({ id, kind: 'helper', x, z, w: 2, d: 2 });
const tub = (x, z) => ({ id: 'tub', kind: 'tub', x, z, w: 2.8, d: 2.8, solid: true });
const goal = (kind, x, z) => ({ id: 'goal', kind, x, z, w: 2.8, d: 2.8, solid: true });

DATA.levels = [
  {
    key: 'pond', name: 'Willow Pond', blurb: 'A sleepy pond, one oven and a lot of hungry neighbours.',
    B: { x0: -12, x1: 12, z0: -9.5, z1: 9.5 }, inside: { x0: -6.9, x1: 12 }, door: [4, 7.4],
    start: [-6, 1.4], grant: 20, spawn: 3.8,
    theme: { sky: '#bfe8ee', ground: '#8cc968', path: '#ead9ab', floorA: '#ffe9c4', floorB: '#ffdca6', wall: '#ff9b85', trim: '#fff6e5', soil: '#a86f45', leaf: '#4f9d55', sun: '#fff1d0', amb: '#d9f2ff', decor: 'willow', fx: 'petal' },
    built: ['berry1'],
    // Berries and eggs go straight from the patch to the stand. Ovens come later.
    st: [
      grow('berry1', 'berry', -9, -0.4), grow('berry2', 'berry', -9, 3.2), grow('hen1', 'egg', -9, -4), grow('wheat1', 'wheat', -9, -7.6), grow('wheat2', 'wheat', -9, 6.8),
      shelf('stand1', 'berry', -4.6, -0.4), shelf('stand2', 'egg', -4.6, -4), shelf('shelf1', 'bread', -0.4, -4), shelf('shelf2', 'tart', 3.8, -4), shelf('shelf3', 'cupcake', 3.8, -0.4), shelf('shelf4', 'berry', -0.4, -0.4),
      make('oven1', 'bread', { wheat: 1 }, -4.4, -7.8), make('oven2', 'tart', { berry: 1, wheat: 1 }, 0.4, -7.8), make('oven3', 'cupcake', { egg: 1, wheat: 1 }, 5.2, -7.8),
      reg('reg1', -4.2, 3.2, [1, 0]), reg('reg2', -4.2, 6.4, [1, 0]),
      cashier('cash1', 'reg1', -5.95, 3.2), cashier('cash2', 'reg2', -5.95, 6.4),
      helper('help1', -1.4, 1.35), helper('help2', 1.2, 1.35), helper('help3', 3.8, 1.5),
      tub(9.2, -7.2), goal('balloon', 9.2, -0.6),
    ],
    bin: [-5.2, 8.7],
    pads: [['stand1', 10], ['reg1', 10], ['berry2', 25], ['hen1', 40], ['stand2', 30], ['cash1', 60], ['wheat1', 50], ['oven1', 80], ['shelf1', 60], ['help1', 110], ['shelf4', 90], ['oven2', 160], ['shelf2', 130], ['tub', 110], ['help2', 220], ['reg2', 200], ['oven3', 300], ['shelf3', 240], ['cash2', 280], ['wheat2', 260], ['help3', 420], ['goal', 900]],
    ducks: [[11, 8.4, 5], [-11.3, 8.8, 10], [11, -8.7, 15]],
  },
  {
    key: 'spring', name: 'Steamy Springs', blurb: 'Warm water, cool bamboo and very round mochi.',
    B: { x0: -17.5, x1: 17.5, z0: -11, z1: 11 }, inside: { x0: -17.5, x1: 11.2 }, door: [-6, -2.6],
    start: [9, 9.6], grant: 1500, spawn: 4.6,
    theme: { sky: '#f7d7c8', ground: '#a9cf8a', path: '#d8cdbd', floorA: '#f3dfb6', floorB: '#e6cc98', wall: '#3f8f86', trim: '#fbe9d2', soil: '#7d6350', leaf: '#5aa36a', sun: '#ffe0bd', amb: '#ffe8ee', decor: 'bamboo', fx: 'steam' },
    built: ['rice1'],
    st: [
      grow('rice1', 'rice', 14.8, 8.6), grow('rice2', 'rice', 14.8, 4.3), grow('yuzu1', 'yuzu', 14.8, 0), grow('tea1', 'tea', 14.8, -4.3), grow('hive1', 'honey', 14.8, -8.6),
      make('oven1', 'mochi', { rice: 1 }, 7.6, 6.6), make('oven2', 'yuzucake', { yuzu: 1, rice: 1 }, 7.6, 1.8), make('oven3', 'matcha', { tea: 1, rice: 1 }, 7.6, -3), make('oven4', 'castella', { honey: 1, yuzu: 1 }, 7.6, -7.8),
      shelf('shelf1', 'mochi', 1.4, 6.6), shelf('shelf2', 'yuzucake', 1.4, 1.8), shelf('shelf3', 'matcha', 1.4, -3), shelf('shelf4', 'castella', 1.4, -7.8), shelf('shelf5', 'mochi', -4, -3),
      reg('reg1', -9.6, -2.4, [0, 1]), reg('reg2', -13.6, -2.4, [0, 1]),
      cashier('cash1', 'reg1', -9.6, -4.15), cashier('cash2', 'reg2', -13.6, -4.15),
      helper('help1', 4.4, 9.6), helper('help2', 1.6, 9.6), helper('help3', -1, 9.6), helper('help4', 4.4, -10),
      tub(-4, -8.4), goal('balloon', -11.6, -8.6),
    ],
    bin: [11.4, 10.2],
    pads: [['oven1', 220], ['shelf1', 190], ['reg1', 300], ['cash1', 520], ['yuzu1', 680], ['oven2', 980], ['shelf2', 750], ['help1', 1200], ['tub', 900], ['tea1', 1650], ['oven3', 2250], ['shelf3', 1800], ['help2', 2700], ['shelf5', 2250], ['rice2', 2550], ['hive1', 3750], ['oven4', 5250], ['shelf4', 4120], ['reg2', 4880], ['cash2', 5250], ['help3', 6750], ['help4', 9000], ['goal', 16500]],
    ducks: [[-16.6, 9.8, 5], [-1, -10, 11], [-16.8, -10, 17]],
  },
  {
    key: 'snow', name: 'Snowdrop Peak', blurb: 'The higher you go, the hotter the cocoa.',
    B: { x0: -17.5, x1: 17.5, z0: -12.5, z1: 10.5 }, inside: { x0: -17.5, x1: 17.5, z0: -7.4 }, door: [-1.8, 1.6],
    start: [-14, 7.5], grant: 12000, spawn: 4.2,
    theme: { sky: '#cfe0f5', ground: '#eef5fb', path: '#cbd6e4', floorA: '#e7c9a1', floorB: '#dab98d', wall: '#c9474f', trim: '#fffaf2', soil: '#8c6a55', leaf: '#3f7f68', sun: '#fff4e2', amb: '#dbe8ff', decor: 'pine', fx: 'snow' },
    built: ['cocoa1', 'milk1'],
    st: [
      grow('cocoa1', 'cocoa', -13.6, -10.4), grow('milk1', 'milk', -9, -10.4), grow('wheat1', 'wheat', -4.4, -10.4), grow('cinn1', 'cinnamon', 0.2, -10.4), grow('milk2', 'milk', 4.8, -10.4),
      make('oven1', 'hotcocoa', { cocoa: 1, milk: 1 }, -12.6, -4.6), make('oven2', 'cinnaroll', { cinnamon: 1, wheat: 1 }, -6.6, -4.6), make('oven3', 'brownie', { cocoa: 1, wheat: 1 }, -0.6, -4.6), make('oven4', 'cheesecake', { milk: 1, wheat: 1 }, 5.4, -4.6),
      shelf('shelf1', 'hotcocoa', -12.6, 1.2), shelf('shelf2', 'cinnaroll', -6.6, 1.2), shelf('shelf3', 'brownie', -0.6, 1.2), shelf('shelf4', 'cheesecake', 5.4, 1.2), shelf('shelf5', 'hotcocoa', -8.6, 5.8),
      reg('reg1', 11, -1.6, [0, 1]), reg('reg2', 15, -1.6, [0, 1]),
      cashier('cash1', 'reg1', 11, -3.35), cashier('cash2', 'reg2', 15, -3.35),
      helper('help1', -13.4, 5.2), helper('help2', -16, 5.2), helper('help3', -13.4, 8.4), helper('help4', -16, 8.4),
      tub(10.6, -8.6), goal('balloon', 15, -10.2),
    ],
    bin: [-16.8, -7.4],
    pads: [['oven1', 2120], ['shelf1', 1700], ['reg1', 2550], ['cash1', 5100], ['wheat1', 5950], ['cinn1', 6800], ['oven2', 9350], ['shelf2', 7650], ['help1', 11050], ['tub', 7650], ['oven3', 17000], ['shelf3', 14450], ['help2', 22100], ['shelf5', 17000], ['milk2', 20400], ['oven4', 35700], ['shelf4', 28900], ['reg2', 37400], ['cash2', 40800], ['help3', 51000], ['help4', 68000], ['goal', 127500]],
    ducks: [[16.6, 9.4, 5], [-16.6, -12, 11], [8.2, -11.8, 17]],
  },
  {
    key: 'harbor', name: 'Starlight Harbor', blurb: 'Night market lights, sea air and a cake made of stars.',
    B: { x0: -19, x1: 19, z0: -11, z1: 11 }, inside: { x0: -12.6, x1: 13 }, door: [-6.4, -3],
    start: [-13.4, 9.6], grant: 90000, spawn: 3.9,
    theme: { sky: '#3a3f7a', ground: '#4c7f86', path: '#8a7fae', floorA: '#c9a37e', floorB: '#b98f6c', wall: '#7a4fa3', trim: '#ffe3a8', soil: '#7b5a4c', leaf: '#3f8f7d', sun: '#cdd3ff', amb: '#8f9be8', decor: 'palm', fx: 'firefly' },
    built: ['sugar1'],
    st: [
      grow('sugar1', 'sugar', -16.4, 6.4), grow('coco1', 'coconut', -16.4, 1.4), grow('sugar2', 'sugar', -16.4, -3.6), grow('mango1', 'mango', -16.4, -8.4), grow('star1', 'starfruit', 16.4, -7.6),
      make('oven1', 'donut', { sugar: 1 }, -10, 5.8), make('oven2', 'macaroon', { coconut: 1, sugar: 1 }, -10, 0.8), make('oven3', 'mangopie', { mango: 1, sugar: 1 }, -10, -4.2), make('oven4', 'starcake', { starfruit: 1, mango: 1, sugar: 1 }, 9.6, -7.4),
      shelf('shelf1', 'donut', -3.4, 3.4), shelf('shelf2', 'macaroon', -3.4, -1.2), shelf('shelf3', 'mangopie', -3.4, -6), shelf('shelf4', 'starcake', 3, -6), shelf('shelf5', 'donut', 3, -1.2),
      reg('reg1', 10.6, 3.6, [-1, 0]), reg('reg2', 10.6, 8, [-1, 0]),
      cashier('cash1', 'reg1', 12.4, 3.6), cashier('cash2', 'reg2', 12.4, 8),
      helper('help1', -10, 9.4), helper('help2', -7.4, 9.4), helper('help3', -10, -9.6), helper('help4', -7.2, -9.6),
      tub(9.4, -1.6), goal('statue', 16.4, 2),
    ],
    bin: [-13.4, -6.4],
    pads: [['oven1', 18000], ['shelf1', 15000], ['reg1', 22000], ['cash1', 40000], ['coco1', 45000], ['oven2', 70000], ['shelf2', 55000], ['help1', 80000], ['tub', 60000], ['mango1', 110000], ['oven3', 150000], ['shelf3', 120000], ['help2', 170000], ['sugar2', 150000], ['shelf5', 140000], ['star1', 240000], ['oven4', 340000], ['shelf4', 280000], ['reg2', 320000], ['cash2', 340000], ['help3', 420000], ['help4', 520000], ['goal', 1000000]],
    ducks: [[17.8, 9.8, 5], [1, -10.2, 11], [-18, 10, 17]],
  },
];

// Growing and baking times in seconds per item.
DATA.feed = { egg: 'wheat', milk: 'wheat' }; // hens and cows work 3 times faster after a snack
DATA.growTime = { wheat: 1.5, berry: 1.3, egg: 1.7, rice: 1.4, yuzu: 1.8, tea: 1.8, honey: 2.2, cocoa: 1.6, milk: 1.7, cinnamon: 1.8, sugar: 1.3, coconut: 1.8, mango: 1.9, starfruit: 2.4 };
DATA.bakeTime = { bread: 1.7, tart: 2.2, cupcake: 2.4, mochi: 1.6, yuzucake: 2.1, matcha: 2.3, castella: 2.6, hotcocoa: 1.7, cinnaroll: 2.1, brownie: 2.3, cheesecake: 2.6, donut: 1.5, macaroon: 2, mangopie: 2.3, starcake: 3 };

// scope 'all' follows you everywhere, scope 'shop' belongs to one bakery.
DATA.upgrades = [
  { id: 'carry',  scope: 'all',  name: 'Bigger back',    desc: v => `Carry ${v} at once`,            val: l => 5 + l * 2,        max: 8, cost: l => 50 * Math.pow(3.3, l) },
  { id: 'speed',  scope: 'all',  name: 'Quick paws',   desc: v => `Trot speed ${v.toFixed(1)}`,    val: l => 5.4 + l * 0.45,   max: 7, cost: l => 70 * Math.pow(3.5, l) },
  { id: 'hcarry', scope: 'all',  name: 'Helper baskets', desc: v => `Helpers carry ${v}`,            val: l => 3 + l,            max: 7, cost: l => 180 * Math.pow(3.6, l) },
  { id: 'hspeed', scope: 'all',  name: 'Helper boots',   desc: v => `Helper speed ${v.toFixed(1)}`,  val: l => 2.9 + l * 0.42,   max: 7, cost: l => 220 * Math.pow(3.5, l) },
  { id: 'rest',   scope: 'all',  name: 'Loud alarm',     desc: v => v ? `Sleepy staff wake up in ${v}s` : 'Staff never doze off', val: l => [40, 28, 18, 9, 0][l], max: 4, cost: l => 300 * Math.pow(5, l) },
  { id: 'oven',   scope: 'shop', name: 'Hotter ovens',   desc: v => `Bake and grow ${Math.round(v * 100)}% speed`, val: l => 1 + l * 0.2, max: 5, cost: (l, k) => 90 * k * Math.pow(2.3, l) },
  { id: 'price',  scope: 'shop', name: 'Fancy recipes',  desc: v => `Sell for ${Math.round(v * 100)}% price`,      val: l => 1 + l * 0.2, max: 5, cost: (l, k) => 120 * k * Math.pow(2.4, l) },
  { id: 'ads',    scope: 'shop', name: 'Window sign',    desc: v => `${Math.round(v * 100)}% visitors`,            val: l => 1 + l * 0.16, max: 5, cost: (l, k) => 100 * k * Math.pow(2.4, l) },
];
DATA.shopScale = [1, 8, 60, 420];

DATA.hats = [
  { id: 'toque', name: 'Baker hat', cost: 0 }, { id: 'yuzu', name: 'Lucky yuzu', cost: 2 }, { id: 'sprout', name: 'Sprout', cost: 3 },
  { id: 'beret', name: 'Berry beret', cost: 4 }, { id: 'bow', name: 'Big bow', cost: 5 }, { id: 'beanie', name: 'Snow beanie', cost: 6 },
  { id: 'sailor', name: 'Sailor cap', cost: 8 }, { id: 'donut', name: 'Donut halo', cost: 10 }, { id: 'party', name: 'Party cone', cost: 12 }, { id: 'crown', name: 'Crumb crown', cost: 20 },
  { id: 'straw', name: 'Beach straw', cost: 30 }, { id: 'cake', name: 'Cake tower', cost: 50 },
  { id: 'garland', name: 'Flower ring', cost: 0, season: 1 }, { id: 'croissant', name: 'Butter moon', cost: 0, season: 2 }, { id: 'comet', name: 'Comet', cost: 0, season: 4 }, // earned, never sold
];

// A new season starts the four bakeries again. Prices rise faster than costs.
DATA.seasonStars = 5;
// Three of these are picked each day.
DATA.dailies = [
  { kind: 'serve', goals: [30, 40, 50], text: n => `Serve ${n} visitors` },
  { kind: 'sell', goals: [60, 80, 100], text: n => `Sell ${n} treats` },
  { kind: 'happy', goals: [20, 30, 40], text: n => `Serve ${n} visitors fast` },
  { kind: 'quest', goals: [3, 4, 5], text: n => `Finish ${n} orders on the top card` },
  { kind: 'vip', goals: [1, 2], text: n => n === 1 ? 'Please a food critic' : `Please ${n} food critics` },
  { kind: 'goose', goals: [2, 3], text: n => `Catch ${n} cheeky geese` },
];
// One small bonus for each weekday, Sunday first.
DATA.events = [
  { name: 'Critic Sunday', text: 'Food critics visit twice as often', on: 'vip', x: 2 },
  { name: 'Hot oven Monday', text: 'Ovens and patches run 25% faster', on: 'oven', x: 1.25 },
  { name: 'Tip Tuesday', text: 'Every treat sells for 15% more', on: 'price', x: 1.15 },
  { name: 'Warm water Wednesday', text: 'The hot tub heats twice as fast', on: 'zen', x: 2 },
  { name: 'Teamwork Thursday', text: 'Helpers move 25% faster', on: 'help', x: 1.25 },
  { name: 'Full house Friday', text: 'Rush hour comes twice as often', on: 'rush', x: 2 },
  { name: 'Stroll Saturday', text: '20% more visitors', on: 'ads', x: 1.2 },
];

if (typeof module !== 'undefined') module.exports = DATA;
