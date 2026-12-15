import assert from 'node:assert/strict';
export async function pane(page,key){
 const button=page.locator('[role=tabpanel]:visible .pane-nav button[data-pane-target="'+key+'"]');
 if(await button.count()&&await button.isVisible())await button.click();
}
export async function settings(page){await page.getByRole('button',{name:'Instellingen',exact:true}).click();await page.locator('#settings-dialog').waitFor();}
export async function assertFrame(page){
 const r=await page.evaluate(()=>{window.scrollTo(0,200);const h=document.querySelector('.top').getBoundingClientRect(),f=document.querySelector('.app-footer').getBoundingClientRect(),m=document.querySelector('.shell').getBoundingClientRect();return {w:innerWidth,h:innerHeight,docW:document.documentElement.scrollWidth,docH:document.documentElement.scrollHeight,bodyH:document.body.scrollHeight,scrollY:scrollY,headerTop:h.top,footerBottom:f.bottom,mainTop:m.top,mainBottom:m.bottom,footerTop:f.top};});
 assert.ok(r.docW<=r.w+1&&r.docH<=r.h+1&&r.bodyH<=r.h+1&&r.scrollY===0&&r.headerTop>=-1&&r.footerBottom<=r.h+1&&r.mainBottom<=r.footerTop+1,'fixed viewport: '+JSON.stringify(r));
}

export async function revealTab(page,name){
 const tab=page.getByRole('tab',{name,exact:true,includeHidden:true});
 if(!await tab.isVisible()){await page.getByRole('button',{name:'Meer',exact:true}).click();}
 return tab;
}
export async function clickTab(page,name){await (await revealTab(page,name)).click();}
