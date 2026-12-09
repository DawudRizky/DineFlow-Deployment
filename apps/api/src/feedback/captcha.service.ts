import { ForbiddenException,Injectable,ServiceUnavailableException } from "@nestjs/common";
import {createHash} from "node:crypto";
import type {Prisma} from "../generated/prisma/client";
import {hash} from "../core/commands";
export interface CaptchaProof {tokenHash:string;expiresAt:Date}
export function captchaConfiguration(env=process.env) {
  const siteKey=env.TURNSTILE_SITE_KEY?.trim(),secret=env.TURNSTILE_SECRET_KEY?.trim();
  if(!siteKey||!secret||!/^[A-Za-z0-9_-]{20,100}$/.test(siteKey)||!/^[A-Za-z0-9_-]{20,200}$/.test(secret))return null;
  if(env.NODE_ENV==="production"&&[siteKey,secret].some(v=>/^[123]x0{10}/.test(v)))return null;
  try{
    const hosts=[env.APP_ORIGIN,...(env.TRUSTED_ORIGINS??"").split(",")].filter((v):v is string=>!!v?.trim()).map(v=>{const u=new URL(v.trim());if(!["http:","https:"].includes(u.protocol)||(env.NODE_ENV==="production"&&u.protocol!=="https:"))throw Error("Invalid origin");return u.hostname.toLowerCase();});
    return hosts.length?{siteKey,secret,hosts}:null;
  }catch{return null;}
}
@Injectable()
export class CaptchaService {
  configuration(){const config=captchaConfiguration();return {configured:!!config,siteKey:config?.siteKey??null};}
  async verify(token:string,key:string):Promise<CaptchaProof>{
    const config=captchaConfiguration();
    if(!config)throw new ServiceUnavailableException("Verifikasi anti-bot belum dikonfigurasi. Hubungi pengelola aplikasi.");
    if(!token||token.length>2048)throw new ForbiddenException("Selesaikan verifikasi anti-bot terlebih dahulu.");
    const hex=createHash("sha256").update(`${key}:${token}`).digest("hex");
    const verificationKey=`${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
    let data: {success?:boolean;hostname?:string;action?:string;challenge_ts?:string};
    try{
      const response=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:config.secret,response:token,idempotency_key:verificationKey}),signal:AbortSignal.timeout(8000),redirect:"error"});
      if(!response.ok)throw Error("Verification unavailable");
      data=await response.json();
    }catch{throw new ServiceUnavailableException("Layanan anti-bot belum dapat dihubungi. Silakan coba kembali.");}
    const at=Date.parse(data?.challenge_ts??"");
    if(data?.success!==true||data.action!=="feedback"||typeof data.hostname!=="string"||!config.hosts.includes(data.hostname.toLowerCase())||!Number.isFinite(at)||at>Date.now()+60000||at+300000<=Date.now())throw new ForbiddenException("Verifikasi anti-bot gagal atau kedaluwarsa. Silakan ulangi.");
    return {tokenHash:hash(token),expiresAt:new Date(at+300000)};
  }
  async claim(tx:Prisma.TransactionClient,proof:CaptchaProof,key:string){
    if(proof.expiresAt<=new Date())throw new ForbiddenException("Verifikasi anti-bot kedaluwarsa.");
    const requestHash=hash(key);
    // Upsert locks the unique token hash. A vendor response alone is insufficient
    // because replay detection at the provider is eventually consistent.
    const saved=await tx.captchaRedemption.upsert({where:{tokenHash:proof.tokenHash},create:{tokenHash:proof.tokenHash,requestHash,expiresAt:proof.expiresAt},update:{}});
    if(saved.requestHash!==requestHash)throw new ForbiddenException("Verifikasi anti-bot sudah digunakan. Silakan ulangi.");
  }
}
