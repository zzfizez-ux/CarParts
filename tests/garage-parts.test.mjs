import assert from "node:assert/strict";
import {test} from "node:test";
import {garageItem,garageVehicleKey,readGarageParts} from "../garage-parts.js";

const vehicle={make:"Ford",model:"Focus",series:"Focus III",year:"2015",engine:"1.0 EcoBoost",vin:"PRIVATE"};
const offer={name:"MANN-FILTER W 7015",sku:"W 7015",url:"https://example.org/filter",merchant:"Shop",
 price:8.64,observedAt:"2026-11-29T10:00:00Z",image:"https://example.org/filter.jpg",quantity:2};

test("garage survives reload, keeps quantities and never stores an explicit VIN",()=>{
 const item=garageItem(offer,vehicle);
 assert.deepEqual(readGarageParts(JSON.stringify([item,item])),[item]);
 assert.equal(item.quantity,2);
 assert.equal(item.vehicle.year,2015);
 assert.ok(!JSON.stringify(item).includes("PRIVATE"));
 assert.equal(garageVehicleKey(vehicle),garageVehicleKey({...vehicle,year:2015,vin:undefined}));
});

test("saving the same article for different vehicles or shops preserves each selection",()=>{
 const first=garageItem(offer,vehicle);
 assert.notEqual(first.id,garageItem(offer,{...vehicle,engine:"1.5 EcoBoost"}).id);
 assert.notEqual(first.id,garageItem({...offer,url:"https://other.example/filter"},vehicle).id);
});

test("references stay unpriced and incomplete or unsafe storage entries are rejected",()=>{
 const reference=garageItem({...offer,kind:"reference",price:null},vehicle);
 assert.equal(reference.kind,"reference");
 assert.equal(reference.price,null);
 assert.equal(garageItem({...offer,url:"javascript:alert(1)"},vehicle),null);
 assert.equal(garageItem(offer,{...vehicle,series:""}).vehicle.series,"");
 assert.deepEqual(readGarageParts("broken"),[]);
});
