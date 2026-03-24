const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  await page.goto('https://ssrgenlangclient0703915-h2uvbp6nxa-uc.a.run.app', { waitUntil: 'networkidle0' });
  
  const html = await page.content();
  console.log("HTML length:", html.length);
  if (html.includes('INITIALIZING')) {
    console.log("Found INITIALIZING text");
  } else {
    console.log("No INITIALIZING text found");
  }
  if (html.includes('password')) {
     console.log("Found password text");
  }
  
  await browser.close();
})();
