const urls = [
  'https://unsplash.com/photos/a-car-parked-on-a-road-8kcsgLDAETg'
];

async function run() {
  for (let url of urls) {
    try {
      let r = await fetch('https://api.microlink.io?url=' + encodeURIComponent(url));
      let d = await r.json();
      let imageUrl = d.data && d.data.image ? d.data.image.url : 'NO IMAGE';
      if (imageUrl.includes('images.unsplash.com')) {
         imageUrl = imageUrl.split('?')[0] + '?auto=format&fit=crop&w=720&q=80';
      }
      console.log(imageUrl);
    } catch (e) {
      console.log('ERROR for ' + url);
    }
  }
}
run();
