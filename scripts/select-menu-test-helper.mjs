export async function selectMenuValue(control,value){
 if(await control.evaluate(el=>el.tagName==="SELECT"))return control.selectOption(value);
 await control.click();
 const id=await control.getAttribute("aria-controls");
 await control.page().locator('[id='+JSON.stringify(id)+'] [role="option"][data-value='+JSON.stringify(value)+']').click();
}
export async function readMenuValue(control){
 return await control.evaluate(el=>el.tagName==="SELECT"?el.value:el.dataset.value);
}
