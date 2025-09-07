document.addEventListener("DOMContentLoaded", ()=>{
  const dropzone = document.querySelector(".dropzone");
  const realInput= document.getElementById("fileInput");
  if(!dropzone || !realInput) return;

  const setDrag = (over)=> dropzone.classList.toggle("dragover",over);
  ["dragenter","dragover"].forEach(ev=> dropzone.addEventListener(ev,e=>{
    e.preventDefault(); setDrag(true);
  }));
  ["dragleave","dragend","drop"].forEach(ev=> dropzone.addEventListener(ev,e=>{
    e.preventDefault(); setDrag(false);
  }));

  dropzone.addEventListener("drop", e=>{
    if(e.dataTransfer.files.length){
      realInput.files = e.dataTransfer.files;
      dropzone.querySelector("span").textContent = e.dataTransfer.files[0].name;
    }
  });

  dropzone.addEventListener("click", ()=> realInput.click());
  realInput.addEventListener("change", ()=>{
    if(realInput.files.length)
      dropzone.querySelector("span").textContent = realInput.files[0].name;
  });
});
