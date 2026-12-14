import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),screenshots=path.join(root,'docs/screenshots')
const state=JSON.parse(fs.readFileSync(path.join(root,'.local/e2e-state.json'),'utf8'))
const browser=await chromium.launch({headless:true,channel:'msedge'})
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  await page.goto('http://localhost:5173/login');await page.locator('input[name=identity]').fill('reellab_admin_test');await page.locator('input[name=password]').fill(process.env.REELLAB_TEST_ADMIN_PASSWORD);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL('http://localhost:5173/')
  for(const [route,name] of [['/','home-desktop.png'],[`/watch/${state.videoId}`,'video-playback-desktop.png'],['/admin','admin-dashboard.png'],['/admin/users','admin-users.png'],['/profile','profile-desktop.png'],['/settings','settings-desktop.png']]){
    await page.goto('http://localhost:5173'+route);await page.waitForLoadState('networkidle');await page.locator('h1').first().waitFor();await page.waitForTimeout(1600)
    if(route==='/admin')console.log('Rendered pie sectors:',await page.locator('.recharts-pie-sector').count())
    await page.screenshot({path:path.join(screenshots,name),fullPage:true})
  }
  await page.setViewportSize({width:390,height:844});await page.goto('http://localhost:5173/explore');await page.waitForLoadState('networkidle');await page.screenshot({path:path.join(screenshots,'explore-mobile.png'),fullPage:true})
  console.log('Final screenshots captured from the cleaned live application.')
} finally {await browser.close()}
