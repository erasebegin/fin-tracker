/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3174063690")

  // add field
  collection.fields.addAt(9, new Field({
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

  // add field
  collection.fields.addAt(10, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_3292755704",
    "help": "",
    "hidden": false,
    "id": "relation105650625",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "category",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  // add field
  collection.fields.addAt(11, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_1308224162",
    "help": "",
    "hidden": false,
    "id": "relation1945302907",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "budget",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  // add field
  collection.fields.addAt(12, new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_2449496572",
    "help": "",
    "hidden": false,
    "id": "relation3113677057",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "objective",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3174063690")

  // remove field
  collection.fields.removeById("relation2087227935")

  // remove field
  collection.fields.removeById("relation105650625")

  // remove field
  collection.fields.removeById("relation1945302907")

  // remove field
  collection.fields.removeById("relation3113677057")

  return app.save(collection)
})
