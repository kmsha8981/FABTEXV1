/* FAB-6 — Shared Business Setup module navigation. */
(() => {
  "use strict";
  const root=document.querySelector(".business-setup-content");
  if(!root || root.dataset.initialized==="true") return;
  root.dataset.initialized="true";
  const moduleTabs=[...root.querySelectorAll("[data-business-module]")];
  const modulePanels=[...root.querySelectorAll("[data-business-panel]")];
  moduleTabs.forEach(tab=>tab.addEventListener("click",()=>{
    const selected=tab.dataset.businessModule;
    moduleTabs.forEach(item=>item.classList.toggle("is-active",item===tab));
    modulePanels.forEach(panel=>{panel.hidden=panel.dataset.businessPanel!==selected;});
  }));
  const listTabs=[...root.querySelectorAll('.product-master-tabs input[type="radio"]')];
  const listPanels=[...root.querySelectorAll(".product-master-panel")];
  function updateList(){
    const selected=listTabs.find(tab=>tab.checked);
    listPanels.forEach(panel=>{panel.style.display=selected && panel.id==="panel-"+selected.id.replace("pm-","")?"block":"none";});
  }
  listTabs.forEach(tab=>tab.addEventListener("change",updateList));
  updateList();
})();