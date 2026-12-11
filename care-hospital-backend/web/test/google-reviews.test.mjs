import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/google-reviews.js";

function response() {
  return { headers: {}, setHeader(k,v) { this.headers[k] = v; }, status(code) { this.code=code; return this; }, json(body) { this.body=body; return this; } };
}
test("Google reviews endpoint", async t => {
  const savedKey = process.env.GOOGLE_PLACES_API_KEY;
  const savedFetch = globalThis.fetch;
  try {
    await t.test("reject unsupported methods", async () => {
      const res=response(); await handler({method:"POST"}, res);
      assert.equal(res.code,405); assert.equal(res.headers.Allow,"GET");
    });
    await t.test("missing key does not request Google", async () => {
      delete process.env.GOOGLE_PLACES_API_KEY;
      globalThis.fetch = () => assert.fail("unexpected network call");
      const res=response(); await handler({method:"GET"},res);
      assert.equal(res.code,503); assert.equal(res.body.available,false);
    });
    await t.test("returns original Google data with a server-side key", async () => {
      process.env.GOOGLE_PLACES_API_KEY = "test-key";
      const data={rating:3.2,userRatingCount:10,reviews:[{rating:1,text:{text:"Fixture only"},authorAttribution:{displayName:"Test"}}],googleMapsLinks:{reviewsUri:"https://google.com/"},attributions:[]};
      globalThis.fetch=async (url,opts) => {
        assert.match(url,/ChIJl6toS0_H5zsRYaGJAbgSvy8/);
        assert.match(url,/languageCode=mr/);
        assert.equal(opts.headers["X-Goog-Api-Key"],"test-key");
        assert.match(opts.headers["X-Goog-FieldMask"],/reviews/);
        return {ok:true,json:async()=>data};
      };
      const res=response(); await handler({method:"GET",query:{lang:"mr"}},res);
      assert.equal(res.code,200); assert.deepEqual(res.body,{available:true,...data});
      assert.equal(res.headers["Cache-Control"],"private, no-store");
      assert.equal(JSON.stringify(res.body).includes("test-key"),false);
    });
    await t.test("normalizes unsupported language and handles upstream error", async () => {
      globalThis.fetch=async url=>{ assert.match(url,/languageCode=en$/); return {ok:false}; };
      const res=response(); await handler({method:"GET",query:{lang:"unexpected"}},res);
      assert.equal(res.code,502); assert.deepEqual(res.body,{available:false});
    });
    await t.test("network failure keeps fallback available", async () => {
      globalThis.fetch=async()=>{throw new Error("private upstream detail")};
      const res=response(); await handler({method:"GET"},res);
      assert.equal(res.code,502); assert.deepEqual(res.body,{available:false});
    });
  } finally {
    if (savedKey===undefined) delete process.env.GOOGLE_PLACES_API_KEY;
    else process.env.GOOGLE_PLACES_API_KEY=savedKey;
    globalThis.fetch=savedFetch;
  }
});
