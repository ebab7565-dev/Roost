import { describe, expect, it } from "vitest";
import { insertAdSlots, promotedListingQuote, runAdAuction, validateWanted, type AdBid, type ListingRecord } from "@roost/core";
import { monetisationState } from "./env";
const listing=(id:string):ListingRecord=>({id,title:id,suburb:"Clayton",city:"Melbourne",type:"room",rentPerWeek:250,billsIncluded:true,consentStatus:"not_required",rightsStatus:"rights_holder_supplied",lastConfirmedAt:new Date().toISOString(),status:"published",createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+86400000).toISOString(),riskFlags:[]});
const bid=(id:string,listingId:string,maxBidCents:number):AdBid=>({id,listingId,advertiserId:"a",maxBidCents,dailyCapCents:5000,totalCapCents:5000,spentCents:0,status:"active"});
describe("monetisation readiness",()=>{
 it("every eighth card is an ad, organic preserved",()=>{
  const slots=insertAdSlots(Array.from({length:15},(_,i)=>i+1),[99]);
  expect(slots[7]).toEqual({kind:"ad",item:99,slot:8});
  expect(slots.filter(s=>s.kind==="organic")).toHaveLength(15);
 });
 it("second-price auto-bid respects ceiling and quality",()=>{
  const risky={...listing("c"),riskFlags:["x"]};
  const r=runAdAuction([bid("1","a",1000),bid("2","b",600),bid("3","c",5000)],[listing("a"),listing("b"),risky]);
  expect(r.winner?.id).toBe("1"); expect(r.clearingPriceCents).toBe(601);
 });
 it("weekly promotion quote no auto-renew",()=>{expect(promotedListingQuote(2)).toMatchObject({totalCents:1998,autoRenews:false});});
 it("public demo monetisation always off",()=>{
  expect(monetisationState({NESTEGG_PUBLIC_DEMO:"1",ROOST_ADS_ENABLED:"1",ROOST_PAYMENTS_ENABLED:"1",STRIPE_SECRET_KEY:"x"}))
   .toMatchObject({adsEnabled:false,promotionsEnabled:false,paymentsEnabled:false});
 });
 it("wanted profile rejects contact details",()=>{
  expect(validateWanted({campusSlug:"monash-clayton",maxTrueCost:300,displayName:"Sam",lifestyle:"call 0412 345 678"}))
   .toContain("contact_details_not_allowed_use_relay");
 });
});
