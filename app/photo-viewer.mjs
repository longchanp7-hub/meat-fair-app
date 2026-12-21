export function enablePhotoViewer(root=document){
 const dialog=root.querySelector('#photo-viewer');
 if(!dialog||typeof dialog.showModal!=='function')return;
 const image=dialog.querySelector('img'),title=dialog.querySelector('h2'),official=dialog.querySelector('a');
 let returnFocus;
 dialog.querySelector('button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{
  image.removeAttribute('src');
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  returnFocus=undefined;
 });
 root.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  const card=event.target?.closest?.('#campaign-list .catalog-photo-card,#campaign-list .gallery-item');
  const thumb=card?.querySelector('img');
  if(!thumb?.naturalWidth||dialog.open)return;
  const url=thumb.currentSrc||thumb.src;
  if(!/^https?:\/\//i.test(url)||!/^https?:\/\//i.test(card.href))return;
  event.preventDefault();
  returnFocus=card;title.textContent=thumb.alt||'公式の写真';
  image.alt=thumb.alt;image.src=url;official.href=card.href;
  dialog.showModal();
  dialog.querySelector('button').focus();
 });
}
