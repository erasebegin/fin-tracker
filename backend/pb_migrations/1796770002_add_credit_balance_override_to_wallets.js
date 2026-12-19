/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wallets");

  collection.fields.addAt(collection.fields.length, new Field({
    "help": "",
    "hidden": false,
    "id": "number400000004",
    "max": null,
    "min": null,
    "name": "creditBalanceToClear",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }));
  collection.fields.addAt(collection.fields.length, new Field({
    "help": "",
    "hidden": false,
    "id": "bool400000005",
    "name": "creditBalanceOverrideEnabled",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }));

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("wallets");
  collection.fields.removeById("number400000004");
  collection.fields.removeById("bool400000005");
  return app.save(collection);
});
