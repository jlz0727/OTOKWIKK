const fs = require('fs');

async function run() {
  try {
    let r = await fetch('https://api.microlink.io?url=https://www.vikingbags.com/blogs/news/which-is-better-underbone-vs-backbone-motorcycle');
    let d = await r.json();
    console.log(d.data && d.data.image ? d.data.image.url : 'NO IMAGE');
  } catch (e) {
    console.log('ERROR', e);
  }
}
run();
