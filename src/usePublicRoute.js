import {useEffect,useRef,useState} from 'react';

export const isTradeNetworkPath=pathname=>pathname.replace(/\/+$/,'')==='/buyers-and-sellers';
const currentLocation=()=>window.location.pathname+window.location.hash;
function scrollToLocation(){
  const id=decodeURIComponent(window.location.hash.slice(1));
  if(id)document.getElementById(id)?.scrollIntoView();
  else window.scrollTo(0,0);
}

export default function usePublicRoute(onVisit){
  const [location,setLocation]=useState(currentLocation);
  const visit=useRef(onVisit);visit.current=onVisit;
  useEffect(()=>{
    const changed=()=>{setLocation(currentLocation());visit.current();};
    window.addEventListener('popstate',changed);
    window.addEventListener('hashchange',changed);
    return ()=>{window.removeEventListener('popstate',changed);window.removeEventListener('hashchange',changed);};
  },[]);
  useEffect(()=>{const frame=requestAnimationFrame(scrollToLocation);return ()=>cancelAnimationFrame(frame);},[location]);
  function navigatePublic(event,href){
    if(!href||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const anchor=event.target.closest('a');
    if(anchor?.target==='_blank'||anchor?.hasAttribute('download'))return;
    const url=new URL(href,window.location.href);
    if(url.origin!==window.location.origin||(url.pathname!=='/'&&!isTradeNetworkPath(url.pathname)))return;
    event.preventDefault();
    const next=url.pathname+url.hash;
    if(next!==currentLocation())window.history.pushState(null,'',next);
    setLocation(next);visit.current();
    requestAnimationFrame(scrollToLocation);
  }
  return {tradePage:isTradeNetworkPath(location.split('#')[0]),navigatePublic};
}
