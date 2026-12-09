import {test,mock} from "node:test";
import assert from "node:assert/strict";
import {CaptchaService,captchaConfiguration} from "../apps/api/src/feedback/captcha.service";
test("captcha fails closed on missing/test keys and validates hostname, action and expiry without leaking secrets",async()=>{
  const keys=["TURNSTILE_SITE_KEY","TURNSTILE_SECRET_KEY","APP_ORIGIN","TRUSTED_ORIGINS","NODE_ENV"] as const;
  const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  Object.assign(process.env,{NODE_ENV:"test",TURNSTILE_SITE_KEY:"0x4AAAAAAAtestfixtureonly",TURNSTILE_SECRET_KEY:"fixture-secret-not-realxxxxxxxxxxxxxxxx",APP_ORIGIN:"http://localhost:3000",TRUSTED_ORIGINS:""});
  let result:unknown={success:true,hostname:"localhost",action:"feedback",challenge_ts:new Date().toISOString()};
  const stub=mock.method(globalThis,"fetch",async(_url:unknown,options?:RequestInit)=>{assert.equal(String(_url),"https://challenges.cloudflare.com/turnstile/v0/siteverify");assert.equal(options?.redirect,"error");const body=JSON.parse(String(options?.body));assert.match(body.idempotency_key,/^[a-f0-9-]{36}$/);return Response.json(result);});
  try{
    const captcha=new CaptchaService();
    const proof=await captcha.verify("valid-token","request-key");assert.notEqual(proof.tokenHash,"valid-token");
    for(const invalid of [{success:false},{success:true,hostname:"attacker.example",action:"feedback"},{success:true,hostname:"localhost",action:"login"},{success:true,hostname:"localhost",action:"feedback",challenge_ts:new Date(Date.now()-301000).toISOString()},null]){result=invalid;await assert.rejects(captcha.verify("valid-token","request-key"),{status:403});}
    stub.mock.mockImplementation(async()=>{throw Error(process.env.TURNSTILE_SECRET_KEY);});
    await assert.rejects(captcha.verify("valid-token","request-key"),(error:unknown)=>{assert.ok(error instanceof Error);assert.equal(error.message.includes(process.env.TURNSTILE_SECRET_KEY!),false);return true;});
    assert.equal(captchaConfiguration({NODE_ENV:"production",APP_ORIGIN:"https://app.example",TURNSTILE_SITE_KEY:"1x00000000000000000000AA",TURNSTILE_SECRET_KEY:"1x0000000000000000000000000000000AA"}),null);
    delete process.env.TURNSTILE_SECRET_KEY;
    await assert.rejects(captcha.verify("valid-token","request-key"),{status:503});
    assert.deepEqual(captcha.configuration(),{configured:false,siteKey:null});
  }finally{stub.mock.restore();for(const key of keys){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}}
});
