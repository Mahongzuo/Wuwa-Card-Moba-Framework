import Wiki from '../waves-plugin-main/components/Wiki.js';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

async function testFetch() {
    const wiki = new Wiki();
    const weapons = [
        "苍鳞千嶂", "掣傀之手", "时和岁稔", "赫奕流明",
        "琼枝冰绡", "诸方玄枢", "星序协响", "裁春"
    ];

    for (const name of weapons) {
        console.log(`Fetching ${name}...`);
        const res = await wiki.getRecord(name, '1106'); // 1106 is weapon type
        if (res.status) {
            console.log(`Found ${name}: ${res.record.content.contentUrl}`);
        } else {
            console.log(`Failed to find ${name}: ${res.msg}`);
        }
    }
}

testFetch();
