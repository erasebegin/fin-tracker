"use strict";

const DEFAULT_TEST_EMAIL = "test@fin.local";
const OWNED_COLLECTIONS = [
  "wallets",
  "categories",
  "transactions",
  "budgets",
  "objectives",
  "tags",
  "transaction_tags",
  "app_settings",
];

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function createRandom(seed = 20261001) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function utcDate(year, month, day, hour = 12, minute = 0) {
  return new Date(Date.UTC(year, month, day, hour, minute));
}

function startOfDemoPeriod(now) {
  return utcDate(now.getUTCFullYear(), now.getUTCMonth() - 2, 1, 0, 0);
}

function endOfDemoPeriod(now) {
  return utcDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59);
}

function monthStarts(start, end) {
  const months = [];
  for (let year = start.getUTCFullYear(), month = start.getUTCMonth(); ; month += 1) {
    const date = utcDate(year, month, 1);
    if (date > end) break;
    months.push(date);
    year = date.getUTCFullYear();
    month = date.getUTCMonth();
  }
  return months;
}

function buildDemoDataset(now = new Date()) {
  const random = createRandom();
  const start = startOfDemoPeriod(now);
  const end = endOfDemoPeriod(now);
  const between = (minimum, maximum) => minimum + random() * (maximum - minimum);
  const amount = (minimum, maximum) => roundMoney(between(minimum, maximum));
  const pick = (values) => values[Math.floor(random() * values.length)];

  const categories = [
    { key: "food", name: "Food & Drink", type: "expense", icon: "utensils", colour: "#f6dfca" },
    { key: "groceries", name: "Groceries", type: "expense", parent: "food", icon: "shopping-basket", colour: "#dcebd8" },
    { key: "coffee", name: "Coffee & Cafes", type: "expense", parent: "food", icon: "coffee", colour: "#eadbc9" },
    { key: "restaurants", name: "Restaurants", type: "expense", parent: "food", icon: "utensils-crossed", colour: "#f4d8cc" },
    { key: "takeaway", name: "Takeaway", type: "expense", parent: "food", icon: "sandwich", colour: "#f3e2bd" },
    { key: "drinks", name: "Drinks & Social", type: "expense", parent: "food", icon: "wine", colour: "#ead8ec" },
    { key: "transport", name: "Transport", type: "expense", icon: "train-front", colour: "#d9e5f3" },
    { key: "publicTransport", name: "Public Transport", type: "expense", parent: "transport", icon: "bus-front", colour: "#d9e5f3" },
    { key: "fuel", name: "Fuel", type: "expense", parent: "transport", icon: "car-front", colour: "#e2e0ef" },
    { key: "taxi", name: "Taxi & Rideshare", type: "expense", parent: "transport", icon: "car-front", colour: "#e2e0ef" },
    { key: "home", name: "Home", type: "expense", icon: "house", colour: "#e7dfcf" },
    { key: "rent", name: "Rent", type: "expense", parent: "home", icon: "building", colour: "#e7dfcf" },
    { key: "utilities", name: "Utilities", type: "expense", parent: "home", icon: "receipt-text", colour: "#f1dfbf" },
    { key: "internet", name: "Internet", type: "expense", parent: "home", icon: "cloud", colour: "#d8e6ee" },
    { key: "mobile", name: "Mobile Phone", type: "expense", parent: "home", icon: "smartphone", colour: "#d8e6ee" },
    { key: "household", name: "Household Supplies", type: "expense", parent: "home", icon: "shopping-cart", colour: "#e9e2d4" },
    { key: "lifestyle", name: "Lifestyle", type: "expense", icon: "smile", colour: "#eadcf0" },
    { key: "entertainment", name: "Entertainment", type: "expense", parent: "lifestyle", icon: "popcorn", colour: "#eadcf0" },
    { key: "clothing", name: "Clothing", type: "expense", parent: "lifestyle", icon: "shirt", colour: "#e5dff2" },
    { key: "personalCare", name: "Personal Care", type: "expense", parent: "lifestyle", icon: "spray-can", colour: "#f0dce3" },
    { key: "gifts", name: "Gifts", type: "expense", parent: "lifestyle", icon: "gift", colour: "#f0dce3" },
    { key: "subscriptions", name: "Subscriptions", type: "expense", parent: "lifestyle", icon: "repeat", colour: "#dfdff0" },
    { key: "health", name: "Health", type: "expense", icon: "heart", colour: "#f1d9d9" },
    { key: "pharmacy", name: "Pharmacy", type: "expense", parent: "health", icon: "heart", colour: "#f1d9d9" },
    { key: "fitness", name: "Fitness", type: "expense", parent: "health", icon: "heart", colour: "#d9eadf" },
    { key: "finance", name: "Finance", type: "expense", icon: "landmark", colour: "#dce5eb" },
    { key: "insurance", name: "Insurance", type: "expense", parent: "finance", icon: "umbrella", colour: "#dce5eb" },
    { key: "travel", name: "Travel", type: "expense", icon: "plane", colour: "#d9e8ee" },
    { key: "salary", name: "Salary", type: "income", icon: "briefcase-business", colour: "#d7eadc" },
    { key: "freelance", name: "Freelance", type: "income", icon: "notebook", colour: "#d7eadc" },
    { key: "interest", name: "Interest", type: "income", icon: "coins", colour: "#d7eadc" },
    { key: "refunds", name: "Refunds", type: "income", icon: "refresh-cw", colour: "#d7eadc" },
  ];

  const wallets = [
    { key: "checking", name: "Everyday Checking", currency: "GBP", openingBalance: 2850, icon: "🏦", colour: "#b9d7c5", sortOrder: 0, accountType: "debit" },
    { key: "credit", name: "Rewards Credit Card", currency: "GBP", openingBalance: -620, icon: "💳", colour: "#e8c8b8", sortOrder: 1, accountType: "credit", paymentWallet: "checking" },
    { key: "savings", name: "Rainy Day Savings", currency: "GBP", openingBalance: 7600, icon: "🐷", colour: "#c5d9ed", sortOrder: 2, accountType: "other" },
    { key: "euro", name: "Euro Travel", currency: "EUR", openingBalance: 340, icon: "✈️", colour: "#d8cfee", sortOrder: 3, accountType: "debit" },
    { key: "cash", name: "Cash Wallet", currency: "GBP", openingBalance: 95, icon: "💷", colour: "#e8dfbd", sortOrder: 4, accountType: "other" },
    { key: "archived", name: "Old Student Account", currency: "GBP", openingBalance: 0, icon: "🎓", colour: "#d7d7d7", sortOrder: 5, accountType: "debit", archived: true },
  ];

  const tags = [
    { key: "essential", name: "Essential", colour: "#7f9f88" },
    { key: "personal", name: "Personal", colour: "#a68aa9" },
    { key: "treat", name: "Treat", colour: "#d59b74" },
    { key: "work", name: "Work", colour: "#6f91b5" },
    { key: "holiday", name: "Holiday", colour: "#74a7b5" },
    { key: "reimbursable", name: "Reimbursable", colour: "#a68d5f" },
    { key: "family", name: "Family", colour: "#b68080" },
  ];

  const budgets = [
    { key: "groceries", name: "Monthly groceries", amount: 520, period: "monthly", category: "groceries" },
    { key: "dining", name: "Restaurants and takeaway", amount: 260, period: "monthly", category: "restaurants" },
    { key: "transport", name: "Public transport", amount: 190, period: "monthly", category: "publicTransport" },
    { key: "coffee", name: "Coffee and lunches", amount: 65, period: "weekly", category: "coffee" },
    { key: "entertainment", name: "Entertainment", amount: 120, period: "monthly", category: "entertainment" },
    { key: "clothing", name: "Clothing", amount: 180, period: "monthly", category: "clothing" },
    { key: "everyday", name: "Everyday account spending", amount: 2400, period: "monthly", wallet: "checking" },
  ];

  const objectives = [
    { key: "emergency", name: "Emergency Fund", target: 10000, current: 3200, wallet: "savings", deadline: utcDate(now.getUTCFullYear() + 1, now.getUTCMonth() + 5, 1).toISOString() },
    { key: "holiday", name: "Japan Trip", target: 3500, current: 1125, wallet: "savings", deadline: utcDate(now.getUTCFullYear() + 1, now.getUTCMonth() + 8, 1).toISOString() },
    { key: "laptop", name: "New Laptop", target: 1800, current: 640, wallet: "savings", deadline: utcDate(now.getUTCFullYear() + 1, now.getUTCMonth() + 2, 1).toISOString() },
  ];

  const transactions = [];
  const transactionTags = [];
  let serial = 0;

  function addTransaction(options) {
    serial += 1;
    const sourceId = `demo-v1-transaction-${String(serial).padStart(4, "0")}`;
    const income = Boolean(options.income);
    const signedAmount = options.signedAmount ?? (income ? Math.abs(options.amount) : -Math.abs(options.amount));
    transactions.push({
      sourceId,
      name: options.name,
      amount: roundMoney(signedAmount),
      note: options.note ?? "",
      wallet: options.wallet ?? "",
      category: options.category ?? "",
      budget: options.budget ?? "",
      objective: options.objective ?? "",
      date: options.date.toISOString(),
      income,
      paid: options.paid ?? true,
      recurring: options.recurring ?? null,
      transferId: options.transferId ?? "",
    });
    for (const tag of options.tags ?? []) transactionTags.push({ transactionSourceId: sourceId, tag });
  }

  function addTransfer(date, fromWallet, toWallet, fromAmount, toAmount, note, objective = "") {
    const transferId = `demo-v1-transfer-${String(serial + 1).padStart(4, "0")}`;
    addTransaction({ name: "Transfer", date, wallet: fromWallet, signedAmount: -Math.abs(fromAmount), transferId, note });
    addTransaction({ name: "Transfer", date, wallet: toWallet, signedAmount: Math.abs(toAmount), income: true, transferId, note, objective });
  }

  const recurring = { frequency: "monthly", interval: 1 };
  for (const month of monthStarts(start, end)) {
    const year = month.getUTCFullYear();
    const monthNumber = month.getUTCMonth();
    const on = (day, hour = 12) => utcDate(year, monthNumber, day, hour);
    const include = (day, callback, hour = 12) => {
      const date = on(day, hour);
      if (date >= start && date <= end) callback(date);
    };

    include(1, (date) => addTransaction({
      name: "Northwind Studio Payroll", date, amount: amount(3650, 3890), income: true,
      wallet: "checking", category: "salary", note: "Monthly salary · demo data", recurring, tags: ["work"],
    }), 9);
    include(2, (date) => addTransaction({
      name: "Maple Court Rent", date, amount: 1450, wallet: "checking", category: "rent",
      note: "Monthly rent", recurring, tags: ["essential"],
    }), 8);
    include(3, (date) => addTransfer(date, "checking", "savings", 300, 300, "Automatic monthly savings", "emergency"), 10);
    include(4, (date) => addTransaction({
      name: "Green Fitness Club", date, amount: 39.95, wallet: "checking", category: "fitness",
      recurring, tags: ["personal"],
    }));
    include(6, (date) => addTransaction({
      name: "Bright Energy", date, amount: amount(92, 146), wallet: "checking", category: "utilities",
      note: "Electricity and gas", recurring, tags: ["essential"],
    }));
    include(7, (date) => addTransaction({
      name: "Streamly", date, amount: 12.99, wallet: "credit", category: "subscriptions", recurring,
    }));
    include(8, (date) => addTransaction({
      name: "City Council Tax", date, amount: 168, wallet: "checking", category: "utilities",
      recurring, tags: ["essential"],
    }));
    include(9, (date) => addTransaction({
      name: "Harbour Insurance", date, amount: 21.75, wallet: "checking", category: "insurance",
      recurring, tags: ["essential"],
    }));
    include(10, (date) => addTransaction({
      name: "FibreNet Broadband", date, amount: 32, wallet: "checking", category: "internet",
      recurring, tags: ["essential"],
    }));
    include(11, (date) => addTransaction({
      name: "Freelance design project", date, amount: amount(280, 760), income: true,
      wallet: "checking", category: "freelance", note: "Side project invoice", tags: ["work"],
    }), 14);
    include(12, (date) => addTransaction({
      name: "Pocket Mobile", date, amount: 24.5, wallet: "checking", category: "mobile",
      recurring, tags: ["essential"],
    }));
    include(13, (date) => addTransfer(date, "checking", "cash", 80, 80, "Cash withdrawal"), 16);
    include(14, (date) => addTransaction({
      name: "Music+", date, amount: 10.99, wallet: "credit", category: "subscriptions", recurring,
    }));
    include(15, (date) => addTransaction({
      name: "Savings interest", date, amount: amount(18, 32), income: true,
      wallet: "savings", category: "interest", note: "Monthly interest",
    }));
    include(17, (date) => addTransaction({
      name: "CloudBox Storage", date, amount: 8.99, wallet: "credit", category: "subscriptions", recurring,
    }));
    include(18, (date) => {
      const payment = amount(475, 625);
      addTransfer(date, "checking", "credit", payment, payment, "Credit card direct debit");
    }, 9);
    include(18, (date) => addTransaction({
      name: "Returned purchase refund", date, amount: amount(22, 68), income: true,
      wallet: "checking", category: "refunds", note: "Merchant refund",
    }), 15);
    include(20, (date) => addTransaction({
      name: "The Weekend Journal", date, amount: 5.99, wallet: "credit", category: "subscriptions", recurring,
    }));
    include(21, (date) => {
      const sterling = amount(135, 180);
      addTransfer(date, "checking", "euro", sterling, roundMoney(sterling * 1.16), "Travel currency exchange");
    }, 11);
  }

  const groceryStores = ["Tesco", "Sainsbury's", "Waitrose", "Aldi", "Lidl", "Borough Market"];
  const cafes = ["Monmouth Coffee", "Pret A Manger", "Caffè Nero", "Costa Coffee", "Local Grind"];
  const restaurants = ["Dishoom", "Nando's", "Pizza Express", "Wagamama", "The Oak Pub", "Pho House"];
  const takeaways = ["Leon", "Itsu", "Greggs", "Wasabi", "Honest Burgers"];
  const entertainment = ["Curzon Cinema", "National Theatre", "Steam Games", "Vinyl Exchange", "Bowling Club"];
  const shops = ["Uniqlo", "H&M", "Cos", "Arket", "Decathlon"];
  const householdShops = ["Wilko Home", "IKEA", "B&Q", "Robert Dyas"];
  const cashAndCards = ["checking", "checking", "credit", "credit", "cash"];

  let dayIndex = 0;
  for (let date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1), dayIndex += 1) {
    const current = new Date(date);
    const weekday = current.getUTCDay() >= 1 && current.getUTCDay() <= 5;
    const transactionDate = (hour) => utcDate(current.getUTCFullYear(), current.getUTCMonth(), current.getUTCDate(), hour, Math.floor(between(0, 59)));

    if (dayIndex % 2 === 0 || random() < 0.16) {
      addTransaction({
        name: pick(groceryStores), date: transactionDate(18), amount: amount(16, 82),
        wallet: pick(["checking", "checking", "credit"]), category: "groceries", budget: "groceries",
        note: random() < 0.25 ? "Weekly food shop" : "", tags: ["essential"],
      });
    }
    if (weekday && random() < 0.58) {
      addTransaction({
        name: pick(cafes), date: transactionDate(8), amount: amount(3.2, 8.4),
        wallet: pick(cashAndCards), category: "coffee", budget: "coffee", tags: random() < 0.3 ? ["treat"] : ["personal"],
      });
    }
    if (weekday && random() < 0.46) {
      addTransaction({
        name: pick(["Pret A Manger", "Leon", "Greggs", "Wasabi"]), date: transactionDate(13),
        amount: amount(6.5, 15.8), wallet: pick(["checking", "credit", "credit"]),
        category: "takeaway", budget: "coffee", note: "Lunch", tags: random() < 0.4 ? ["work"] : ["personal"],
      });
    }
    if (weekday && random() < 0.68) {
      addTransaction({
        name: pick(["TfL Travel", "National Rail", "City Bikes", "Metro Bus"]),
        date: transactionDate(9), amount: amount(2.8, 19.6), wallet: pick(["checking", "credit"]),
        category: "publicTransport", budget: "transport", tags: random() < 0.7 ? ["work"] : ["personal"],
      });
    }
    if (random() < 0.25) {
      addTransaction({
        name: pick(restaurants), date: transactionDate(20), amount: amount(16, 74),
        wallet: pick(["checking", "credit", "credit"]), category: "restaurants", budget: "dining",
        tags: [random() < 0.3 ? "family" : "treat"],
      });
    }
    if (random() < 0.16) {
      addTransaction({
        name: pick(takeaways), date: transactionDate(19), amount: amount(9, 34),
        wallet: pick(["checking", "credit"]), category: "takeaway", budget: "dining", tags: ["treat"],
      });
    }
    if (!weekday && random() < 0.22) {
      addTransaction({
        name: pick(["The Oak Pub", "Cocktail Bar", "Riverside Taproom"]), date: transactionDate(21),
        amount: amount(12, 48), wallet: pick(["credit", "cash"]), category: "drinks", tags: ["personal", "treat"],
      });
    }
    if (dayIndex % 9 === 0) {
      addTransaction({
        name: pick(["Shell", "BP", "Esso"]), date: transactionDate(17), amount: amount(44, 86),
        wallet: "credit", category: "fuel", note: "Fuel", tags: ["essential"],
      });
    }
    if (dayIndex % 17 === 0) {
      addTransaction({
        name: pick(["Uber", "Bolt", "City Taxi"]), date: transactionDate(22), amount: amount(11, 36),
        wallet: "credit", category: "taxi", tags: ["personal"],
      });
    }
    if (random() < 0.075) {
      addTransaction({
        name: pick(entertainment), date: transactionDate(19), amount: amount(8, 46),
        wallet: pick(["checking", "credit"]), category: "entertainment", budget: "entertainment", tags: ["treat"],
      });
    }
    if (random() < 0.06) {
      addTransaction({
        name: pick(shops), date: transactionDate(15), amount: amount(18, 118),
        wallet: pick(["checking", "credit"]), category: "clothing", budget: "clothing", tags: ["personal"],
      });
    }
    if (random() < 0.06) {
      addTransaction({
        name: pick(householdShops), date: transactionDate(14), amount: amount(8, 58),
        wallet: pick(["checking", "credit"]), category: "household", tags: ["essential"],
      });
    }
    if (random() < 0.045) {
      addTransaction({
        name: pick(["Boots Pharmacy", "Superdrug", "Community Pharmacy"]), date: transactionDate(16),
        amount: amount(5, 32), wallet: pick(["checking", "cash"]), category: "pharmacy", tags: ["essential"],
      });
    }
    if (random() < 0.04) {
      addTransaction({
        name: pick(["Hair Studio", "Boots", "The Body Shop"]), date: transactionDate(15),
        amount: amount(10, 48), wallet: pick(["checking", "credit"]), category: "personalCare", tags: ["personal"],
      });
    }
    if (random() < 0.035) {
      addTransaction({
        name: pick(["Waterstones", "Bloom & Wild", "The Gift Shop"]), date: transactionDate(14),
        amount: amount(14, 72), wallet: "credit", category: "gifts", tags: ["family"],
      });
    }
    if (dayIndex % 8 === 0) {
      addTransaction({
        name: pick(["Café Roma", "Lyon Boulangerie", "Lisbon Tram", "Museum Shop"]),
        date: transactionDate(12), amount: amount(8, 55), wallet: "euro", category: "travel", tags: ["holiday"],
      });
    }
  }

  const finalDay = utcDate(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate(), 18);
  addTransaction({
    name: "Hotel reservation hold", date: finalDay, amount: 86.4, wallet: "credit", category: "travel",
    paid: false, note: "Pending card authorisation", tags: ["holiday"],
  });
  addTransaction({
    name: "Online order pending", date: finalDay, amount: 27.85, wallet: "credit", category: "household",
    paid: false, note: "Pending merchant settlement", tags: ["personal"],
  });

  for (const wallet of wallets) {
    let balance = wallet.openingBalance;
    for (const transaction of transactions) {
      if (transaction.paid && transaction.wallet === wallet.key) balance += transaction.amount;
    }
    wallet.balance = roundMoney(balance);
    delete wallet.openingBalance;
  }
  const credit = wallets.find((wallet) => wallet.key === "credit");
  credit.creditDueDate = utcDate(now.getUTCFullYear(), now.getUTCMonth() + 1, 15).toISOString();
  credit.creditBalanceToClear = 0;
  credit.creditBalanceOverrideEnabled = false;

  return {
    range: { start: start.toISOString(), end: end.toISOString() },
    wallets,
    categories,
    tags,
    budgets,
    objectives,
    transactions,
    transactionTags,
    appSettings: [
      { key: "baseCurrency", value: "GBP" },
      { key: "cashew", value: { cachedCurrencyExchange: { usd: 1, gbp: 0.79, eur: 0.86 } } },
    ],
  };
}

