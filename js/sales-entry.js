(() => {
  "use strict";
  const root = document.querySelector(".sales-content");
  if (!root || root.dataset.salesReady === "true") return;
  root.dataset.salesReady = "true";
  const $ = id => root.querySelector("#" + id);
  const money = value => (Number(value) || 0).toFixed(2);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const requestResult = request => new Promise((resolve,reject) => { request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error || new Error("Database request failed.")); });
  const transactionDone = tx => new Promise((resolve,reject) => { tx.oncomplete=resolve; tx.onabort=tx.onerror=()=>reject(tx.error || new Error("Database transaction failed.")); });
  const state = { db:null, salesDb:null, products:[], items:[], transactions:[], selectedProduct:null, editingId:null, dirty:false, nextNumber:1000, scannerStream:null, scannerFrame:null };
  const today = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
  const notify = (message,error=false) => { const node=$("salesStatus"); node.textContent=message; node.classList.toggle("is-error",error); };
  const total = () => state.items.reduce((sum,item)=>sum + Number(item.salesRate||0)*Number(item.quantity||0),0);
  const paid = () => Math.max(0,Number($("salesPaidAmount").value)||0);
  const outstanding = () => Math.max(0,total()-paid());

  async function openSalesDb() {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open("FABTEX_SALES_DB",1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains("sales_transactions")) db.createObjectStore("sales_transactions",{keyPath:"id"});
        if(!db.objectStoreNames.contains("metadata")) db.createObjectStore("metadata",{keyPath:"key"});
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error("Unable to open Sales database."));
      request.onblocked=()=>reject(new Error("Close other FABTEX tabs and reload to open Sales database."));
    });
  }
  async function readStore(db,name) {
    const tx=db.transaction(name,"readonly");
    const rows=await requestResult(tx.objectStore(name).getAll());
    await transactionDone(tx);
    return rows||[];
  }
  async function allocateNumber() {
    const tx=state.salesDb.transaction("metadata","readonly");
    const row=await requestResult(tx.objectStore("metadata").get("nextSalesNumber"));
    await transactionDone(tx);
    state.nextNumber=Math.max(1000,Number(row?.value)||1000);
    $("saleNumber").value="SLS-"+String(state.nextNumber).padStart(6,"0");
  }
  function normalize(value){return String(value??"").normalize("NFKC").trim().toLocaleLowerCase();}
  async function loadProducts() {
    if(!window.FABTEXDB) throw new Error("Shared FABTEX database service is unavailable.");
    state.db=await window.FABTEXDB.open();
    const required=["barcode_records","generic_code_balances","purchase_transactions","products"];
    const missing=required.filter(name=>!state.db.objectStoreNames.contains(name));
    if(missing.length) throw new Error("Missing shared product data: "+missing.join(", "));
    const [barcodes,purchases,balances,masters]=await Promise.all([
      readStore(state.db,"barcode_records"),readStore(state.db,"purchase_transactions"),
      readStore(state.db,"generic_code_balances"),readStore(state.db,"products")
    ]);
    const balanceMap=new Map(balances.map(row=>[String(row.genericCode),Number(row.availableQuantity)||0]));
    const byId=new Map();
    barcodes.filter(row=>row.status==="active").forEach(row=>{
      const key=String(row.id);
      byId.set(key,{
        id:key,barcode:String(row.reference||""),genericCode:String(row.genericCode||""),
        product:String(row.product||""),category:String(row.category||""),size:String(row.size||""),
        colour:String(row.colour||""),brand:String(row.brand||""),unit:String(row.unit||""),
        salesRate:Number(row.salesRate)||0,available:Number(row.quantity)||1,source:"barcode"
      });
    });
    const byGeneric=new Map();
    (purchases||[]).forEach(purchase=>(purchase.items||[]).forEach((line,index)=>{
      const code=String(line.genericCode||"").trim();
      if(!code) return;
      const key="generic:"+code;
      if(byGeneric.has(key)) return;
      byGeneric.set(key,{
        id:key,barcode:"",genericCode:code,product:String(line.product||""),
        category:String(line.category||""),size:String(line.size||""),colour:String(line.colour||""),
        brand:String(line.brand||""),unit:String(line.unit||""),
        salesRate:Number(line.salesRate)||0,available:balanceMap.get(code)||0,source:"generic"
      });
    }));
    const masterNames=new Set(masters.map(item=>normalize(item.name)));
    state.products=[...byId.values(),...byGeneric.values()]
      .filter(item=>item.product && (item.source==="barcode" || item.available>0))
      .map(item=>({...item,searchText:normalize([item.barcode,item.genericCode,item.product,item.category,item.size,item.colour,item.brand,item.unit].join(" "))}))
      .sort((a,b)=>a.product.localeCompare(b.product));
    renderSearchResults();
  }
  function productMatches(query) {
    const q=normalize(query);
    if(!q) return [];
    return state.products.filter(item=>item.searchText.includes(q) || q.split(/\s+/).every(token=>item.searchText.includes(token))).slice(0,30);
  }
  function renderSearchResults() {
    const query=$("salesProductSearch").value;
    const box=$("salesSearchResults");
    const rows=productMatches(query);
    box.replaceChildren();
    if(!normalize(query)){box.hidden=true;return;}
    if(!rows.length){
      const empty=document.createElement("div");empty.className="sales-search-option";empty.textContent="No matching products found.";box.append(empty);box.hidden=false;return;
    }
    rows.forEach(item=>{
      const button=document.createElement("button");button.type="button";button.className="sales-search-option";button.setAttribute("role","option");
      const title=document.createElement("strong");title.textContent=item.product;
      const details=document.createElement("small");
      details.textContent=[item.barcode&&("Barcode: "+item.barcode),item.genericCode&&("Code: "+item.genericCode),item.size&&("Size: "+item.size),item.colour&&("Colour: "+item.colour),item.brand].filter(Boolean).join(" • ");
      const rate=document.createElement("b");rate.textContent="₹ "+money(item.salesRate);
      button.append(title,details,rate);
      button.addEventListener("click",()=>selectProduct(item));
      box.append(button);
    });
    box.hidden=false;
  }
  function selectProduct(product) {
    state.selectedProduct=product;
    $("salesProductSearch").value=product.product+(product.size?" • "+product.size:"")+(product.colour?" • "+product.colour:"");
    $("salesSearchResults").hidden=true;
    addSelectedProduct();
  }
  function addSelectedProduct() {
    const item=state.selectedProduct;
    if(!item){notify("Select a product from the matching product list first.",true);$("salesProductSearch").focus();return;}
    const existing=state.items.find(row=>row.productId===item.id);
    if(existing) existing.quantity+=1;
    else state.items.push({...item,productId:item.id,quantity:1});
    state.selectedProduct=null;
    $("salesProductSearch").value="";
    renderItems();renderTotals();state.dirty=true;
    $("salesProductSearch").focus();
  }
  function renderItems() {
    const body=$("salesItemsBody");body.replaceChildren();
    if(!state.items.length){const row=document.createElement("tr");row.className="sales-empty-row";const cell=document.createElement("td");cell.colSpan=6;cell.textContent="Search and select a product to add it to this sale.";row.append(cell);body.append(row);return;}
    state.items.forEach((item,index)=>{
      const row=document.createElement("tr");
      const cells=[
        String(index+1),
        item.product+(item.size?" • "+item.size:"")+(item.colour?" • "+item.colour:""),
        null,null,"₹ "+money(Number(item.salesRate)*Number(item.quantity)),null
      ];
      cells.forEach((value,cellIndex)=>{
        const cell=document.createElement("td");
        if(cellIndex===2){
          const input=document.createElement("input");input.type="number";input.min="0";input.step="0.01";input.value=money(item.salesRate);input.setAttribute("aria-label","Sales rate for "+item.product);
          input.addEventListener("change",()=>{const rate=Number(input.value);if(!Number.isFinite(rate)||rate<0){input.value=money(item.salesRate);return;}item.salesRate=rate;state.dirty=true;renderItems();renderTotals();});
          cell.append(input);
        }else if(cellIndex===3){
          const control=document.createElement("div");control.className="sales-qty-control";
          const minus=document.createElement("button");minus.type="button";minus.textContent="−";minus.setAttribute("aria-label","Decrease quantity");
          const quantity=document.createElement("input");quantity.type="number";quantity.min="1";quantity.step="1";quantity.value=String(item.quantity);quantity.setAttribute("aria-label","Quantity for "+item.product);
          const plus=document.createElement("button");plus.type="button";plus.textContent="+";plus.setAttribute("aria-label","Increase quantity");
          minus.addEventListener("click",()=>changeQuantity(index,-1));plus.addEventListener("click",()=>changeQuantity(index,1));
          quantity.addEventListener("change",()=>{const n=Number(quantity.value);if(!Number.isInteger(n)||n<1){quantity.value=String(item.quantity);return;}item.quantity=n;state.dirty=true;renderItems();renderTotals();});
          control.append(minus,quantity,plus);cell.append(control);
        }else if(cellIndex===5){
          const remove=document.createElement("button");remove.type="button";remove.className="sales-remove-line";remove.textContent="×";remove.setAttribute("aria-label","Remove "+item.product);
          remove.addEventListener("click",()=>{state.items.splice(index,1);state.dirty=true;renderItems();renderTotals();});cell.append(remove);
        }else{cell.textContent=value; if(cellIndex===1)cell.className="sales-product-name";}
        row.append(cell);
      });
      body.append(row);
    });
  }
  function changeQuantity(index,delta){const item=state.items[index];if(!item)return;item.quantity=Math.max(1,item.quantity+delta);state.dirty=true;renderItems();renderTotals();}
  function renderTotals(){
    const subtotal=total(),paidValue=paid(),balance=Math.max(0,subtotal-paidValue);
    $("salesSubtotal").textContent="₹ "+money(subtotal);$("salesNetAmount").textContent="₹ "+money(subtotal);
    $("salesOutstanding").textContent=money(balance);
    if($("salesPaymentMode").value==="Credit" && $("salesPaidAmount").value==="") $("salesPaidAmount").value="0.00";
  }
  async function loadTransactions(){
    state.transactions=(await readStore(state.salesDb,"sales_transactions")).sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
    renderTransactions();
  }
  function renderTransactions(){
    const query=normalize($("salesTransactionSearch").value);const body=$("salesTransactionsBody");body.replaceChildren();
    const rows=state.transactions.filter(tx=>!query||normalize([tx.salesNo,tx.customer].join(" ")).includes(query));
    if(!rows.length){const row=document.createElement("tr");const cell=document.createElement("td");cell.colSpan=8;cell.textContent="No sales transactions found.";row.append(cell);body.append(row);return;}
    rows.forEach(tx=>{
      const row=document.createElement("tr");
      [tx.salesNo,tx.date,tx.customer,String(tx.items.length), "₹ "+money(tx.net), "₹ "+money(tx.paid), "₹ "+money(tx.balance)].forEach(value=>{const cell=document.createElement("td");cell.textContent=value;row.append(cell);});
      const actions=document.createElement("td");
      const edit=document.createElement("button");edit.type="button";edit.className="sales-row-action";edit.textContent="Edit";edit.addEventListener("click",()=>loadSale(tx));
      const print=document.createElement("button");print.type="button";print.className="sales-row-action";print.textContent="Print";print.addEventListener("click",()=>{loadSale(tx);window.print();});
      actions.append(edit,print);row.append(actions);body.append(row);
    });
  }
  function loadSale(tx){
    state.editingId=tx.id;state.items=tx.items.map(item=>({...item}));$("saleNumber").value=tx.salesNo;
    $("saleDate").value=tx.date;$("saleCustomer").value=tx.customer;$("salesPaymentMode").value=tx.paymentMode;
    $("salesPaidAmount").value=money(tx.paid);state.dirty=false;renderItems();renderTotals();showTab("entry");
    $("salesEditButton").disabled=false;notify("Sale loaded. Edit the details and select Save Sale to update it.");
  }
  function showTab(tab){
    const entry=tab==="entry";$("saleEntryPanel").hidden=!entry;$("salesTransactionsPanel").hidden=entry;
    $("saleEntryTab").classList.toggle("is-active",entry);$("salesTransactionsTab").classList.toggle("is-active",!entry);
    $("saleEntryTab").setAttribute("aria-selected",String(entry));$("salesTransactionsTab").setAttribute("aria-selected",String(!entry));
    if(!entry)loadTransactions().catch(error=>notify(error.message,true));
  }
  async function saveSale(){
    if(!state.items.length){notify("Add at least one product before saving the sale.",true);return;}
    const net=total(),paidValue=paid();
    if(paidValue>net){notify("Paid Amount cannot be greater than Net Amount.",true);$("salesPaidAmount").focus();return;}
    if(!String($("saleCustomer").value).trim()){notify("Enter or select a customer.",true);$("saleCustomer").focus();return;}
    const button=$("salesSaveButton");button.disabled=true;
    const isNew=!state.editingId;
    const tx=state.salesDb.transaction(["sales_transactions","metadata"],"readwrite");
    const store=tx.objectStore("sales_transactions"),metadata=tx.objectStore("metadata");
    const salesNo=$("saleNumber").value||"SLS-"+String(state.nextNumber).padStart(6,"0");
    const record={
      id:state.editingId||"sale-"+(window.crypto?.randomUUID?crypto.randomUUID():Date.now()),
      salesNo,date:$("saleDate").value,customer:$("saleCustomer").value.trim(),
      paymentMode:$("salesPaymentMode").value,items:state.items.map(item=>({
        productId:item.productId,barcode:item.barcode,genericCode:item.genericCode,product:item.product,
        category:item.category,size:item.size,colour:item.colour,brand:item.brand,unit:item.unit,
        salesRate:Number(item.salesRate),quantity:Number(item.quantity),amount:Number(item.salesRate)*Number(item.quantity)
      })),subtotal:net,net,paid:paidValue,balance:Math.max(0,net-paidValue),
      createdAt:state.editingId?(state.transactions.find(row=>row.id===state.editingId)?.createdAt||new Date().toISOString()):new Date().toISOString(),
      updatedAt:new Date().toISOString()
    };
    try{
      store.put(record);
      if(isNew)metadata.put({key:"nextSalesNumber",value:state.nextNumber+1});
      await transactionDone(tx);
      state.editingId=record.id;state.dirty=false;$("salesEditButton").disabled=false;
      await loadTransactions();notify("Sale "+record.salesNo+" saved successfully on this device. You can print it now or switch to Transactions.");
    }catch(error){notify("Sale could not be saved: "+error.message,true);}
    finally{button.disabled=false;}
  }
  async function startNewSale(){
    if(state.dirty && !window.confirm("Discard unsaved changes and start a new sale?")) return;
    state.editingId=null;state.items=[];state.dirty=false;
    $("saleDate").value=today();$("saleCustomer").value="Walk-in Customer";
    $("salesPaymentMode").value="Cash";$("salesPaidAmount").value="0.00";$("salesEditButton").disabled=true;
    await allocateNumber();renderItems();renderTotals();notify("New sale is ready.");
  }
  function editCurrentSale(){
    if(!state.editingId){notify("Open a saved sale from Transactions before editing it.",true);return;}
    state.dirty=true;notify("Edit mode enabled. Make changes and select Save Sale to update.");
    $("saleCustomer").focus();
  }
  function printInvoice(){
    if(!state.items.length){notify("Add or open a sale before printing an invoice.",true);return;}
    window.print();
  }
  async function startScanner(){
    const dialog=$("salesScannerDialog"),video=$("salesScannerVideo"),message=$("salesScannerMessage");
    if(!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia){
      $("salesProductSearch").focus();notify("Camera scanning is not supported here. Enter the barcode manually in Product Search.");return;
    }
    try{
      const detector=new BarcodeDetector({formats:["ean_13","ean_8","code_128","upc_a","upc_e","qr_code"]});
      state.scannerStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
      video.srcObject=state.scannerStream;await video.play();dialog.showModal();message.textContent="Hold the barcode inside the camera view.";
      const scan=async()=>{
        if(!dialog.open)return;
        try{
          const codes=await detector.detect(video);
          if(codes.length){$("salesProductSearch").value=codes[0].rawValue;stopScanner();dialog.close();renderSearchResults();const matches=productMatches(codes[0].rawValue);if(matches.length===1)selectProduct(matches[0]);else $("salesProductSearch").focus();return;}
        }catch(_){}
        state.scannerFrame=requestAnimationFrame(scan);
      };
      scan();
    }catch(error){
      stopScanner();$("salesProductSearch").focus();notify("Unable to start camera scanner. Enter the barcode manually in Product Search. "+error.message,true);
    }
  }
  function stopScanner(){
    if(state.scannerFrame)cancelAnimationFrame(state.scannerFrame);state.scannerFrame=null;
    if(state.scannerStream){state.scannerStream.getTracks().forEach(track=>track.stop());state.scannerStream=null;}
    $("salesScannerVideo").srcObject=null;
  }
  $("saleEntryTab").addEventListener("click",async()=>{
    if(state.editingId && !state.dirty && state.items.length && window.confirm("Start a new sale? The current sale has already been saved.")) await startNewSale();
    showTab("entry");
  });
  $("salesTransactionsTab").addEventListener("click",()=>showTab("transactions"));
  $("salesProductSearch").addEventListener("input",()=>{state.selectedProduct=null;renderSearchResults();});
  $("salesProductSearch").addEventListener("keydown",event=>{
    if(event.key==="Enter"){event.preventDefault();const rows=productMatches($("salesProductSearch").value);if(rows.length===1)selectProduct(rows[0]);else if(rows.length>1){$("salesSearchResults").querySelector("button")?.focus();}else notify("No matching product found. Check the barcode or search text.",true);}
    if(event.key==="Escape")$("salesSearchResults").hidden=true;
  });
  $("salesAddItemButton").addEventListener("click",addSelectedProduct);
  $("salesScanButton").addEventListener("click",startScanner);
  $("salesCloseScanner").addEventListener("click",()=>{$("salesScannerDialog").close();stopScanner();});
  $("salesScannerDialog").addEventListener("close",stopScanner);
  $("salesPaymentMode").addEventListener("change",()=>{
    if($("salesPaymentMode").value==="Credit")$("salesPaidAmount").value="0.00";
    else if(Number($("salesPaidAmount").value)===0)$("salesPaidAmount").value=money(total());
    state.dirty=true;renderTotals();
  });
  $("salesPaidAmount").addEventListener("input",()=>{state.dirty=true;renderTotals();});
  $("salesSaveButton").addEventListener("click",saveSale);
  $("salesEditButton").addEventListener("click",editCurrentSale);
  $("salesPrintButton").addEventListener("click",printInvoice);
  $("salesTransactionSearch").addEventListener("input",renderTransactions);
  document.addEventListener("click",event=>{if(!event.target.closest(".sales-search-row"))$("salesSearchResults").hidden=true;});
  window.addEventListener("beforeunload",event=>{if(state.dirty){event.preventDefault();event.returnValue="";}});
  $("saleDate").value=today();$("salesEditButton").disabled=true;
  Promise.all([openSalesDb()]).then(async([db])=>{
    state.salesDb=db;await Promise.all([loadProducts(),loadTransactions(),allocateNumber()]);
    $("salesPaidAmount").value="0.00";renderItems();renderTotals();
    notify("Sales Entry ready. Product search is available from saved barcode and purchase records.");
  }).catch(error=>notify("Sales module initialization failed: "+error.message,true));
})();