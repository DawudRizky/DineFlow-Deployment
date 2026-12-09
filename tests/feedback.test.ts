import {test} from "node:test";
import assert from "node:assert/strict";
import {feedbackSchema,feedbackStatusSchema} from "../packages/contracts/src";
test("public feedback rejects routing/tenant overrides, mail-header injection and malformed receipts",()=>{
  const valid={name:"Visitor",email:"visitor@test.local",category:"BUG",subject:"Menu issue",message:"Menu could load more quickly."};
  assert.equal(feedbackSchema.safeParse(valid).success,true);
  for(const patch of [{recipient:"attacker@test.local"},{outletId:"not-authorized"},{subject:"Menu\r\nBcc: attacker@test.local"},{name:"Visitor\0"},{message:"short"},{website:"filled-by-bot"}]) assert.equal(feedbackSchema.safeParse({...valid,...patch}).success,false);
  assert.equal(feedbackStatusSchema.safeParse({id:"invalid",receipt:"x"}).success,false);
});
