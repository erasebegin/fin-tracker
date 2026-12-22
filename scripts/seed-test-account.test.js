"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildDemoDataset,
  startOfDemoPeriod,
  endOfDemoPeriod,
} = require("./seed-test-account.js");

const NOW = new Date("2026-12-22T12:00:00.000Z");

test("demo data covers the first day of two months ago through today", () => {
  const dataset = buildDemoDataset(NOW);
  assert.equal(startOfDemoPeriod(NOW).toISOString(), "2026-10-01T00:00:00.000Z");
  assert.equal(endOfDemoPeriod(NOW).toISOString(), "2026-12-22T23:59:00.000Z");
  assert.equal(dataset.range.start, "2026-10-01T00:00:00.000Z");
  assert.equal(dataset.range.end, "2026-12-22T23:59:00.000Z");
  for (const transaction of dataset.transactions) {
    const date = new Date(transaction.date);
    assert.ok(date >= new Date(dataset.range.start), `${transaction.name} starts before the range`);
    assert.ok(date <= new Date(dataset.range.end), `${transaction.name} ends after the range`);
  }
});

test("demo data is deterministic and contains a substantial varied workspace", () => {
  const first = buildDemoDataset(NOW);
  const second = buildDemoDataset(NOW);
  assert.deepEqual(first, second);
  assert.ok(first.transactions.length >= 250, `Expected at least 250 transactions, received ${first.transactions.length}`);
  assert.ok(first.categories.length >= 30);
  assert.ok(first.wallets.length >= 6);
  assert.ok(first.budgets.length >= 7);
  assert.ok(first.objectives.length >= 3);
  assert.ok(first.tags.length >= 7);
  assert.ok(first.transactionTags.length >= 150);
  assert.equal(new Set(first.transactions.map((item) => item.sourceId)).size, first.transactions.length);
});

test("every month has salary and substantial expense activity", () => {
  const dataset = buildDemoDataset(NOW);
  for (const month of ["2026-10", "2026-11", "2026-12"]) {
    const transactions = dataset.transactions.filter((item) => item.date.startsWith(month));
    assert.ok(transactions.some((item) => item.category === "salary" && item.income), `${month} has salary`);
    assert.ok(transactions.filter((item) => !item.income && !item.transferId).length >= 45, `${month} has varied spending`);
  }
});

test("transaction amounts, relation keys, and tag links are valid", () => {
  const dataset = buildDemoDataset(NOW);
  const walletKeys = new Set(dataset.wallets.map((item) => item.key));
  const categoryKeys = new Set(dataset.categories.map((item) => item.key));
  const budgetKeys = new Set(dataset.budgets.map((item) => item.key));
  const objectiveKeys = new Set(dataset.objectives.map((item) => item.key));
  const tagKeys = new Set(dataset.tags.map((item) => item.key));
  const transactionIds = new Set(dataset.transactions.map((item) => item.sourceId));

  for (const transaction of dataset.transactions) {
    assert.ok(!transaction.wallet || walletKeys.has(transaction.wallet), transaction.sourceId);
    assert.ok(!transaction.category || categoryKeys.has(transaction.category), transaction.sourceId);
    assert.ok(!transaction.budget || budgetKeys.has(transaction.budget), transaction.sourceId);
    assert.ok(!transaction.objective || objectiveKeys.has(transaction.objective), transaction.sourceId);
    if (!transaction.transferId) {
      assert.ok(transaction.income ? transaction.amount > 0 : transaction.amount < 0, transaction.sourceId);
    }
    assert.equal(Number(transaction.amount.toFixed(2)), transaction.amount);
  }
  for (const link of dataset.transactionTags) {
    assert.ok(transactionIds.has(link.transactionSourceId));
    assert.ok(tagKeys.has(link.tag));
  }
  for (const category of dataset.categories) {
    assert.ok(!category.parent || categoryKeys.has(category.parent));
  }
});

test("all transfers have one outgoing and one incoming leg", () => {
  const dataset = buildDemoDataset(NOW);
  const groups = new Map();
  for (const transaction of dataset.transactions.filter((item) => item.transferId)) {
    const group = groups.get(transaction.transferId) || [];
    group.push(transaction);
    groups.set(transaction.transferId, group);
  }
  assert.ok(groups.size >= 12);
  for (const [transferId, group] of groups) {
    assert.equal(group.length, 2, transferId);
    assert.equal(group.filter((item) => item.income && item.amount > 0).length, 1, transferId);
    assert.equal(group.filter((item) => !item.income && item.amount < 0).length, 1, transferId);
    assert.equal(new Set(group.map((item) => item.date)).size, 1, transferId);
  }
});

test("wallet balances include every paid transaction and exclude pending ones", () => {
  const dataset = buildDemoDataset(NOW);
  const openingBalances = {
    checking: 2850,
    credit: -620,
    savings: 7600,
    euro: 340,
    cash: 95,
    archived: 0,
  };
  for (const wallet of dataset.wallets) {
    const movements = dataset.transactions
      .filter((item) => item.wallet === wallet.key && item.paid)
      .reduce((sum, item) => sum + item.amount, 0);
    assert.equal(wallet.balance, Math.round((openingBalances[wallet.key] + movements) * 100) / 100, wallet.key);
  }
  assert.ok(dataset.transactions.some((item) => !item.paid));
});
