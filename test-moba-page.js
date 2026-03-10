// 使用 Puppeteer 测试 MOBA 页面
const puppeteer = require('puppeteer');

(async () => {
  console.log('启动浏览器...');
  const browser = await puppeteer.launch({
    headless: false, // 显示浏览器窗口
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  
  // 监听控制台消息
  page.on('console', msg => {
    console.log('控制台:', msg.type(), msg.text());
  });

  // 监听页面错误
  page.on('pageerror', error => {
    console.error('页面错误:', error.message);
  });

  try {
    console.log('\n1. 导航到 http://localhost:5173/moba.html');
    await page.goto('http://localhost:5173/moba.html', {
      waitUntil: 'networkidle2',
      timeout: 10000
    });

    // 截图 1: 大厅页面
    await page.screenshot({ path: 'screenshot-lobby.png', fullPage: true });
    console.log('✓ 页面加载成功,截图已保存: screenshot-lobby.png');

    // 检查大厅按钮
    console.log('\n2. 检查大厅按钮:');
    const buttons = await page.$$('.lobby-btn');
    console.log(`   找到 ${buttons.length} 个按钮`);

    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      const title = await btn.$eval('.btn-title', el => el.textContent);
      const isDisabled = await btn.evaluate(el => el.disabled);
      console.log(`   [${i + 1}] ${title.trim()} - ${isDisabled ? '禁用' : '可点击'}`);
    }

    // 检查 1v1对战 和 3v3对战 按钮状态
    console.log('\n3. 验证 PVP 按钮状态:');
    const pvpButtons = await page.$$('[data-match="pvp"]');
    for (const btn of pvpButtons) {
      const title = await btn.$eval('.btn-title', el => el.textContent);
      const isDisabled = await btn.evaluate(el => el.disabled);
      console.log(`   ${title.trim()}: ${isDisabled ? '❌ 禁用(不应该)' : '✓ 可点击(正确)'}`);
    }

    // 点击 1v1对战
    console.log('\n4. 点击 "1v1 对战" 按钮...');
    const oneVOneBtn = await page.$('[data-mode="1v1"][data-match="pvp"]');
    if (oneVOneBtn) {
      await oneVOneBtn.click();
      await new Promise(resolve => setTimeout(resolve, 2000)); // 等待页面切换

      // 截图 2: P2P 连接页面
      await page.screenshot({ path: 'screenshot-p2p.png', fullPage: true });
      console.log('✓ P2P 页面已显示,截图已保存: screenshot-p2p.png');

      // 验证 P2P 页面元素
      console.log('\n5. 验证 P2P 连接页面元素:');
      
      const p2pScreen = await page.$('#p2p-screen');
      const isHidden = await p2pScreen.evaluate(el => el.classList.contains('hidden'));
      console.log(`   P2P 页面可见: ${!isHidden ? '✓ 是' : '❌ 否'}`);

      // 检查 "创建房间" 部分
      const createSection = await page.$('.p2p-section h3');
      const createTitle = await createSection?.evaluate(el => el.textContent);
      console.log(`   创建房间标题: ${createTitle || '未找到'}`);

      const peerId = await page.$eval('#my-peer-id', el => el.textContent);
      console.log(`   Peer ID: ${peerId}`);

      // 检查 "加入房间" 部分
      const joinInput = await page.$('#join-peer-id');
      const joinBtn = await page.$('#join-btn');
      console.log(`   加入房间输入框: ${joinInput ? '✓ 存在' : '❌ 不存在'}`);
      console.log(`   加入按钮: ${joinBtn ? '✓ 存在' : '❌ 不存在'}`);

      // 检查返回按钮
      const backBtn = await page.$('#p2p-back');
      console.log(`   返回按钮: ${backBtn ? '✓ 存在' : '❌ 不存在'}`);

    } else {
      console.error('❌ 未找到 1v1对战 按钮');
    }

    console.log('\n\n测试完成!');
    console.log('请查看截图文件:');
    console.log('  - screenshot-lobby.png (大厅页面)');
    console.log('  - screenshot-p2p.png (P2P 连接页面)');

  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    await page.screenshot({ path: 'screenshot-error.png', fullPage: true });
  } finally {
    // 保持浏览器打开 10 秒以便查看
    console.log('\n浏览器将在 10 秒后关闭...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    await browser.close();
  }
})();
