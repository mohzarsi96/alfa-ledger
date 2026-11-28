const {chromium} = require('playwright-core');
const P=[[527,1892,3],[527,1867,3],[587,1880,2],[514,1873,3],[530,1873,3],[495,1892,3],[524,1778,3],[648,1880,3],[667,1880,3],[632,1886,2],[667,1873,3],[508,1797,3],[508,1797,3],[508,1794,3],[518,1810,3],[527,1753,3],[527,1759,3],[527,1784,3],[530,1778,3],[625,1778,2],[530,1791,3],[521,1803,3],[511,1791,3],[514,1822,3],[521,1816,3],[527,1746,3],[527,1778,3],[495,1067,2],[511,1289,2],[699,1613,2],[464,1156,2],[543,1254,2],[695,1708,2],[429,1257,2],[527,1194,2],[727,1613,2],[441,1441,2],[524,1365,2],[746,1638,2],[441,1568,2],[540,1276,2],[762,1651,2],[438,1568,2],[524,1283,2],[740,1670,2],[451,1530,2],[492,1257,2],[746,1708,2],[279,1899,2],[298,1800,2],[302,1819,2],[298,1800,2],[314,1800,2],[318,1775,2]];
(async () => {
  const b = await chromium.launch({channel: 'chrome', headless: true});
  for (const theme of ['light', 'dark']) {
    const pg = await b.newPage({viewport: {width: 1920, height: 1080}, deviceScaleFactor: 2, colorScheme: theme});
    await pg.goto('http://localhost:5090/'); await pg.waitForTimeout(800);
    await pg.evaluate(P => {
      state.panels = P.map(([w,h,qty],i)=>({mark:'W'+(i+1),w,h,qty,lock:false,gx:'',gy:''}));
      state.stocks.forEach(s=>s.use=false); state.stocks.push({name:'',w:2140,h:3660,qty:'',use:true});
      state.trimX=0; state.trimY=0; state.kerf=0; state.effort='auto';
      ['trimX','trimY','kerf','effort'].forEach(k=>document.querySelector('#'+k).value=state[k]);
      renderPanels(); renderStocks();
    }, P);
    await pg.waitForTimeout(300);
    if (theme === 'light') await pg.screenshot({path: 'cap/input.png'});
    await pg.click('#run'); await pg.waitForTimeout(700);
    if (theme === 'light') await pg.screenshot({path: 'cap/running.png'});
    await pg.waitForFunction(() => document.querySelector('#run').textContent === 'Optimise', null, {timeout: 120000});
    await pg.waitForTimeout(500);
    await pg.evaluate(() => document.querySelector('#results').scrollIntoView());
    await pg.waitForTimeout(300);
    await pg.screenshot({path: `cap/results-${theme}.png`});
    await pg.locator('.pat').first().screenshot({path: `cap/pattern-${theme}.png`});
    if (theme === 'light') {
      const status = await pg.evaluate(() => document.querySelector('#status').innerText);
      const res = await pg.evaluate(() => ({patterns: lastRes.patterns.map(p => ({sheetW: p.sheetW, sheetH: p.sheetH, count: p.count, yield: p.yield, placed: p.placed, cuts: p.cuts, offcuts: p.offcuts})), trimX: lastRes.trimX, trimY: lastRes.trimY,
        kpi: [...document.querySelectorAll('.kpi')].map(k => k.innerText.replace(/\n/g, ' | '))}));
      require('fs').writeFileSync('cap/res.json', JSON.stringify(res)); console.log(status); console.log(res.kpi.join('\n'));
    }
    await pg.close();
  }
  await b.close();
})();
