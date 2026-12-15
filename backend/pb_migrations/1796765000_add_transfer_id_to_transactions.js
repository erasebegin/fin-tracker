/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3174063690");

  collection.fields.addAt(13, new Field({
    "autogeneratePattern": "",
    "help": "Groups paired outgoing and incoming transaction records.",
    "hidden": false,
    "id": "text3690011220",
    "max": 255,
    "min": 0,
    "name": "transferId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }));

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3174063690");
  collection.fields.removeById("text3690011220");
  return app.save(collection);
});
