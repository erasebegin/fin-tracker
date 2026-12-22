/// <reference path="../pb_data/types.d.ts" />

// Allow visitors to create their own account with an email address and password.
// Financial records remain isolated by the owner rules in add_record_ownership.
migrate((app) => {
  const collection = app.findCollectionByNameOrId("users");

  unmarshal({
    "createRule": "",
    "passwordAuth": {
      "enabled": true,
      "identityFields": ["email"],
    },
  }, collection);

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("users");

  unmarshal({
    "createRule": null,
    "passwordAuth": {
      "enabled": true,
      "identityFields": ["email"],
    },
  }, collection);

  return app.save(collection);
});
