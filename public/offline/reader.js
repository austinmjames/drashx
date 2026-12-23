(() => {
  "use strict";
  const {catalog:decodeCatalog,decodeBook,search,maxBookBytes}=globalThis.DrashxOfflineData;
  const get=id=>document.getElementById(id);
  const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  const saved=new Map(),selected=new Set();
  let catalog=[],db,busy=false,activeBook=null,activeChapter=null;
  const media=matchMedia("(prefers-color-scheme: dark)");
  function theme(){
    let value="system";
    try{value=JSON.parse(localStorage.getItem("drashx-reader-prefs")||"null")?.theme||"system";}catch{/* no persisted preferences */}
    document.documentElement.classList.toggle("dark",value==="dark"||(value!=="light"&&media.matches));
  }
  theme();media.addEventListener?.("change",theme);
  const status=text=>{get("status").textContent=text;};
  const error=text=>{get("error").textContent=text;get("error").hidden=!text;};
  const formatBytes=bytes=>bytes<1024*1024?Math.max(1,Math.ceil(bytes/1024))+" KB":(Math.ceil(bytes/(1024*1024)*10)/10).toFixed(1)+" MB";
  function openDb(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open("drashx-offline-public",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("books",{keyPath:"book.slug"});
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error("Close older offline library tabs and try again."));
    });
  }
  function operation(mode,action){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction("books",mode),request=action(tx.objectStore("books"));
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error||request.error||new Error("Storage transaction failed"));
      tx.onerror=()=>reject(tx.error||request.error);
    });
  }
  function showSection(downloads){
    get("read-tab").setAttribute("aria-pressed",String(!downloads));
    get("download-tab").setAttribute("aria-pressed",String(downloads));
    get("reading").hidden=downloads;get("downloads").hidden=!downloads;
    if(downloads&&!catalog.length&&navigator.onLine&&!busy)void loadCatalog();
  }
  function connectivity(){
    get("connection").textContent=navigator.onLine?"Online":"Offline";
    if(!navigator.onLine)get("catalog-status").textContent="You are offline. Previously downloaded books are available.";
    else if(!catalog.length&&!busy&&!get("downloads").hidden)void loadCatalog();
    updateEstimate();
  }
  function updateEstimate(){
    const books=catalog.filter(book=>selected.has(book.slug));
    const count=books.length,bytes=books.reduce((sum,book)=>sum+book.estimatedBytes,0);
    get("estimate").textContent=count?count+" selected · about "+formatBytes(bytes)+" uncompressed":"No books selected.";
    get("download").disabled=busy||!db||!navigator.onLine||count===0;
    get("catalog").querySelectorAll("input").forEach(input=>{input.disabled=busy||!db||!navigator.onLine;});
  }
  async function fetchJson(path,maxChars){
    const response=await fetch(path,{credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error("Download unavailable");
    const text=await response.text();
    if(text.length>maxChars)throw new Error("Download exceeds limit");
    return JSON.parse(text);
  }
  async function loadCatalog(){
    busy=true;get("retry-catalog").hidden=true;updateEstimate();
    get("catalog-status").textContent="Loading available books…";
    try{
      const books=decodeCatalog(await fetchJson("/api/offline/catalog",250_000));
      if(!books)throw Error("Invalid catalog");
      catalog=books;
      get("catalog-status").textContent="Select one or more books. Sizes are estimates.";
      renderCatalog();
    }catch{get("catalog-status").textContent="The book catalog could not be loaded. Try again when connected.";get("retry-catalog").hidden=false;}
    finally{busy=false;updateEstimate();}
  }
  function renderCatalog(){
    const filter=get("catalog-filter").value.trim().toLowerCase();
    const root=get("catalog");root.replaceChildren();
    for(const [work,title] of [["tanakh","Hebrew Bible"],["nt","New Testament"]]){
      const matches=catalog.filter(book=>book.work===work&&(!filter||book.title.toLowerCase().includes(filter)||book.osis.toLowerCase().includes(filter)));
      if(!matches.length)continue;
      const group=node("details");group.open=Boolean(filter)||work==="tanakh";
      group.append(node("summary",title+" ("+matches.length+")"));
      const field=node("fieldset");field.setAttribute("aria-label",title);
      for(const book of matches){
        const label=node("label"),input=node("input");input.type="checkbox";input.value=book.slug;input.checked=selected.has(book.slug);
        input.setAttribute("aria-label",book.title+(saved.has(book.slug)?" (downloaded; select to refresh)":""));
        input.addEventListener("change",()=>{if(input.checked)selected.add(book.slug);else selected.delete(book.slug);updateEstimate();});
        label.append(input,node("span",book.title+(saved.has(book.slug)?" · Downloaded":"")),node("span",formatBytes(book.estimatedBytes),"size"));
        field.append(label);
      }
      group.append(field);root.append(group);
    }
    if(!root.children.length&&catalog.length)root.append(node("p","No matching books.","secondary"));
    updateEstimate();
  }
  function renderSaved(){
    get("saved").replaceChildren();
    const books=[...saved.values()].sort((a,b)=>a.book.title.localeCompare(b.book.title));
    if(!books.length)get("saved").append(node("li","No downloaded books."));
    for(const data of books){
      const item=node("li"),open=node("button","Read"),remove=node("button","Remove");
      open.type=remove.type="button";open.setAttribute("aria-label","Read "+data.book.title);remove.setAttribute("aria-label","Remove "+data.book.title);
      open.addEventListener("click",()=>{choose(data.book.slug,data.book.chapters[0]);showSection(false);});
      remove.addEventListener("click",async()=>{
        if(!confirm("Remove "+data.book.title+" from this device?"))return;
        try{
          await operation("readwrite",store=>store.delete(data.book.slug));saved.delete(data.book.slug);
          if(activeBook===data.book.slug){activeBook=null;activeChapter=null;}
          refresh();status(data.book.title+" removed.");error("");
        }catch{error("Could not remove this download. No other books were changed.");}
      });
      item.append(node("span",data.book.title),open,remove);get("saved").append(item);
    }
    get("book").replaceChildren();
    for(const data of books){const option=node("option",data.book.title);option.value=data.book.slug;get("book").append(option);}
    get("empty").hidden=books.length>0;get("reader").hidden=books.length===0;
    if(books.length){
      const data=saved.get(activeBook)||books[0];
      choose(data.book.slug,data.book.chapters.includes(activeChapter)?activeChapter:data.book.chapters[0]);
    }
  }
  function choose(slug,chapter,verse){
    const data=saved.get(slug);if(!data||!data.book.chapters.includes(chapter))return;
    activeBook=slug;activeChapter=chapter;get("book").value=slug;
    const chapterSelect=get("chapter");chapterSelect.replaceChildren();
    for(const number of data.book.chapters){const option=node("option",String(number));option.value=String(number);chapterSelect.append(option);}
    chapterSelect.value=String(chapter);
    const position=data.book.chapters.indexOf(chapter);
    get("previous").disabled=position===0;get("next").disabled=position===data.book.chapters.length-1;
    get("passage").textContent=data.book.title+" "+chapter;
    const verses=get("verses");verses.replaceChildren();
    for(const row of data.verses.filter(verse=>verse.chapter===chapter)){
      const article=node("article",undefined,"verse");article.id=row.osisId;
      article.append(node("span",String(row.number),"verse-number"));const body=node("div");
      const original=node("p",row.omittedInBase?"Not in the base critical edition.":row.original||"Original text unavailable.",row.omittedInBase||!row.original?"secondary":"original");
      if(!row.omittedInBase&&row.original){original.lang=data.book.direction==="rtl"?"he":"grc";original.dir=data.book.direction;}
      const translation=node("p",row.translation||"Translation unavailable.","translation");translation.lang="en";
      body.append(original,translation);article.append(body);verses.append(article);
    }
    const credits=get("credit-list");credits.replaceChildren();
    for(const item of data.attributions){
      const li=node("li"),link=node("a",item.title+" · "+item.license);
      link.href=item.sourceUrl;link.rel="noreferrer";li.append(link,node("p",item.credit));credits.append(li);
    }
    if(verse){const target=document.getElementById(data.book.osis+"."+chapter+"."+verse);target?.scrollIntoView({block:"start"});}
  }
  function refresh(){renderSaved();renderCatalog();}
  async function download(event){
    event.preventDefault();if(busy||!db||!navigator.onLine)return;
    const requested=catalog.filter(book=>selected.has(book.slug));if(!requested.length)return;
    busy=true;error("");updateEstimate();
    let finished=0;const failed=[];
    for(const book of requested){
      status("Downloading "+book.title+" ("+(finished+failed.length+1)+" of "+requested.length+")…");
      try{
        const downloaded=decodeBook(await fetchJson("/api/offline/book/"+encodeURIComponent(book.slug),maxBookBytes),book.slug);
        if(!downloaded)throw new Error("Invalid public text");
        await operation("readwrite",store=>store.put(downloaded));saved.set(book.slug,downloaded);selected.delete(book.slug);finished++;
      }catch{failed.push(book.title);}
    }
    busy=false;refresh();
    status(finished+" book"+(finished===1?"":"s")+" downloaded.");
    if(failed.length)error("Could not save: "+failed.join(", ")+". Existing downloads were preserved. Check device storage or your connection.");
  }
  function find(event){
    event.preventDefault();const value=get("query").value;
    const result=search([...saved.values()],value);
    const matches=get("matches");matches.replaceChildren();get("results").hidden=false;
    get("result-count").textContent=value.trim().length<2?"Enter at least two characters.":result.total+" match"+(result.total===1?"":"es")+(result.total>result.matches.length?" · showing first "+result.matches.length:"");
    for(const match of result.matches){
      const item=node("li"),button=node("button");button.type="button";
      const detail=node("span",match.text);detail.lang=match.lang;detail.dir=match.dir;
      button.append(node("strong",match.title+" "+match.chapter+":"+match.number),node("br"),detail);
      button.addEventListener("click",()=>{choose(match.slug,match.chapter,match.number);get("results").hidden=true;get("passage").focus({preventScroll:true});});
      item.append(button);matches.append(item);
    }
  }
  get("read-tab").addEventListener("click",()=>showSection(false));get("download-tab").addEventListener("click",()=>showSection(true));
  get("retry-catalog").addEventListener("click",()=>{if(navigator.onLine&&!busy)void loadCatalog();});
  get("download-form").addEventListener("submit",download);get("catalog-filter").addEventListener("input",renderCatalog);
  get("book").addEventListener("change",()=>{const slug=get("book").value;choose(slug,saved.get(slug).book.chapters[0]);});
  get("chapter").addEventListener("change",()=>choose(activeBook,Number(get("chapter").value)));
  for(const [id,direction] of [["previous",-1],["next",1]])get(id).addEventListener("click",()=>{
    const chapters=saved.get(activeBook)?.book.chapters,chapter=chapters?.[chapters.indexOf(activeChapter)+direction];
    if(chapter){choose(activeBook,chapter);get("passage").focus();}
  });
  get("search").addEventListener("submit",find);
  window.addEventListener("online",connectivity);window.addEventListener("offline",connectivity);
  async function init(){
    try{
      db=await openDb();
      for(const raw of await operation("readonly",store=>store.getAll())){
        const book=decodeBook(raw,raw?.book?.slug);if(book)saved.set(book.book.slug,book);
      }
      refresh();
      const requested=/^\/read\/([a-z0-9-]+)\/([1-9][0-9]*)\/?$/.exec(location.pathname);
      if(requested&&saved.get(requested[1])?.book.chapters.includes(Number(requested[2]))){
        choose(requested[1],Number(requested[2]));
      }else if(requested){status("This passage has not been downloaded to your device.");if(!saved.size)showSection(true);}
      else if(!saved.size)showSection(true);
      connectivity();
    }catch{error("Offline storage is unavailable in this browser. No downloads were changed.");}
  }
  let installPrompt;
  window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;get("install").hidden=false;});
  get("install").addEventListener("click",async()=>{
    if(!installPrompt)return;
    const prompt=installPrompt;installPrompt=null;get("install").hidden=true;
    try{await prompt.prompt();await prompt.userChoice;}catch{/* Browser owns installation; no false success message. */}
  });
  window.addEventListener("appinstalled",()=>{get("install").hidden=true;installPrompt=null;status("DrashX installed.");});
  void init();
  if("serviceWorker" in navigator)navigator.serviceWorker.register("/offline-sw.js",{scope:"/"}).catch(()=>error("The offline app shell could not be installed. Reconnect and try again."));
})();