function requiredEnvironment(name) {
  const value = String(process.env[name] || "").trim();
  if (!value) throw new Error(`Set ${name} before running the seeder.`);
  return value;
}

async function request(baseUrl, path, { token = "", method = "GET", body, expected = [200] } = {}) {
  const headers = {};
  if (token) headers.Authorization = token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let result = null;
  if (text) {
    try { result = JSON.parse(text); } catch { result = { message: text }; }
  }
  if (!expected.includes(response.status)) {
    const detail = result?.message || text || response.statusText;
    const error = new Error(`${method} ${path} failed (${response.status}): ${detail}`);
    error.status = response.status;
    throw error;
  }
  return result;
}

async function authenticate(baseUrl, collection, identity, password) {
  return request(baseUrl, `/api/collections/${collection}/auth-with-password`, {
    method: "POST",
    body: { identity, password },
  });
}

async function totalRecords(baseUrl, collection, token) {
  const result = await request(baseUrl, `/api/collections/${collection}/records?perPage=1`, { token });
  return result.totalItems;
}

async function seedTestAccount() {
  const baseUrl = String(process.env.PB_URL || "http://127.0.0.1:8091").replace(/\/$/, "");
  const adminEmail = requiredEnvironment("PB_ADMIN_EMAIL");
  const adminPassword = requiredEnvironment("PB_ADMIN_PASSWORD");
  const testEmail = String(process.env.PB_TEST_EMAIL || DEFAULT_TEST_EMAIL).trim().toLowerCase();
  const testPassword = requiredEnvironment("PB_TEST_PASSWORD");
  if (testPassword.length < 12) throw new Error("PB_TEST_PASSWORD must contain at least 12 characters.");

  const now = process.env.DEMO_NOW ? new Date(process.env.DEMO_NOW) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error("DEMO_NOW must be a valid date.");
  const dataset = buildDemoDataset(now);

  const adminAuth = await authenticate(baseUrl, "_superusers", adminEmail, adminPassword);
  const adminToken = adminAuth.token;
  const escapedEmail = testEmail.replace(/'/g, "\\'");
  const existingUsers = await request(baseUrl, `/api/collections/users/records?perPage=1&filter=${encodeURIComponent(`email = '${escapedEmail}'`)}`, { token: adminToken });
  let testUser = existingUsers.items[0];
  if (testUser) {
    console.log(`Using existing test user: ${testEmail}`);
  } else {
    testUser = await request(baseUrl, "/api/collections/users/records", {
      token: adminToken,
      method: "POST",
      body: {
        email: testEmail,
        password: testPassword,
        passwordConfirm: testPassword,
        name: "Three Month Demo",
        verified: true,
      },
      expected: [200],
    });
    console.log(`Created test user: ${testEmail}`);
  }

  const testAuth = await authenticate(baseUrl, "users", testEmail, testPassword);
  const testToken = testAuth.token;
  const existingCounts = {};
  for (const collection of OWNED_COLLECTIONS) {
    existingCounts[collection] = await totalRecords(baseUrl, collection, testToken);
  }
  const populated = Object.entries(existingCounts).filter(([, count]) => count > 0);
  if (populated.length) {
    throw new Error(`Refusing to duplicate data in ${testEmail}; existing records: ${populated.map(([name, count]) => `${name}=${count}`).join(", ")}.`);
  }

  const otherTransactions = await request(baseUrl, `/api/collections/transactions/records?perPage=1&filter=${encodeURIComponent(`owner != '${testUser.id}'`)}`, { token: adminToken });
  const otherTransactionId = otherTransactions.items[0]?.id;
  if (otherTransactionId) {
    await request(baseUrl, `/api/collections/transactions/records/${otherTransactionId}`, { token: testToken, expected: [404] });
    console.log("Verified that the test account cannot read existing account transactions.");
  }

  const categoryIds = {};
  for (const category of dataset.categories.filter((item) => !item.parent).concat(dataset.categories.filter((item) => item.parent))) {
    const { key, parent, ...fields } = category;
    const record = await request(baseUrl, "/api/collections/categories/records", {
      token: testToken, method: "POST",
      body: { ...fields, parent: parent ? categoryIds[parent] : "", sourceId: `demo-v1-category-${key}` },
    });
    if (record.owner !== testUser.id) throw new Error("Ownership hook did not assign a category to the test user.");
    categoryIds[key] = record.id;
  }
  console.log(`Seeded ${dataset.categories.length} categories.`);

  const walletIds = {};
  for (const wallet of dataset.wallets) {
    const { key, paymentWallet, ...fields } = wallet;
    const record = await request(baseUrl, "/api/collections/wallets/records", {
      token: testToken, method: "POST",
      body: {
        ...fields,
        paymentWallet: paymentWallet ? walletIds[paymentWallet] : "",
        creditDueDate: fields.creditDueDate || "",
        creditBalanceToClear: fields.creditBalanceToClear || 0,
        creditBalanceOverrideEnabled: Boolean(fields.creditBalanceOverrideEnabled),
        archived: Boolean(fields.archived),
        sourceId: `demo-v1-wallet-${key}`,
      },
    });
    if (record.owner !== testUser.id) throw new Error("Ownership hook did not assign a wallet to the test user.");
    walletIds[key] = record.id;
  }
  console.log(`Seeded ${dataset.wallets.length} wallets.`);

  const tagIds = {};
  for (const tag of dataset.tags) {
    const { key, ...fields } = tag;
    const record = await request(baseUrl, "/api/collections/tags/records", {
      token: testToken, method: "POST", body: { ...fields, sourceId: `demo-v1-tag-${key}` },
    });
    tagIds[key] = record.id;
  }

  const budgetIds = {};
  for (const budget of dataset.budgets) {
    const { key, category, wallet, ...fields } = budget;
    const record = await request(baseUrl, "/api/collections/budgets/records", {
      token: testToken, method: "POST",
      body: {
        ...fields,
        category: category ? categoryIds[category] : "",
        wallet: wallet ? walletIds[wallet] : "",
        sourceId: `demo-v1-budget-${key}`,
      },
    });
    budgetIds[key] = record.id;
  }

  const objectiveIds = {};
  for (const objective of dataset.objectives) {
    const { key, wallet, ...fields } = objective;
    const record = await request(baseUrl, "/api/collections/objectives/records", {
      token: testToken, method: "POST",
      body: { ...fields, wallet: wallet ? walletIds[wallet] : "", sourceId: `demo-v1-objective-${key}` },
    });
    objectiveIds[key] = record.id;
  }
  console.log(`Seeded ${dataset.budgets.length} budgets, ${dataset.objectives.length} objectives, and ${dataset.tags.length} tags.`);

  const transactionIds = {};
  for (const [index, transaction] of dataset.transactions.entries()) {
    const record = await request(baseUrl, "/api/collections/transactions/records", {
      token: testToken, method: "POST",
      body: {
        ...transaction,
        wallet: transaction.wallet ? walletIds[transaction.wallet] : "",
        category: transaction.category ? categoryIds[transaction.category] : "",
        budget: transaction.budget ? budgetIds[transaction.budget] : "",
        objective: transaction.objective ? objectiveIds[transaction.objective] : "",
      },
    });
    transactionIds[transaction.sourceId] = record.id;
    if ((index + 1) % 50 === 0) console.log(`Seeded ${index + 1}/${dataset.transactions.length} transactions…`);
  }
  console.log(`Seeded ${dataset.transactions.length} transactions.`);

  for (const link of dataset.transactionTags) {
    await request(baseUrl, "/api/collections/transaction_tags/records", {
      token: testToken, method: "POST",
      body: {
        sourceId: `demo-v1-link-${link.transactionSourceId}-${link.tag}`,
        transaction: transactionIds[link.transactionSourceId],
        tag: tagIds[link.tag],
      },
    });
  }

  for (const setting of dataset.appSettings) {
    await request(baseUrl, "/api/collections/app_settings/records", {
      token: testToken, method: "POST",
      body: { ...setting, sourceId: `demo-v1-setting-${setting.key}` },
    });
  }

  const expectedCounts = {
    wallets: dataset.wallets.length,
    categories: dataset.categories.length,
    transactions: dataset.transactions.length,
    budgets: dataset.budgets.length,
    objectives: dataset.objectives.length,
    tags: dataset.tags.length,
    transaction_tags: dataset.transactionTags.length,
    app_settings: dataset.appSettings.length,
  };
  for (const [collection, expected] of Object.entries(expectedCounts)) {
    const actual = await totalRecords(baseUrl, collection, testToken);
    if (actual !== expected) throw new Error(`Verification failed for ${collection}: expected ${expected}, found ${actual}.`);
  }
  if (otherTransactionId) {
    await request(baseUrl, `/api/collections/transactions/records/${otherTransactionId}`, { token: testToken, expected: [404] });
  }

  console.log("\nDemo account seeded and verified:");
  console.log(`  Email: ${testEmail}`);
  console.log(`  Period: ${dataset.range.start.slice(0, 10)} through ${dataset.range.end.slice(0, 10)}`);
  for (const [collection, count] of Object.entries(expectedCounts)) console.log(`  ${collection}: ${count}`);
}

if (require.main === module) {
  seedTestAccount().catch((error) => {
    console.error(`\nSeed failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = {
  buildDemoDataset,
  startOfDemoPeriod,
  endOfDemoPeriod,
  seedTestAccount,
};
