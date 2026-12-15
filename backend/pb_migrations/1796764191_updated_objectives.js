/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_2449496572")

  // add field
  collection.fields.addAt(6, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_120182150",
    "help": "",
    "hidden": false,
    "id": "relation2087227935",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "wallet",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_2449496572")

  // remove field
  collection.fields.removeById("relation2087227935")

  return app.save(collection)
})
