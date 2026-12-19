/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  return app.db().newQuery("UPDATE {{wallets}} SET {{accountType}} = 'debit' WHERE {{accountType}} = ''").execute();
}, (app) => {
  return app.db().newQuery("UPDATE {{wallets}} SET {{accountType}} = ''").execute();
});
