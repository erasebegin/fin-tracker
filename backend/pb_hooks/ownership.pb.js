function assignOwnerAndValidateRelations(event) {
  if (!event.auth || !event.record || event.auth.collection().name !== "users") return event.next();

  // Keep this map inside the handler so PocketBase's pooled JS runtimes do not
  // depend on lexical variables captured from the hook file's top-level scope.
  const relationsByCollection = {
    wallets: {
      paymentWallet: "wallets",
    },
    categories: {
      parent: "categories",
    },
    transactions: {
      wallet: "wallets",
      category: "categories",
      budget: "budgets",
      objective: "objectives",
    },
    budgets: {
      category: "categories",
      wallet: "wallets",
    },
    objectives: {
      wallet: "wallets",
    },
    tags: {},
    transaction_tags: {
      transaction: "transactions",
      tag: "tags",
    },
    app_settings: {},
  };

  const ownerId = event.auth.id;
  event.record.set("owner", ownerId);

  const relations = relationsByCollection[event.record.collection().name] || {};
  for (const [field, collection] of Object.entries(relations)) {
    const relatedId = String(event.record.get(field) || "");
    if (!relatedId) continue;

    let related;
    try {
      related = event.app.findRecordById(collection, relatedId);
    } catch (_) {
      throw new BadRequestError(`The linked ${field} record does not exist.`);
    }
    if (String(related.get("owner") || "") !== ownerId) {
      throw new ForbiddenError(`The linked ${field} belongs to a different account.`);
    }
  }

  return event.next();
}

const ownedCollections = [
  "wallets",
  "categories",
  "transactions",
  "budgets",
  "objectives",
  "tags",
  "transaction_tags",
  "app_settings",
];

for (const collection of ownedCollections) {
  onRecordCreateRequest(assignOwnerAndValidateRelations, collection);
  onRecordUpdateRequest(assignOwnerAndValidateRelations, collection);
}
