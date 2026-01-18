const https = require('https');

function testUrl(url) {
    return new Promise((resolve) => {
        console.log(`Testing ${url}...`);
        https.get(url, (res) => {
            console.log(`Result: ${res.statusCode}`);
            resolve(res.statusCode === 200);
        }).on('error', (err) => {
            console.log(`Error: ${err.message}`);
            resolve(false);
        });
    });
}

async function run() {
    await testUrl("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=hello");
    await testUrl("https://translate.google.com/translate_tts?ie=UTF-8&q=hello&tl=en&client=tw-ob&total=1&idx=0&textlen=5&prev=input&ttsspeed=1");
}

run();
