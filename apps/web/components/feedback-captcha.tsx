"use client";
import Script from "next/script";
import {useEffect,useRef,useState} from "react";
interface TurnstileApi {
  render(element:HTMLElement,options:{sitekey:string;action:string;theme:string;size:string;callback:(token:string)=>void;"expired-callback":()=>void;"error-callback":()=>void}):string;
  remove(id:string):void;
}
export function FeedbackCaptcha({siteKey,onToken}:{siteKey:string;onToken:(token:string)=>void}) {
  const container=useRef<HTMLDivElement>(null);
  const [ready,setReady]=useState(false),[error,setError]=useState("");
  useEffect(()=>{
    if(!ready||!container.current)return;
    const api=(window as Window & {turnstile?:TurnstileApi}).turnstile;
    if(!api){setError("CAPTCHA belum dapat dimuat. Muat ulang halaman untuk mencoba kembali.");return;}
    let widget:string;
    try{widget=api.render(container.current,{sitekey:siteKey,action:"feedback",theme:"auto",size:"flexible",callback:token=>{setError("");onToken(token);},"expired-callback":()=>{onToken("");setError("Verifikasi kedaluwarsa. Silakan selesaikan kembali CAPTCHA.");},"error-callback":()=>{onToken("");setError("Verifikasi anti-bot gagal. Periksa koneksi atau pemblokir konten Anda.");}});}
    catch{setError("CAPTCHA belum dapat dimuat. Muat ulang halaman untuk mencoba kembali.");return;}
    return ()=>{api.remove(widget);onToken("");};
  },[ready,siteKey,onToken]);
  return <section aria-label="Verifikasi anti-bot"><Script id="feedback-turnstile" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setReady(true)} onError={()=>{onToken("");setError("CAPTCHA tidak dapat dimuat. Izinkan challenges.cloudflare.com lalu muat ulang halaman.");}}/><div ref={container}/>{!ready&&!error&&<p role="status">Memuat verifikasi anti-bot...</p>}{error&&<p className="error" role="alert">{error}</p>}</section>;
}
