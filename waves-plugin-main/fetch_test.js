import Wiki from './components/Wiki.js';
import fs from 'fs';
import path from 'path';

// Mock logger if needed
global.logger = {
    mark: (...args) => console.log(...args),
    blue: (s) => s,
    cyan: (s) => s,
    red: (s) => s,
    green: (s) => s
};

async function testFetch() {
    const wiki = new Wiki();
    const weapons = [
        "苍鳞千嶂", "掣傀之手", "时和岁稔", "赫奕流明",
        "琼枝冰绡", "诸方玄枢", "星序协响", "裁春"
    ];

    const results = {};

    for (const name of weapons) {
        process.stdout.write(`Fetching ${name}... `);
        try {
            const res = await wiki.getRecord(name, '1106');
            if (res.status) {
                console.log(`OK: ${res.record.content.contentUrl}`);
                results[name] = res.record.content.contentUrl;
            } else {
                console.log(`Failed: ${res.msg}`);
            }
        } catch (e) {
            console.log(`Error: ${e.message}`);
        }
    }

    fs.writeFileSync('../bp-simulator/weapon_urls.json', JSON.stringify(results, null, 2));
    console.log("Saved to weapon_urls.json");
}

testFetch();
