/* Public offline shell: apply the same appearance before styles/first paint. */
(() => {
  "use strict";
  const media=matchMedia("(prefers-color-scheme: dark)");
  function theme(){
    let value="system";
    try{value=JSON.parse(localStorage.getItem("drashx-reader-prefs")||"null")?.theme||"system";}catch{/* no preference */}
    if(!["light","sepia","dark","system"].includes(value))value="system";
    const dark=value==="dark"||(value==="system"&&media.matches);
    const root=document.documentElement;
    root.dataset.theme=value==="sepia"?"sepia":dark?"dark":"light";
    root.classList.toggle("dark",dark);
  }
  theme();
  media.addEventListener?.("change",theme);
  addEventListener("storage",event=>{if(event.key==="drashx-reader-prefs"||event.key===null)theme();});
})();
