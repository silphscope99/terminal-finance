const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  page.on('requestfailed', request => {
    console.log('REQUEST FAILED:', request.url(), request.failure()?.errorText);
  });

  console.log("Navigating to URL...");
  await page.goto('https://ssrgenlangclient0703915-h2uvbp6nxa-uc.a.run.app', { waitUntil: 'networkidle0' });
  
  console.log("Waiting for 3 seconds...");
  await new Promise(r => setTimeout(r, 3000));
  
  console.log("Done.");
  await browser.close();
})();
