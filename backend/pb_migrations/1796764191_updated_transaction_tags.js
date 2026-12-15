/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_2475693058")

  // add field
  collection.fields.addAt(2, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_3174063690",
    "help": "",
    "hidden": false,
    "id": "relation1916208593",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "transaction",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  // add field
  collection.fields.addAt(3, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_1219621782",
    "help": "",
    "hidden": false,
    "id": "relation59357059",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "tag",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_2475693058")

  // remove field
  collection.fields.removeById("relation1916208593")

  // remove field
  collection.fields.removeById("relation59357059")

  return app.save(collection)
})
