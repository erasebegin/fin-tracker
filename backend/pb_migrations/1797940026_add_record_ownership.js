/// <reference path="../pb_data/types.d.ts" />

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

migrate((app) => {
  const usersCollection = app.findCollectionByNameOrId("users");

  for (const name of ownedCollections) {
    const collection = app.findCollectionByNameOrId(name);
    collection.fields.addAt(collection.fields.length, new Field({
      "cascadeDelete": true,
      "collectionId": usersCollection.id,
      "hidden": false,
      "id": "relation1797940026",
      "maxSelect": 1,
      "minSelect": 0,
      "name": "owner",
      "presentable": false,
      "required": false,
      "system": false,
      "type": "relation",
    }));
    collection.listRule = "owner = @request.auth.id";
    collection.viewRule = "owner = @request.auth.id";
    // Ownership is assigned from the authenticated request by ownership.pb.js.
    collection.createRule = "@request.auth.id != ''";
    collection.updateRule = "owner = @request.auth.id";
    collection.deleteRule = "owner = @request.auth.id";
    collection.indexes.push(`CREATE INDEX idx_${name}_owner ON ${name} (owner)`);
    app.save(collection);
  }

  // Before per-account workspaces, every account shared these records. Preserve
  // that legacy workspace under the oldest existing app user. New installations
  // have no users or records, so this is intentionally a no-op for them.
  const users = app.findAllRecords("users");
  users.sort((left, right) => String(left.get("created")).localeCompare(String(right.get("created"))));
  const legacyOwner = users[0];
  if (legacyOwner) {
    for (const name of ownedCollections) {
      app.db().newQuery(
        `UPDATE {{${name}}} SET {{owner}} = {:owner} WHERE {{owner}} = '' OR {{owner}} IS NULL`,
      ).bind({ owner: legacyOwner.id }).execute();
    }
  }
}, (app) => {
  for (const name of ownedCollections) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = "@request.auth.id != ''";
    collection.viewRule = "@request.auth.id != ''";
    collection.createRule = "@request.auth.id != ''";
    collection.updateRule = "@request.auth.id != ''";
    collection.deleteRule = "@request.auth.id != ''";
    collection.indexes = collection.indexes.filter((index) => !index.includes(`idx_${name}_owner`));
    collection.fields.removeById("relation1797940026");
    app.save(collection);
  }
});
