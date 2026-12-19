/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  app.db().newQuery("UPDATE {{wallets}} SET {{accountType}} = 'debit' WHERE {{accountType}} = ''").execute();
}, (app) => {
  app.db().newQuery("UPDATE {{wallets}} SET {{accountType}} = ''").execute();
});
