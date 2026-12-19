/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wallets");

  collection.fields.addAt(collection.fields.length, new Field({
    "hidden": false,
    "id": "select400000001",
    "maxSelect": 1,
    "name": "accountType",
    "presentable": false,
    "required": true,
    "system": false,
    "type": "select",
    "values": ["debit", "credit", "other"]
  }));
  collection.fields.addAt(collection.fields.length, new Field({
    "hidden": false,
    "id": "date4000000002",
    "max": "",
    "min": "",
    "name": "creditDueDate",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "date"
  }));
  collection.fields.addAt(collection.fields.length, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_120182150",
    "hidden": false,
    "id": "relation400000003",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "paymentWallet",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }));

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("wallets");
  collection.fields.removeById("select400000001");
  collection.fields.removeById("date4000000002");
  collection.fields.removeById("relation400000003");
  return app.save(collection);
});
