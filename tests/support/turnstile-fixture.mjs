// Explicit provider transport fixture. Never imported by application code or
// copied into the production Docker image. No real CAPTCHA bypass is shipped.
if(process.env.NODE_ENV!=="test"||!new globalThis.URL(process.env.DATABASE_URL??"http://invalid").pathname.endsWith("_test"))throw new Error("Turnstile fixture requires the isolated test process and database");
const original=globalThis.fetch;
globalThis.fetch=async(input,options)=>{
  if(String(input)!=="https://challenges.cloudflare.com/turnstile/v0/siteverify")return original(input,options);
  const body=JSON.parse(options?.body??"{}");
  if(body.response==="fixture-provider-down")throw new Error("Synthetic provider outage");
  return globalThis.Response.json({success:body.response?.startsWith("fixture-valid-"),hostname:new globalThis.URL(process.env.APP_ORIGIN).hostname,action:"feedback",challenge_ts:new Date().toISOString()});
};
