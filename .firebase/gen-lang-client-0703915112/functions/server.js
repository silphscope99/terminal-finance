const { onRequest } = require('firebase-functions/v2/https');
  const server = import('firebase-frameworks');
  exports.ssrgenlangclient0703915 = onRequest({"region":"us-central1"}, (req, res) => server.then(it => it.handle(req, res)));
  