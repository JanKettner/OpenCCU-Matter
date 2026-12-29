import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeCode, parseCommand, topicFor, validateAddress } from "../src/model.js";
test("validates and normalizes manual or QR codes",()=>{
  assert.equal(normalizeCode("1234-567-8901"),"12345678901");
  assert.equal(normalizeCode("MT:ABC1234XYZ"),"MT:ABC1234XYZ");
  for(const s of ["", "http://example.test", "abc", null, 123])assert.throws(()=>normalizeCode(s));
});
test("strict addresses and MQTT topics",()=>{
  assert.equal(topicFor("m-abcd",2,"state"),"openccu-matter/m-abcd/2/state");
  assert.throws(()=>validateAddress("foo/#",1)); assert.throws(()=>validateAddress("foo",0));assert.throws(()=>validateAddress("foo",65535));
});
test("commands require valid target, boolean and non-retained delivery",()=>{
  const topic="openccu-matter/m-abcd/2/set";
  assert.deepEqual(parseCommand(topic,"true",false),{nodeId:"m-abcd",endpoint:2,state:true});
  assert.equal(parseCommand(topic,"false",true),null);
  for(const bad of ["TRUE","1","{\"state\":true}"," true",""])assert.equal(parseCommand(topic,bad,false),null);
  for(const bad of ["openccu-matter/a/0/set","openccu-matter/a/02/set","openccu-matter/a/65535/set","openccu-matter/a/2/state"])assert.equal(parseCommand(bad,"false",false),null);
});
